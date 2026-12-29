import type { ReactNode } from 'react';

/** One amount with its name. */
export const Row = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <p className="flex justify-between gap-4">
    <span>{label}</span>
    <span>{children}</span>
  </p>
);
