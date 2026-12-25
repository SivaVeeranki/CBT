namespace Ihi.Cbt.Application.Auth;

/// <summary>Binds the "PasswordReset" configuration section.</summary>
public sealed class PasswordResetOptions
{
    public const string SectionName = "PasswordReset";

    /// <summary>
    /// Address of the web app's reset page; the token is appended as
    /// <c>?token=…</c>. Example: https://cbt.ihi.local/reset-password
    /// </summary>
    public string ResetPageUrl { get; set; } = string.Empty;

    /// <summary>How long an e-mailed link stays valid.</summary>
    public int TokenLifetimeMinutes { get; set; } = 30;

    /// <summary>A new link is not sent to the same user more often than this.</summary>
    public int MinimumIntervalSeconds { get; set; } = 60;
}
