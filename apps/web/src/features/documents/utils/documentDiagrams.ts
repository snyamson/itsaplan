import DOMPurify from 'isomorphic-dompurify';

export type DocumentDiagram = 'graphviz' | 'abc';

async function graphviz(source: string) {
  const { instance } = await import('@viz-js/viz');
  const svg = (await instance()).renderString(source, { format: 'svg' });
  // A page's writer controls these addresses, so no link or outside picture is kept.
  return DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true },
    FORBID_TAGS: ['a', 'image'],
  });
}

async function music(source: string) {
  const { default: abcjs } = await import('abcjs');
  // The score is measured as it is drawn, so it needs to be in the page meanwhile.
  const target = document.createElement('div');
  target.style.cssText = 'position:absolute;visibility:hidden;inset-inline-start:-10000px';
  document.body.append(target);
  try {
    abcjs.renderAbc(target, source);
    return DOMPurify.sanitize(target.innerHTML, {
      USE_PROFILES: { svg: true },
      FORBID_TAGS: ['a', 'image'],
    });
  } finally {
    target.remove();
  }
}

export const drawDiagram = (language: DocumentDiagram, source: string): Promise<string> =>
  language === 'graphviz' ? graphviz(source) : music(source);
