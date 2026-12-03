// $x^2$ inside a sentence. As in Pandoc, the dollars hug the formula and the closing one is
// not followed by a digit, so "$5 and $10" stays money.
const INLINE_MATH = /(?<![\\$\w])\$(?![\s$])((?:\\.|[^$\\\n]){1,500}?)(?<![\s\\])\$(?![\d$])/g;

export function inlineMath(text: string) {
  return [...text.matchAll(INLINE_MATH)].map((match) => ({
    from: match.index,
    to: match.index + match[0].length,
    source: match[1]!,
  }));
}
