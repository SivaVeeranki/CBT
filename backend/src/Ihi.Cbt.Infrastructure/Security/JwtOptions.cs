using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace Ihi.Cbt.Infrastructure.Security;

/// <summary>Binds the "Jwt" configuration section.</summary>
public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "ihi-cbt";

    public string Audience { get; set; } = "ihi-cbt-web";

    /// <summary>HMAC-SHA256 key, at least 32 characters. Supply it through an environment variable or secret store.</summary>
    public string SigningKey { get; set; } = string.Empty;

    /// <summary>Lifetime of an access token. Defaults to one working shift.</summary>
    public int AccessTokenMinutes { get; set; } = 480;

    /// <summary>The symmetric key used both to sign (token service) and to validate (JwtBearer) tokens.</summary>
    public SymmetricSecurityKey CreateSigningKey() => new(Encoding.UTF8.GetBytes(SigningKey));
}
