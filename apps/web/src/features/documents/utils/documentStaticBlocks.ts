import { drawDiagram } from './documentDiagrams';
import { inlineMath } from './inlineMath';

// An exported or printed page has no editor to draw its blocks, so they are drawn into the
// HTML here. Formulas are written as MathML, which needs no stylesheet or fonts.
export async function drawStaticBlocks(html: string): Promise<string> {
  // Most pages have none of these, and are left byte for byte.
  if (!/data-type="toc"|language-(?:math|mermaid|graphviz|abc)|\$/.test(html)) return html;
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  const document = body.ownerDocument;

  const headings = [...body.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((heading) =>
    heading.textContent?.trim(),
  );
  for (const toc of body.querySelectorAll('div[data-type="toc"]')) {
    const list = document.createElement('ul');
    headings.forEach((heading, index) => {
      heading.id ||= `section-${index + 1}`;
      const link = document.createElement('a');
      link.href = `#${heading.id}`;
      link.textContent = heading.textContent;
      const item = document.createElement('li');
      item.append(link);
      list.append(item);
    });
    toc.replaceChildren(list);
  }

  await drawInlineMath(body);
  for (const code of body.querySelectorAll(
    'pre > code.language-math, pre > code.language-mermaid, pre > code.language-graphviz, pre > code.language-abc',
  )) {
    const source = code.textContent?.trim() ?? '';
    if (!source) continue;
    const figure = document.createElement('div');
    try {
      if (code.classList.contains('language-math')) {
        const { default: katex } = await import('katex');
        figure.innerHTML = katex.renderToString(source, { displayMode: true, output: 'mathml' });
      } else if (code.classList.contains('language-graphviz')) {
        figure.innerHTML = await drawDiagram('graphviz', source);
      } else if (code.classList.contains('language-abc')) {
        figure.innerHTML = await drawDiagram('abc', source);
      } else {
        const { default: mermaid } = await import('mermaid');
        // Plain SVG text: the export's sanitizer removes HTML labels inside SVG.
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'neutral',
          htmlLabels: false,
          flowchart: { htmlLabels: false },
        });
        figure.innerHTML = (await mermaid.render(`export-diagram-${++diagrams}`, source)).svg;
      }
    } catch {
      // A source that cannot be drawn stays as the code it is.
      continue;
    }
    code.parentElement!.replaceWith(figure);
  }
  return body.innerHTML;
}

let diagrams = 0;

async function drawInlineMath(body: HTMLElement) {
  const walker = body.ownerDocument.createTreeWalker(body, 4);
  const texts: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (!node.parentElement?.closest('code, pre') && inlineMath(node.data).length) texts.push(node);
  }
  if (!texts.length) return;
  const { default: katex } = await import('katex');
  for (const node of texts) {
    // From the end, so earlier offsets stay valid after each split.
    for (const math of inlineMath(node.data).reverse()) {
      node.splitText(math.to);
      const target = node.splitText(math.from);
      const span = body.ownerDocument.createElement('span');
      span.innerHTML = katex.renderToString(math.source, {
        output: 'mathml',
        throwOnError: false,
      });
      target.replaceWith(span);
    }
  }
}
