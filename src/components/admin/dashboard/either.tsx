'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { TextLink } from '@/components/ui/link-button';

type Props = {
  className: string;
  title: ReactNode;
  /** Instead of the title, as long as the picture is shown */
  titleOfPicture?: ReactNode;
  picture: ReactNode;
  table: ReactNode;
  /** What exactly was counted, for whoever reads the table */
  hint: string;
};

/** A picture, and the same numbers as a table (FR-ADB-03, 04). */
export function Either({ className, title, titleOfPicture = title, picture, table, hint }: Props) {
  const t = useTranslations('admin.dash');
  const [isTable, setIsTable] = useState(false);
  return (
    <section className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        {isTable ? title : titleOfPicture}
        <TextLink onClick={() => setIsTable(!isTable)}>{t(isTable ? 'asChart' : 'asTable')}</TextLink>
      </div>
      {isTable ? (
        <>
          <div className="mt-2.5">{table}</div>
          <p className="text-muted mt-3.5 text-[.875rem]">{hint}</p>
        </>
      ) : (
        picture
      )}
    </section>
  );
}
