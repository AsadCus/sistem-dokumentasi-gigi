<?php

namespace App\Models;

use App\Enums\PhpCategory;
use App\Models\Concerns\RecordsActivity;
use Database\Factories\ExaminationFolderFactory;
use DomainException;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class ExaminationFolder extends Model
{
    /** @use HasFactory<ExaminationFolderFactory> */
    use HasFactory, RecordsActivity;

    public const MAX_DEPTH = 3;

    public const SUGGESTED_NAMES = ['pre', 'post'];

    protected $fillable = [
        'examination_id',
        'parent_id',
        'name',
        'php_score',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'depth' => 'integer',
            'php_score' => 'decimal:2',
            'php_category' => PhpCategory::class,
        ];
    }

    protected static function booted(): void
    {
        // "saving" runs before "creating", so depth must be settled here, before the PHP Index rule.
        static::saving(function (ExaminationFolder $folder) {
            if (! $folder->exists || $folder->isDirty('parent_id')) {
                if ($folder->parent_id) {
                    $parent = self::findOrFail($folder->parent_id);
                    $folder->examination_id = $parent->examination_id;
                    $folder->depth = $parent->depth + 1;
                } else {
                    $folder->depth = 1;
                }
            }

            if ($folder->depth > self::MAX_DEPTH) {
                throw new DomainException('Folder hanya bisa bertingkat sampai '.self::MAX_DEPTH.' level.');
            }

            // Only first-level folders carry a PHP Index.
            if ($folder->depth !== 1) {
                $folder->php_score = null;
            }

            $folder->php_category = PhpCategory::fromScore($folder->php_score);
        });
    }

    /**
     * Delete this folder and move its contents (subfolders and photos) up one level.
     * Subfolders that become first-level start without a PHP Index.
     */
    public function deleteKeepingContents(): void
    {
        DB::transaction(function () {
            $this->photos()->update(['folder_id' => $this->parent_id]);

            foreach ($this->children()->get() as $child) {
                $child->parent_id = $this->parent_id;
                $child->save();
                $child->syncDescendantDepths();
            }

            $this->delete();
        });
    }

    /** Recalculate the depth of every descendant from this folder's own depth. */
    protected function syncDescendantDepths(): void
    {
        foreach ($this->children()->get() as $child) {
            $child->depth = $this->depth + 1;
            $child->save();
            $child->syncDescendantDepths();
        }
    }

    /** @return BelongsTo<Examination, $this> */
    public function examination(): BelongsTo
    {
        return $this->belongsTo(Examination::class);
    }

    /** @return BelongsTo<ExaminationFolder, $this> */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    /** @return HasMany<ExaminationFolder, $this> */
    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id')->orderBy('sort_order');
    }

    /** @return HasMany<ExaminationPhoto, $this> */
    public function photos(): HasMany
    {
        return $this->hasMany(ExaminationPhoto::class, 'folder_id')->orderBy('sort_order');
    }
}
