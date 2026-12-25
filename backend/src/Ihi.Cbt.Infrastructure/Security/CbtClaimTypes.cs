namespace Ihi.Cbt.Infrastructure.Security;

/// <summary>Short JWT claim names used in our tokens (inbound claim mapping is disabled).</summary>
public static class CbtClaimTypes
{
    public const string UserId = "sub";
    public const string LoginId = "login";
    public const string Name = "name";
    public const string Role = "role";
}
