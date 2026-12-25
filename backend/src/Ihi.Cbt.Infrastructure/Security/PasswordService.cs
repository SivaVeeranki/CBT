using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Domain.Entities;
using Microsoft.AspNetCore.Identity;

namespace Ihi.Cbt.Infrastructure.Security;

/// <summary>PBKDF2 password hashing from ASP.NET Core Identity.</summary>
internal sealed class PasswordService : IPasswordService
{
    private readonly PasswordHasher<AppUser> hasher = new();

    public string Hash(AppUser user, string password) => hasher.HashPassword(user, password);

    public bool Verify(AppUser user, string password, out bool needsRehash)
    {
        var result = hasher.VerifyHashedPassword(user, user.PasswordHash ?? string.Empty, password);
        needsRehash = result == PasswordVerificationResult.SuccessRehashNeeded;
        return result != PasswordVerificationResult.Failed;
    }
}
