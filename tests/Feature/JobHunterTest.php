<?php

namespace Tests\Feature;

use App\Models\JobHunterState;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class JobHunterTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, mixed>
     */
    private function validState(array $overrides = []): array
    {
        return array_replace_recursive([
            'profile' => [
                'basic' => ['name' => 'Rina Kusuma', 'email' => 'rina@example.com', 'phone' => '', 'city' => 'Jakarta', 'linkedin' => '', 'portfolio' => ''],
                'summary' => 'Product designer who can code.',
                'skills' => ['Figma', 'React'],
                'work' => [['id' => 'w1', 'role' => 'Designer', 'company' => 'Pundi', 'start' => '2022', 'end' => 'Present', 'bullets' => "Did things\nMore things"]],
                'education' => [['id' => 'e1', 'school' => 'UI', 'degree' => 'B.Sc.', 'start' => '2014', 'end' => '2018']],
                'ats' => ['currentSalary' => 'IDR 10jt', 'expectedSalary' => '', 'notice' => '30 days', 'workAuth' => '', 'why' => ''],
                'custom' => [['id' => 'c1', 'label' => 'Start date', 'value' => 'January', 'inAll' => true]],
            ],
            'jobs' => [
                ['id' => 'j1', 'title' => 'UX Designer', 'company' => 'Lumen', 'url' => 'https://jobs.lever.co/lumen/1', 'desc' => 'Figma and research.', 'status' => 'Applied'],
            ],
            'search' => ['role' => 'Product Designer', 'location' => 'Jakarta', 'remote' => true, 'level' => 'mid', 'sources' => ['careers', 'lever'], 'extra' => '', 'recency' => 'm', 'indo' => false, 'roleId' => ''],
            'shield' => ['on' => true, 'domains' => [['label' => 'linkedin', 'domain' => 'linkedin.com']]],
        ], $overrides);
    }

    public function test_guests_are_redirected_to_login(): void
    {
        $this->get(route('job-hunter'))->assertRedirect(route('login'));
        $this->putJson(route('job-hunter.update'), $this->validState())->assertUnauthorized();
    }

    public function test_any_logged_in_user_can_open_it_without_a_subscription(): void
    {
        $user = User::factory()->create(['name' => 'Budi', 'email' => 'budi@example.com']);

        $this->actingAs($user)->get(route('job-hunter'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('JobHunter')
                ->where('savedState', null)
                ->where('account.name', 'Budi')
                ->where('account.email', 'budi@example.com')
            );
    }

    public function test_state_is_saved_and_returned_on_next_visit(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->putJson(route('job-hunter.update'), $this->validState())->assertOk();

        $state = JobHunterState::where('user_id', $user->id)->firstOrFail();
        $this->assertSame(['Figma', 'React'], $state->profile['skills']);
        $this->assertSame('Applied', $state->jobs[0]['status']);
        $this->assertTrue($state->profile['custom'][0]['inAll']);

        $this->actingAs($user)->get(route('job-hunter'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('savedState.profile.basic.name', 'Rina Kusuma')
                ->where('savedState.jobs.0.title', 'UX Designer')
                ->where('savedState.search.sources', ['careers', 'lever'])
                ->where('savedState.shield.domains.0.domain', 'linkedin.com')
            );
    }

    public function test_saving_again_updates_the_same_row(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->putJson(route('job-hunter.update'), $this->validState())->assertOk();
        $this->actingAs($user)->putJson(route('job-hunter.update'), $this->validState(['jobs' => [['status' => 'Interview']]]))->assertOk();

        $this->assertSame(1, JobHunterState::count());
        $this->assertSame('Interview', JobHunterState::first()->jobs[0]['status']);
    }

    public function test_empty_lists_and_blank_fields_are_accepted(): void
    {
        $user = User::factory()->create();
        $state = $this->validState();
        $state['profile']['skills'] = [];
        $state['profile']['work'] = [];
        $state['profile']['education'] = [];
        $state['profile']['custom'] = [];
        $state['profile']['summary'] = '';
        $state['jobs'] = [];
        $state['search']['sources'] = [];
        $state['shield']['domains'] = [];

        $this->actingAs($user)->putJson(route('job-hunter.update'), $state)->assertOk();

        $this->assertSame([], JobHunterState::first()->jobs);
    }

    public function test_users_only_see_their_own_state(): void
    {
        JobHunterState::factory()->create();
        $user = User::factory()->create();

        $this->actingAs($user)->get(route('job-hunter'))
            ->assertInertia(fn (AssertableInertia $page) => $page->where('savedState', null));
    }

    public function test_invalid_state_is_rejected(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->putJson(route('job-hunter.update'), $this->validState(['jobs' => [['status' => 'Hired']]]))
            ->assertUnprocessable()->assertJsonValidationErrors('jobs.0.status');

        $missingProfile = $this->validState();
        unset($missingProfile['profile']);
        $this->actingAs($user)->putJson(route('job-hunter.update'), $missingProfile)
            ->assertUnprocessable()->assertJsonValidationErrors('profile');

        $this->actingAs($user)->putJson(route('job-hunter.update'), $this->validState(['shield' => ['domains' => [['domain' => '']]]]))
            ->assertUnprocessable()->assertJsonValidationErrors('shield.domains.0.domain');

        $this->assertSame(0, JobHunterState::count());
    }
}
