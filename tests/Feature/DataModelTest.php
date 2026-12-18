<?php

namespace Tests\Feature;

use App\Enums\PhpCategory;
use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use App\Models\Location;
use App\Models\Respondent;
use DomainException;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DataModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_respondent_codes_are_one_sequence_across_locations(): void
    {
        $first = Respondent::factory()->create();
        $second = Respondent::factory()->for(Location::factory())->create();

        $this->assertSame(Respondent::formatCode($first->id), $first->fresh()->code);
        $this->assertSame($first->id + 1, $second->id);
        $this->assertSame(Respondent::formatCode($second->id), $second->fresh()->code);
        $this->assertSame('R-001', Respondent::formatCode(1));
        $this->assertSame('R-042', Respondent::formatCode(42));
    }

    public function test_age_is_calculated_on_the_examination_date(): void
    {
        $respondent = Respondent::factory()->create(['birth_date' => '2016-12-20']);

        $before = Examination::factory()->for($respondent)->create(['examined_at' => '2026-12-17']);
        $after = Examination::factory()->for($respondent)->create(['examined_at' => '2026-12-25']);

        $this->assertSame(9, $before->respondentAge());
        $this->assertSame(10, $after->respondentAge());
    }

    public function test_php_category_follows_the_score_and_score_is_optional(): void
    {
        $examination = Examination::factory()->create(['php_score' => 2.1]);
        $this->assertSame(PhpCategory::Fair, $examination->fresh()->php_category);

        $examination->update(['php_score' => null]);
        $this->assertNull($examination->fresh()->php_category);
    }

    public function test_only_first_level_folders_keep_a_php_score(): void
    {
        $pre = ExaminationFolder::factory()->create(['php_score' => 1.2]);
        $sub = ExaminationFolder::factory()->childOf($pre)->create(['php_score' => 3.0]);

        $this->assertSame(1, $pre->depth);
        $this->assertSame(PhpCategory::Good, $pre->fresh()->php_category);
        $this->assertSame(2, $sub->depth);
        $this->assertNull($sub->fresh()->php_score);
        $this->assertNull($sub->fresh()->php_category);
    }

    public function test_folders_nest_at_most_three_levels(): void
    {
        $level1 = ExaminationFolder::factory()->create();
        $level2 = ExaminationFolder::factory()->childOf($level1)->create();
        $level3 = ExaminationFolder::factory()->childOf($level2)->create();

        $this->assertSame(3, $level3->depth);

        $this->expectException(DomainException::class);
        ExaminationFolder::factory()->childOf($level3)->create();
    }

    public function test_php_data_points_come_from_first_level_folders_or_the_examination(): void
    {
        $withFolders = Examination::factory()->create(['php_score' => 4.0]);
        $pre = ExaminationFolder::factory()->for($withFolders)->create(['name' => 'pre', 'php_score' => 2.5]);
        ExaminationFolder::factory()->for($withFolders)->create(['name' => 'post', 'php_score' => 0.8, 'sort_order' => 1]);
        ExaminationFolder::factory()->childOf($pre)->create();

        $withoutFolders = Examination::factory()->create(['php_score' => 1.5]);
        $unscored = Examination::factory()->withoutScore()->create();

        $this->assertSame([2.5, 0.8], $withFolders->phpScores()->all());
        $this->assertSame([1.5], $withoutFolders->phpScores()->all());
        $this->assertSame([], $unscored->phpScores()->all());
    }

    public function test_deleting_a_folder_moves_its_contents_up_one_level(): void
    {
        $examination = Examination::factory()->withoutScore()->create();
        $pre = ExaminationFolder::factory()->for($examination)->create(['php_score' => 2.0]);
        $sub = ExaminationFolder::factory()->childOf($pre)->create();
        $subSub = ExaminationFolder::factory()->childOf($sub)->create();
        $photoInPre = ExaminationPhoto::factory()->for($examination)->create(['folder_id' => $pre->id]);
        $photoInSub = ExaminationPhoto::factory()->for($examination)->create(['folder_id' => $sub->id]);

        $pre->deleteKeepingContents();

        $this->assertModelMissing($pre);
        $this->assertNull($photoInPre->fresh()->folder_id);
        $this->assertSame($sub->id, $photoInSub->fresh()->folder_id);

        $sub->refresh();
        $this->assertNull($sub->parent_id);
        $this->assertSame(1, $sub->depth);
        $this->assertNull($sub->php_score);
        $this->assertSame(2, $subSub->fresh()->depth);
    }

    public function test_photos_in_a_folder_take_the_folders_examination(): void
    {
        $folder = ExaminationFolder::factory()->create();
        $photo = ExaminationPhoto::factory()->create(['folder_id' => $folder->id]);

        $this->assertSame($folder->examination_id, $photo->fresh()->examination_id);
    }

    public function test_locations_in_use_cannot_be_deleted(): void
    {
        $respondent = Respondent::factory()->create();

        $this->expectException(QueryException::class);
        $respondent->location->delete();
    }
}
