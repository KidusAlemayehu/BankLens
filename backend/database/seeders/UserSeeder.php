<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        // These passwords are printed in the README, so they must never exist outside a local setup.
        if (app()->isProduction()) {
            $this->command?->warn('Skipping demo accounts in production; create users manually.');

            return;
        }

        $users = [
            [
                'name' => 'BankLens Reviewer',
                'email' => 'reviewer@banklens.local',
                'password' => Hash::make('BankLensReview!2026'),
                'role' => User::ROLE_ADMIN,
            ],
            [
                'name' => 'BankLens Analyst',
                'email' => 'analyst@banklens.local',
                'password' => Hash::make('BankLensUpload!2026'),
                'role' => User::ROLE_UPLOADER,
            ],
            [
                'name' => 'BankLens Viewer',
                'email' => 'viewer@banklens.local',
                'password' => Hash::make('BankLensView!2026'),
                'role' => User::ROLE_VIEWER,
            ],
        ];

        foreach ($users as $spec) {
            User::updateOrCreate(
                ['email' => $spec['email']],
                $spec
            );
        }
    }
}
