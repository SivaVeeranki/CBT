using System.Security.Cryptography;
using System.Text;
using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ihi.Cbt.Application.Auth;

/// <summary>
/// "Forgot password": e-mails a single-use, time-limited reset link and sets
/// the new password when the link is used.
///
/// Security notes:
/// - A request always looks the same to the caller, whether or not the user
///   exists or has an e-mail address, so the form cannot be used to discover
///   accounts.
/// - The token is 256 random bits; only its SHA-256 is stored.
/// - A new request, a successful reset or expiry makes earlier links unusable.
/// - The API rate-limits these endpoints per client address.
/// </summary>
public sealed class PasswordResetService(
    ICbtDbContext db,
    IPasswordService passwords,
    IEmailSender email,
    IOptions<PasswordResetOptions> options,
    TimeProvider clock,
    ILogger<PasswordResetService> logger)
{
    /// <summary>Message for any link that cannot be used; deliberately the same for every reason.</summary>
    public const string InvalidLinkMessage = "This reset link is invalid or has expired. Please request a new one.";

    private readonly PasswordResetOptions settings = options.Value;

    /// <summary>Creates a reset link and e-mails it, when the user can receive one.</summary>
    public async Task RequestAsync(ForgotPasswordRequest request, string? clientAddress, CancellationToken cancellationToken)
    {
        var loginId = request.LoginId.Trim().ToLowerInvariant();
        var now = clock.GetUtcNow().UtcDateTime;

        var user = await db.Users.FirstOrDefaultAsync(u => u.LoginId == loginId && u.IsEnabled, cancellationToken);
        if (user is null || string.IsNullOrWhiteSpace(user.Email))
        {
            logger.LogInformation("Password reset requested for {LoginId}: no enabled user with an e-mail address", loginId);
            return;
        }

        var openTokens = await db.PasswordResetTokens
            .Where(t => t.UserId == user.Id && t.UsedAt == null && t.ExpiresAt > now)
            .ToListAsync(cancellationToken);

        // Repeated clicks on "Send" do not flood the user's mailbox.
        if (openTokens.Any(t => t.CreatedAt > now.AddSeconds(-settings.MinimumIntervalSeconds)))
        {
            logger.LogInformation("Password reset for {LoginId} skipped: a link was sent moments ago", loginId);
            return;
        }

        // Only the newest link works.
        foreach (var previous in openTokens)
        {
            previous.UsedAt = now;
        }

        var token = CreateToken();
        db.PasswordResetTokens.Add(new PasswordResetToken
        {
            UserId = user.Id,
            TokenHash = Hash(token),
            CreatedAt = now,
            ExpiresAt = now.AddMinutes(settings.TokenLifetimeMinutes),
            RequestedFrom = clientAddress,
        });
        await db.SaveChangesAsync(cancellationToken);

        try
        {
            await email.SendAsync(ComposeEmail(user, token, request.Language), cancellationToken);
            logger.LogInformation("Password reset link sent to {LoginId}", loginId);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            // The caller still gets the usual answer; operators see the failure in the log.
            logger.LogError(exception, "Password reset e-mail to {LoginId} could not be sent", loginId);
        }
    }

    /// <summary>Tells the reset page whether to show the form or the "link expired" message.</summary>
    public async Task<ResetTokenStatus> CheckAsync(ResetTokenRequest request, CancellationToken cancellationToken)
    {
        var token = await FindUsableAsync(request.Token, cancellationToken);
        return new ResetTokenStatus(token is not null, token?.ExpiresAt);
    }

    /// <summary>Sets the new password and closes every open link of the user.</summary>
    public async Task ResetAsync(ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        var token = await FindUsableAsync(request.Token, cancellationToken)
                    ?? throw new RequestValidationException("token", InvalidLinkMessage);
        var user = token.User;

        var problems = PasswordPolicy.Validate(request.NewPassword, user.LoginId);
        if (problems.Count > 0)
        {
            throw new RequestValidationException(new Dictionary<string, string[]> { ["newPassword"] = [.. problems] });
        }

        var now = clock.GetUtcNow().UtcDateTime;
        user.PasswordHash = passwords.Hash(user, request.NewPassword);

        var openTokens = await db.PasswordResetTokens
            .Where(t => t.UserId == user.Id && t.UsedAt == null)
            .ToListAsync(cancellationToken);
        foreach (var open in openTokens)
        {
            open.UsedAt = now;
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Password reset completed for {LoginId}", user.LoginId);
    }

    /// <summary>The token's row when it exists, is unused and unexpired, and its user is enabled.</summary>
    private async Task<PasswordResetToken?> FindUsableAsync(string token, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        var hash = Hash(token.Trim());
        var row = await db.PasswordResetTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == hash, cancellationToken);

        return row is not null && row.User.IsEnabled && row.IsUsable(clock.GetUtcNow().UtcDateTime) ? row : null;
    }

    /// <summary>256 random bits, URL-safe Base64 without padding (43 characters).</summary>
    internal static string CreateToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    internal static string Hash(string token) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    private EmailMessage ComposeEmail(AppUser user, string token, string? language)
    {
        var link = $"{settings.ResetPageUrl}?token={Uri.EscapeDataString(token)}";
        var minutes = settings.TokenLifetimeMinutes;

        if (string.Equals(language, "ja", StringComparison.OrdinalIgnoreCase))
        {
            return new EmailMessage(
                user.Email!,
                "【IHI CBT】パスワード再設定のご案内",
                $"""
                {user.DisplayName} 様

                IHI CBT（Computer Based Training）のパスワード再設定のリクエストを受け付けました。
                次のリンクから新しいパスワードを設定してください（有効期限：{minutes}分、1回のみ使用可）。

                {link}

                このリクエストに心当たりがない場合は、このメールを破棄してください。パスワードは変更されません。
                """);
        }

        return new EmailMessage(
            user.Email!,
            "IHI CBT: reset your password",
            $"""
            Hello {user.DisplayName},

            We received a request to reset your IHI CBT (Computer Based Training) password.
            Use the link below to choose a new password. It works once and expires in {minutes} minutes.

            {link}

            If you did not ask for this, you can ignore this e-mail. Your password will not change.
            """);
    }
}
