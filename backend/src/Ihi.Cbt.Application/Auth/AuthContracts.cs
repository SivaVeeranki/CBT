using System.ComponentModel.DataAnnotations;
using Ihi.Cbt.Domain.Entities;
using Ihi.Cbt.Domain.Enums;

namespace Ihi.Cbt.Application.Auth;

public sealed record LoginRequest(
    [Required, StringLength(100)] string LoginId,
    [Required, StringLength(200)] string Password);

public sealed record UserProfileDto(int Id, string LoginId, string DisplayName, UserRole Role, string? Organization)
{
    public static UserProfileDto From(AppUser user) =>
        new(user.Id, user.LoginId, user.DisplayName, user.Role, user.Organization);
}

public sealed record LoginResponse(string AccessToken, DateTime ExpiresAtUtc, UserProfileDto User);
