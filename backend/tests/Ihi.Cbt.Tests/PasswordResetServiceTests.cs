using System.Text.RegularExpressions;
using Ihi.Cbt.Application.Auth;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Domain.Entities;
using Ihi.Cbt.Domain.Enums;
using Ihi.Cbt.Infrastructure.Persistence;
using Ihi.Cbt.Tests.Support;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Ihi.Cbt.Tests;

/// <summary>Forgot-password flow of <see cref="PasswordResetService"/>, on the in-memory provider.</summary>
public sealed class PasswordResetServiceTests : IDisposable
{
    private const string ResetPage = "https://cbt.test/reset-password";

    private readonly ManualClock clock = new(new DateTimeOffset(2026, 12, 16, 9, 0, 0, TimeSpan.Zero));
    private readonly FakeEmailSender email = new();
    private readonly CbtDbContext db;

    public PasswordResetServiceTests()
    {
        var options = new DbContextOptionsBuilder<CbtDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        db = new CbtDbContext(options, new FakeCurrentUser(UserRole.Engineer), clock);
        db.Users.AddRange(
            new AppUser { Id = 1, LoginId = "haruto.tanaka@engineer", DisplayName = "Haruto Tanaka", Role = UserRole.Engineer, Email = "haruto@example.com", PasswordHash = "hash:old-pass1", IsEnabled = true },
            new AppUser { Id = 2, LoginId = "no.mail@engineer", DisplayName = "No Mail", Role = UserRole.Engineer, PasswordHash = "hash:x", IsEnabled = true },
            new AppUser { Id = 3, LoginId = "left.company@engineer", DisplayName = "Left", Role = UserRole.Engineer, Email = "left@example.com", PasswordHash = "hash:x", IsEnabled = false });
        db.SaveChanges();
    }

    public void Dispose() => db.Dispose();

    private PasswordResetService CreateService() => new(
        db,
        new FakePasswordService(),
        email,
        Options.Create(new PasswordResetOptions { ResetPageUrl = ResetPage, TokenLifetimeMinutes = 30, MinimumIntervalSeconds = 60 }),
        clock,
        NullLogger<PasswordResetService>.Instance);

    private Task Request(string loginId, string? language = null) =>
        CreateService().RequestAsync(new ForgotPasswordRequest(loginId, language), "127.0.0.1", CancellationToken.None);

    /// <summary>The token from the link in the last e-mail.</summary>
    private string LastToken() =>
        Uri.UnescapeDataString(Regex.Match(email.Sent[^1].TextBody, @"\?token=(\S+)").Groups[1].Value);

    [Fact]
    public async Task Sends_a_link_and_stores_only_the_token_hash()
    {
        await Request(" Haruto.Tanaka@Engineer ");

        var message = Assert.Single(email.Sent);
        Assert.Equal("haruto@example.com", message.To);
        Assert.Contains(ResetPage + "?token=", message.TextBody);

        var token = LastToken();
        var row = await db.PasswordResetTokens.SingleAsync();
        Assert.Equal(43, token.Length);
        Assert.NotEqual(token, row.TokenHash);
        Assert.Equal(PasswordResetService.Hash(token), row.TokenHash);
        Assert.Equal(clock.Now.UtcDateTime.AddMinutes(30), row.ExpiresAt);
    }

    [Theory]
    [InlineData("nobody@engineer")]
    [InlineData("no.mail@engineer")]
    [InlineData("left.company@engineer")]
    public async Task Unknown_disabled_or_mailless_users_get_no_email_and_no_error(string loginId)
    {
        await Request(loginId);

        Assert.Empty(email.Sent);
        Assert.Empty(db.PasswordResetTokens);
    }

    [Fact]
    public async Task Japanese_requests_get_a_japanese_email()
    {
        await Request("haruto.tanaka@engineer", "ja");

        Assert.Contains("パスワード", email.Sent[0].Subject);
    }

    [Fact]
    public async Task Repeated_requests_within_a_minute_send_one_email_and_a_later_one_replaces_the_link()
    {
        await Request("haruto.tanaka@engineer");
        var first = LastToken();
        await Request("haruto.tanaka@engineer");
        Assert.Single(email.Sent);

        clock.Advance(TimeSpan.FromMinutes(2));
        await Request("haruto.tanaka@engineer");
        Assert.Equal(2, email.Sent.Count);

        var service = CreateService();
        Assert.False((await service.CheckAsync(new ResetTokenRequest(first), CancellationToken.None)).Valid);
        Assert.True((await service.CheckAsync(new ResetTokenRequest(LastToken()), CancellationToken.None)).Valid);
    }

    [Fact]
    public async Task Reset_sets_the_password_once()
    {
        await Request("haruto.tanaka@engineer");
        var token = LastToken();
        var service = CreateService();

        await service.ResetAsync(new ResetPasswordRequest(token, "NewPass2026"), CancellationToken.None);

        Assert.Equal("hash:NewPass2026", (await db.Users.SingleAsync(u => u.Id == 1)).PasswordHash);
        var reuse = await Assert.ThrowsAsync<RequestValidationException>(
            () => service.ResetAsync(new ResetPasswordRequest(token, "Another2026"), CancellationToken.None));
        Assert.True(reuse.Errors.ContainsKey("token"));
    }

    [Fact]
    public async Task Expired_links_are_rejected()
    {
        await Request("haruto.tanaka@engineer");
        clock.Advance(TimeSpan.FromMinutes(31));

        var service = CreateService();
        Assert.False((await service.CheckAsync(new ResetTokenRequest(LastToken()), CancellationToken.None)).Valid);
        await Assert.ThrowsAsync<RequestValidationException>(
            () => service.ResetAsync(new ResetPasswordRequest(LastToken(), "NewPass2026"), CancellationToken.None));
    }

    [Fact]
    public async Task Weak_passwords_are_rejected_and_the_link_stays_usable()
    {
        await Request("haruto.tanaka@engineer");
        var service = CreateService();

        var error = await Assert.ThrowsAsync<RequestValidationException>(
            () => service.ResetAsync(new ResetPasswordRequest(LastToken(), "short"), CancellationToken.None));

        Assert.True(error.Errors.ContainsKey("newPassword"));
        Assert.True((await service.CheckAsync(new ResetTokenRequest(LastToken()), CancellationToken.None)).Valid);
    }

    [Fact]
    public async Task A_failing_mail_server_does_not_change_the_answer()
    {
        email.Fail = true;

        await Request("haruto.tanaka@engineer");

        Assert.Single(db.PasswordResetTokens);
    }
}

/// <summary>Rules for new passwords.</summary>
public sealed class PasswordPolicyTests
{
    [Theory]
    [InlineData("Engine2026")]
    [InlineData("ファン2026abc")]
    public void Accepts_good_passwords(string password) =>
        Assert.Empty(PasswordPolicy.Validate(password, "haruto.tanaka@engineer"));

    [Theory]
    [InlineData("abc123", "Use 8 to 128 characters.")]
    [InlineData("onlyletters", "Include at least one letter and one number.")]
    [InlineData("12345678", "Include at least one letter and one number.")]
    [InlineData("Haruto.Tanaka99", "Do not include your user ID.")]
    public void Rejects_weak_passwords(string password, string expected) =>
        Assert.Contains(expected, PasswordPolicy.Validate(password, "haruto.tanaka@engineer"));
}
