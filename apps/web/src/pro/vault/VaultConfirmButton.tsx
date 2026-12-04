'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';

// A destructive step takes a second press.
export default function VaultConfirmButton({
  label,
  confirm,
  disabled,
  onConfirm,
}: {
  label: string;
  confirm: string;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);

  return (
    <Button
      type="button"
      variant={asking ? 'destructive' : 'ghost'}
      className={asking ? undefined : 'text-destructive'}
      disabled={disabled}
      onBlur={() => setAsking(false)}
      onClick={() => {
        if (!asking) return setAsking(true);
        setAsking(false);
        onConfirm();
      }}
    >
      {asking ? confirm : label}
    </Button>
  );
}
