import 'server-only';
import type { Locale } from '@/i18n/routing';
import type { Mail } from './mail';

/** Text that may stand in an email as it is. Only `html` makes it. */
class Html {
  constructor(readonly code: string) {}
}
type Value = string | number | Html | Value[] | false | null | undefined;

const SIGNS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const put = (value: Value): string => {
  if (value instanceof Html) return value.code;
  if (Array.isArray(value)) return value.map(put).join('');
  if (value === false || value == null) return '';
  return String(value).replace(/[&<>"']/g, (sign) => SIGNS[sign] ?? sign);
};
/** Escapes every value. In a page React does that, in an email nobody would: a name can hold HTML as well. */
export const html = ({ raw }: TemplateStringsArray, ...values: Value[]) =>
  new Html(String.raw({ raw }, ...values.map(put)));

/** The same without a tag, for the half of an email that is plain text. A link is written out. */
const plain = (line: Line) =>
  Object.entries(SIGNS).reduceRight(
    (text, [sign, code]) => text.replaceAll(code, sign),
    put(line)
      .replace(/<a href="([^"]*)"[^>]*>(.*?)<\/a>/g, '$2: $1')
      .replace(/<[^>]*>/g, ''),
  );

export type Line = string | Html;
/** What stands in an email. Written once, and sent as HTML and as plain text. */
export type Letter = {
  locale: Locale;
  /** The wordmark */
  shop: string;
  subject: string;
  words: Line[];
  /** What was ordered and what it costs */
  rows?: { name: Line; amount: string; details?: Line[]; isTotal?: boolean }[];
  /** Time, place, payment */
  facts?: { title: string; lines: Line[] }[];
  button: { text: string; href: string };
  end?: Line;
};

const INK = '#24130c';
const MUTED = '#6b564a';
const HAIR = 'border-top:1px solid #eadfd4';
const FONT = "font:16px/1.6 -apple-system,'Segoe UI',Roboto,Tahoma,Arial,sans-serif";

/** One narrow white column that needs no picture. Tables and styles in every tag, because Outlook knows nothing else. */
export function write({ locale, shop, subject, words, rows = [], facts = [], button, end }: Letter): Mail {
  const isArabic = locale === 'ar';
  const [start, finish] = isArabic ? ['right', 'left'] : ['left', 'right']; // Outlook does not know "start"
  const table = (more: string) =>
    html`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${more}">`;
  const small = `color:${MUTED};font-size:14px;font-weight:400`;

  const lines = rows.map(({ name, amount, details = [], isTotal }) => {
    const cell = `${HAIR};padding:12px 0;vertical-align:top;${isTotal ? 'font-weight:600' : ''}`;
    return html`<tr><td align="${start}" style="${cell}">${name}${details.map((one) => html`<div style="${small}">${one}</div>`)}</td><td align="${finish}" style="${cell};white-space:nowrap">${amount}</td></tr>`;
  });
  const blocks = facts.map(
    ({ title, lines }) =>
      html`<tr><td align="${start}" style="${HAIR};padding:12px 0"><div style="${small}">${title}</div>${lines.map((line) => html`<div>${line}</div>`)}</td></tr>`,
  );
  const page = html`<!doctype html>
<html lang="${locale}" dir="${isArabic ? 'rtl' : 'ltr'}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light only"><title>${subject}</title></head>
<body style="margin:0;background:#ffffff;color:${INK}">
${table('')}<tr><td align="center" style="padding:32px 20px">
${table(`max-width:560px;${FONT};color:${INK}`)}<tr><td align="${start}" dir="${isArabic ? 'rtl' : 'ltr'}">
<div style="font:22px Georgia,'Times New Roman',serif;${isArabic ? '' : 'letter-spacing:.3em'}">${shop}</div>
<h1 style="margin:28px 0 0;font-size:20px;line-height:1.4;font-weight:600">${subject}</h1>
${words.map((line) => html`<p style="margin:8px 0 0">${line}</p>`)}
${lines.length > 0 && html`${table(`margin-top:24px;${FONT};color:${INK}`)}${lines}</table>`}
${blocks.length > 0 && html`${table(`margin-top:12px;${FONT};color:${INK}`)}${blocks}</table>`}
<p style="margin:24px 0 0"><a href="${button.href}" style="display:inline-block;background:#35190f;color:#ffffff;padding:14px 28px;text-decoration:none">${button.text}</a></p>
${end && html`<p style="margin:28px 0 0;${small}">${end}</p>`}
</td></tr></table>
</td></tr></table>
</body>
</html>
`;
  const text = [
    subject,
    ...words.map(plain),
    rows.flatMap(({ name, amount, details = [] }) => [`${plain(name)}: ${amount}`, ...details.map(plain)]).join('\n'),
    ...facts.map(({ title, lines }) => [title, ...lines.map(plain)].join('\n')),
    `${button.text}: ${button.href}`,
    end && plain(end),
  ];
  return { subject, html: page.code, text: text.filter(Boolean).join('\n\n') };
}
