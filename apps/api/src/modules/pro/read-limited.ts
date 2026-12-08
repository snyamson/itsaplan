import { HttpError } from '#shared/lib';

// A request body from someone without an account, refused as soon as it passes the limit,
// before the rest of it is held in memory. For a route with `parse: 'none'`.
export async function readLimited(request: Request, limit: number): Promise<Buffer<ArrayBuffer>> {
  const tooLarge = () => new HttpError(413, 'The body is too large');
  if (Number(request.headers.get('content-length')) > limit) throw tooLarge();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > limit) throw tooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
