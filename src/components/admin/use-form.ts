import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useRef, useState, useTransition } from 'react';
import { toast } from '@/components/ui/toast';
import { useRouter } from '@/i18n/navigation';
import { changed } from '@/lib/changed';
import { hasConnection } from '@/lib/connection';
import { newKey } from '@/lib/key';
import { answerOf, type Failure, type Result } from '@/lib/result';
import { forget, recall, remember } from '@/lib/session';

type Props<Fields> = {
  /** What the shop has now */
  saved: Fields;
  /** Of this page, under it what is not saved waits in this tab */
  place: string;
  /** For what is said about it on another page */
  name: string;
  /** For a new one: the list, the only page that shows whether the shop has it */
  list?: string;
};

/**
 * One form, one "Save", for pages that say how everything shall be. The same sent twice changes nothing then. Chocolates
 * and stock count boxes, they need more than this.
 * Only what somebody has changed is kept here, everything else is what the server said last.
 */
export function useForm<Fields extends object>({ saved, place, name, list }: Props<Fields>) {
  const t = useTranslations('admin.save');
  const router = useRouter();
  const [edits, setEdits] = useState<Partial<Fields>>({});
  const [wasChecked, setWasChecked] = useState(false); // nobody is told off before pressing "Save"
  const [refusal, setRefusal] = useState<Failure>();
  const [isSaving, setIsSaving] = useState(false); // no transition: it would hold back "no answer" while the network is silent
  const [isAsking, start] = useTransition();
  const isBusy = isSaving || isAsking;

  // Sent, and no answer yet. Nobody knows whether the shop has it, so until then nothing can be changed: the same is sent
  // again, and what is new keeps its id
  const [isSent, setIsSent] = useState(false);
  const [newId, setNewId] = useState(newKey);
  const touched = changed(edits, saved);
  const count = Object.keys(touched).length;

  // On a phone "Back" is the usual way out, and no page can ask before it
  const waiting = count > 0 ? JSON.stringify({ edits: touched, isSent, newId }) : '';
  const isOpen = useRef(false);
  useEffect(() => {
    if (isOpen.current) return;
    isOpen.current = true;
    const kept = JSON.parse(recall(place) ?? 'null');
    if (!kept) return;
    if (Object.keys(changed(kept.edits, saved)).length === 0) {
      if (kept.isSent) toast(t('saved')); // it had arrived
      return;
    }
    setEdits(kept.edits);
    if (!kept.isSent) return void toast(t('back')); // with an id of its own: a tab that was duplicated has this draft too
    setNewId(kept.newId);
    setIsSent(true);
    setRefusal({ code: 'UNKNOWN' });
  }, [place, saved, t]);
  useEffect(() => {
    if (waiting) remember(place, waiting);
    else forget(place);
  }, [place, waiting]);

  const reset = () => {
    setEdits({});
    setIsSent(false);
    setRefusal(undefined);
    setWasChecked(false);
  };
  // Everything was taken back by hand, or the shop has it all
  if (count === 0 && !isBusy && (refusal || wasChecked || isSent)) reset();

  const change = (news: Partial<Fields>) => setEdits((before) => changed({ ...before, ...news }, saved));
  const discard = () => {
    if (isBusy) return; // too late
    if (!isSent) {
      reset();
      return () => setEdits((now) => ({ ...touched, ...now }));
    }
    // First what the shop has. And no way back: it may be saved already
    start(async () => {
      if (!(await hasConnection())) return;
      forget(place); // a page that is left cannot do that itself
      start(() => {
        if (list) router.replace(list);
        else router.refresh();
        reset();
      });
    });
  };

  /** Leads to the first wrong field, or sends. True: it is saved. */
  const submit = async (event: FormEvent<HTMLFormElement>, wrong: object, send: () => Promise<Result>) => {
    event.preventDefault();
    if (isBusy || count === 0) return false;
    setWasChecked(true);
    const first = [...event.currentTarget.elements].find((field) => (field as HTMLInputElement).name in wrong);
    if (first && !isSent) {
      const fold = first.closest('details');
      if (fold) fold.open = true;
      (first as HTMLElement).focus();
      return false;
    }
    const here = location.pathname;
    setIsSaving(true);
    setIsSent(true);
    const answer = await answerOf(send());
    setIsSaving(false);
    if (!answer.ok) {
      const { code } = answer.error;
      // "Signed out" says nothing about the try before it. Every other answer says that nothing was saved
      if (code !== 'UNKNOWN') setIsSent(code === 'NOT_ALLOWED' && isSent);
      setRefusal(answer.error);
      if (location.pathname !== here) toast(t('open', { name })); // after "Back" nobody reads it here
      return false;
    }
    forget(place);
    toast(t('saved'));
    start(reset); // together with what the server has now
    return location.pathname === here;
  };

  return {
    fields: { ...saved, ...edits },
    touched,
    newId,
    wasChecked,
    refusal,
    /** Nothing can be changed now, only saved or discarded */
    isFixed: isSent,
    change,
    submit,
    bar: {
      count,
      isBusy,
      refusal,
      onDiscard: discard,
      onLeave: () => forget(place),
      backSays: isSent ? undefined : t('kept', { name }),
    },
  };
}
