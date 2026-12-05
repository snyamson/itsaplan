import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

// What cannot be undone takes a second press.
export default function MailConfirmButton({
  confirm,
  onConfirm,
  children,
}: {
  confirm: string;
  onConfirm: () => void;
  children: ReactNode;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant={armed ? 'destructive' : 'ghost'}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (armed) onConfirm();
        setArmed(!armed);
      }}
    >
      {armed ? confirm : children}
    </Button>
  );
}
