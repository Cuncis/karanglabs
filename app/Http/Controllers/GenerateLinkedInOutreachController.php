<?php

namespace App\Http\Controllers;

use App\Models\ToolHistory;
use App\Services\LinkedInOutreachGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class GenerateLinkedInOutreachController extends Controller
{
    /**
     * Generate the full outreach sequence, or regenerate one section of it
     * when "section" is given.
     */
    public function __invoke(Request $request, LinkedInOutreachGenerator $generator): JsonResponse
    {
        $validated = $request->validate([
            'prospect_name' => 'nullable|string|max:255',
            'company_name' => 'nullable|string|max:255',
            'website_url' => 'nullable|string|max:2048',
            'linkedin_url' => 'nullable|string|max:2048',
            'website_content' => 'required|string|min:50|max:60000',
            'strategy' => ['required', Rule::in(array_keys(LinkedInOutreachGenerator::STRATEGIES))],
            'profile' => 'required|array',
            'profile.experience' => 'required|string|max:100',
            'profile.position' => 'required|string|max:150',
            'profile.location' => 'required|string|max:100',
            'profile.technologies' => 'required|string|max:1000',
            'profile.specialties' => 'nullable|string|max:2000',
            'profile.portfolio' => 'nullable|string|max:2048',
            'section' => ['nullable', Rule::in(LinkedInOutreachGenerator::SECTIONS)],
            'current_results' => 'required_with:section|array',
            'history_id' => 'nullable|integer',
        ], [
            'website_content.min' => 'Paste a bit more of the website content (at least 50 characters) so the messages can be personalized.',
        ]);

        $user = $request->user();
        $input = collect($validated)->except(['section', 'current_results', 'history_id'])->all();

        $user->update(['outreach_profile' => $validated['profile']]);

        if (! empty($validated['section'])) {
            return $this->regenerateSection($generator, $input, $validated, $user->id);
        }

        $result = $generator->generate($input, $user->id);

        if (! $result['ok']) {
            return response()->json(['error' => $result['error']], 502);
        }

        $history = ToolHistory::create([
            'user_id' => $user->id,
            'tool_slug' => 'linkedin-outreach',
            'inputs' => $input,
            'outputs' => $result['data'],
        ]);

        return response()->json([...$result['data'], 'history_id' => $history->id]);
    }

    /**
     * @param  array<string, mixed>  $input
     * @param  array<string, mixed>  $validated
     */
    private function regenerateSection(LinkedInOutreachGenerator $generator, array $input, array $validated, int $userId): JsonResponse
    {
        $section = $validated['section'];
        $result = $generator->regenerateSection($input, $section, $validated['current_results'], $userId);

        if (! $result['ok']) {
            return response()->json(['error' => $result['error']], 502);
        }

        if (! empty($validated['history_id'])) {
            $history = ToolHistory::where('user_id', $userId)
                ->where('tool_slug', 'linkedin-outreach')
                ->find($validated['history_id']);

            $history?->update(['outputs' => [...$history->outputs, $section => $result['data'][$section]]]);
        }

        return response()->json($result['data']);
    }
}
