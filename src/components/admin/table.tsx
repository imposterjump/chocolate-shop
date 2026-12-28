import type { ReactNode } from 'react';

/**
 * Children are plain rows: <tr><td><Link>…</Link></td><td data-label="Orders">3</td></tr>.
 * A link in the first cell covers its whole row, a button in another cell stays usable. On phones every row is a block,
 * and data-label says what a number is.
 */
export function Table({ columns, children }: { columns: string[]; children: ReactNode }) {
  return (
    <div className="rows">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
