<?php

namespace Tests\Feature;

use App\Enums\PhpCategory;
use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ExaminationEditTest extends TestCase
{
    use RefreshDatabase;

    private User $researcher;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');
        Carbon::setTestNow('2026-12-18 10:00:00');
        $this->researcher = User::factory()->create();
        $this->actingAs($this->researcher);
    }

    private function upload(): string
    {
        return $this->postJson('/photo-uploads', ['photo' => UploadedFile::fake()->image('a.jpg', 1200, 900)])->assertCreated()->json('token');
    }

    /**
     * An examination saved through the real form: folders pre > detail, and post; one photo in each of pre and post.
     */
    private function savedExamination(): Examination
    {
        $this->post('/examinations', [
            'respondent' => ['name' => 'Ahmad', 'gender' => 'L', 'birth_date' => '2016-12-20', 'location_name' => 'SD Inpres Antang'],
            'examined_at' => '2026-12-17',
            'notes' => 'awal',
            'folders' => [
                ['key' => 'pre', 'parent_key' => null, 'name' => 'pre', 'php_score' => '2.1'],
                ['key' => 'detail', 'parent_key' => 'pre', 'name' => 'detail'],
                ['key' => 'post', 'parent_key' => null, 'name' => 'post', 'php_score' => '0.8'],
            ],
            'photos' => [
                ['token' => $this->upload(), 'folder_key' => 'pre', 'notes' => 'satu'],
                ['token' => $this->upload(), 'folder_key' => 'post', 'notes' => 'dua'],
            ],
        ])->assertSessionHasNoErrors();

        return Examination::with(['folders', 'photos'])->firstOrFail();
    }

    /**
     * @return array<string, mixed> the edit form's payload for the examination as it is now
     */
    private function currentState(Examination $examination): array
    {
        return [
            'examined_at' => $examination->examined_at->toDateString(),
            'php_score' => $examination->php_score,
            'notes' => $examination->notes,
            'folders' => $examination->folders->sortBy('depth')->map(fn (ExaminationFolder $folder) => [
                'key' => "f{$folder->id}",
                'id' => $folder->id,
                'parent_key' => $folder->parent_id ? "f{$folder->parent_id}" : null,
                'name' => $folder->name,
                'php_score' => $folder->php_score,
            ])->values()->all(),
            'photos' => $examination->photos->sortBy('sort_order')->map(fn (ExaminationPhoto $photo) => [
                'id' => $photo->id,
                'folder_key' => $photo->folder_id ? "f{$photo->folder_id}" : null,
                'notes' => $photo->notes,
            ])->values()->all(),
        ];
    }

    public function test_the_edit_page_shows_the_examination_as_flat_lists(): void
    {
        $examination = $this->savedExamination();

        $this->get("/examinations/{$examination->id}/edit")->assertInertia(fn (Assert $page) => $page
            ->component('examinations/edit')
            ->where('examination.notes', 'awal')
            ->where('respondent.name', 'Ahmad')
            ->has('folders', 3)
            ->where('folders.0.name', 'pre')
            ->where('folders.2.parent_id', $examination->folders->firstWhere('name', 'pre')->id)
            ->has('photos', 2)
            ->where('photos.0.notes', 'satu'));
    }

    public function test_details_folders_and_photos_are_updated_in_one_save(): void
    {
        $examination = $this->savedExamination();
        $state = $this->currentState($examination);
        $pre = $examination->folders->firstWhere('name', 'pre');
        $post = $examination->folders->firstWhere('name', 'post');
        $postPhoto = $examination->photos->firstWhere('notes', 'dua');

        $state['examined_at'] = '2026-12-16';
        $state['notes'] = 'diperbaiki';
        $state['folders'][0]['name'] = 'sebelum';
        $state['folders'][0]['php_score'] = '3.6';
        // Move the "dua" photo from post into pre and rename its note.
        $state['photos'][1] = ['id' => $postPhoto->id, 'folder_key' => "f{$pre->id}", 'notes' => 'dua (pindah)'];
        // Add a new photo directly on the examination.
        $state['photos'][] = ['token' => $this->upload(), 'folder_key' => null, 'notes' => 'baru'];

        $this->put("/examinations/{$examination->id}", $state)
            ->assertSessionHasNoErrors()
            ->assertRedirect("/examinations/{$examination->id}")
            ->assertSessionHas('success')
            ->assertSessionMissing('created');

        $examination->refresh()->load(['folders', 'photos']);
        $this->assertSame('2026-12-16', $examination->examined_at->toDateString());
        $this->assertSame('diperbaiki', $examination->notes);
        $this->assertSame('sebelum', $pre->fresh()->name);
        $this->assertSame(PhpCategory::Poor, $pre->fresh()->php_category);
        $this->assertSame($pre->id, $postPhoto->fresh()->folder_id);
        $this->assertSame('dua (pindah)', $postPhoto->fresh()->notes);
        $this->assertModelExists($post);
        $this->assertCount(3, $examination->photos);
        $this->assertNull($examination->photos->firstWhere('notes', 'baru')->folder_id);
    }

    public function test_photos_and_folders_left_out_are_removed_with_their_files(): void
    {
        $examination = $this->savedExamination();
        $state = $this->currentState($examination);
        $removedPhoto = $examination->photos->firstWhere('notes', 'dua');
        $post = $examination->folders->firstWhere('name', 'post');

        $state['photos'] = array_values(array_filter($state['photos'], fn ($photo) => $photo['id'] !== $removedPhoto->id));
        $state['folders'] = array_values(array_filter($state['folders'], fn ($folder) => $folder['id'] !== $post->id));

        $this->put("/examinations/{$examination->id}", $state)->assertSessionHasNoErrors();

        $this->assertModelMissing($removedPhoto);
        $this->assertModelMissing($post);
        Storage::disk('local')->assertMissing([$removedPhoto->path, $removedPhoto->thumb_path]);
        $this->assertCount(1, $examination->photos()->get());
    }

    public function test_when_a_folder_moves_up_its_subfolders_get_their_new_depth(): void
    {
        $examination = $this->savedExamination();
        $state = $this->currentState($examination);
        $pre = $examination->folders->firstWhere('name', 'pre');
        $detail = $examination->folders->firstWhere('name', 'detail');

        // Remove "pre" the way the form does: its subfolder and photo move up to the examination.
        $state['folders'] = array_values(array_filter(array_map(fn ($folder) => $folder['id'] === $detail->id
            ? [...$folder, 'parent_key' => null]
            : $folder, $state['folders']), fn ($folder) => $folder['id'] !== $pre->id));
        $state['photos'] = array_map(fn ($photo) => $photo['folder_key'] === "f{$pre->id}" ? [...$photo, 'folder_key' => null] : $photo, $state['photos']);
        // And add two levels under "detail", which is only possible because it is now first-level.
        $state['folders'][] = ['key' => 'n1', 'parent_key' => "f{$detail->id}", 'name' => 'level 2'];
        $state['folders'][] = ['key' => 'n2', 'parent_key' => 'n1', 'name' => 'level 3'];

        $this->put("/examinations/{$examination->id}", $state)->assertSessionHasNoErrors();

        $this->assertModelMissing($pre);
        $this->assertSame(1, $detail->fresh()->depth);
        $this->assertNull($detail->fresh()->parent_id);
        $this->assertSame(3, ExaminationFolder::where('name', 'level 3')->value('depth'));
    }

    public function test_without_folders_the_examination_keeps_its_own_score(): void
    {
        $examination = $this->savedExamination();
        $state = [...$this->currentState($examination), 'folders' => [], 'php_score' => '1.2'];
        $state['photos'] = array_map(fn ($photo) => [...$photo, 'folder_key' => null], $state['photos']);

        $this->put("/examinations/{$examination->id}", $state)->assertSessionHasNoErrors();

        $this->assertSame(PhpCategory::Good, $examination->fresh()->php_category);
        $this->assertSame(0, $examination->folders()->count());
    }

    public function test_folders_and_photos_of_another_examination_cannot_be_referenced(): void
    {
        $examination = $this->savedExamination();
        $other = Examination::factory()->for($examination->respondent)->create();
        $otherFolder = ExaminationFolder::factory()->for($other)->create();
        $otherPhoto = ExaminationPhoto::factory()->for($other)->create();
        $state = $this->currentState($examination);

        $this->put("/examinations/{$examination->id}", [...$state, 'photos' => [['id' => $otherPhoto->id, 'folder_key' => null]]])
            ->assertSessionHasErrors('photos.0.id');
        $this->put("/examinations/{$examination->id}", [...$state, 'folders' => [['key' => 'x', 'id' => $otherFolder->id, 'name' => 'curian']]])
            ->assertSessionHasErrors('folders.0.id');

        $this->assertSame($other->id, $otherPhoto->fresh()->examination_id);
    }

    public function test_only_users_who_may_change_the_examination_can_edit_it(): void
    {
        $examination = $this->savedExamination();
        $state = $this->currentState($examination);

        $this->actingAs(User::factory()->create());
        $this->get("/examinations/{$examination->id}/edit")->assertForbidden();
        $this->put("/examinations/{$examination->id}", [...$state, 'notes' => 'diubah orang lain'])->assertForbidden();
        $this->assertSame('awal', $examination->fresh()->notes);

        $this->actingAs(User::factory()->admin()->create())
            ->put("/examinations/{$examination->id}", [...$state, 'notes' => 'admin'])
            ->assertSessionHasNoErrors();
        $this->assertSame('admin', $examination->fresh()->notes);
    }
}
