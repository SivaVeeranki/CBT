namespace Ihi.Cbt.Domain.Entities;

/// <summary>
/// A single-use password reset link sent to a user. Only the SHA-256 hash of
/// the token is stored, so a copy of the table cannot be used to reset
/// passwords.
/// </summary>
public class PasswordResetToken
{
    public long Id { get; set; }

    public int UserId { get; set; }

    public AppUser User { get; set; } = null!;

    /// <summary>Lower-case hex SHA-256 of the token sent by e-mail.</summary>
    public string TokenHash { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public DateTime ExpiresAt { get; set; }

    /// <summary>Set when the token was used, or replaced by a newer request.</summary>
    public DateTime? UsedAt { get; set; }

    /// <summary>Client address of the request, for the audit trail.</summary>
    public string? RequestedFrom { get; set; }

    public bool IsUsable(DateTime nowUtc) => UsedAt is null && ExpiresAt > nowUtc;
}
