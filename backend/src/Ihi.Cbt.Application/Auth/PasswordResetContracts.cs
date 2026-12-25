using System.ComponentModel.DataAnnotations;

namespace Ihi.Cbt.Application.Auth;

/// <summary>Asks for a reset link. <paramref name="Language"/> ("en" / "ja") picks the e-mail language.</summary>
public sealed record ForgotPasswordRequest(
    [Required, StringLength(100)] string LoginId,
    [StringLength(5)] string? Language = null);

/// <summary>A token from a reset link, checked before the new-password form is shown.</summary>
public sealed record ResetTokenRequest([Required, StringLength(100)] string Token);

/// <summary>Whether a reset link can still be used.</summary>
public sealed record ResetTokenStatus(bool Valid, DateTime? ExpiresAtUtc);

/// <summary>Sets a new password with a token from a reset link.</summary>
public sealed record ResetPasswordRequest(
    [Required, StringLength(100)] string Token,
    [Required, StringLength(PasswordPolicy.MaximumLength)] string NewPassword);
