<?php

namespace Tests\Feature;

use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use App\Models\Location;
use App\Models\Respondent;
use App\Models\User;
use DateTimeInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Testing\TestResponse;
use OpenSpout\Reader\XLSX\Reader;
use Spatie\Activitylog\Models\Activity;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Tests\TestCase;

class ExportTest extends TestCase
{
    use RefreshDatabase;

    private User $researcher;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-12-17 10:00:00');
        $this->researcher = User::factory()->create();
        $this->actingAs($this->researcher);
    }

    private function examinationFor(array $respondent = [], array $examination = []): Examination
    {
        return Examination::factory()
            ->for(Respondent::factory()->state(['created_by' => $this->researcher->id, ...$respondent]))
            ->create($examination);
    }

    /**
     * Every sheet of the downloaded file as rows of plain values, keyed by sheet name.
     *
     * @return array<string, list<list<mixed>>>
     */
    private function sheets(TestResponse $response): array
    {
        $response->assertOk();
        $this->assertInstanceOf(BinaryFileResponse::class, $response->baseResponse);
        $path = $response->baseResponse->getFile()->getPathname();

        $reader = new Reader;
        $reader->open($path);
        $sheets = [];

        foreach ($reader->getSheetIterator() as $sheet) {
            foreach ($sheet->getRowIterator() as $row) {
                $sheets[$sheet->getName()][] = $row->toArray();
            }
        }

        $reader->close();
        unlink($path);

        return $sheets;
    }

    /**
     * The "Data PHP" rows without the header, as name, folder and score.
     *
     * @return list<array{0: string, 1: string, 2: mixed}>
     */
    private function points(TestResponse $response): array
    {
        return collect($this->sheets($response)['Data PHP'])
            ->skip(1)
            ->map(fn (array $row) => [$row[1], $row[7], $row[8]])
            ->values()
            ->all();
    }

    public function test_the_file_has_a_data_point_sheet_an_examination_sheet_and_a_description(): void
    {
        $location = Location::factory()->create(['name' => 'SLBN 2 Makassar']);
        $plain = $this->examinationFor(
            ['name' => 'Ahmad', 'gender' => 'L', 'birth_date' => '2016-05-01', 'location_id' => $location->id],
            ['examined_at' => '2026-12-10', 'php_score' => 1.2, 'notes' => 'Kontrol pertama'],
        );
        ExaminationPhoto::factory()->for($plain)->count(2)->create();

        $withFolders = $this->examinationFor(['name' => 'Budi'], ['examined_at' => '2026-12-12', 'php_score' => null]);
        $pre = ExaminationFolder::factory()->for($withFolders)->create(['name' => 'pre', 'php_score' => 2.1, 'sort_order' => 0]);
        $post = ExaminationFolder::factory()->for($withFolders)->create(['name' => 'post', 'php_score' => null, 'sort_order' => 1]);
        $nested = ExaminationFolder::factory()->childOf($pre)->create(['name' => 'gigi depan']);
        ExaminationPhoto::factory()->for($withFolders)->create(['folder_id' => $pre->id]);
        ExaminationPhoto::factory()->for($withFolders)->count(2)->create(['folder_id' => $nested->id]);
        ExaminationPhoto::factory()->for($withFolders)->create(['folder_id' => $post->id]);

        $response = $this->get('/examinations/export');
        $response->assertDownload('dokumentasi-gigi-2026-12-17.xlsx');
        $sheets = $this->sheets($response);

        $this->assertSame(['Data PHP', 'Pemeriksaan', 'Keterangan'], array_keys($sheets));

        [$header, $ahmad, $budiPre, $budiPost] = $sheets['Data PHP'];
        $this->assertCount(4, $sheets['Data PHP'], 'One row per examination without folders or first-level folder.');
        $this->assertSame(['Kode', 'Nama', 'Jenis kelamin', 'Tanggal lahir', 'Lokasi', 'Tanggal pemeriksaan', 'Usia (tahun)', 'Folder', 'PHP Index', 'Kategori', 'Jumlah foto', 'Catatan pemeriksaan'], $header);

        $this->assertSame([$plain->respondent->code, 'Ahmad', 'Laki-laki'], array_slice($ahmad, 0, 3));
        $this->assertInstanceOf(DateTimeInterface::class, $ahmad[5], 'Dates are real Excel dates.');
        $this->assertSame('2026-12-10', $ahmad[5]->format('Y-m-d'));
        $this->assertSame(['SLBN 2 Makassar', 10, '-', 1.2, 'Baik', 2, 'Kontrol pertama'], [$ahmad[4], ...array_slice($ahmad, 6)]);

        $this->assertSame(['pre', 2.1, 'Sedang', 3], array_slice($budiPre, 7, 4), 'Folder photos include subfolders.');
        $this->assertSame(['post', '', '', 1], array_slice($budiPost, 7, 4), 'Unscored data points are kept with an empty score.');

        $this->assertCount(3, $sheets['Pemeriksaan']);
        $this->assertSame([3, 4, 'pre: 2,1 (Sedang)'], array_slice($sheets['Pemeriksaan'][2], 7, 3));

        $description = collect($sheets['Keterangan'])->mapWithKeys(fn (array $row) => [$row[0] ?? '' => $row[1] ?? '']);
        $this->assertSame('2', $description['Jumlah pemeriksaan']);
        $this->assertSame('Tidak ada (semua data)', $description['Filter']);
    }

    public function test_it_exports_the_same_examinations_as_the_filtered_list(): void
    {
        $slb = Location::factory()->create(['name' => 'SLBN 2 Makassar']);
        $this->examinationFor(['name' => 'Ahmad', 'location_id' => $slb->id], ['examined_at' => '2026-12-10', 'php_score' => 2.1]);
        $this->examinationFor(['name' => 'Asri', 'location_id' => $slb->id], ['examined_at' => '2026-11-01', 'php_score' => 0.5]);
        $this->examinationFor(['name' => 'Budi'], ['examined_at' => '2026-12-12', 'php_score' => 2.5]);

        $response = $this->get("/examinations/export?search=a&location={$slb->id}&from=2026-12-01&category=sedang");
        $sheets = $this->sheets($response);

        $this->assertSame(['Ahmad'], collect($sheets['Data PHP'])->skip(1)->pluck(1)->all());
        $description = collect($sheets['Keterangan'])->mapWithKeys(fn (array $row) => [$row[0] ?? '' => $row[1] ?? '']);
        $this->assertSame('SLBN 2 Makassar', $description['Lokasi']);
        $this->assertStringStartsWith('Sedang (', $description['Kategori']);
        $this->assertSame('01/12/2026', $description['Dari tanggal']);
    }

    public function test_it_exports_only_the_ticked_examinations_the_user_may_see(): void
    {
        $ahmad = $this->examinationFor(['name' => 'Ahmad'], ['examined_at' => '2026-12-10']);
        $budi = $this->examinationFor(['name' => 'Budi'], ['examined_at' => '2026-12-11']);
        $this->examinationFor(['name' => 'Citra']);
        $someoneElses = Examination::factory()->for(Respondent::factory()->state(['name' => 'Dewi']))->create();

        $query = http_build_query(['ids' => [$budi->id, $ahmad->id, $someoneElses->id]]);

        $this->assertSame(['Ahmad', 'Budi'], array_column($this->points($this->get("/examinations/export?{$query}")), 0));
    }

    public function test_researchers_only_export_their_own_data_and_admins_see_who_recorded_it(): void
    {
        $this->examinationFor(['name' => 'Ahmad']);
        $colleague = User::factory()->create(['name' => 'Peneliti Lain']);
        Examination::factory()
            ->for(Respondent::factory()->state(['name' => 'Dewi', 'created_by' => $colleague->id]))
            ->create(['created_by' => $colleague->id]);

        $mine = $this->sheets($this->get('/examinations/export'));
        $this->assertSame(['Ahmad'], collect($mine['Data PHP'])->skip(1)->pluck(1)->all());
        $this->assertNotContains('Dicatat oleh', $mine['Data PHP'][0]);

        $this->actingAs(User::factory()->admin()->create());
        $all = $this->sheets($this->get("/examinations/export?researcher={$colleague->id}"));
        $this->assertSame('Dicatat oleh', last($all['Data PHP'][0]));
        $this->assertSame(['Dewi', 'Peneliti Lain'], [$all['Data PHP'][1][1], last($all['Data PHP'][1])]);
    }

    public function test_exports_are_recorded_in_the_activity_log(): void
    {
        $this->examinationFor();

        $this->sheets($this->get('/examinations/export?category=baik'));

        $activity = Activity::where('log_name', 'export')->sole();
        $this->assertTrue($activity->causer->is($this->researcher));
        $this->assertSame(['category' => 'baik'], $activity->properties['filters']);
    }

    public function test_guests_cannot_export(): void
    {
        auth()->logout();

        $this->get('/examinations/export')->assertRedirect('/login');
    }
}
