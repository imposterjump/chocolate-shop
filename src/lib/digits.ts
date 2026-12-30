/** 1234 is "1,234", in both languages. */
export const showCount = (count: number) => count.toLocaleString('en-US');

/** Arabic keyboards type ٠١٢٣ or ۰۱۲۳, and their own decimal point and thousands separator. */
export const latinDigits = (text: string) =>
  text
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) & 0xf)) // both rows start at a multiple of 16
    .replaceAll('\u066b', '.')
    .replaceAll('\u066c', '');
