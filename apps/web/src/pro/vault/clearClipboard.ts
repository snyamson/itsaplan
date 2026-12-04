// A browser lets a page write the clipboard only while it has focus, which it has often lost
// by now, so a refused write is made again when the person comes back. The clipboard is not
// read first: that would ask for a permission, and clearing too much is the safer mistake.
export async function clearClipboard(): Promise<void> {
  try {
    await navigator.clipboard.writeText('');
  } catch {
    window.addEventListener('focus', () => void clearClipboard(), { once: true });
  }
}
