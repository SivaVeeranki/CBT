namespace Ihi.Cbt.Application.Abstractions;

/// <summary>Allow-list HTML sanitiser for rich-text procedure documents.</summary>
public interface IHtmlContentSanitizer
{
    /// <summary>Returns safe HTML, or null when the input is empty after cleaning.</summary>
    string? Sanitize(string? html);
}
