import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { Link } from '@/i18n/navigation';

/** A heading that sorts: where it leads, and which way round the list stands now, if it is sorted by this column. */
type Heading = { name: string; href?: string; way?: 'ascending' | 'descending' };
type Props = { columns: (string | Heading)[]; isSmall?: boolean; children: ReactNode };

/**
 * Children are plain rows: <tr><td><Link>…</Link></td><td data-label="Orders">3</td></tr>.
 * A link in the first cell covers its whole row, a button in another cell stays usable. On phones every row is a block,
 * and data-label says what a number is. A small one has few and short columns and stays a table there too.
 */
export function Table({ columns, isSmall, children }: Props) {
  return (
    <div className="rows" data-small={isSmall || undefined}>
      <table>
        <thead>
          <tr>
            {columns.map((column) => {
              const { name, href, way }: Heading = typeof column === 'string' ? { name: column } : column;
              return (
                <th key={name} scope="col" aria-sort={way}>
                  {href ? (
                    <Link href={href} scroll={false}>
                      {name}
                      {way && (
                        <Icon name="way" className={`size-3 ${way === 'ascending' ? '-rotate-90' : 'rotate-90'}`} />
                      )}
                    </Link>
                  ) : (
                    name
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
