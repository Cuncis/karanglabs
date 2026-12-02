<?php

namespace App\Services;

/**
 * Builds personalized LinkedIn outreach (prospect analysis, an initial
 * message, three follow-ups and alternative opening lines) from text a user
 * copied off a prospect's website. Can also rewrite a single message while
 * keeping the rest of the sequence as context, so it doesn't repeat itself.
 */
class LinkedInOutreachGenerator
{
    public const SECTIONS = ['initial_message', 'follow_up_1', 'follow_up_2', 'follow_up_3', 'opening_lines'];

    public const STRATEGIES = [
        'let_ai_decide' => 'Let AI Decide',
        'free_homepage_redesign' => 'Free Homepage Redesign',
        'development_partnership' => 'Development Partnership',
        'website_improvement' => 'Website Improvement',
        'ai_automation' => 'AI & Automation',
    ];

    /**
     * @var array{experience: string, position: string, location: string, technologies: string, specialties: string, portfolio: string}
     */
    public const DEFAULT_PROFILE = [
        'experience' => '7+ years',
        'position' => 'Full-Stack Web Developer',
        'location' => 'Indonesia',
        'technologies' => 'Laravel, PHP, WordPress, React, Next.js, Node.js, TypeScript, Vue.js, Python',
        'specialties' => 'SaaS applications, custom business applications, REST APIs, payment integrations, database systems, and AI-assisted development',
        'portfolio' => 'https://karangreksa.site',
    ];

    /**
     * With "Let AI Decide", the initial message always closes with a no-pressure
     * offer of free sample work related to the prospect's website, whatever
     * strategy the AI picks.
     */
    public const FREE_SAMPLE_CLOSING_RULE = 'REQUIRED CLOSING FOR "initial_message": Whatever strategy you choose, end the initial message with a short, casual offer to do a small piece of free sample work first, so they can see what I can do. Pick the sample that fits this prospect best based on their website content, for example: a homepage redesign concept, a landing page for one of their services, a small feature or prototype, a quick integration or automation idea, or a fix for something their site could do better. Mention one specific idea, or say something like "a homepage concept or something else on the site". Make clear it is free, no strings attached, no cost, and no pressure. Reword it naturally each time, for example: "If you\'d like to see what I can do first, I\'m happy to put something together for free, like a new homepage concept or a small feature for the site. No cost, no pressure." Never criticize their current site when suggesting it. If the chosen strategy is free_homepage_redesign, offer it only once. The initial message may run up to 140 words to fit this.';

    private const PROMPT_PATH = 'linkedin-outreach/generate.v1.txt';

    private const REQUIRED_KEYS = ['analysis', 'strategy', 'initial_message', 'follow_up_1', 'follow_up_2', 'follow_up_3', 'opening_lines'];

    public function __construct(public AnthropicClient $client) {}

    /**
     * Generate the full analysis and message sequence.
     *
     * @param  array{prospect_name?: ?string, company_name?: ?string, website_url?: ?string, linkedin_url?: ?string, website_content: string, strategy: string, profile: array<string, string>}  $input
     * @return array{ok: bool, data: ?array<string, mixed>, error: ?string}
     */
    public function generate(array $input, ?int $userId = null): array
    {
        $userPrompt = $this->buildContext($input)
            ."\n\nAnalyze this prospect and write the full outreach sequence. Return the JSON object described in your instructions.";

        return $this->request($userPrompt, self::REQUIRED_KEYS, $userId, 'linkedin-outreach');
    }

    /**
     * Rewrite one section, keeping the rest of the current results as context.
     *
     * @param  array{prospect_name?: ?string, company_name?: ?string, website_url?: ?string, linkedin_url?: ?string, website_content: string, strategy: string, profile: array<string, string>}  $input
     * @param  array<string, mixed>  $currentResults
     * @return array{ok: bool, data: ?array<string, mixed>, error: ?string}
     */
    public function regenerateSection(array $input, string $section, array $currentResults, ?int $userId = null): array
    {
        $shape = $section === 'opening_lines'
            ? '{"opening_lines": ["...", "...", "..."]}'
            : '{"'.$section.'": "..."}';

        $userPrompt = $this->buildContext($input)
            ."\n\n=== CURRENT RESULTS (for context) ===\n"
            .json_encode($currentResults, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)
            ."\n\nRewrite ONLY \"{$section}\". Follow every rule for that message in your instructions. "
            .'Write a clearly different version from the current one: a different detail, angle, or opening. '
            .'Keep it consistent with the analysis and strategy above, and do not repeat what the other messages already say. '
            ."Ignore the full output shape for this request and return ONLY this JSON object: {$shape}";

        return $this->request($userPrompt, [$section], $userId, 'linkedin-outreach:'.$section);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function buildContext(array $input): string
    {
        $profile = array_merge(self::DEFAULT_PROFILE, array_filter($input['profile'] ?? []));
        $strategyKey = $input['strategy'] ?? 'let_ai_decide';

        $prospectLines = collect([
            'Prospect name' => $input['prospect_name'] ?? null,
            'Company name' => $input['company_name'] ?? null,
            'Website URL' => $input['website_url'] ?? null,
            'LinkedIn profile URL' => $input['linkedin_url'] ?? null,
        ])->filter()->map(fn (string $value, string $label) => "{$label}: {$value}")->implode("\n");

        return "=== MY PROFILE ===\n"
            ."Experience: {$profile['experience']}\n"
            ."Position: {$profile['position']}\n"
            ."Location: {$profile['location']}\n"
            ."Technologies: {$profile['technologies']}\n"
            ."Experience with: {$profile['specialties']}\n"
            ."Portfolio: {$profile['portfolio']}\n\n"
            ."=== OUTREACH STRATEGY ===\n"
            .$strategyKey.' ('.(self::STRATEGIES[$strategyKey] ?? 'Let AI Decide').")\n"
            .($strategyKey === 'let_ai_decide' ? self::FREE_SAMPLE_CLOSING_RULE."\n" : '')
            ."\n"
            ."=== PROSPECT DETAILS ===\n"
            .($prospectLines !== '' ? $prospectLines : 'None provided.')."\n\n"
            ."=== WEBSITE CONTENT (copied from the prospect's site) ===\n"
            .$input['website_content'];
    }

    /**
     * Send the prompt, retrying once when the reply isn't usable JSON.
     *
     * @param  list<string>  $requiredKeys
     * @return array{ok: bool, data: ?array<string, mixed>, error: ?string}
     */
    private function request(string $userPrompt, array $requiredKeys, ?int $userId, string $step): array
    {
        $systemPrompt = PromptLoader::load(self::PROMPT_PATH);

        for ($attempt = 1; $attempt <= 2; $attempt++) {
            $response = $this->client->send($systemPrompt, $userPrompt, maxTokens: 4096, userId: $userId, step: $step);

            if (! $response['ok']) {
                return ['ok' => false, 'data' => null, 'error' => $response['error']];
            }

            $json = AiJsonParser::parse($response['text']);

            if ($json !== null && collect($requiredKeys)->every(fn (string $key) => array_key_exists($key, $json))) {
                return ['ok' => true, 'data' => $this->removeDashes(array_intersect_key($json, array_flip($requiredKeys))), 'error' => null];
            }
        }

        return ['ok' => false, 'data' => null, 'error' => 'The AI returned an unexpected response. Please try again.'];
    }

    /**
     * Swap em and en dashes for plain punctuation, since they read as AI-written.
     */
    private function removeDashes(mixed $value): mixed
    {
        if (is_array($value)) {
            return array_map(fn (mixed $item) => $this->removeDashes($item), $value);
        }

        if (! is_string($value)) {
            return $value;
        }

        return preg_replace(['/\s*\x{2014}\s*/u', '/\x{2013}/u'], [', ', '-'], $value);
    }
}
