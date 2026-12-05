import { HttpError } from '#shared/lib';
import { getMcpClientRequest, getMcpOAuthToken } from '#shared/mcp-request';

// A leaked API key or an assistant's token must not reach what only its person may open.
export function requireBrowser(request: Request, message: string): void {
  if (
    request.headers.has('x-api-key') ||
    request.headers.has('authorization') ||
    getMcpClientRequest(request) ||
    getMcpOAuthToken(request)
  ) {
    throw new HttpError(403, message);
  }
}
