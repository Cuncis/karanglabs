<?php

namespace App\Models;

use Database\Factories\JobHunterStateFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One row per user holding everything the Job Hunter tool keeps: the
 * applicant profile and saved answers, saved jobs, search settings and the
 * Anti-Scam Shield's hidden domains.
 */
class JobHunterState extends Model
{
    /** @use HasFactory<JobHunterStateFactory> */
    use HasFactory;

    protected $fillable = [
        'user_id',
        'profile',
        'jobs',
        'search',
        'shield',
    ];

    protected function casts(): array
    {
        return [
            'profile' => 'array',
            'jobs' => 'array',
            'search' => 'array',
            'shield' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
