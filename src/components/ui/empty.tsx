import type { ReactNode } from 'react';

type Props = {
  title: string;
  text?: string;
  /** It is all there is on the page, so its line is the title of the page */
  isPage?: boolean;
  children?: ReactNode;
};

/** Nothing here yet: one line, one sentence, one action. */
export function Empty({ title, text, isPage, children }: Props) {
  const Title = isPage ? 'h1' : 'h2';
  const height = isPage ? 'min-h-[max(400px,70svh)]' : 'min-h-[400px]'; // the action of a page in reach of the thumb
  return (
    <div className={`grid ${height} place-content-center justify-items-center gap-3.5 bg-tile p-8 text-center`}>
      <Title className="display [--fs:1.9rem]">{title}</Title>
      {text && <p className="max-w-[30ch]">{text}</p>}
      {children}
    </div>
  );
}
