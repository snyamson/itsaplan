import { FileBlock, isSafeDocumentImageSource, isSharedAssetPath } from '@repo/editor';
import { formatFileSize } from '../utils/formatFileSize';

type Labels = { download: (name: string) => string };

// lucide's file, drawn without React inside a node view.
const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg>';

// The file comes down as a download: the raw route sends anything that is not a plain
// image, video or PDF as an attachment.
const downloadHref = (src: string) =>
  src.startsWith('/') ? `${src}${src.includes('?') ? '&' : '?'}download=1` : src;

export const DocumentFile = FileBlock.extend<Labels>({
  addOptions() {
    return { download: (name: string) => name };
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div');
      dom.dataset.type = 'file';
      dom.contentEditable = 'false';
      const src = node.attrs.src as string | null;
      if (!isSafeDocumentImageSource(src) && !isSharedAssetPath(src))
        return { dom, ignoreMutation: () => true };
      const name = (node.attrs.name as string | null) || src;
      const size = node.attrs.size as number | null;

      const link = document.createElement('a');
      link.href = downloadHref(src);
      link.download = name;
      link.rel = 'noopener noreferrer';
      // The page's link styling would underline the card.
      link.style.textDecoration = 'none';
      link.setAttribute('aria-label', this.options.download(name));
      link.className =
        'my-3 flex w-full max-w-md items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-foreground no-underline transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

      const icon = document.createElement('span');
      icon.className = 'shrink-0 text-muted-foreground';
      icon.innerHTML = ICON;
      const text = document.createElement('span');
      text.className = 'flex min-w-0 flex-col';
      const title = document.createElement('span');
      title.className = 'truncate text-sm font-medium';
      title.textContent = name;
      text.append(title);
      if (size !== null) {
        const detail = document.createElement('span');
        detail.className = 'text-[13px] text-muted-foreground';
        detail.textContent = formatFileSize(size);
        text.append(detail);
      }
      link.append(icon, text);
      dom.append(link);
      return { dom, ignoreMutation: () => true };
    };
  },
});
