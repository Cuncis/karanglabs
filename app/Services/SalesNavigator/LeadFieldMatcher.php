<?php

namespace App\Services\SalesNavigator;

use App\Models\SalesNavigatorLead;
use Illuminate\Database\Eloquent\Builder;

/**
 * Narrows a leads query by matching one text column against a typed value.
 *
 * Whole-word mode is built from portable LIKE patterns (no REGEXP, which
 * SQLite lacks), so "India" matches "Mumbai, Maharashtra, India" but not
 * "Indianapolis, Indiana, United States".
 */
class LeadFieldMatcher
{
    public const MODE_CONTAINS = 'contains';

    public const MODE_WORD = 'word';

    public const MODE_EXACT = 'exact';

    public const MODE_STARTS_WITH = 'starts_with';

    /** @var array<int, string> */
    public const FIELDS = ['name', 'title', 'company', 'location'];

    /** @var array<string, string> */
    public const MODE_LABELS = [
        self::MODE_CONTAINS => 'Contains',
        self::MODE_WORD => 'Whole word',
        self::MODE_EXACT => 'Exactly matches',
        self::MODE_STARTS_WITH => 'Starts with',
    ];

    /** Characters that may sit right before a whole word ('' means start of text). */
    private const WORD_BEFORE = ['', ' ', ',', '-', '/', '('];

    /** Characters that may sit right after a whole word ('' means end of text). */
    private const WORD_AFTER = ['', ' ', ',', '-', '/', ')', '.'];

    /**
     * @param  Builder<SalesNavigatorLead>  $query
     * @return Builder<SalesNavigatorLead>
     */
    public static function apply(Builder $query, string $field, string $mode, string $value): Builder
    {
        if (! in_array($field, self::FIELDS, true) || ! array_key_exists($mode, self::MODE_LABELS)) {
            return $query;
        }

        $escaped = self::escapeLike($value);

        return match ($mode) {
            self::MODE_CONTAINS => self::whereLike($query, $field, "%{$escaped}%"),
            self::MODE_EXACT => self::whereLike($query, $field, $escaped),
            self::MODE_STARTS_WITH => self::whereLike($query, $field, "{$escaped}%"),
            self::MODE_WORD => $query->where(function (Builder $q) use ($field, $escaped) {
                foreach (self::WORD_BEFORE as $before) {
                    foreach (self::WORD_AFTER as $after) {
                        $pattern = ($before === '' ? '' : '%'.self::escapeLike($before))
                            .$escaped
                            .($after === '' ? '' : self::escapeLike($after).'%');

                        $q->orWhereRaw("{$field} LIKE ? ESCAPE '!'", [$pattern]);
                    }
                }
            }),
        };
    }

    /**
     * @param  Builder<SalesNavigatorLead>  $query
     * @return Builder<SalesNavigatorLead>
     */
    private static function whereLike(Builder $query, string $field, string $pattern): Builder
    {
        return $query->whereRaw("{$field} LIKE ? ESCAPE '!'", [$pattern]);
    }

    /**
     * Escape LIKE wildcards with "!" rather than a backslash: a backslash is
     * itself an escape character inside MySQL string literals, so
     * ESCAPE '\' is a syntax error there (but fine on SQLite).
     */
    private static function escapeLike(string $value): string
    {
        return str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $value);
    }
}
