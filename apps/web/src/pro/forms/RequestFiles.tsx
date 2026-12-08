import { Paperclip } from 'lucide-react';
import { API_URL } from '@/lib/api/core/client';
import { requestPath, type RequestDetail } from './forms.service';

// Downloaded from the api with the reader's session.
export default function RequestFiles({
  projectKey,
  requestId,
  files,
}: {
  projectKey: string;
  requestId: number;
  files: RequestDetail['files'];
}) {
  if (files.length === 0) return null;
  return (
    <ul className="space-y-1">
      {files.map((file) => (
        <li key={file.id}>
          <a
            href={`${API_URL}${requestPath(projectKey, requestId)}/files/${file.id}`}
            className="inline-flex items-center gap-2 text-sm hover:underline"
          >
            <Paperclip className="size-4" />
            <span dir="auto">{file.filename}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
