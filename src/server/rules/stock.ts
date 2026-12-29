import 'server-only';

type Typed = {
  /** The number of the shop that was shown last to whoever typed */
  seen: number;
  wanted: number;
};

/** Orders come in while somebody types, so only the difference counts: 10 shown, 30 typed and 2 sold meanwhile makes 28. */
export function correct(there: number, { seen, wanted }: Typed) {
  if (wanted === seen) return { stock: there, sold: 0 };
  return { stock: Math.max(0, there + wanted - seen), sold: Math.max(0, seen - there) };
}
