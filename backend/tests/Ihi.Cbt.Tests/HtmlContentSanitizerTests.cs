using Ihi.Cbt.Infrastructure.Content;

namespace Ihi.Cbt.Tests;

public sealed class HtmlContentSanitizerTests
{
    private readonly HtmlContentSanitizer sanitizer = new();

    [Fact]
    public void Keeps_editor_formatting()
    {
        const string html = "<h3>Step 1</h3><p><b>Install</b> the <u>lockring</u>.</p><table><tbody><tr><td colspan=\"2\">x</td></tr></tbody></table>";

        Assert.Equal(html, sanitizer.Sanitize(html));
    }

    [Fact]
    public void Removes_scripts_and_event_handlers()
    {
        var result = sanitizer.Sanitize("<p onclick=\"alert(1)\">Text</p><script>alert(1)</script>");

        Assert.Equal("<p>Text</p>", result);
    }

    [Fact]
    public void Allows_data_uri_images_but_not_data_uri_links()
    {
        var result = sanitizer.Sanitize(
            "<img src=\"data:image/png;base64,iVBORw0KGgo=\"><a href=\"data:text/html;base64,PHNjcmlwdD4=\">x</a>")!;

        Assert.Contains("src=\"data:image/png;base64,iVBORw0KGgo=\"", result, StringComparison.Ordinal);
        Assert.DoesNotContain("data:text/html", result, StringComparison.Ordinal);
    }

    [Fact]
    public void Links_open_in_a_new_tab()
    {
        var result = sanitizer.Sanitize("<a href=\"https://www.ihi.co.jp\">IHI</a>")!;

        Assert.Contains("target=\"_blank\"", result, StringComparison.Ordinal);
        Assert.Contains("rel=\"noopener noreferrer\"", result, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    [InlineData("<script>x</script>")]
    public void Empty_results_become_null(string? html) => Assert.Null(sanitizer.Sanitize(html));
}
