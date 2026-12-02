import { auth } from './firebase';

/**
 * Attaches the signed-in user's Firebase ID token to every same-origin /api request (no visual effect).
 * The server verifies the token's signature, audience, issuer and expiry before trusting who the caller is.
 */
const nativeFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  try {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : new URL(input.url, location.origin).pathname;
    if (url.startsWith('/api/') && auth?.currentUser) {
      // Use the cached token first. Forced refresh calls securetoken.googleapis.com
      // on every API request and fails when that Google API is disabled.
      const token = await auth.currentUser.getIdToken(false);
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
      return nativeFetch(input, { ...init, headers });
    }
  } catch (error) {
    console.warn('[API auth] Firebase token unavailable:', error);
  }
  return nativeFetch(input, init);
};
