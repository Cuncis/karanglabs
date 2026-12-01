<?php

namespace Tests\Feature;

use App\Models\Subscription;
use App\Models\ToolHistory;
use App\Models\User;
use App\Services\LinkedInOutreachGenerator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class LinkedInOutreachTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, mixed>
     */
    private function fullOutputs(): array
    {
        return [
            'analysis' => [
                'company_overview' => 'FinLink builds AI bookkeeping tools for small accounting firms.',
                'observed_facts' => ['Serves small accounting firms', 'Offers bank feed automation'],
                'interesting' => 'They focus on firms with under 20 staff.',
                'opportunities' => ['They might need extra help building new integrations.'],
                'why_relevant' => 'You have built payment and API integrations.',
                'insufficient_content' => false,
                'missing_information' => [],
            ],
            'strategy' => [
                'key' => 'development_partnership',
                'label' => 'Development Partnership',
                'reason' => 'They ship lots of integrations.',
                'conversation_angle' => 'Their new bank feed feature.',
            ],
            'initial_message' => "Hey Tristan, I was reading about FinLink \u{2014} the bank feed automation looks really useful.",
            'follow_up_1' => 'Follow-up one.',
            'follow_up_2' => 'Follow-up two.',
            'follow_up_3' => 'Follow-up three.',
            'opening_lines' => ['Line one.', 'Line two.', 'Line three.'],
        ];
    }

    /**
     * @param  array<string, mixed>  $outputs
     */
    private function fakeAnthropic(array $outputs): void
    {
        Http::fake([
            'api.anthropic.com/*' => Http::response([
                'content' => [['text' => json_encode($outputs)]],
                'usage' => ['input_tokens' => 100, 'output_tokens' => 50],
            ]),
        ]);
    }

    private function subscribedUser(): User
    {
        $user = User::factory()->create();
        Subscription::factory()->active()->create(['user_id' => $user->id]);

        return $user;
    }

    /**
     * @return array<string, mixed>
     */
    private function validPayload(array $overrides = []): array
    {
        return array_merge([
            'prospect_name' => 'Tristan',
            'company_name' => 'FinLink',
            'website_url' => 'finlink.io',
            'linkedin_url' => '',
            'website_content' => 'FinLink helps small accounting firms automate bank feeds and bookkeeping with AI. Built for firms under 20 staff.',
            'strategy' => 'let_ai_decide',
            'profile' => LinkedInOutreachGenerator::DEFAULT_PROFILE,
        ], $overrides);
    }

    public function test_page_renders_with_default_profile_and_strategies(): void
    {
        $user = $this->subscribedUser();

        $this->actingAs($user)->get(route('linkedin-outreach'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('LinkedInOutreach')
                ->where('defaultProfile.portfolio', 'https://karangreksa.site')
                ->where('defaultProfile.experience', '7+ years')
                ->where('savedProfile', null)
                ->where('strategies.let_ai_decide', 'Let AI Decide')
                ->has('history', 0)
            );
    }

    public function test_unsubscribed_user_cannot_access_page_or_generate(): void
    {
        $user = User::factory()->create();
        Http::fake();

        $this->actingAs($user)->get(route('linkedin-outreach'))->assertRedirect(route('aitools.landing'));
        $this->actingAs($user)->post(route('linkedin-outreach.generate'), $this->validPayload())->assertRedirect(route('aitools.landing'));

        Http::assertNothingSent();
    }

    public function test_generates_outreach_saves_history_and_profile(): void
    {
        $user = $this->subscribedUser();
        $this->fakeAnthropic($this->fullOutputs());

        $customProfile = [...LinkedInOutreachGenerator::DEFAULT_PROFILE, 'experience' => '8 years'];

        $response = $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload(['profile' => $customProfile]));

        $response->assertOk()
            ->assertJsonPath('strategy.key', 'development_partnership')
            ->assertJsonPath('initial_message', 'Hey Tristan, I was reading about FinLink, the bank feed automation looks really useful.')
            ->assertJsonCount(3, 'opening_lines')
            ->assertJsonStructure(['history_id']);

        $history = ToolHistory::findOrFail($response->json('history_id'));
        $this->assertSame($user->id, $history->user_id);
        $this->assertSame('linkedin-outreach', $history->tool_slug);
        $this->assertSame('FinLink', $history->inputs['company_name']);
        $this->assertSame('Follow-up one.', $history->outputs['follow_up_1']);

        $this->assertSame('8 years', $user->fresh()->outreach_profile['experience']);

        Http::assertSent(fn (HttpRequest $request) => str_contains($request['messages'][0]['content'], 'FinLink helps small accounting firms')
            && str_contains($request['messages'][0]['content'], 'Experience: 8 years')
            && str_contains($request['messages'][0]['content'], 'let_ai_decide')
            && str_contains($request['system'], 'LinkedIn'));
    }

    public function test_let_ai_decide_requires_free_homepage_closing_offer(): void
    {
        $user = $this->subscribedUser();
        $this->fakeAnthropic($this->fullOutputs());

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload())->assertOk();

        Http::assertSent(fn (HttpRequest $request) => str_contains($request['messages'][0]['content'], LinkedInOutreachGenerator::FREE_HOMEPAGE_CLOSING_RULE));
    }

    public function test_free_homepage_closing_offer_also_applies_when_regenerating_initial_message(): void
    {
        $user = $this->subscribedUser();
        $this->fakeAnthropic(['initial_message' => 'New message.']);

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload([
            'section' => 'initial_message',
            'current_results' => $this->fullOutputs(),
        ]))->assertOk();

        Http::assertSent(fn (HttpRequest $request) => str_contains($request['messages'][0]['content'], LinkedInOutreachGenerator::FREE_HOMEPAGE_CLOSING_RULE));
    }

    public function test_specific_strategy_does_not_force_free_homepage_closing_offer(): void
    {
        $user = $this->subscribedUser();
        $this->fakeAnthropic($this->fullOutputs());

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload(['strategy' => 'ai_automation']))->assertOk();

        Http::assertSent(fn (HttpRequest $request) => ! str_contains($request['messages'][0]['content'], 'REQUIRED CLOSING'));
    }

    public function test_history_and_saved_profile_are_shown_on_page(): void
    {
        $user = $this->subscribedUser();
        $user->update(['outreach_profile' => [...LinkedInOutreachGenerator::DEFAULT_PROFILE, 'location' => 'Bali']]);
        ToolHistory::create([
            'user_id' => $user->id,
            'tool_slug' => 'linkedin-outreach',
            'inputs' => $this->validPayload(),
            'outputs' => $this->fullOutputs(),
        ]);

        $this->actingAs($user)->get(route('linkedin-outreach'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('savedProfile.location', 'Bali')
                ->has('history', 1)
                ->where('history.0.title', 'FinLink')
                ->where('history.0.outputs.follow_up_2', 'Follow-up two.')
                ->where('history.0.inputs.prospect_name', 'Tristan')
            );
    }

    public function test_regenerates_a_single_section_and_updates_history(): void
    {
        $user = $this->subscribedUser();
        $history = ToolHistory::create([
            'user_id' => $user->id,
            'tool_slug' => 'linkedin-outreach',
            'inputs' => $this->validPayload(),
            'outputs' => $this->fullOutputs(),
        ]);
        $this->fakeAnthropic(['follow_up_2' => 'A fresh follow-up.', 'initial_message' => 'Should be ignored.']);

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload([
            'section' => 'follow_up_2',
            'current_results' => $this->fullOutputs(),
            'history_id' => $history->id,
        ]))->assertOk()->assertExactJson(['follow_up_2' => 'A fresh follow-up.']);

        $history->refresh();
        $this->assertSame('A fresh follow-up.', $history->outputs['follow_up_2']);
        $this->assertSame('Follow-up one.', $history->outputs['follow_up_1']);
        $this->assertSame(1, ToolHistory::count());

        Http::assertSent(fn (HttpRequest $request) => str_contains($request['messages'][0]['content'], 'Rewrite ONLY "follow_up_2"'));
    }

    public function test_regenerating_cannot_modify_another_users_history(): void
    {
        $owner = $this->subscribedUser();
        $history = ToolHistory::create([
            'user_id' => $owner->id,
            'tool_slug' => 'linkedin-outreach',
            'inputs' => $this->validPayload(),
            'outputs' => $this->fullOutputs(),
        ]);
        $this->fakeAnthropic(['follow_up_1' => 'Hijacked.']);

        $this->actingAs($this->subscribedUser())->postJson(route('linkedin-outreach.generate'), $this->validPayload([
            'section' => 'follow_up_1',
            'current_results' => $this->fullOutputs(),
            'history_id' => $history->id,
        ]))->assertOk();

        $this->assertSame('Follow-up one.', $history->fresh()->outputs['follow_up_1']);
    }

    public function test_validation_rejects_bad_input(): void
    {
        $user = $this->subscribedUser();
        Http::fake();

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload(['website_content' => '']))
            ->assertUnprocessable()->assertJsonValidationErrors('website_content');

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload(['website_content' => 'Too short']))
            ->assertUnprocessable()->assertJsonValidationErrors('website_content');

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload(['strategy' => 'spam_everyone']))
            ->assertUnprocessable()->assertJsonValidationErrors('strategy');

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload(['profile' => ['experience' => '']]))
            ->assertUnprocessable()->assertJsonValidationErrors(['profile.experience', 'profile.position']);

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload(['section' => 'analysis', 'current_results' => []]))
            ->assertUnprocessable()->assertJsonValidationErrors('section');

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload(['section' => 'follow_up_1']))
            ->assertUnprocessable()->assertJsonValidationErrors('current_results');

        Http::assertNothingSent();
    }

    public function test_ai_service_error_returns_friendly_error_without_saving(): void
    {
        $user = $this->subscribedUser();
        Http::fake(['api.anthropic.com/*' => Http::response(['error' => 'overloaded'], 529)]);

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload())
            ->assertStatus(502)
            ->assertJsonStructure(['error']);

        $this->assertSame(0, ToolHistory::count());
    }

    public function test_incomplete_ai_json_is_retried_once_then_fails(): void
    {
        $user = $this->subscribedUser();
        $this->fakeAnthropic(['initial_message' => 'Missing everything else.']);

        $this->actingAs($user)->postJson(route('linkedin-outreach.generate'), $this->validPayload())
            ->assertStatus(502)
            ->assertJsonPath('error', 'The AI returned an unexpected response. Please try again.');

        Http::assertSentCount(2);
        $this->assertSame(0, ToolHistory::count());
    }
}
