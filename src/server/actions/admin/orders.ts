'use server';

import { refresh } from 'next/cache';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { OrderStatus } from '@/generated/prisma/enums';
import { ID } from '@/lib/key';
import { TEXT } from '@/lib/limits';
import { Details, When } from '@/lib/order-schema';
import { fail, ok } from '@/lib/result';
import { text } from '@/lib/text';
import { db } from '../../db';
import { tellLater } from '../../notifications/later';
import { sendAgain } from '../../notifications/send';
import { MESSAGES } from '../../rules/messages';
import { editDetails } from '../../services/details';
import { closePayments, giveBackPayment } from '../../services/payments';
import * as status from '../../services/status';
import { teamAction } from '../wire';

const id = z.string().regex(ID);
const note = text(TEXT.teamNote);
const Move = z.strictObject({
  id,
  /** What the page showed */
  expected: z.enum(OrderStatus),
  to: z.enum(OrderStatus),
  when: When.optional(),
  note: note.optional(),
  /** "Tell the customer" */
  tell: z.boolean(),
});

/** Every one of these reads the page again, also after a refusal: then somebody was faster, and it shows how things stand. */
export const moveOrder = teamAction('moveOrder', 'staff', Move, async ({ id, note, tell, ...move }, { user, now }) => {
  // Nobody may pay for an order that the team takes on or cancels. Whoever was faster has paid, and is told below
  if (move.expected === 'AWAITING_PAYMENT') await closePayments(db, id, now);
  const by = { type: 'TEAM', userId: user.id } as const;
  const answer = await status.changeStatus(db, {
    ...move,
    orderId: id,
    note: note || undefined,
    by,
    locale: await getLocale(),
    now,
  });
  if (answer.ok && tell && answer.data.message) tellLater(id, answer.data.message);
  refresh();
  return answer;
});

export const editOrder = teamAction(
  'editOrder',
  'staff',
  z.strictObject({ id, updatedAt: z.date(), details: Details, when: When.optional(), tell: z.boolean() }),
  async ({ id, updatedAt, details, when, tell }, { user, now }) => {
    const by = { type: 'TEAM', userId: user.id } as const;
    const answer = await editDetails(db, { orderId: id, updatedAt, ...details, when, by, now });
    if (answer.ok && answer.data.timeChanged && tell) tellLater(id, 'time');
    refresh();
    return answer;
  },
);

export const addNote = teamAction(
  'addNote',
  'staff',
  z.strictObject({ id, text: note.refine((typed) => typed !== '') }),
  async ({ id, text }, { user, now }) => {
    const answer = await status.addNote(db, id, text, user.id, now);
    refresh();
    return answer;
  },
);

/** Waits for the mail server, so that whoever has pressed sees how it went. NOT_FOUND: it is not true any more. */
export const sendMessage = teamAction(
  'sendMessage',
  'staff',
  z.strictObject({ id, message: z.enum(MESSAGES) }),
  async ({ id, message }, { user }) => {
    const isKnown = await sendAgain(id, message, { type: 'TEAM', userId: user.id });
    refresh();
    return isKnown ? ok(undefined) : fail({ code: 'NOT_FOUND' });
  },
);

/** Money moves in the page of the gateway. This only writes down that it was done. */
export const giveBack = teamAction('giveBack', 'owner', z.strictObject({ id }), async ({ id }, { user, now }) => {
  const answer = await giveBackPayment(db, id, user.id, now);
  refresh();
  return answer;
});
