using System.Net;
using System.Net.Http.Json;
using GZCTF.Integration.Test.Base;
using GZCTF.Models;
using GZCTF.Models.Data;
using GZCTF.Models.Request.Account;
using GZCTF.Utils;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace GZCTF.Integration.Test.Tests.Api;

[Collection(nameof(IntegrationTestCollection))]
public sealed class TrainingChapterBindingTests(GZCTFApplicationFactory factory)
{
    [Fact]
    public async Task ChangeChapter_OnlyChangesTheExpectedLinkWithinTheCourse()
    {
        var teacher = await TestDataSeeder.CreateUserAsync(factory.Services, TestDataSeeder.RandomName(),
            $"Aa1!{Guid.NewGuid():N}", role: Role.Teacher);
        using var client = factory.CreateClient();
        using var login = await client.PostAsJsonAsync("/api/account/login",
            new LoginModel { UserName = teacher.UserName, Password = teacher.Password });
        login.EnsureSuccessStatusCode();

        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var course = new TrainingCourse { Title = "Binding", Teachers = [new() { TeacherId = teacher.Id }] };
        var first = new TrainingCourseChapter { Course = course, Title = "First" };
        var second = new TrainingCourseChapter { Course = course, Title = "Second" };
        var other = new TrainingCourseChapter { Course = new TrainingCourse { Title = "Other" }, Title = "Other" };
        var lab = new ExerciseChallenge { TrainingCourse = course, Title = "Original", IsEnabled = false };
        db.AddRange(first, second, other, lab);
        await db.SaveChangesAsync();
        db.Add(new TrainingCourseChallenge
        {
            CourseId = course.Id, ExerciseChallengeId = lab.Id, Order = 7, DisplayTitle = "Keep", IsRequired = false
        });
        await db.SaveChangesAsync();
        var path = $"/api/admin/training/courses/{course.Id}/challenges/{lab.Id}/chapter";
        async Task<HttpStatusCode> Change(int? previousChapterId, int? chapterId)
        {
            using var response = await client.PutAsJsonAsync(path, new { previousChapterId, chapterId });
            return response.StatusCode;
        }

        Assert.Equal(HttpStatusCode.BadRequest, await Change(null, other.Id));
        var results = await Task.WhenAll(Change(null, first.Id), Change(null, second.Id));
        Assert.Contains(HttpStatusCode.NoContent, results);
        Assert.Contains(HttpStatusCode.Conflict, results);
        var links = db.TrainingCourseChapterChallenges.AsNoTracking()
            .Where(link => link.CourseId == course.Id && link.ExerciseChallengeId == lab.Id);
        var saved = await links.SingleAsync();
        Assert.Equal(7, saved.Order);
        var another = saved.ChapterId == first.Id ? second.Id : first.Id;
        db.Add(new TrainingCourseChapterChallenge
        {
            CourseId = course.Id, ExerciseChallengeId = lab.Id, ChapterId = another, Order = 9
        });
        await db.SaveChangesAsync();
        Assert.Equal(HttpStatusCode.NoContent, await Change(saved.ChapterId, null));
        Assert.Equal(HttpStatusCode.Conflict, await Change(saved.ChapterId, null));
        Assert.Equal(another, (await links.SingleAsync()).ChapterId);
        var item = await db.TrainingCourseChallenges.AsNoTracking().Include(c => c.ExerciseChallenge)
            .SingleAsync(c => c.CourseId == course.Id && c.ExerciseChallengeId == lab.Id);
        Assert.Equal("Keep", item.DisplayTitle);
        Assert.False(item.IsRequired);
        Assert.False(item.ExerciseChallenge.IsEnabled);
    }
}
