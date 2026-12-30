/**
 * Makes the headings that sort a list. Pressing one brings the newest, the latest or the most to the top (?sort=total), once
 * more turns that round (?sort=-total), and then it leads back to the usual order, which no address has to say.
 */
export const headings =
  <Sort extends string>(sort: Sort, usual: Sort, hrefOf: (sort?: Sort) => string) =>
  (by: Sort, name: string) => {
    const [isDown, isUp] = [sort === by, sort === `-${by}`];
    const next = isDown ? (`-${by}` as Sort) : isUp && sort !== usual ? usual : by;
    const way = isDown ? ('descending' as const) : isUp ? ('ascending' as const) : undefined;
    return { name, href: hrefOf(next === usual ? undefined : next), way };
  };
