import { serverRuntimeEnv } from '@/utils/runtimeEnv';

// The api origin is read from the running server, so the policy is built per
// request (src/proxy.ts) rather than frozen into the build with the other headers
// in next.config.ts. A value that is not an absolute URL contributes nothing: the
// policy then only allows same-origin requests.
function apiOrigin(): string {
  try {
    return new URL(serverRuntimeEnv().apiUrl).origin;
  } catch {
    return '';
  }
}

// A script runs only with the nonce of its request (src/proxy.ts), or when a script that has
// it loads it, so text injected into a page cannot run. Inline styles are what tiptap, Radix,
// recharts and Scalar emit. Images and media come from anywhere: markdown embeds by URL, OAuth
// profile pictures, and the /media proxy on this origin. blob: is fetched too: the image
// annotator reads a file picked in the new issue modal through its blob: URL. React evals in
// development only, to rebuild server error stacks in the browser.
// The attachment previews run WebAssembly engines: 'wasm-unsafe-eval' lets them
// compile and allows no JavaScript eval. The PDF engine starts its worker from a
// blob: URL, and a document's embedded fonts are loaded from blob: URLs.
// `frameAncestors` are the sites that may show the page in a frame; none by default.
// The owner's website studio, when one is configured, may be shown in a frame.
function studioOrigin(): string {
  const url = serverRuntimeEnv().websiteStudioUrl;
  return url ? new URL(url).origin : '';
}

export function contentSecurityPolicy(frameAncestors: string[] = [], nonce?: string): string {
  const scriptSources = [
    "'self'",
    ...(nonce ? [`'nonce-${nonce}'`, "'strict-dynamic'"] : []),
    process.env.NODE_ENV === 'development' ? "'unsafe-eval'" : "'wasm-unsafe-eval'",
  ].join(' ');
  return [
    "default-src 'self'",
    `script-src ${scriptSources}`,
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https: http:",
    "media-src 'self' data: blob: https: http:",
    "font-src 'self' data: blob:",
    `connect-src 'self' blob: ${apiOrigin()}`.trimEnd(),
    // The video sites a Docs page may embed; isEmbedSrc in @repo/editor names the same three.
    `frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com https://www.loom.com ${studioOrigin()}`.trimEnd(),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors.length > 0 ? frameAncestors.join(' ') : "'none'"}`,
  ].join('; ');
}
