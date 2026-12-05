<?php

namespace Tests\Feature;

use App\Models\ChatConversation;
use App\Models\IngestionJob;
use Database\Seeders\UserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Tests\Support\BuildsCorpus;
use Tests\TestCase;

class AccessControlTest extends TestCase
{
    use BuildsCorpus, RefreshDatabase;

    public function test_conversations_belong_to_the_holder_of_the_chat_token(): void
    {
        $this->fakeAi();
        ChatConversation::create(['title' => 'Old conversation without an owner']);

        $mine = $this->postJson('/api/v1/chat', ['question' => 'My secret question'])->assertOk();
        $token = $mine->json('chat_token');
        $id = $mine->json('conversation_id');
        $this->assertSame(40, strlen($token));
        $this->assertNotSame($token, ChatConversation::find($id)->token_hash);

        foreach ([[], ['X-Chat-Token' => str_repeat('a', 40)], ['X-Chat-Token' => 'short']] as $headers) {
            $this->getJson('/api/v1/chat/conversations', $headers)->assertOk()->assertJsonCount(0, 'data');
            $this->getJson("/api/v1/chat/conversations/{$id}", $headers)->assertStatus(404);
            $this->postJson('/api/v1/chat', ['question' => 'Intruding', 'conversation_id' => $id], $headers)->assertStatus(404);
        }
        $this->assertSame(2, ChatConversation::find($id)->messages()->count());

        $headers = ['X-Chat-Token' => $token];
        $this->postJson('/api/v1/chat', ['question' => 'A follow-up', 'conversation_id' => $id], $headers)
            ->assertOk()->assertJsonPath('conversation_id', $id)->assertJsonPath('chat_token', $token);
        $list = $this->getJson('/api/v1/chat/conversations', $headers)->assertOk()->assertJsonCount(1, 'data');
        $this->assertStringNotContainsString('token_hash', $list->getContent());
        $this->getJson("/api/v1/chat/conversations/{$id}", $headers)->assertOk()->assertJsonCount(4, 'messages');
    }

    public function test_ingestion_is_limited_to_reviewers_and_the_uploader_before_verification(): void
    {
        Queue::fake();
        $owner = $this->makeUser('uploader');
        $report = $this->makeReport($this->makeBank(), 'private', ['uploaded_by' => $owner->id]);
        $job = IngestionJob::create(['annual_report_id' => $report->id, 'job_type' => 'full_pipeline', 'status' => 'queued', 'attempts' => 0, 'progress_percent' => 0]);
        $start = fn () => $this->postJson('/api/v1/ingestion/reports', ['annual_report_id' => $report->id]);
        $read = fn () => $this->getJson("/api/v1/ingestion/jobs/{$job->id}");

        $start()->assertStatus(401);
        $read()->assertStatus(401);

        foreach (['viewer' => 403, 'uploader' => 403, 'reviewer' => 202] as $role => $status) {
            $this->actingAsApi($this->makeUser($role, '-other'));
            $start()->assertStatus($status);
            $read()->assertStatus($status === 202 ? 200 : 403);
        }

        $this->actingAsApi($owner);
        $start()->assertStatus(202);
        $this->assertStringNotContainsString('private-stored.pdf', $read()->assertOk()->getContent());

        $report->update(['verification_status' => 'verified']);
        $start()->assertStatus(403);
    }

    public function test_uploader_cannot_edit_a_report_once_it_is_verified(): void
    {
        $owner = $this->makeUser('uploader');
        $report = $this->makeReport($this->makeBank(), 'private', ['uploaded_by' => $owner->id]);
        $edit = fn (string $title) => $this->patchJson('/api/v1/reports/private/metadata', ['title' => $title]);

        $this->actingAsApi($owner);
        $edit('Before review')->assertOk();
        $report->update(['verification_status' => 'verified']);
        $edit('After review')->assertStatus(403);
        $this->assertSame('Before review', $report->fresh()->title);

        $this->actingAsApi($this->makeUser('reviewer'));
        $edit('Reviewer correction')->assertOk();
    }

    public function test_login_is_rate_limited_per_account_and_per_address(): void
    {
        $user = $this->makeUser('admin');
        $attempt = fn (string $email, string $password = 'wrong-pass') => $this->postJson('/api/v1/auth/login', compact('email', 'password'))->status();

        $this->assertSame([401, 401, 401, 401, 401, 429], array_map(fn () => $attempt($user->email), range(1, 6)));
        $this->assertSame(429, $attempt(strtoupper($user->email), 'secret-pass'));

        $codes = array_map(fn (int $i) => $attempt("user{$i}@example.test"), range(1, 20));
        $this->assertSame(401, $codes[0]);
        $this->assertSame(429, end($codes));

        $this->travel(61)->seconds();
        $this->assertSame(200, $attempt($user->email, 'secret-pass'));
    }

    public function test_demo_accounts_are_not_created_in_production(): void
    {
        $this->app['env'] = 'production';
        $this->seed(UserSeeder::class);
        $this->assertDatabaseCount('users', 0);
    }
}
