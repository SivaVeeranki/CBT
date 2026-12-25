using Ihi.Cbt.Domain.Entities;

namespace Ihi.Cbt.Application.Abstractions;

/// <summary>An issued access token.</summary>
public sealed record AccessToken(string Token, DateTime ExpiresAtUtc);

/// <summary>Issues signed JWT access tokens.</summary>
public interface ITokenService
{
    AccessToken CreateToken(AppUser user);
}

/// <summary>Hashes and verifies user passwords.</summary>
public interface IPasswordService
{
    string Hash(AppUser user, string password);

    /// <summary>Verifies a password. <paramref name="needsRehash"/> is true when the stored hash uses outdated settings.</summary>
    bool Verify(AppUser user, string password, out bool needsRehash);
}
