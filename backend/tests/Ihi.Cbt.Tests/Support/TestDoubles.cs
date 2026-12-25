using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Tests.Support;

/// <summary>A configurable signed-in user.</summary>
internal sealed class FakeCurrentUser(UserRole role, int userId = 1) : ICurrentUser
{
    public bool IsAuthenticated => true;

    public int UserId { get; } = userId;

    public string LoginId => $"test.{Role.ToString().ToLowerInvariant()}";

    public UserRole Role { get; set; } = role;
}

/// <summary>Stands in for the PL/SQL package; counts version bumps.</summary>
internal sealed class FakeTrainingWorkflow : ITrainingWorkflow
{
    public int Version { get; private set; } = 1;

    public List<string> Summaries { get; } = [];

    public Task<int> BumpVersionAsync(int trainingId, string summary, CancellationToken cancellationToken)
    {
        Summaries.Add(summary);
        return Task.FromResult(++Version);
    }

    public Task<int> PublishAsync(int trainingId, CancellationToken cancellationToken) => Task.FromResult(Version);

    public Task RecordCompletionAsync(int userId, int trainingId, TrainingMode mode, CancellationToken cancellationToken) =>
        Task.CompletedTask;
}

/// <summary>Sanitiser that passes HTML through unchanged (the real one has its own tests).</summary>
internal sealed class PassThroughSanitizer : IHtmlContentSanitizer
{
    public string? Sanitize(string? html) => html;
}

/// <summary>Collects e-mails instead of sending them.</summary>
internal sealed class FakeEmailSender : IEmailSender
{
    public List<EmailMessage> Sent { get; } = [];

    public bool Fail { get; set; }

    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        if (Fail)
        {
            throw new InvalidOperationException("SMTP is down.");
        }
        Sent.Add(message);
        return Task.CompletedTask;
    }
}

/// <summary>Readable stand-in for password hashing: "hash:" + password.</summary>
internal sealed class FakePasswordService : IPasswordService
{
    public string Hash(Ihi.Cbt.Domain.Entities.AppUser user, string password) => "hash:" + password;

    public bool Verify(Ihi.Cbt.Domain.Entities.AppUser user, string password, out bool needsRehash)
    {
        needsRehash = false;
        return user.PasswordHash == "hash:" + password;
    }
}

/// <summary>A clock the test moves by hand.</summary>
internal sealed class ManualClock(DateTimeOffset start) : TimeProvider
{
    public DateTimeOffset Now { get; set; } = start;

    public override DateTimeOffset GetUtcNow() => Now;

    public void Advance(TimeSpan by) => Now += by;
}
