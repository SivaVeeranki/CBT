using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Application.Abstractions;

/// <summary>The user behind the current request.</summary>
public interface ICurrentUser
{
    bool IsAuthenticated { get; }

    int UserId { get; }

    /// <summary>Login id used for audit columns. "SYSTEM" for background work.</summary>
    string LoginId { get; }

    UserRole Role { get; }

    bool IsAdmin => IsAuthenticated && Role == UserRole.Admin;

    /// <summary>Managers and administrators may edit training content.</summary>
    bool CanEditContent => IsAuthenticated && Role is UserRole.Admin or UserRole.Manager;
}
