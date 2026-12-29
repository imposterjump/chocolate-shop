/** Runs so many at the same time, the others wait for their turn. */
export function inTurns(most: number) {
  const waiting: (() => void)[] = [];
  let running = 0;
  return async <T>(work: () => Promise<T>) => {
    if (running < most) running++;
    else await new Promise<void>((go) => waiting.push(go)); // whoever is done gives its place away
    try {
      return await work();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
}
