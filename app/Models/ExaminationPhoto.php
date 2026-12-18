<?php

namespace App\Models;

use App\Models\Concerns\RecordsActivity;
use Database\Factories\ExaminationPhotoFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExaminationPhoto extends Model
{
    /** @use HasFactory<ExaminationPhotoFactory> */
    use HasFactory, RecordsActivity;

    protected $fillable = [
        'examination_id',
        'folder_id',
        'path',
        'thumb_path',
        'original_name',
        'mime',
        'size',
        'width',
        'height',
        'notes',
        'annotations',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'annotations' => 'array',
        ];
    }

    protected static function booted(): void
    {
        // A photo in a folder always belongs to that folder's examination.
        static::saving(function (ExaminationPhoto $photo) {
            if ($photo->folder_id && $photo->isDirty('folder_id')) {
                $photo->examination_id = ExaminationFolder::findOrFail($photo->folder_id)->examination_id;
            }
        });
    }

    /** @return BelongsTo<Examination, $this> */
    public function examination(): BelongsTo
    {
        return $this->belongsTo(Examination::class);
    }

    /** @return BelongsTo<ExaminationFolder, $this> */
    public function folder(): BelongsTo
    {
        return $this->belongsTo(ExaminationFolder::class, 'folder_id');
    }
}
