import { useCallback, useEffect, useState } from 'react';
import { getDismissalShort } from '../lib/format';
import type { LiveBall } from './useMatchSocket';

const WICKET_ALERTS_STORAGE_KEY = 'krikbuzz_wicket_alerts';
const NOTIFIED_WICKETS_SESSION_KEY = 'krikbuzz_notified_wickets';
const MAX_NOTIFIED_WICKETS = 100;

function loadNotifiedWickets(): Set<string> {
  if (typeof window === 'undefined') {
    return new Set<string>();
  }
  try {
    const raw = window.sessionStorage.getItem(NOTIFIED_WICKETS_SESSION_KEY);
    if (!raw) {
      return new Set<string>();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return new Set<string>();
    }
    const valid = parsed.filter((item): item is string => typeof item === 'string');
    return new Set<string>(valid.slice(-MAX_NOTIFIED_WICKETS));
  } catch {
    return new Set<string>();
  }
}

// Module-level dedupe backed by sessionStorage prevents duplicate alerts on route remounts
const notifiedWicketKeys = loadNotifiedWickets();

function markWicketNotified(key: string): void {
  notifiedWicketKeys.add(key);
  while (notifiedWicketKeys.size > MAX_NOTIFIED_WICKETS) {
    const oldest = notifiedWicketKeys.values().next().value;
    if (oldest === undefined) break;
    notifiedWicketKeys.delete(oldest);
  }
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.sessionStorage.setItem(
      NOTIFIED_WICKETS_SESSION_KEY,
      JSON.stringify(Array.from(notifiedWicketKeys))
    );
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

function readStoredPreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(WICKET_ALERTS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStoredPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WICKET_ALERTS_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors in private browsing modes
  }
}

export interface UseWicketNotificationsResult {
  supported: boolean;
  enabled: boolean;
  permission: NotificationPermission;
  toggle: () => Promise<void>;
}

export function useWicketNotifications(
  matchId: string,
  matchTitle: string | undefined,
  latestLiveBall: LiveBall | null,
  matchCycle?: number
): UseWicketNotificationsResult {
  const supported = isNotificationSupported();
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    supported ? window.Notification.permission : 'denied'
  );
  const [optedIn, setOptedIn] = useState<boolean>(() => readStoredPreference());

  const enabled = supported && optedIn && permission === 'granted';

  // Deduplicate by matchId + cycle + seq across route remounts so wickets never spam
  useEffect(() => {
    if (!enabled || !latestLiveBall || !latestLiveBall.isWicket) {
      return;
    }
    if (latestLiveBall.matchId !== matchId) {
      return;
    }
    const cycleKey = latestLiveBall.cycle ?? matchCycle ?? 0;
    const key = `${latestLiveBall.matchId}:${cycleKey}:${latestLiveBall.seq}`;
    if (notifiedWicketKeys.has(key)) {
      return;
    }
    markWicketNotified(key);

    const scoreTag = `${latestLiveBall.scoreAfter.runs}/${latestLiveBall.scoreAfter.wickets} (${latestLiveBall.scoreAfter.overs})`;
    const title = `WICKET! ${matchTitle || 'Krikbuzz Live'}`;
    const body = `${latestLiveBall.batter} (${getDismissalShort(latestLiveBall.dismissalType)}) off ${latestLiveBall.bowler} · ${scoreTag}`;
    const options: NotificationOptions = {
      body,
      icon: '/favicon.svg',
      tag: `wicket-${latestLiveBall.matchId}-${cycleKey}-${latestLiveBall.seq}`,
    };

    try {
      new window.Notification(title, options);
    } catch {
      // Android Chrome and installed PWAs require ServiceWorkerRegistration.showNotification
      try {
        const ready = navigator.serviceWorker?.ready;
        if (ready) {
          void ready
            .then((registration) => registration.showNotification(title, options))
            .catch(() => {
              // Ignore if service-worker notification dispatch is unavailable
            });
        }
      } catch {
        // Ignore environments without ServiceWorker support
      }
    }
  }, [enabled, latestLiveBall, matchCycle, matchId, matchTitle]);

  const toggle = useCallback(async () => {
    if (!supported) {
      return;
    }

    if (optedIn && permission === 'granted') {
      writeStoredPreference(false);
      setOptedIn(false);
      return;
    }

    const currentPermission = window.Notification.permission;
    setPermission(currentPermission);

    if (currentPermission === 'granted') {
      writeStoredPreference(true);
      setOptedIn(true);
      return;
    }

    if (currentPermission === 'denied') {
      writeStoredPreference(false);
      setOptedIn(false);
      return;
    }

    try {
      const nextPermission = await window.Notification.requestPermission();
      setPermission(nextPermission);
      if (nextPermission === 'granted') {
        writeStoredPreference(true);
        setOptedIn(true);
      } else {
        writeStoredPreference(false);
        setOptedIn(false);
      }
    } catch {
      writeStoredPreference(false);
      setOptedIn(false);
    }
  }, [supported, optedIn, permission]);

  return {
    supported,
    enabled,
    permission,
    toggle,
  };
}
