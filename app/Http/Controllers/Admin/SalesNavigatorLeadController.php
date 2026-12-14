<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SalesNavigatorLead;
use App\Services\SalesNavigator\LeadFieldMatcher;
use App\Services\SalesNavigator\LeadHeadquartersFilter;
use App\Services\SalesNavigator\LinkedInSalesNavigatorParser;
use App\Services\SalesNavigator\SalesNavigatorLeadImporter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SalesNavigatorLeadController extends Controller
{
    private const PER_PAGE_OPTIONS = [10, 25, 50];

    private const DEFAULT_PER_PAGE = 25;

    /**
     * List every tracked LinkedIn Sales Navigator lead, paginated.
     */
    public function index(Request $request): Response
    {
        $perPage = (int) $request->query('per_page', self::DEFAULT_PER_PAGE);
        if (! in_array($perPage, self::PER_PAGE_OPTIONS, true)) {
            $perPage = self::DEFAULT_PER_PAGE;
        }

        $filters = $this->resolveFilters($request);

        $leads = $this->filteredLeads($filters)
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        // Stats always reflect every lead, not just the current filter/page.
        return Inertia::render('Admin/SalesNavigatorLeads', [
            'leads' => $leads,
            'filters' => $filters + ['per_page' => $perPage],
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'headquartersOptions' => LeadHeadquartersFilter::LABELS,
            'matchFieldOptions' => LeadFieldMatcher::FIELDS,
            'matchModeOptions' => LeadFieldMatcher::MODE_LABELS,
            'stats' => [
                'total' => SalesNavigatorLead::count(),
                'not_contacted' => SalesNavigatorLead::where('status', SalesNavigatorLead::STATUS_NOT_CONTACTED)->count(),
                'in_progress' => SalesNavigatorLead::where('status', SalesNavigatorLead::STATUS_CONNECTED_NO_RESPONSE)->count(),
                'replied' => SalesNavigatorLead::where('status', SalesNavigatorLead::STATUS_REPLIED)->count(),
            ],
        ]);
    }

    /**
     * Parse pasted Sales Navigator search-result HTML and import new leads.
     */
    public function import(Request $request, LinkedInSalesNavigatorParser $parser, SalesNavigatorLeadImporter $importer): RedirectResponse
    {
        $validated = $request->validate(['html' => ['required', 'string']]);

        $parsed = $parser->parse($validated['html']);

        if (empty($parsed['leads'])) {
            return back()->with('error', 'No leads were found in that paste. Make sure you copied the full search results page.');
        }

        $result = $importer->import($parsed['leads'], $request->user()->id);
        $duplicateCount = count($result['duplicates']);

        $message = "Added {$result['imported']} new lead".($result['imported'] === 1 ? '' : 's').'.';
        if ($duplicateCount > 0) {
            $message .= " {$duplicateCount} already tracked (skipped, not overwritten), see the list below.";
        }
        if (! empty($parsed['errors'])) {
            $message .= ' '.count($parsed['errors']).' entr'.(count($parsed['errors']) === 1 ? 'y' : 'ies').' could not be read.';
        }

        return back()
            ->with('success', $message)
            ->with('duplicateLeads', $result['duplicates']);
    }

    /**
     * Update a lead's outreach status and/or notes.
     */
    public function update(Request $request, SalesNavigatorLead $salesNavigatorLead): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', Rule::in(SalesNavigatorLead::STATUSES)],
            'notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ]);

        if (array_key_exists('status', $validated) && $validated['status'] !== $salesNavigatorLead->status) {
            $validated['last_contacted_at'] = now();
        }

        $salesNavigatorLead->update($validated);

        return back()->with('success', 'Lead updated.');
    }

    /**
     * Remove a lead from the tracker.
     */
    public function destroy(SalesNavigatorLead $salesNavigatorLead): RedirectResponse
    {
        $salesNavigatorLead->delete();

        return back()->with('success', 'Lead removed.');
    }

    /**
     * Update the outreach status of several leads at once: either the ticked
     * rows, or every lead matching the current filters.
     */
    public function bulkUpdate(Request $request): RedirectResponse
    {
        $request->validate(['new_status' => ['required', Rule::in(SalesNavigatorLead::STATUSES)]]);

        $query = $this->bulkTargets($request);
        if ($query === null) {
            return back()->with('error', $this->bulkRefusalMessage($request));
        }

        $newStatus = $request->input('new_status');

        $count = $query->where('status', '!=', $newStatus)->update([
            'status' => $newStatus,
            'last_contacted_at' => now(),
        ]);

        return back()->with('success', "Updated {$count} lead".($count === 1 ? '' : 's').'.');
    }

    /**
     * Remove several leads at once: either the ticked rows, or every lead
     * matching the current filters.
     */
    public function bulkDestroy(Request $request): RedirectResponse
    {
        $query = $this->bulkTargets($request);
        if ($query === null) {
            return back()->with('error', $this->bulkRefusalMessage($request));
        }

        $count = $query->delete();

        return back()->with('success', "Removed {$count} lead".($count === 1 ? '' : 's').'.');
    }

    /**
     * Resolve the leads a bulk action applies to, or null when the request is
     * unsafe: nothing selected and no filter (that would hit every lead), or
     * the list changed since the admin looked at it.
     *
     * @return Builder<SalesNavigatorLead>|null
     */
    private function bulkTargets(Request $request): ?Builder
    {
        $request->validate([
            'ids' => ['sometimes', 'array'],
            'ids.*' => ['integer'],
            'expected_total' => ['sometimes', 'nullable', 'integer'],
        ]);

        $filters = $this->resolveFilters($request);
        $ids = array_map('intval', (array) $request->input('ids', []));
        $query = $this->filteredLeads($filters);

        if ($ids !== []) {
            return $query->whereIn('id', $ids);
        }

        $hasFilter = collect($filters)->filter()->isNotEmpty();
        $expected = $request->input('expected_total');

        if (! $hasFilter || $expected === null || (int) $expected !== (clone $query)->count()) {
            return null;
        }

        return $query;
    }

    private function bulkRefusalMessage(Request $request): string
    {
        if (! collect($this->resolveFilters($request))->filter()->isNotEmpty() && ! $request->filled('ids')) {
            return 'Pick some leads or set a filter first. Nothing was changed.';
        }

        return 'The list changed since you last looked at it. Review the matches and try again. Nothing was changed.';
    }

    /**
     * Normalise the list filters from the query string or request body.
     *
     * @return array{status: ?string, search: ?string, headquarters: ?string, match_field: ?string, match_mode: ?string, match_value: ?string}
     */
    private function resolveFilters(Request $request): array
    {
        $status = $request->input('status');
        $search = trim((string) $request->input('search', ''));
        $headquarters = $request->input('headquarters');
        $matchValue = trim((string) $request->input('match_value', ''));
        $matchField = $request->input('match_field');
        $matchMode = $request->input('match_mode');

        $hasMatch = $matchValue !== '' && in_array($matchField, LeadFieldMatcher::FIELDS, true);

        return [
            'status' => in_array($status, SalesNavigatorLead::STATUSES, true) ? $status : null,
            'search' => $search === '' ? null : $search,
            'headquarters' => in_array($headquarters, LeadHeadquartersFilter::BUCKETS, true) ? $headquarters : null,
            'match_field' => $hasMatch ? $matchField : null,
            'match_mode' => $hasMatch ? (array_key_exists($matchMode, LeadFieldMatcher::MODE_LABELS) ? $matchMode : LeadFieldMatcher::MODE_CONTAINS) : null,
            'match_value' => $hasMatch ? $matchValue : null,
        ];
    }

    /**
     * Build the leads query for a set of normalised filters. Shared by the
     * list and the bulk actions so a bulk action always hits exactly the rows
     * the admin was looking at.
     *
     * @param  array{status: ?string, search: ?string, headquarters: ?string, match_field: ?string, match_mode: ?string, match_value: ?string}  $filters
     * @return Builder<SalesNavigatorLead>
     */
    private function filteredLeads(array $filters): Builder
    {
        return SalesNavigatorLead::query()
            ->when($filters['status'], fn ($query, $status) => $query->where('status', $status))
            ->when($filters['search'], fn ($query, $search) => $query->where(
                fn ($query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('title', 'like', "%{$search}%")
            ))
            ->when($filters['headquarters'], fn ($query, $bucket) => LeadHeadquartersFilter::apply($query, $bucket))
            ->when($filters['match_value'], fn ($query, $value) => LeadFieldMatcher::apply(
                $query,
                $filters['match_field'],
                $filters['match_mode'],
                $value,
            ));
    }
}
