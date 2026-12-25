namespace Ihi.Cbt.Application.Abstractions;

/// <summary>A plain-text e-mail, optionally with an HTML alternative.</summary>
public sealed record EmailMessage(string To, string Subject, string TextBody, string? HtmlBody = null);

/// <summary>Sends e-mail (SMTP in production; a pickup folder in development).</summary>
public interface IEmailSender
{
    Task SendAsync(EmailMessage message, CancellationToken cancellationToken);
}
