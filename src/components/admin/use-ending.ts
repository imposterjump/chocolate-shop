import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import { toast } from '@/components/ui/toast';
import { usePathname, useRouter } from '@/i18n/navigation';
import { hasConnection } from '@/lib/connection';
import { PATIENCE_MS } from '@/lib/result';
import { forget } from '@/lib/session';

/**
 * How a save ends, for every form of the admin. What was sent waits in this tab under `place` until then. The answer is
 * there before the new page that comes with it, on a slow phone a quarter of a second. So the form stays locked until
 * `shown`, what the server gave this page, is another one: whoever typed over an old number would count from it.
 */
export function useEnding<News = void>(place: string, shown: object | null, end: (news: News) => void) {
  const t = useTranslations('common');
  const router = useRouter();
  const page = usePathname();
  const [isAsking, setIsAsking] = useState(false);
  const [isGoing, start] = useTransition();
  const [told, setTold] = useState<{ news: News; before: object; isLate?: true }>();
  if (told && told.before !== shown) {
    setTold(undefined);
    end(told.news);
  }
  // The page can stay away like an answer. Then the bar works again: "Save" sends the same once more, "Discard" asks
  useEffect(() => {
    if (!told || told.isLate) return;
    const clock = setTimeout(() => setTold({ ...told, isLate: true }), PATIENCE_MS);
    return () => clearTimeout(clock);
  }, [told]);

  // "Back" and "Forward" during a save make the page anew, and only the one before hears the answer. So it calls whichever
  // is on the screen
  useEffect(() => {
    const hear = (event: Event) => {
      const news = (event as CustomEvent<News>).detail;
      if (shown) setTold({ news, before: shown });
      else start(() => end(news)); // something new goes to a page of its own, and is emptied on the way there
    };
    addEventListener(place, hear);
    return () => removeEventListener(place, hear);
  });
  /** It is saved. */
  const tell = (news: News) => {
    forget(place); // a page that is left cannot do that itself
    dispatchEvent(new CustomEvent(place, { detail: news }));
  };

  /**
   * "Discard" after a save without an answer: first what the shop has, then `empty` throws away what was typed. Next.js
   * does one thing after the other, so a refresh would wait behind that save for as long as it hangs. Going to a page does
   * not wait, also when it is the same one.
   */
  const askAgain = async (empty: () => void, goal = page) => {
    const here = location.pathname;
    setIsAsking(true);
    const isThere = await hasConnection();
    setIsAsking(false);
    if (!isThere) return void toast(t('offline'));
    forget(place);
    start(() => {
      if (location.pathname === here) router.replace(goal, { scroll: goal !== page }); // not after "Back"
      empty();
    });
  };
  const isComing = told !== undefined && !told.isLate;
  return { isEnding: isAsking || isGoing || isComing, tell, askAgain };
}
