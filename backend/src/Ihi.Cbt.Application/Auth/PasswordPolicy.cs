namespace Ihi.Cbt.Application.Auth;

/// <summary>
/// Rules for new passwords. The web app shows the same rules while typing;
/// this class is the authority. Messages are the English UI texts, which the
/// client also uses as translation keys.
/// </summary>
public static class PasswordPolicy
{
    public const int MinimumLength = 8;
    public const int MaximumLength = 128;

    /// <summary>Returns the rules <paramref name="password"/> breaks; empty when it is acceptable.</summary>
    public static IReadOnlyList<string> Validate(string? password, string loginId)
    {
        var problems = new List<string>();
        password ??= string.Empty;

        if (password.Length < MinimumLength || password.Length > MaximumLength)
        {
            problems.Add($"Use {MinimumLength} to {MaximumLength} characters.");
        }

        if (!password.Any(char.IsLetter) || !password.Any(char.IsDigit))
        {
            problems.Add("Include at least one letter and one number.");
        }

        // "haruto.tanaka@engineer" -> "haruto.tanaka": the name part must not appear in the password.
        var name = loginId.Split('@')[0];
        if (name.Length >= 3 && password.Contains(name, StringComparison.OrdinalIgnoreCase))
        {
            problems.Add("Do not include your user ID.");
        }

        return problems;
    }
}
