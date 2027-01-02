import manifest from '../manifest';

/**
 * For the team. An iPhone sends notifications only to what stands on its home screen, and from there nobody can type an
 * address: it has to open the admin.
 */
export const GET = async () => Response.json({ ...(await manifest()), start_url: '/admin' });
