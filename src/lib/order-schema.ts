import { z } from 'zod';
import { Emirate, Locale } from '@/generated/prisma/enums';
import type { Draft } from './checkout';
import { latinDigits } from './digits';
import { ID } from './key';
import { TEXT } from './limits';
import { isUaeMobile, readPhone } from './phone';
import { text } from './text';

/** What a customer still has to fill in, as a key of messages/<language>/checkout.json, "missing". */
export type Missing = 'area' | 'line' | 'name' | 'email' | 'mobile' | 'phone' | 'otherName' | 'branch';
const say = (error: Missing) => ({ error });

const filled = (max: number, missing: Missing) => text(max).refine((typed) => typed !== '', say(missing));

/** Becomes the form in which it is stored. */
const phone = z.string().transform((typed, context) => {
  const number = readPhone(typed);
  if (number) return number;
  context.addIssue({ code: 'custom', message: 'phone' satisfies Missing });
  return z.NEVER;
});
/** Whom the driver calls (BR-14). */
const mobile = z
  .string()
  .transform((typed) => readPhone(typed) ?? '')
  .refine(isUaeMobile, say('mobile'));

/** In lower case: the same person is never two customers. */
const email = text(254)
  .transform((typed) => typed.toLowerCase())
  .pipe(z.email(say('email')));

const Buyer = z.strictObject({ name: filled(TEXT.name, 'name'), email, phone });
const Address = z.strictObject({
  emirate: z.enum(Emirate),
  area: filled(TEXT.area, 'area'),
  line: filled(TEXT.line, 'line'),
  note: text(TEXT.note)
    .transform((typed) => typed || undefined)
    .optional(),
});

// Strict, all three: an order with a recipient whose mobile is wrong must not become one without a recipient
const Pickup = z.object({
  to: z.strictObject({ branchId: z.string(say('branch')).regex(ID, say('branch')) }),
  contact: Buyer,
});
const Delivery = z.object({ to: Address, contact: Buyer.extend({ phone: mobile }) });
/** Somebody else receives it, so the one who orders may be anywhere in the world. */
const Gift = z.object({
  to: Address,
  contact: Buyer.extend({
    recipient: z.strictObject({ name: filled(TEXT.name, 'otherName'), phone: mobile }),
  }),
});

/** A day in Dubai and one of its times. Whether there is such a time is asked where it is used. */
export const When = z.strictObject({ day: z.iso.date(), windowId: z.string().max(50) });

/** What somebody can change in their account. Without a number they type it at the next order. */
export const Me = z.strictObject({
  name: filled(TEXT.name, 'name'),
  phone: text(40).pipe(
    z
      .literal('')
      .transform(() => null)
      .or(phone),
  ),
  locale: z.enum(Locale),
});

/** The secret in the link of an order. Whoever has it has ordered. */
export const Token = z.object({ token: z.string().regex(/^[\w-]{1,100}$/) });

/** What belongs to an order and only its customer knows: "Order 481042", «٤٨١٠٤٢», and the email. */
export const Finding = z.object({
  number: text(40)
    .transform((typed) => Number(latinDigits(typed).replace(/\D/g, '')))
    .pipe(z.int32().min(1)),
  email,
});

/** Where it goes and who it is for. The form shows what is missing, the action lets nothing else through. */
export const Details = z.union([Pickup, Delivery, Gift]);

/** What the form has, in the shape in which it is sent. Fields that are not shown now are left out. */
export function detailsOf(draft: Draft) {
  const { area, line, note, emirate } = draft;
  const contact = { name: draft.name, email: draft.email, phone: draft.phone };
  if (draft.isPickup) return { to: { branchId: draft.branchId }, contact };
  const recipient = { name: draft.otherName, phone: draft.otherPhone };
  return { to: { emirate, area, line, note }, contact: draft.isForOther ? { ...contact, recipient } : contact };
}

const OTHER: Record<string, keyof Draft> = { name: 'otherName', phone: 'otherPhone' };

/** What is missing or not right, by the field where it is said. */
export function missingIn(draft: Draft): Partial<Record<keyof Draft, Missing>> {
  const kind = draft.isPickup ? Pickup : draft.isForOther ? Gift : Delivery;
  const issues = kind.safeParse(detailsOf(draft)).error?.issues ?? [];
  return Object.fromEntries(
    issues.map(({ path, message }) => {
      const field = String(path.at(-1));
      return [path.includes('recipient') ? OTHER[field] : field, message];
    }),
  );
}
