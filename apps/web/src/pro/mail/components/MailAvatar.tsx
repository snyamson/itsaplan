import { personInitial } from '../utils/mailPeople';
import type { MailAddress } from '../utils/mailReply';

export default function MailAvatar({ person }: { person: MailAddress | null }) {
  return (
    <span
      aria-hidden
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium"
    >
      {personInitial(person)}
    </span>
  );
}
