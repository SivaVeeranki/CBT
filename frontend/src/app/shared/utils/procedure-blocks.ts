/**
 * Splits procedure HTML into one block per step heading.
 *
 * Procedures are written in the rich-text editor as "<h3>Step 1</h3><p>…</p>
 * <h3>Step 2</h3>…". The viewer shows every step as its own block (label,
 * text, a rule on the left and a divider between blocks), so the flat HTML is
 * regrouped into `<section class="cbt-proc-step">` elements. Content before
 * the first heading becomes a block without a label. The input is already
 * sanitised by the API; this only moves existing nodes around.
 */
export function groupProcedureSteps(html: string, doc: Document = document): string {
  const source = doc.createElement('div');
  source.innerHTML = html;
  if (!source.querySelector(':scope > h3')) {
    return html;
  }

  const output = doc.createElement('div');
  let block: HTMLElement | null = null;
  for (const node of Array.from(source.childNodes)) {
    const isHeading = node.nodeType === Node.ELEMENT_NODE && (node as Element).tagName === 'H3';
    const isBlank = node.nodeType === Node.TEXT_NODE && !node.textContent?.trim();
    if (isHeading || (!block && !isBlank)) {
      block = doc.createElement('section');
      block.className = 'cbt-proc-step';
      output.appendChild(block);
    }
    block?.appendChild(node);
  }
  return output.innerHTML;
}
