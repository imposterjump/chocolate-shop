import NotFound from './(shop)/not-found';

export { generateMetadata } from './(shop)/not-found';

/** For everything outside the shop: the same words without header and footer. */
export default function NotFoundPage() {
  return (
    <main>
      <NotFound />
    </main>
  );
}
