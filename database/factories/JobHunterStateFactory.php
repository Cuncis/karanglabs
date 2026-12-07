<?php

namespace Database\Factories;

use App\Models\JobHunterState;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<JobHunterState>
 */
class JobHunterStateFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'profile' => [
                'basic' => [
                    'name' => fake()->name(),
                    'email' => fake()->safeEmail(),
                    'phone' => fake()->phoneNumber(),
                    'city' => fake()->city(),
                    'linkedin' => '',
                    'portfolio' => '',
                ],
                'summary' => fake()->sentence(),
                'skills' => ['Figma', 'React'],
                'work' => [],
                'education' => [],
                'ats' => ['currentSalary' => '', 'expectedSalary' => '', 'notice' => '', 'workAuth' => '', 'why' => ''],
                'custom' => [],
            ],
            'jobs' => [
                [
                    'id' => fake()->lexify('??????'),
                    'title' => fake()->jobTitle(),
                    'company' => fake()->company(),
                    'url' => 'https://jobs.lever.co/example/123',
                    'desc' => fake()->paragraph(),
                    'status' => 'To Apply',
                ],
            ],
            'search' => ['role' => 'Product Designer', 'location' => 'Jakarta', 'remote' => true, 'level' => 'mid', 'sources' => ['careers'], 'extra' => '', 'recency' => 'm', 'indo' => false, 'roleId' => ''],
            'shield' => ['on' => true, 'domains' => [['label' => 'linkedin', 'domain' => 'linkedin.com']]],
        ];
    }
}
