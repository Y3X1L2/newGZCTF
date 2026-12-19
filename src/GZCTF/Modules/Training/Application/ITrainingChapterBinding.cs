namespace GZCTF.Modules.Training.Application;

public enum ChapterBindingResult
{
    Saved,
    ChallengeNotFound,
    InvalidChapter,
    Stale
}

public interface ITrainingChapterBinding
{
    Task<ChapterBindingResult> ChangeAsync(int courseId, int exerciseChallengeId,
        int? previousChapterId, int? chapterId, CancellationToken token);
}
