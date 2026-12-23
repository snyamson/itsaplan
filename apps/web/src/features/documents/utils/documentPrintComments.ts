import type { DocumentComment } from '@/lib/api/endpoints/documents';
import { byPlaceInPage } from './documentComments';

export interface PrintCommentLabels {
  title: string;
  resolved: string;
  textRemoved: string;
}

function textNodesOf(root: Node): Text[] {
  const walker = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  return nodes;
}

// Wraps the first match of `quote` at or after `from` in <mark> elements and returns where the
// match starts. Page positions do not map onto exported HTML, so the quoted text is searched.
function highlight(body: HTMLElement, quote: string, from: number, number: number): number {
  const nodes = textNodesOf(body);
  const text = nodes.map((node) => node.data).join('');
  const start = text.indexOf(quote, from);
  if (start < 0 || !quote) return from;
  const end = start + quote.length;

  let offset = 0;
  for (const node of nodes) {
    const nodeStart = offset;
    offset += node.data.length;
    const first = Math.max(start, nodeStart) - nodeStart;
    const last = Math.min(end, offset) - nodeStart;
    if (first >= last) continue;
    const middle = first > 0 ? node.splitText(first) : node;
    if (last - first < middle.data.length) middle.splitText(last - first);
    const mark = body.ownerDocument.createElement('mark');
    mark.dataset.documentComment = String(number);
    middle.replaceWith(mark);
    mark.append(middle);
    if (end <= offset) {
      const sup = body.ownerDocument.createElement('sup');
      sup.textContent = `[${number}]`;
      mark.after(sup);
    }
  }
  return start;
}

function threadElement(
  doc: Document,
  number: number,
  comment: DocumentComment,
  replies: DocumentComment[],
  labels: PrintCommentLabels,
): HTMLElement {
  const item = doc.createElement('li');
  item.value = number;
  if (comment.quote) {
    const quote = doc.createElement('blockquote');
    quote.textContent = comment.quote;
    item.append(quote);
  } else if (comment.orphaned) {
    const removed = doc.createElement('p');
    removed.textContent = labels.textRemoved;
    item.append(removed);
  }
  for (const message of [comment, ...replies]) {
    const paragraph = doc.createElement('p');
    const author = doc.createElement('strong');
    author.textContent = message.authorName ?? '';
    const date = doc.createElement('small');
    date.textContent = ` ${new Date(message.createdAt).toLocaleDateString()}`;
    paragraph.append(author, date, doc.createElement('br'), message.body);
    item.append(paragraph);
  }
  if (comment.resolvedAt) {
    const resolved = doc.createElement('p');
    resolved.className = 'print-comment-resolved';
    resolved.textContent = labels.resolved;
    item.append(resolved);
  }
  return item;
}

// Highlights the text each open thread quotes and appends the threads after the page.
export function addCommentsToHtml(
  html: string,
  comments: DocumentComment[],
  labels: PrintCommentLabels,
): string {
  const threads = comments.filter((comment) => !comment.parentId).sort(byPlaceInPage);
  if (threads.length === 0) return html;

  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const list = doc.createElement('ol');
  let cursor = 0;
  threads.forEach((thread, index) => {
    if (!thread.resolvedAt && !thread.orphaned) {
      cursor = highlight(doc.body, thread.quote, cursor, index + 1);
    }
    const replies = comments
      .filter((comment) => comment.parentId === thread.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    list.append(threadElement(doc, index + 1, thread, replies, labels));
  });

  const section = doc.createElement('section');
  section.className = 'print-comments';
  const heading = doc.createElement('h2');
  heading.textContent = labels.title;
  section.append(heading, list);
  doc.body.append(section);
  return doc.body.innerHTML;
}
