/** Which of these fields differ from the others? */
export const changed = <T extends object>(some: Partial<T>, others: T) =>
  Object.fromEntries(
    Object.entries(some).filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(others[field as keyof T])),
  ) as Partial<T>;
