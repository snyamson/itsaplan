'use client';

import type { ReactNode } from 'react';
import { KeyRound } from 'lucide-react';

// The narrow card the vault's locked screens share.
export default function VaultGate({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto mt-10 w-full max-w-sm space-y-4 rounded-xl border p-6">
      <KeyRound className="size-5 text-primary" aria-hidden />
      <div className="space-y-1">
        <h2 className="text-base font-semibold">{title}</h2>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}
