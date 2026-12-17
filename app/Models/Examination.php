<?php

namespace App\Models;

use App\Enums\PhpCategory;
use App\Models\Concerns\RecordsActivity;
use Database\Factories\ExaminationFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Collection;

class Examination extends Model
{
    /** @use HasFactory<ExaminationFactory> */
    use HasFactory, RecordsActivity, SoftDeletes;

    protected $fillable = [
        'respondent_id',
        'examined_at',
        'php_score',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'examined_at' => 'date',
            'php_score' => 'decimal:2',
            'php_category' => PhpCategory::class,
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (Examination $examination) {
            $examination->php_category = PhpCategory::fromScore($examination->php_score);
        });
    }

    /**
     * Examinations the user may see: those of respondents visible to them.
     *
     * @param  Builder<Examination>  $query
     */
    public function scopeVisibleTo(Builder $query, User $user): void
    {
        if (! $user->isAdmin()) {
            $query->whereHas('respondent', fn (Builder $respondents) => $respondents->visibleTo($user));
        }
    }

    /** Respondent's age on the examination date; never entered by hand. */
    public function respondentAge(): int
    {
        return $this->respondent->ageOn($this->examined_at);
    }

    /**
     * PHP Index data points used for analysis: one per first-level folder when the
     * examination has folders, otherwise the examination's own score. Empty scores are skipped.
     *
     * @return Collection<int, float>
     */
    public function phpScores(): Collection
    {
        $topFolders = $this->topFolders()->get();

        $scores = $topFolders->isNotEmpty()
            ? $topFolders->pluck('php_score')
            : collect([$this->php_score]);

        return $scores->filter(fn ($score) => $score !== null)
            ->map(fn ($score) => (float) $score)
            ->values();
    }

    /** @return BelongsTo<Respondent, $this> */
    public function respondent(): BelongsTo
    {
        return $this->belongsTo(Respondent::class);
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** @return HasMany<ExaminationFolder, $this> */
    public function folders(): HasMany
    {
        return $this->hasMany(ExaminationFolder::class);
    }

    /** @return HasMany<ExaminationFolder, $this> */
    public function topFolders(): HasMany
    {
        return $this->folders()->whereNull('parent_id')->orderBy('sort_order');
    }

    /** @return HasMany<ExaminationPhoto, $this> */
    public function photos(): HasMany
    {
        return $this->hasMany(ExaminationPhoto::class);
    }

    /** Photos placed directly on the examination, outside any folder. */
    public function rootPhotos(): HasMany
    {
        return $this->photos()->whereNull('folder_id')->orderBy('sort_order');
    }
}
