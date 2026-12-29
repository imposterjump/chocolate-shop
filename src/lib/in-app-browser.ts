const APPS = /Instagram|FBAN|FBAV|TikTok|musical_ly|BytedanceWebview|Snapchat|; wv\)/;

/**
 * These apps open links in a window of their own, and Google refuses to sign in there. If this guesses wrong nothing is
 * lost: a guest can do everything.
 */
export const isInAppBrowser = (userAgent: string | null) => APPS.test(userAgent ?? '');
