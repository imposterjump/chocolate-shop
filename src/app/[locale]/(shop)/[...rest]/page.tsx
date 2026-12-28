import { notFound } from 'next/navigation';

// Unknown addresses reach our own 404 page only through this file. The title of that page counts only if the search for
// the title says "not found" as well.
export { notFound as default, notFound as generateMetadata };
