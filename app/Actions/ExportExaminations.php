<?php

namespace App\Actions;

use App\Enums\PhpCategory;
use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use OpenSpout\Common\Entity\Cell;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Common\Entity\Style\CellVerticalAlignment;
use OpenSpout\Common\Entity\Style\Style;
use OpenSpout\Writer\XLSX\Entity\SheetView;
use OpenSpout\Writer\XLSX\Writer;

/**
 * Writes the given examinations to an .xlsx file and returns its path. The caller sends the file
 * and deletes it afterwards.
 *
 * Sheets: "Data PHP" (one row per PHP Index data point: an examination without folders, or each
 * first-level folder), "Pemeriksaan" (one row per examination) and "Keterangan" (what was exported
 * and how to read it).
 */
class ExportExaminations
{
    private const CHUNK = 200;

    private Style $header;

    private Style $date;

    private Style $score;

    private Style $text;

    public function __construct()
    {
        $this->header = (new Style)->setFontBold();
        $this->date = (new Style)->setFormat('dd/mm/yyyy');
        $this->score = (new Style)->setFormat('0.0#');
        $this->text = (new Style)->setShouldWrapText()->setCellVerticalAlignment(CellVerticalAlignment::TOP);
    }

    /**
     * @param  Builder<Examination>  $examinations
     * @param  list<array{0: string, 1: string}>  $description  label and value pairs for the "Keterangan" sheet
     */
    public function handle(User $user, Builder $examinations, array $description): string
    {
        $directory = storage_path('app/private/exports');
        File::ensureDirectoryExists($directory);
        $path = $directory.'/'.Str::uuid().'.xlsx';

        $withResearcher = $user->isAdmin();
        $query = $examinations
            ->with([
                'respondent:id,code,name,gender,birth_date,location_id',
                'respondent.location:id,name',
                'creator:id,name',
                'folders:id,examination_id,parent_id,name,php_score,php_category,sort_order',
                'photos:id,examination_id,folder_id',
            ])
            ->orderBy('examined_at')
            ->orderBy('id');

        $writer = new Writer;
        $writer->openToFile($path);

        $this->startSheet($writer, 'Data PHP', [
            ['Kode', 10], ['Nama', 28], ['Jenis kelamin', 14], ['Tanggal lahir', 14], ['Lokasi', 24],
            ['Tanggal pemeriksaan', 20], ['Usia (tahun)', 12], ['Folder', 16], ['PHP Index', 11],
            ['Kategori', 13], ['Jumlah foto', 12], ['Catatan pemeriksaan', 40],
            ...($withResearcher ? [['Dicatat oleh', 20]] : []),
        ]);
        $examinationRows = [];
        $total = 0;

        foreach ($query->lazy(self::CHUNK) as $examination) {
            $total++;
            $respondent = $this->respondentCells($examination);
            $tail = [
                Cell::fromValue($examination->notes, $this->text),
                ...($withResearcher ? [Cell::fromValue($examination->creator?->name)] : []),
            ];

            foreach ($this->dataPoints($examination) as $point) {
                $writer->addRow(new Row([
                    ...$respondent,
                    Cell::fromValue($point['folder'] ?? '-'),
                    Cell::fromValue($point['score'], $this->score),
                    Cell::fromValue($point['category']?->label()),
                    Cell::fromValue($point['photos']),
                    ...$tail,
                ]));
            }

            // Written to the second sheet once the first is finished; one small row per examination.
            $examinationRows[] = new Row([
                ...$respondent,
                Cell::fromValue($examination->folders->count()),
                Cell::fromValue($examination->photos->count()),
                Cell::fromValue($this->scoreSummary($examination)),
                ...$tail,
            ]);
        }

        $writer->addNewSheetAndMakeItCurrent();
        $this->startSheet($writer, 'Pemeriksaan', [
            ['Kode', 10], ['Nama', 28], ['Jenis kelamin', 14], ['Tanggal lahir', 14], ['Lokasi', 24],
            ['Tanggal pemeriksaan', 20], ['Usia (tahun)', 12], ['Jumlah folder', 14], ['Jumlah foto', 12],
            ['PHP Index', 36], ['Catatan pemeriksaan', 40],
            ...($withResearcher ? [['Dicatat oleh', 20]] : []),
        ]);
        $writer->addRows($examinationRows);

        $writer->addNewSheetAndMakeItCurrent();
        $this->writeDescription($writer, [
            ['Diekspor pada', now()->format('d/m/Y H:i')],
            ['Diekspor oleh', $user->name],
            ['Jumlah pemeriksaan', (string) $total],
            ...$description,
        ]);

        $writer->close();

        return $path;
    }

    /**
     * Names the current sheet, writes its bold header row, freezes it and sets the column widths.
     *
     * @param  list<array{0: string, 1: int}>  $columns  header and width pairs
     */
    private function startSheet(Writer $writer, string $name, array $columns): void
    {
        $sheet = $writer->getCurrentSheet();
        $sheet->setName($name);
        $sheet->setSheetView((new SheetView)->setFreezeRow(2));

        foreach ($columns as $index => [, $width]) {
            $sheet->setColumnWidth($width, $index + 1);
        }

        $writer->addRow(Row::fromValues(array_column($columns, 0), $this->header));
    }

    /**
     * @return list<Cell>
     */
    private function respondentCells(Examination $examination): array
    {
        $respondent = $examination->respondent;

        return [
            Cell::fromValue($respondent->code),
            Cell::fromValue($respondent->name),
            Cell::fromValue($respondent->gender->label()),
            Cell::fromValue($respondent->birth_date->toDateTimeImmutable(), $this->date),
            Cell::fromValue($respondent->location?->name),
            Cell::fromValue($examination->examined_at->toDateTimeImmutable(), $this->date),
            Cell::fromValue($respondent->ageOn($examination->examined_at)),
        ];
    }

    /**
     * The examination itself when it has no folders, otherwise each first-level folder, with the
     * photos in that folder and all of its subfolders. Unscored entries are kept with an empty score.
     *
     * @return list<array{folder: ?string, score: ?float, category: ?PhpCategory, photos: int}>
     */
    private function dataPoints(Examination $examination): array
    {
        $folders = $examination->folders;

        if ($folders->isEmpty()) {
            return [[
                'folder' => null,
                'score' => $examination->php_score === null ? null : (float) $examination->php_score,
                'category' => $examination->php_category,
                'photos' => $examination->photos->count(),
            ]];
        }

        $photosPerFolder = $examination->photos->countBy('folder_id');
        $children = $folders->groupBy('parent_id');

        return $folders->whereNull('parent_id')->sortBy([['sort_order', 'asc'], ['id', 'asc']])
            ->map(fn (ExaminationFolder $folder) => [
                'folder' => $folder->name,
                'score' => $folder->php_score === null ? null : (float) $folder->php_score,
                'category' => $folder->php_category,
                'photos' => $this->subtreePhotos($folder->id, $children, $photosPerFolder),
            ])
            ->values()
            ->all();
    }

    /**
     * @param  Collection<int|string, Collection<int, ExaminationFolder>>  $children
     * @param  Collection<int|string, int>  $photosPerFolder
     */
    private function subtreePhotos(int $folderId, Collection $children, Collection $photosPerFolder): int
    {
        return ($photosPerFolder[$folderId] ?? 0) + ($children[$folderId] ?? collect())
            ->sum(fn (ExaminationFolder $child) => $this->subtreePhotos($child->id, $children, $photosPerFolder));
    }

    /**
     * The examination's scores as text, e.g. "pre: 1,2 (Baik); post: 0,4 (Baik)".
     */
    private function scoreSummary(Examination $examination): ?string
    {
        $parts = collect($this->dataPoints($examination))
            ->filter(fn (array $point) => $point['score'] !== null)
            ->map(fn (array $point) => ($point['folder'] ? $point['folder'].': ' : '')
                .str_replace('.', ',', (string) $point['score']).' ('.$point['category']?->label().')');

        return $parts->isEmpty() ? null : $parts->implode('; ');
    }

    /**
     * @param  list<array{0: string, 1: string}>  $lines
     */
    private function writeDescription(Writer $writer, array $lines): void
    {
        $sheet = $writer->getCurrentSheet();
        $sheet->setName('Keterangan');
        $sheet->setColumnWidth(26, 1);
        $sheet->setColumnWidth(80, 2);

        foreach ($lines as [$label, $value]) {
            $writer->addRow(new Row([Cell::fromValue($label, $this->header), Cell::fromValue($value, $this->text)]));
        }

        $writer->addRow(Row::fromValues([]));
        $writer->addRow(new Row([Cell::fromValue('Data PHP', $this->header), Cell::fromValue(
            'Satu baris per data PHP Index: pemeriksaan tanpa folder dihitung sekali, pemeriksaan dengan folder dihitung per folder tingkat pertama. '
            .'Jumlah foto folder mencakup subfoldernya. PHP Index kosong berarti belum diisi.',
            $this->text,
        )]));
        $writer->addRow(new Row([Cell::fromValue('Pemeriksaan', $this->header), Cell::fromValue('Satu baris per pemeriksaan.', $this->text)]));
        $writer->addRow(new Row([Cell::fromValue('Kategori PHP Index', $this->header), Cell::fromValue(
            'Sangat Baik: 0 · Baik: 0,1–1,7 · Sedang: 1,8–3,4 · Buruk: 3,5–5',
            $this->text,
        )]));
    }
}
