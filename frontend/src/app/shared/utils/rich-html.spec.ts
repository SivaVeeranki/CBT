import { sanitizeRichHtml } from './rich-html';

describe('sanitizeRichHtml', () => {
  it('keeps formatting the editor produces', () => {
    const html = '<h3>Step 1</h3><p><b>Bold</b> and <a href="https://example.com">link</a></p><table><tbody><tr><td>x</td></tr></tbody></table>';
    expect(sanitizeRichHtml(html)).toBe(html);
  });

  it('removes scripts, event handlers and unsafe links', () => {
    const html = '<p onclick="alert(1)">Hi<script>alert(2)</script></p><a href="javascript:alert(3)">x</a><img src="x.svg" onerror="alert(4)">';
    expect(sanitizeRichHtml(html)).toBe('<p>Hi</p><a>x</a><img>');
  });

  it('unwraps unknown elements but keeps their text', () => {
    expect(sanitizeRichHtml('<p><o:p>Word</o:p> text</p>')).toBe('<p>Word text</p>');
  });

  it('keeps embedded images', () => {
    const html = '<img src="data:image/png;base64,AAAA" alt="a">';
    expect(sanitizeRichHtml(html)).toBe(html);
  });
});
