<?php

namespace App\Models;

use App\Enums\Gender;
use App\Models\Concerns\RecordsActivity;
use Database\Factories\RespondentFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

class Respondent extends Model
{
    /** @use HasFactory<RespondentFactory> */
    use HasFactory, RecordsActivity, SoftDeletes;

    protected $fillable = [
        'name',
        'gender',
        'birth_date',
        'location_id',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'gender' => Gender::class,
            'birth_date' => 'date',
        ];
    }

    protected static function booted(): void
    {
        // One sequence across all locations, derived from the id so a code is never reused.
        static::created(function (Respondent $respondent) {
            $respondent->code = self::formatCode($respondent->id);
            $respondent->saveQuietly();
        });
    }

    public static function formatCode(int $id): string
    {
        return 'R-'.str_pad((string) $id, 3, '0', STR_PAD_LEFT);
    }

    /** Age in whole years on the given date (today by default). */
    public function ageOn(Carbon|string|null $date = null): int
    {
        $date = $date ? Carbon::parse($date) : Carbon::today();

        return (int) $this->birth_date->diffInYears($date);
    }

    /**
     * Respondents the user may see: all of them for an admin, otherwise only their own.
     *
     * @param  Builder<Respondent>  $query
     */
    public function scopeVisibleTo(Builder $query, User $user): void
    {
        if (! $user->isAdmin()) {
            $query->where('created_by', $user->id);
        }
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** @return BelongsTo<Location, $this> */
    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    /** @return HasMany<Examination, $this> */
    public function examinations(): HasMany
    {
        return $this->hasMany(Examination::class);
    }
}
