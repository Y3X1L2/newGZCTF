using GZCTF.Modules.Training.Application;
using Microsoft.EntityFrameworkCore;

namespace GZCTF.Modules.Training.Infrastructure;

public sealed class EfTrainingChapterBinding(AppDbContext context) : ITrainingChapterBinding
{
    public async Task<ChapterBindingResult> ChangeAsync(int courseId, int exerciseChallengeId,
        int? previousChapterId, int? chapterId, CancellationToken token)
    {
        await using var transaction = await context.Database.BeginTransactionAsync(token);
        // Lock the course item even when it has no chapter yet. Concurrent first
        // assignments must not both observe an empty set of chapter links.
        await context.Database.ExecuteSqlInterpolatedAsync(
            $"""
            SELECT 1 FROM "TrainingCourseChallenges"
            WHERE "CourseId" = {courseId} AND "ExerciseChallengeId" = {exerciseChallengeId} FOR UPDATE
            """, token);
        var item = await context.TrainingCourseChallenges.AsNoTracking()
            .Where(c => c.CourseId == courseId && c.ExerciseChallengeId == exerciseChallengeId &&
                        c.ExerciseChallenge.TrainingCourseId == courseId)
            .Select(c => new { c.Order })
            .SingleOrDefaultAsync(token);
        if (item is null)
            return ChapterBindingResult.ChallengeNotFound;

        var links = await context.TrainingCourseChapterChallenges
            .Where(c => c.CourseId == courseId && c.ExerciseChallengeId == exerciseChallengeId)
            .ToListAsync(token);
        var previous = links.SingleOrDefault(c => c.ChapterId == previousChapterId);
        if (previousChapterId.HasValue ? previous is null : links.Count != 0)
            return ChapterBindingResult.Stale;

        if (chapterId.HasValue && !await context.TrainingCourseChapters
                .AnyAsync(c => c.CourseId == courseId && c.Id == chapterId.Value, token))
            return ChapterBindingResult.InvalidChapter;

        // Only remove the selected association. Older courses can have several.
        if (previous is not null && previousChapterId != chapterId)
            context.TrainingCourseChapterChallenges.Remove(previous);
        if (chapterId.HasValue && !links.Any(c => c.ChapterId == chapterId))
            context.TrainingCourseChapterChallenges.Add(new TrainingCourseChapterChallenge
            {
                CourseId = courseId,
                ChapterId = chapterId.Value,
                ExerciseChallengeId = exerciseChallengeId,
                Order = item.Order
            });
        await context.SaveChangesAsync(token);
        await transaction.CommitAsync(token);
        return ChapterBindingResult.Saved;
    }
}
