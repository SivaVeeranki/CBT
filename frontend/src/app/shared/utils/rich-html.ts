/**
 * Client-side clean-up for HTML that enters the rich-text editor from the
 * clipboard or the HTML source view.
 *
 * It mirrors the API's allow-list (HtmlContentSanitizer) closely enough that
 * what the author sees is what will be saved. The API sanitises again on save,
 * so this is a convenience, never the security boundary.
 */
const ALLOWED_TAGS = new Set([
  'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'P', 'DIV', 'BR', 'UL', 'OL', 'LI',
  'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'PRE', 'CODE', 'TABLE', 'THEAD', 'TBODY', 'TFOOT',
  'TR', 'TD', 'TH', 'IMG', 'A', 'SPAN', 'HR', 'SUB', 'SUP', 'FONT',
]);

const ALLOWED_ATTRIBUTES = new Set(['src', 'alt', 'href', 'colspan', 'rowspan', 'color', 'size', 'face', 'style', 'target', 'rel']);

/** Elements removed together with everything inside them. */
const DROPPED_WITH_CONTENT = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'META', 'LINK', 'TITLE', 'HEAD']);

const SAFE_HREF = /^(https?:|mailto:)/i;
const SAFE_SRC = /^(https?:|data:image\/(png|jpe?g|gif|webp);)/i;

/** Returns `html` with disallowed elements and attributes removed. */
export function sanitizeRichHtml(html: string, doc: Document = document): string {
  const template = doc.createElement('template');
  template.innerHTML = html;
  cleanChildren(template.content, doc);
  return template.innerHTML;
}

function cleanChildren(parent: ParentNode, doc: Document): void {
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === Node.COMMENT_NODE) {
      node.remove();
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      continue;
    }
    const element = node as Element;
    if (DROPPED_WITH_CONTENT.has(element.tagName)) {
      element.remove();
      continue;
    }
    cleanChildren(element, doc);
    if (!ALLOWED_TAGS.has(element.tagName)) {
      // Keep the text of unknown wrappers (e.g. Word's <o:p>), drop the tag.
      element.replaceWith(...Array.from(element.childNodes));
      continue;
    }
    cleanAttributes(element);
  }
}

function cleanAttributes(element: Element): void {
  for (const { name, value } of Array.from(element.attributes)) {
    const lower = name.toLowerCase();
    const unsafeUrl =
      (lower === 'href' && !SAFE_HREF.test(value.trim())) || (lower === 'src' && !SAFE_SRC.test(value.trim()));
    if (!ALLOWED_ATTRIBUTES.has(lower) || unsafeUrl) {
      element.removeAttribute(name);
    }
  }
  if (element.tagName === 'A' && element.getAttribute('target') === '_blank') {
    element.setAttribute('rel', 'noopener noreferrer');
  }
}
