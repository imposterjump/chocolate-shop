import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import { toast } from '@/components/ui/toast';
import { usePathname, useRouter } from '@/i18n/navigation';
import { hasConnection } from '@/lib/connection';
import { forget } from '@/lib/session';

/**
 * How a save ends, for every form of the admin. What was sent waits in this tab under `place` until then. The form is
 * emptied in a transition: together with what the server has now, so that no old number appears in between.
 */
export function useEnding<News = void>(place: string, end: (news: News) => void) {
  const t = useTranslations('common');
  const router = useRouter();
  const page = usePathname();
  const [isAsking, setIsAsking] = useState(false);
  const [isEnding, start] = useTransition();

  // "Back" and "Forward" during a save make the page anew, and only the one before hears the answer. So it calls whichever
  // is on the screen
  useEffect(() => {
    const hear = (event: Event) => start(() => end((event as CustomEvent<News>).detail));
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
  return { isEnding: isAsking || isEnding, tell, askAgain };
}
