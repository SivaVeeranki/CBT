using System.Text.RegularExpressions;
using Ganss.Xss;
using Ihi.Cbt.Application.Abstractions;

namespace Ihi.Cbt.Infrastructure.Content;

/// <summary>
/// Server-side allow-list for procedure documents written in the rich-text
/// editor. Mirrors what the editor can produce: basic formatting, lists,
/// headings, tables, links and inline images (data URIs only).
/// The client sanitises too, but the server never trusts it.
/// </summary>
internal sealed partial class HtmlContentSanitizer : IHtmlContentSanitizer
{
    private static readonly string[] Tags =
    [
        "b", "strong", "i", "em", "u", "s", "strike", "p", "div", "br", "ul", "ol", "li",
        "h1", "h2", "h3", "h4", "blockquote", "pre", "code", "table", "thead", "tbody", "tfoot",
        "tr", "td", "th", "img", "a", "span", "hr", "sub", "sup", "font",
    ];

    private static readonly string[] Attributes =
        ["src", "alt", "href", "colspan", "rowspan", "color", "size", "face", "style", "target", "rel"];

    private static readonly string[] CssProperties =
        ["text-align", "color", "background-color", "font-weight", "font-style", "text-decoration", "font-size"];

    private readonly HtmlSanitizer sanitizer;

    public HtmlContentSanitizer()
    {
        sanitizer = new HtmlSanitizer(new HtmlSanitizerOptions
        {
            AllowedTags = new HashSet<string>(Tags, StringComparer.OrdinalIgnoreCase),
            AllowedAttributes = new HashSet<string>(Attributes, StringComparer.OrdinalIgnoreCase),
            AllowedCssProperties = new HashSet<string>(CssProperties, StringComparer.OrdinalIgnoreCase),
            AllowedSchemes = new HashSet<string>(["http", "https", "mailto", "data"], StringComparer.OrdinalIgnoreCase),
            UriAttributes = new HashSet<string>(["src", "href"], StringComparer.OrdinalIgnoreCase),
        });

        // data: URIs are only acceptable as embedded raster images.
        sanitizer.FilterUrl += (_, e) =>
        {
            if (e.OriginalUrl.StartsWith("data:", StringComparison.OrdinalIgnoreCase)
                && (e.Tag.NodeName != "IMG" || !DataImagePattern().IsMatch(e.OriginalUrl)))
            {
                e.SanitizedUrl = null;
            }
        };

        // Links always open in a new tab without access to the opener.
        sanitizer.PostProcessNode += (_, e) =>
        {
            if (e.Node is AngleSharp.Dom.IElement { NodeName: "A" } link)
            {
                link.SetAttribute("target", "_blank");
                link.SetAttribute("rel", "noopener noreferrer");
            }
        };
    }

    public string? Sanitize(string? html)
    {
        if (string.IsNullOrWhiteSpace(html))
        {
            return null;
        }

        var clean = sanitizer.Sanitize(html).Trim();
        return clean.Length == 0 ? null : clean;
    }

    [GeneratedRegex("^data:image/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$", RegexOptions.IgnoreCase)]
    private static partial Regex DataImagePattern();
}
