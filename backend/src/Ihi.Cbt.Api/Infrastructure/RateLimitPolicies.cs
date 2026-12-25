using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace Ihi.Cbt.Api.Infrastructure;

/// <summary>
/// Per-client limits on the anonymous account endpoints, which slow down
/// password guessing and stop the reset form being used to spam mailboxes.
/// </summary>
internal static class RateLimitPolicies
{
    public const string SignIn = "sign-in";
    public const string PasswordReset = "password-reset";

    public static IServiceCollection AddCbtRateLimiting(this IServiceCollection services)
    {
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            // 10 sign-in attempts per client address per minute.
            options.AddPolicy(SignIn, context => RateLimitPartition.GetFixedWindowLimiter(
                ClientKey(context),
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));

            // 10 reset requests / checks / resets per client address per 15 minutes.
            options.AddPolicy(PasswordReset, context => RateLimitPartition.GetFixedWindowLimiter(
                ClientKey(context),
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(15), QueueLimit = 0 }));
        });
        return services;
    }

    private static string ClientKey(HttpContext context) =>
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
}
