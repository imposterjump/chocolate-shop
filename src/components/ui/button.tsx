import type { ComponentProps, MouseEvent } from 'react';

type Props = Omit<ComponentProps<'button'>, 'className'> & { kind?: 'main' | 'quiet'; busy?: boolean };

const ignore = (event: MouseEvent) => event.preventDefault();

/** While it is busy it keeps its label and its focus, and ignores presses, so nothing is sent twice and nothing jumps. */
export function Button({ kind = 'main', busy = false, onClick, ...rest }: Props) {
  return (
    <button
      type="button"
      {...rest}
      className="btn"
      data-kind={kind}
      aria-busy={busy || undefined}
      onClick={busy ? ignore : onClick}
    />
  );
}
