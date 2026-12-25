namespace Ihi.Cbt.Infrastructure.Email;

/// <summary>Binds the "Email" configuration section.</summary>
public sealed class EmailOptions
{
    public const string SectionName = "Email";

    /// <summary>Sender address, e.g. cbt-noreply@ihi.co.jp.</summary>
    public string From { get; set; } = string.Empty;

    public string FromName { get; set; } = "IHI CBT";

    /// <summary>SMTP relay host. Leave empty when <see cref="PickupDirectory"/> is used.</summary>
    public string Host { get; set; } = string.Empty;

    public int Port { get; set; } = 587;

    public bool EnableSsl { get; set; } = true;

    /// <summary>SMTP account; leave empty for an anonymous internal relay. Keep the password in a secret store.</summary>
    public string? UserName { get; set; }

    public string? Password { get; set; }

    /// <summary>
    /// Development: write each message as an .eml file to this folder instead
    /// of sending it. Takes precedence over <see cref="Host"/>.
    /// </summary>
    public string? PickupDirectory { get; set; }
}
