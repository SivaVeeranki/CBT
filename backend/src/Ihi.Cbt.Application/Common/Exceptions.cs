namespace Ihi.Cbt.Application.Common;

/// <summary>Base type for expected failures that the API turns into ProblemDetails responses.</summary>
public abstract class AppException(string message) : Exception(message);

/// <summary>The requested record does not exist (HTTP 404).</summary>
public sealed class NotFoundException(string entity, object key)
    : AppException($"{entity} '{key}' was not found.");

/// <summary>The request conflicts with the current state or a business rule (HTTP 409).</summary>
public sealed class ConflictException(string message) : AppException(message);

/// <summary>The user is signed in but may not perform the action (HTTP 403).</summary>
public sealed class ForbiddenException(string message = "You do not have permission to perform this action.")
    : AppException(message);

/// <summary>Sign-in failed (HTTP 401). The message is intentionally generic.</summary>
public sealed class AuthenticationFailedException()
    : AppException("The user id or password is incorrect.");

/// <summary>Input failed validation (HTTP 400). Keys are request field names.</summary>
public sealed class RequestValidationException(IReadOnlyDictionary<string, string[]> errors)
    : AppException("One or more validation errors occurred.")
{
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;

    public RequestValidationException(string field, string message)
        : this(new Dictionary<string, string[]> { [field] = [message] })
    {
    }
}
