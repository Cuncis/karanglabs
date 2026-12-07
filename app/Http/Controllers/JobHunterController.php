<?php

namespace App\Http\Controllers;

use App\Models\JobHunterState;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class JobHunterController extends Controller
{
    /**
     * Show the Job Hunter tool with the user's saved state, if any.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $state = JobHunterState::where('user_id', $user->id)->first();

        return Inertia::render('JobHunter', [
            'savedState' => $state?->only(['profile', 'jobs', 'search', 'shield']),
            'account' => ['name' => $user->name, 'email' => $user->email],
        ]);
    }

    /**
     * Save the whole tool state. The page autosaves after each change.
     */
    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'profile' => 'required|array',
            'profile.basic' => 'required|array',
            'profile.basic.*' => 'nullable|string|max:500',
            'profile.summary' => 'nullable|string|max:5000',
            'profile.skills' => 'present|array|max:300',
            'profile.skills.*' => 'string|max:100',
            'profile.work' => 'present|array|max:50',
            'profile.work.*.id' => 'required|string|max:50',
            'profile.work.*.role' => 'nullable|string|max:255',
            'profile.work.*.company' => 'nullable|string|max:255',
            'profile.work.*.start' => 'nullable|string|max:50',
            'profile.work.*.end' => 'nullable|string|max:50',
            'profile.work.*.bullets' => 'nullable|string|max:5000',
            'profile.education' => 'present|array|max:30',
            'profile.education.*.id' => 'required|string|max:50',
            'profile.education.*.school' => 'nullable|string|max:255',
            'profile.education.*.degree' => 'nullable|string|max:255',
            'profile.education.*.start' => 'nullable|string|max:50',
            'profile.education.*.end' => 'nullable|string|max:50',
            'profile.ats' => 'required|array',
            'profile.ats.*' => 'nullable|string|max:5000',
            'profile.custom' => 'present|array|max:100',
            'profile.custom.*.id' => 'required|string|max:50',
            'profile.custom.*.label' => 'nullable|string|max:255',
            'profile.custom.*.value' => 'nullable|string|max:5000',
            'profile.custom.*.inAll' => 'boolean',
            'jobs' => 'present|array|max:500',
            'jobs.*.id' => 'required|string|max:50',
            'jobs.*.title' => 'nullable|string|max:255',
            'jobs.*.company' => 'nullable|string|max:255',
            'jobs.*.url' => 'nullable|string|max:2048',
            'jobs.*.desc' => 'nullable|string|max:30000',
            'jobs.*.status' => 'required|in:To Apply,Applied,Interview',
            'search' => 'required|array',
            'search.role' => 'nullable|string|max:255',
            'search.location' => 'nullable|string|max:255',
            'search.remote' => 'boolean',
            'search.level' => 'nullable|string|max:20',
            'search.sources' => 'present|array|max:20',
            'search.sources.*' => 'string|max:30',
            'search.extra' => 'nullable|string|max:500',
            'search.recency' => 'nullable|string|max:10',
            'search.indo' => 'boolean',
            'search.roleId' => 'nullable|string|max:255',
            'shield' => 'required|array',
            'shield.on' => 'boolean',
            'shield.domains' => 'present|array|max:100',
            'shield.domains.*.label' => 'required|string|max:255',
            'shield.domains.*.domain' => 'required|string|max:255',
        ]);

        JobHunterState::updateOrCreate(['user_id' => $request->user()->id], $validated);

        return response()->json(['message' => 'Saved.']);
    }
}
