export const DEFAULT_MATCH_ID = 'demo';

const rawApiUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
const rawWsUrl = (import.meta.env.VITE_WS_URL as string | undefined) ?? '';

export const API_BASE_URL = rawApiUrl.trim().replace(/\/+$/, '');

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

function getDefaultOriginWsUrl(): string {
  if (typeof window !== 'undefined') {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProtocol}//${window.location.host}/ws`;
  }
  return 'ws://localhost:5000/ws';
}

/**
 * Derive the WebSocket endpoint from VITE_WS_URL, API_BASE_URL, or window.location
 * so both local Vite proxying and split-origin production deploys work seamlessly.
 */
export function buildWsUrl(matchId: string, since?: number | null): string {
  let baseWsUrl = rawWsUrl.trim().replace(/\/+$/, '');

  if (!baseWsUrl) {
    if (API_BASE_URL) {
      try {
        const apiUrl = new URL(API_BASE_URL);
        const wsProtocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
        baseWsUrl = `${wsProtocol}//${apiUrl.host}/ws`;
      } catch {
        console.warn(
          `Invalid VITE_API_URL "${API_BASE_URL}"; falling back to same-origin /ws`
        );
        baseWsUrl = getDefaultOriginWsUrl();
      }
    } else {
      baseWsUrl = getDefaultOriginWsUrl();
    }
  }

  const params = new URLSearchParams();
  params.set('matchId', matchId);
  if (typeof since === 'number' && Number.isInteger(since) && since >= 0) {
    params.set('since', String(since));
  }

  const separator = baseWsUrl.includes('?') ? '&' : '?';
  return `${baseWsUrl}${separator}${params.toString()}`;
}
