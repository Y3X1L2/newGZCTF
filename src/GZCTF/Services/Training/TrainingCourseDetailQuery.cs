using GZCTF.Models.Request.Training;
using Microsoft.EntityFrameworkCore;

namespace GZCTF.Services.Training;

internal static class TrainingCourseDetailQuery
{
    public static async Task PopulateChaptersAsync(
        AppDbContext context,
        TrainingCourse course,
        TrainingCourseModel model,
        Guid? learnerId,
        CancellationToken token)
    {
        if (model.Chapters.Count == 0)
            return;

        var chapterIds = model.Chapters.Select(chapter => chapter.Id).ToArray();
        var links = await context.TrainingCourseChapterChallenges
            .AsNoTracking()
            .Where(link => link.CourseId == course.Id && chapterIds.Contains(link.ChapterId))
            .OrderBy(link => link.Order)
            .ThenBy(link => link.ChapterId)
            .ThenBy(link => link.ExerciseChallengeId)
            .ToArrayAsync(token);
        var linksByChapterId = links.ToLookup(link => link.ChapterId);
        var linksByChallengeId = links.ToLookup(link => link.ExerciseChallengeId);
        var courseChallenges = course.Challenges.ToDictionary(challenge => challenge.ExerciseChallengeId);
        foreach (var challenge in model.Challenges)
            challenge.ChapterId = linksByChallengeId[challenge.ExerciseChallengeId].FirstOrDefault()?.ChapterId;

        var papers = await context.TrainingCourseChapterTheoryPapers
            .AsNoTracking()
            .Include(paper => paper.Questions.Where(question => !question.IsArchived))
            .Where(paper => paper.CourseId == course.Id && chapterIds.Contains(paper.ChapterId) &&
                (model.CanEdit || paper.IsPublished))
            .ToArrayAsync(token);
        var paperIds = papers.Select(paper => paper.Id).ToArray();
        var sheets = learnerId is Guid userId && paperIds.Length > 0
            ? await context.TrainingCourseChapterTheorySheets
                .AsNoTracking()
                .Where(sheet => sheet.UserId == userId && paperIds.Contains(sheet.PaperId))
                .ToArrayAsync(token)
            : Array.Empty<TrainingCourseChapterTheorySheet>();
        var sheetsByPaperId = sheets
            .GroupBy(sheet => sheet.PaperId)
            .ToDictionary(
                group => group.Key,
                group => group.OrderByDescending(sheet => sheet.AttemptNumber).ThenByDescending(sheet => sheet.Id).First());
        var papersByChapterId = papers.ToDictionary(
            paper => paper.ChapterId,
            paper => TrainingCourseChapterTheorySummaryModel.FromPaper(paper, sheetsByPaperId.GetValueOrDefault(paper.Id)));

        foreach (var chapter in model.Chapters)
        {
            chapter.Challenges = linksByChapterId[chapter.Id]
                .Select(link => TrainingCourseChallengeModel.FromChallenge(
                    courseChallenges[link.ExerciseChallengeId], chapter.Id))
                .ToList();
            chapter.TheoryPaper = papersByChapterId.GetValueOrDefault(chapter.Id);
        }
    }
}
