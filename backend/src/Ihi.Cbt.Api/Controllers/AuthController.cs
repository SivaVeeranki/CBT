using Ihi.Cbt.Api.Infrastructure;
using Ihi.Cbt.Application.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Ihi.Cbt.Api.Controllers;

/// <summary>Sign-in, the signed-in user's profile and password reset.</summary>
[ApiController]
[Route("api/auth")]
public sealed class AuthController(AuthService auth, PasswordResetService passwordReset) : ControllerBase
{
    /// <summary>Signs in with user id and password and returns a JWT access token.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.SignIn)]
    [ProducesResponseType<LoginResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<LoginResponse> Login(LoginRequest request, CancellationToken cancellationToken) =>
        auth.LoginAsync(request, cancellationToken);

    /// <summary>Returns the profile of the signed-in user.</summary>
    [HttpGet("me")]
    public Task<UserProfileDto> Me(CancellationToken cancellationToken) =>
        auth.GetProfileAsync(cancellationToken);

    /// <summary>
    /// E-mails a password reset link to the user, if the account exists and has
    /// an e-mail address. Always answers 202 so accounts cannot be discovered.
    /// </summary>
    [HttpPost("forgot-password")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.PasswordReset)]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest request, CancellationToken cancellationToken)
    {
        await passwordReset.RequestAsync(request, HttpContext.Connection.RemoteIpAddress?.ToString(), cancellationToken);
        return Accepted();
    }

    /// <summary>Checks whether a reset link can still be used (before showing the new-password form).</summary>
    [HttpPost("reset-password/check")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.PasswordReset)]
    [ProducesResponseType<ResetTokenStatus>(StatusCodes.Status200OK)]
    public Task<ResetTokenStatus> CheckResetToken(ResetTokenRequest request, CancellationToken cancellationToken) =>
        passwordReset.CheckAsync(request, cancellationToken);

    /// <summary>Sets a new password using the token from a reset link. The link stops working afterwards.</summary>
    [HttpPost("reset-password")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.PasswordReset)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        await passwordReset.ResetAsync(request, cancellationToken);
        return NoContent();
    }
}
