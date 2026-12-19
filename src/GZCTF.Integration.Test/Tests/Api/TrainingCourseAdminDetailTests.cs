using System.Net.Http.Json;
using System.Text.Json;
using GZCTF.Integration.Test.Base;
using GZCTF.Models;
using GZCTF.Models.Data;
using GZCTF.Models.Request.Account;
using GZCTF.Utils;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace GZCTF.Integration.Test.Tests.Api;

[Collection(nameof(IntegrationTestCollection))]
public sealed class TrainingCourseAdminDetailTests(GZCTFApplicationFactory factory)
{
    [Fact]
    public async Task TeacherDetail_ReturnsSavedBindingsInChapterOrderAndUnboundChallenges()
    {
        var teacher = await CreateUser(Role.Teacher);
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var course = new TrainingCourse { Title = "Chapter binding" };
        var chapter = new TrainingCourseChapter { Course = course, Title = "Draft", IsPublished = false };
        var first = new ExerciseChallenge { TrainingCourse = course, Title = "First" };
        var second = new ExerciseChallenge { TrainingCourse = course, Title = "Second" };
        var unbound = new ExerciseChallenge { TrainingCourse = course, Title = "Unbound" };
        db.AddRange(chapter, first, second, unbound, new TrainingCourseTeacher { Course = course, TeacherId = teacher.Id });
        await db.SaveChangesAsync();
        db.AddRange(
            new TrainingCourseChallenge { CourseId = course.Id, ExerciseChallengeId = first.Id, Order = 2 },
            new TrainingCourseChallenge { CourseId = course.Id, ExerciseChallengeId = second.Id, Order = 1 },
            new TrainingCourseChallenge { CourseId = course.Id, ExerciseChallengeId = unbound.Id, Order = 3 },
            new TrainingCourseChapterChallenge
                { CourseId = course.Id, ChapterId = chapter.Id, ExerciseChallengeId = second.Id, Order = 2 },
            new TrainingCourseChapterChallenge
                { CourseId = course.Id, ChapterId = chapter.Id, ExerciseChallengeId = first.Id, Order = 1 });
        await db.SaveChangesAsync();

        using var client = await Login(teacher);
        using var result = await client.GetFromJsonAsync<JsonDocument>($"/api/admin/training/courses/{course.Id}");
        var detail = result!.RootElement;
        var challenges = detail.GetProperty("challenges").EnumerateArray()
            .ToDictionary(item => item.GetProperty("exerciseChallengeId").GetInt32());
        Assert.Equal(chapter.Id, challenges[first.Id].GetProperty("chapterId").GetInt32());
        Assert.Equal(chapter.Id, challenges[second.Id].GetProperty("chapterId").GetInt32());
        Assert.True(IsNull(challenges[unbound.Id], "chapterId"));
        var labs = detail.GetProperty("chapters")[0].GetProperty("challenges").EnumerateArray();
        Assert.Equal(new[] { first.Id, second.Id }, labs.Select(lab => lab.GetProperty("exerciseChallengeId").GetInt32()));
    }

    [Fact]
    public async Task PaperSummaries_KeepDraftsInManagementAndAttemptsInLearnerDetail()
    {
        var teacher = await CreateUser(Role.Teacher);
        var learner = await CreateUser(Role.Student);
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var course = new TrainingCourse { Title = "Paper summaries", Status = TrainingCourseStatus.Published };
        var chapter = new TrainingCourseChapter { Course = course, Title = "Quiz", Order = 1 };
        var next = new TrainingCourseChapter { Course = course, Title = "Next", Order = 2 };
        var paper = new TrainingCourseChapterTheoryPaper
        {
            Course = course, Chapter = chapter, Title = "Published", IsPublished = true, PassRate = 75,
            Questions =
            [
                new() { Title = "Active", Score = 8 },
                new() { Title = "Archived", Score = 2, IsArchived = true }
            ]
        };
        db.AddRange(paper,
            new TrainingCourseChapterTheoryPaper { Course = course, Chapter = next, Title = "Draft" },
            new TrainingCourseTeacher { Course = course, TeacherId = teacher.Id },
            new TrainingCourseEnrollment
                { Course = course, UserId = learner.Id, Status = TrainingCourseEnrollmentStatus.Approved });
        await db.SaveChangesAsync();
        foreach (var attempt in new[] { 1, 2 })
            db.Add(new TrainingCourseChapterTheorySheet
            {
                CourseId = course.Id, ChapterId = chapter.Id, PaperId = paper.Id, UserId = learner.Id,
                AttemptNumber = attempt, Score = attempt * 4, MaxScore = 8, Status = TheoryAnswerSheetStatus.Submitted
            });
        await db.SaveChangesAsync();

        using var editor = await Login(teacher);
        using var admin = await editor.GetFromJsonAsync<JsonDocument>($"/api/admin/training/courses/{course.Id}");
        var chapters = admin!.RootElement.GetProperty("chapters");
        var summary = chapters[0].GetProperty("theoryPaper");
        Assert.True(summary.GetProperty("isPublished").GetBoolean());
        Assert.Equal(1, summary.GetProperty("questionCount").GetInt32());
        Assert.Equal(8, summary.GetProperty("totalScore").GetInt32());
        Assert.Equal(75, summary.GetProperty("passRate").GetInt32());
        Assert.True(IsNull(summary, "score"));
        Assert.False(chapters[1].GetProperty("theoryPaper").GetProperty("isPublished").GetBoolean());

        using var reader = await Login(learner);
        using var student = await reader.GetFromJsonAsync<JsonDocument>($"/api/training/courses/{course.Id}");
        var visible = student!.RootElement.GetProperty("chapters");
        var latest = visible[0].GetProperty("theoryPaper");
        Assert.Equal(2, latest.GetProperty("attemptNumber").GetInt32());
        Assert.Equal(8, latest.GetProperty("score").GetInt32());
        Assert.True(IsNull(visible[1], "theoryPaper"));
    }

    private static bool IsNull(JsonElement obj, string name) =>
        !obj.TryGetProperty(name, out var value) || value.ValueKind == JsonValueKind.Null;

    private Task<TestDataSeeder.SeededUser> CreateUser(Role role) =>
        TestDataSeeder.CreateUserAsync(factory.Services, TestDataSeeder.RandomName(), $"Aa1!{Guid.NewGuid():N}", role: role);

    private async Task<HttpClient> Login(TestDataSeeder.SeededUser user)
    {
        var client = factory.CreateClient();
        using var login = await client.PostAsJsonAsync("/api/account/login",
            new LoginModel { UserName = user.UserName, Password = user.Password });
        login.EnsureSuccessStatusCode();
        return client;
    }
}
