import type { ComponentProps, ReactNode } from 'react';
import { Link } from '@/i18n/navigation';

type ButtonProps = {
  href: string;
  kind?: 'main' | 'quiet';
  onNavigate?: ComponentProps<typeof Link>['onNavigate'];
  children: ReactNode;
};
type TextProps = { children: ReactNode } & ({ href: string } | { onClick: () => void; busy?: boolean });

/** Looks like a Button and leads somewhere. onNavigate: this page is left, not when a new tab opens. */
export function LinkButton({ href, kind = 'main', onNavigate, children }: ButtonProps) {
  return (
    <Link href={href} onNavigate={onNavigate} className="btn" data-kind={kind}>
      {children}
    </Link>
  );
}

/** Underlined words that lead somewhere or do something small. */
export function TextLink({ children, ...target }: TextProps) {
  if ('href' in target) {
    return (
      <Link href={target.href} className="text-link">
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={target.onClick} aria-busy={target.busy || undefined} className="text-link">
      {children}
      {target.busy && <i className="progress" />}
    </button>
  );
}
