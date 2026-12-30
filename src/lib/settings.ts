import { z } from 'zod';
import type { Branch, Extra, StoreSettings, TimeWindow } from '@/generated/prisma/client';
import { Emirate, Locale } from '@/generated/prisma/enums';
import { dayFromDb, dubaiDay, readClock, typeClock } from './dates';
import { latinDigits } from './digits';
import { readCount, readPrice } from './item';
import { ID } from './key';
import * as limits from './limits';
import { TEXT } from './limits';
import { showMoney } from './money';
import { readPhone, showPhone } from './phone';
import { email, text } from './text';

// What the owner sets for the whole shop. The form holds it as it is typed. The schema turns it into what is stored, and
// says for each field what to do: the browser asks it before sending, the action lets nothing else through.

/** What is wrong with a field, as a key of messages/<language>/admin.json, "set.wrong". */
export type Advice =
  | 'needed'
  | 'fee'
  | 'freeFrom'
  | 'ahead'
  | 'emirates'
  | 'clock'
  | 'end'
  | 'overlap'
  | 'most'
  | 'day'
  | 'price'
  | 'ask'
  | 'phone'
  | 'email'
  | 'trn';
const say = (error: Advice) => ({ error });

/** What somebody typed, read by one of our readers. They answer null when it cannot be that. */
const typed = <T>(read: (text: string) => T | null, error: Advice) =>
  z
    .string()
    .max(100)
    .transform((text, context) => {
      const value = read(text);
      if (value !== null) return value;
      context.addIssue({ code: 'custom', message: error });
      return z.NEVER;
    });

/** The same, but it may be left empty. */
const orNone = <T>(read: (text: string) => T | null, error: Advice) =>
  typed((text) => (text.trim() ? read(text) : ''), error).transform((value) => (value === '' ? null : value));

const id = z.string().regex(ID); // of a new row too: whoever sends it twice, because no answer came, has it once
const needed = (max: number) => text(max).refine((typed) => typed !== '', say('needed'));
const ahead = typed((text) => readCount(text, 0, limits.HOURS_AHEAD_MAX), 'ahead');
const clock = typed(readClock, 'clock');
const readTrn = (text: string) => /^\d{15}$/.exec(latinDigits(text).replace(/[\s\p{Cf}]/gu, ''))?.[0] ?? null;

const Branches = z.array(
  z.strictObject({
    id,
    nameEn: needed(TEXT.name),
    nameAr: needed(TEXT.name),
    addressEn: needed(TEXT.line),
    addressAr: needed(TEXT.line),
    isActive: z.boolean(),
  }),
);

const Windows = z
  .array(
    z
      .strictObject({ id, from: clock, to: clock, maxOrders: orNone((text) => readCount(text), 'most') })
      .transform(({ from, to, ...rest }) => ({ ...rest, startMinute: from, endMinute: to || 24 * 60 })),
  )
  .superRefine((windows, context) => {
    for (const [i, { startMinute, endMinute }] of windows.entries()) {
      const others = windows.slice(0, i);
      if (endMinute <= startMinute) context.addIssue({ code: 'custom', message: 'end', path: [i, 'to'] });
      else if (others.some((other) => other.startMinute < endMinute && startMinute < other.endMinute)) {
        context.addIssue({ code: 'custom', message: 'overlap', path: [i, 'from'] });
      }
    }
  });

const Extras = z.array(
  z
    .strictObject({
      id,
      nameEn: needed(TEXT.itemName),
      nameAr: needed(TEXT.itemName),
      priceFils: typed((text) => readPrice(text, limits.EXTRA_MAX), 'price'),
      promptEn: text(TEXT.sentence),
      promptAr: text(TEXT.sentence),
      isAvailable: z.boolean(),
    })
    .superRefine(({ promptEn, promptAr }, context) => {
      if (Boolean(promptEn) === Boolean(promptAr)) return;
      context.addIssue({ code: 'custom', message: 'ask', path: [promptEn ? 'promptAr' : 'promptEn'] });
    })
    .transform((extra) => ({ ...extra, promptEn: extra.promptEn || null, promptAr: extra.promptAr || null })),
);

const isComing = (day: string) => z.iso.date().safeParse(day).success && day >= dubaiDay(new Date());
const ClosedDays = z
  .array(z.string().refine(isComing, say('day')))
  .max(limits.CLOSED_DAYS_MAX)
  .transform((days) => [...new Set(days)].sort());

/** Only what was touched is sent, so that two owners do not undo what the other one has done elsewhere on the page. */
export const SettingsInput = z
  .strictObject({
    acceptingOrders: z.boolean(),
    emirates: z.array(z.enum(Emirate)).min(1, say('emirates')).max(Object.keys(Emirate).length),
    deliveryFeeFils: typed((text) => readPrice(text, limits.FEE_MAX), 'fee'),
    freeDeliveryFromItems: typed((text) => readCount(text, 1, limits.FREE_FROM_MAX), 'freeFrom'),
    deliveryHoursAhead: ahead,
    pickupHoursAhead: ahead,
    branches: Branches.max(limits.ROWS_MAX),
    windows: Windows.max(limits.TIMES_MAX),
    closedDays: ClosedDays,
    extras: Extras.max(limits.ROWS_MAX),
    nameEn: needed(TEXT.name),
    nameAr: needed(TEXT.name),
    phone: typed(readPhone, 'phone'),
    whatsapp: orNone(readPhone, 'phone'),
    email,
    teamLocale: z.enum(Locale),
    trn: orNone(readTrn, 'trn'),
    licence: text(TEXT.name).transform((typed) => typed || null),
    aboutTextEn: needed(TEXT.about),
    aboutTextAr: needed(TEXT.about),
  })
  .partial();

/** What stands in the fields. Closed days that are over are not shown any more. */
export const fieldsOf = (
  settings: StoreSettings,
  rows: { branches: Branch[]; windows: TimeWindow[]; extras: Extra[] },
  now: Date,
) => ({
  acceptingOrders: settings.acceptingOrders,
  emirates: settings.emirates,
  deliveryFeeFils: showMoney(settings.deliveryFeeFils),
  freeDeliveryFromItems: String(settings.freeDeliveryFromItems),
  deliveryHoursAhead: String(settings.deliveryHoursAhead),
  pickupHoursAhead: String(settings.pickupHoursAhead),
  branches: rows.branches.map(({ position: _, ...branch }) => branch),
  windows: rows.windows.map(({ id, startMinute, endMinute, maxOrders }) => ({
    id,
    from: typeClock(startMinute),
    to: typeClock(endMinute),
    maxOrders: String(maxOrders ?? ''),
  })),
  closedDays: settings.closedDays.map(dayFromDb).filter((day) => day >= dubaiDay(now)),
  extras: rows.extras.map(({ position: _, priceFils, promptEn, promptAr, ...extra }) => ({
    ...extra,
    priceFils: showMoney(priceFils),
    promptEn: promptEn ?? '',
    promptAr: promptAr ?? '',
  })),
  nameEn: settings.nameEn,
  nameAr: settings.nameAr,
  phone: showPhone(settings.phone),
  whatsapp: showPhone(settings.whatsapp ?? ''),
  email: settings.email,
  teamLocale: settings.teamLocale,
  trn: settings.trn ?? '',
  licence: settings.licence ?? '',
  aboutTextEn: settings.aboutTextEn,
  aboutTextAr: settings.aboutTextAr,
});
export type SettingsFields = ReturnType<typeof fieldsOf>;

/** Somebody who shall belong to the team. */
export const Invitation = z.strictObject({
  name: needed(TEXT.name),
  email,
  role: z.enum(['owner', 'staff']),
});

/** What is wrong, by the name of the field: "phone", "branches.0.nameEn". */
export function wrongIn(typed: object, schema: z.ZodType = SettingsInput): Partial<Record<string, Advice>> {
  const { error } = schema.safeParse(typed);
  // The fields let nobody type more than fits, so nothing else can be wrong than what has a word of ours
  return Object.fromEntries(error?.issues.map(({ path, message }) => [path.join('.'), message as Advice]) ?? []);
}
