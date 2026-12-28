import { type ReactNode, ViewTransition } from 'react';

type Props = {
  /** Set it on the stage of an item, and elsewhere only on the piece that was pressed: a name may exist once per page */
  slug?: string;
  children: ReactNode;
};

/** A piece that opens its own page keeps its place on the screen and travels to the stage there. */
export function Travels({ slug, children }: Props) {
  return (
    <ViewTransition name={slug && `piece-${slug}`} share="travel" default="none">
      {children}
    </ViewTransition>
  );
}
