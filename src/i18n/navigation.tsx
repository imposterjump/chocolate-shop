import { createNavigation } from 'next-intl/navigation';
import type { ComponentProps } from 'react';
import { Progress } from './progress';
import { routing } from './routing';

// Use these instead of next/link and next/navigation: they keep the language in the address.
// The language switch itself is a plain <a href>, because the whole document changes (lang, dir, fonts).
const { Link: LanguageLink, redirect, usePathname, useRouter } = createNavigation(routing);

export { redirect, usePathname, useRouter };

/**
 * It does not ask for the next page in advance. Every page is built for its request, so asking early brings no page,
 * but two requests and a question to the database for each link that comes into view (measured, see PROGRESS).
 */
export function Link({ children, ...props }: ComponentProps<typeof LanguageLink>) {
  return (
    <LanguageLink prefetch={false} {...props}>
      {children}
      <Progress />
    </LanguageLink>
  );
}
