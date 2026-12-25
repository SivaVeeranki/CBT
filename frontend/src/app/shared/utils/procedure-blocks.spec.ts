import { groupProcedureSteps } from './procedure-blocks';

describe('groupProcedureSteps', () => {
  it('wraps every heading and its content in a step block', () => {
    const html = groupProcedureSteps('<h3>Step 1</h3><p>A</p><h3>Step 2</h3><p>B</p><p>C</p>');
    expect(html).toBe(
      '<section class="cbt-proc-step"><h3>Step 1</h3><p>A</p></section>' +
        '<section class="cbt-proc-step"><h3>Step 2</h3><p>B</p><p>C</p></section>',
    );
  });

  it('keeps content before the first heading as its own block', () => {
    const html = groupProcedureSteps('<p>Intro</p><h3>Step 1</h3><p>A</p>');
    expect(html).toBe(
      '<section class="cbt-proc-step"><p>Intro</p></section><section class="cbt-proc-step"><h3>Step 1</h3><p>A</p></section>',
    );
  });

  it('leaves procedures without headings unchanged', () => {
    expect(groupProcedureSteps('<p>Remove the part.</p>')).toBe('<p>Remove the part.</p>');
  });
});
