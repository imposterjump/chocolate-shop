import 'server-only';
import { createTranslator } from 'next-intl';
import type { Locale } from '@/generated/prisma/enums';
import ar from '../../../messages/ar/email.json';
import en from '../../../messages/en/email.json';
import type { Mail } from './mail';

const texts = (locale: Locale) => createTranslator({ locale, messages: { en, ar }[locale] });

/** For the team: the link to choose a password. */
export function passwordMail(locale: Locale, name: string, link: string): Mail {
  const t = texts(locale);
  return {
    subject: t('password.subject'),
    text: [t('greeting', { name }), t('password.text'), `${t('password.button')}: ${link}`].join('\n\n'),
  };
}
