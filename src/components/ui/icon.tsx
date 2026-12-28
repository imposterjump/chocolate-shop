import type { Drawing } from './drawings';

/** Says nothing to screen readers: next to an icon there is always a word, visible or hidden. */
export function Icon({ name, className }: { name: Drawing; className: string }) {
  return (
    <svg aria-hidden="true" className={`flex-none ${className}`}>
      <use href={`#draw-${name}`} />
    </svg>
  );
}
