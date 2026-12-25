using System.Security.Claims;
using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Domain.Entities;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Ihi.Cbt.Infrastructure.Security;

/// <summary>Issues HMAC-signed JWT access tokens.</summary>
internal sealed class JwtTokenService(IOptions<JwtOptions> options, TimeProvider clock) : ITokenService
{
    private readonly JsonWebTokenHandler handler = new();

    public AccessToken CreateToken(AppUser user)
    {
        var settings = options.Value;
        var now = clock.GetUtcNow().UtcDateTime;
        var expires = now.AddMinutes(settings.AccessTokenMinutes);

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = settings.Issuer,
            Audience = settings.Audience,
            IssuedAt = now,
            NotBefore = now,
            Expires = expires,
            Subject = new ClaimsIdentity(
            [
                new Claim(CbtClaimTypes.UserId, user.Id.ToString(System.Globalization.CultureInfo.InvariantCulture)),
                new Claim(CbtClaimTypes.LoginId, user.LoginId),
                new Claim(CbtClaimTypes.Name, user.DisplayName),
                new Claim(CbtClaimTypes.Role, user.Role.ToString()),
            ]),
            SigningCredentials = new SigningCredentials(settings.CreateSigningKey(), SecurityAlgorithms.HmacSha256),
        };

        return new AccessToken(handler.CreateToken(descriptor), expires);
    }
}
