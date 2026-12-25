using System.Globalization;
using System.Security.Claims;
using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Domain.Enums;
using Ihi.Cbt.Infrastructure.Security;

namespace Ihi.Cbt.Api.Infrastructure;

/// <summary>Reads the signed-in user from the JWT claims of the current request.</summary>
internal sealed class HttpCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private const string SystemUser = "SYSTEM";

    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public int UserId =>
        int.TryParse(Principal?.FindFirstValue(CbtClaimTypes.UserId), NumberStyles.Integer, CultureInfo.InvariantCulture, out var id) ? id : 0;

    public string LoginId => IsAuthenticated ? Principal!.FindFirstValue(CbtClaimTypes.LoginId) ?? SystemUser : SystemUser;

    public UserRole Role =>
        Enum.TryParse<UserRole>(Principal?.FindFirstValue(CbtClaimTypes.Role), out var role) ? role : UserRole.Engineer;
}
