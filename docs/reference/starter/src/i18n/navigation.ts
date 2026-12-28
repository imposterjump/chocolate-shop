import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

// Use these instead of next/link and next/navigation: they keep the language in the address.
// The language switch itself is a plain <a href>, because the whole document changes (lang, dir, fonts).
export const { Link, redirect, usePathname, useRouter } = createNavigation(routing);
