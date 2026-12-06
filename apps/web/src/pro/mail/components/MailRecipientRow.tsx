import type { ReactNode } from 'react';

// One labelled line of the message head: a name on the left, the field filling the rest.
export default function MailRecipientRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 border-b px-5">
      <span className="w-16 shrink-0 text-sm text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}
