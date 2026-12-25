using Ihi.Cbt.Domain.Common;
using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Domain.Entities;

/// <summary>A person who can sign in to the CBT application.</summary>
public class AppUser : AuditableEntity
{
    public int Id { get; set; }

    /// <summary>Unique, lower-case sign-in name.</summary>
    public string LoginId { get; set; } = string.Empty;

    public string DisplayName { get; set; } = string.Empty;

    public UserRole Role { get; set; }

    public string? Organization { get; set; }

    /// <summary>Address for account e-mails such as password reset links. Optional.</summary>
    public string? Email { get; set; }

    /// <summary>ASP.NET Core Identity password hash (PBKDF2). Null until a password is set.</summary>
    public string? PasswordHash { get; set; }

    public bool IsEnabled { get; set; } = true;

    public DateTime? LastLoginAt { get; set; }
}
