import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { AREAS } from './areas';
import { routing } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  const wanted = await requestLocale;
  const locale = hasLocale(routing.locales, wanted) ? wanted : routing.defaultLocale;
  const files = await Promise.all(AREAS.map((area) => import(`../../messages/${locale}/${area}.json`)));
  return {
    locale,
    timeZone: 'Asia/Dubai',
    messages: Object.fromEntries(AREAS.map((area, i) => [area, files[i].default])),
  };
});
