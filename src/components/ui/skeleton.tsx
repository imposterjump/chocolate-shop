/** Holds the exact place of something that is still loading. The area around it says "Loading" once. */
export function Skeleton({ className }: { className: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}
