import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';

type ButtonProps = { href: string; kind?: 'main' | 'quiet'; children: ReactNode };
type TextProps = { children: ReactNode } & ({ href: string } | { onClick: () => void });

/** Looks like a Button and leads somewhere. */
export function LinkButton({ href, kind = 'main', children }: ButtonProps) {
  return (
    <Link href={href} className="btn" data-kind={kind}>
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
    <button type="button" onClick={target.onClick} className="text-link">
      {children}
    </button>
  );
}
