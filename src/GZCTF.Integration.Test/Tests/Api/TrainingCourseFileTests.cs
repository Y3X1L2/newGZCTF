using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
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
public sealed class TrainingCourseFileTests(GZCTFApplicationFactory factory)
{
    [Theory]
    [InlineData("chapters")]
    [InlineData("resources")]
    public async Task LocalFile_RequiresInitialUploadAndPreservesItUntilReplacedOrRemoved(string collection)
    {
        var teacher = await TestDataSeeder.CreateUserAsync(factory.Services, TestDataSeeder.RandomName(),
            $"T!{Guid.NewGuid():N}8a", role: Role.Teacher);
        using var client = factory.CreateClient();
        using var login = await client.PostAsJsonAsync("/api/account/login",
            new LoginModel { UserName = teacher.UserName, Password = teacher.Password });
        login.EnsureSuccessStatusCode();

        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var course = new TrainingCourse
        {
            Title = "Local course files",
            Teachers = [new TrainingCourseTeacher { TeacherId = teacher.Id }]
        };
        var original = new LocalFile { Name = "original.mp4", Hash = NewHash() };
        var replacement = new LocalFile { Name = "replacement.mp4", Hash = NewHash() };
        db.AddRange(course, original, replacement);
        await db.SaveChangesAsync();

        var path = $"/api/admin/training/courses/{course.Id}/{collection}";
        object Local(string title, string? hash) => collection == "chapters"
            ? new { title, videoProvider = "LocalFile", videoFileHash = hash }
            : new { title, type = "File", localFileHash = hash };

        using var missing = await client.PostAsJsonAsync(path, Local("Missing", null));
        Assert.Equal(HttpStatusCode.BadRequest, missing.StatusCode);
        using var created = await client.PostAsJsonAsync(path, Local("Original", original.Hash));
        created.EnsureSuccessStatusCode();
        var id = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetInt32();
        var item = $"{path}/{id}";

        async Task AssertSaved(string title, int? fileId)
        {
            var saved = collection == "chapters"
                ? await db.TrainingCourseChapters.AsNoTracking().Where(c => c.Id == id)
                    .Select(c => new { c.Title, FileId = c.VideoFileId }).SingleAsync()
                : await db.TrainingCourseResources.AsNoTracking().Where(r => r.Id == id)
                    .Select(r => new { r.Title, FileId = r.LocalFileId }).SingleAsync();
            Assert.Equal(title, saved.Title);
            Assert.Equal(fileId, saved.FileId);
        }

        using var renamed = await client.PutAsJsonAsync(item, Local("Renamed", null));
        renamed.EnsureSuccessStatusCode();
        await AssertSaved("Renamed", original.Id);

        using var unknown = await client.PutAsJsonAsync(item, Local("Invalid", NewHash()));
        Assert.Equal(HttpStatusCode.BadRequest, unknown.StatusCode);
        await AssertSaved("Renamed", original.Id);

        using var replaced = await client.PutAsJsonAsync(item, Local("Replaced", replacement.Hash));
        replaced.EnsureSuccessStatusCode();
        await AssertSaved("Replaced", replacement.Id);

        object clear = collection == "chapters"
            ? new { title = "Cleared", videoProvider = "None", videoFileHash = replacement.Hash }
            : new { title = "Cleared", type = "Link", externalUrl = "https://example.org", localFileHash = replacement.Hash };
        using var removed = await client.PutAsJsonAsync(item, clear);
        removed.EnsureSuccessStatusCode();
        await AssertSaved("Cleared", null);

        using var missingReplacement = await client.PutAsJsonAsync(item, Local("Missing again", null));
        Assert.Equal(HttpStatusCode.BadRequest, missingReplacement.StatusCode);
        await AssertSaved("Cleared", null);
    }

    private static string NewHash() => Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
}
