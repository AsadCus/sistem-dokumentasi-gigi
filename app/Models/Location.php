<?php

namespace App\Models;

use App\Models\Concerns\RecordsActivity;
use Database\Factories\LocationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Location extends Model
{
    /** @use HasFactory<LocationFactory> */
    use HasFactory, RecordsActivity;

    protected $fillable = [
        'name',
        'address',
    ];

    /** @return HasMany<Respondent, $this> */
    public function respondents(): HasMany
    {
        return $this->hasMany(Respondent::class);
    }
}
