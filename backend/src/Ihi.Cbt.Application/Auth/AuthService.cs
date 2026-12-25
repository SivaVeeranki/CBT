using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Ihi.Cbt.Application.Auth;

/// <summary>Sign-in and profile use cases.</summary>
public sealed class AuthService(
    ICbtDbContext db,
    ICurrentUser currentUser,
    IPasswordService passwords,
    ITokenService tokens,
    TimeProvider clock,
    ILogger<AuthService> logger)
{
    /// <summary>Verifies credentials and issues an access token.</summary>
    public async Task<LoginResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken)
    {
        var loginId = request.LoginId.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.LoginId == loginId, cancellationToken);

        if (user is null || !user.IsEnabled || user.PasswordHash is null
            || !passwords.Verify(user, request.Password, out var needsRehash))
        {
            logger.LogWarning("Failed sign-in attempt for {LoginId}", loginId);
            throw new AuthenticationFailedException();
        }

        if (needsRehash)
        {
            user.PasswordHash = passwords.Hash(user, request.Password);
        }

        user.LastLoginAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(cancellationToken);

        var token = tokens.CreateToken(user);
        logger.LogInformation("User {LoginId} signed in as {Role}", user.LoginId, user.Role);
        return new LoginResponse(token.Token, token.ExpiresAtUtc, UserProfileDto.From(user));
    }

    /// <summary>Profile of the signed-in user.</summary>
    public async Task<UserProfileDto> GetProfileAsync(CancellationToken cancellationToken)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == currentUser.UserId && u.IsEnabled, cancellationToken)
                   ?? throw new NotFoundException("User", currentUser.UserId);
        return UserProfileDto.From(user);
    }
}
