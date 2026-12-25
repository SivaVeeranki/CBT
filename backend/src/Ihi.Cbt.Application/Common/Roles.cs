using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Application.Common;

/// <summary>Role names as they appear in the JWT role claim.</summary>
public static class Roles
{
    public const string Engineer = nameof(UserRole.Engineer);
    public const string Manager = nameof(UserRole.Manager);
    public const string Admin = nameof(UserRole.Admin);
}

/// <summary>Authorization policy names used by the controllers.</summary>
public static class Policies
{
    /// <summary>Managers and administrators.</summary>
    public const string ContentEditor = nameof(ContentEditor);

    /// <summary>Administrators only.</summary>
    public const string Administrator = nameof(Administrator);
}
