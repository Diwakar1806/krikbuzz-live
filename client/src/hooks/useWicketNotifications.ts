import { useCallback, useEffect, useRef, useState } from 'react';
import { getDismissalShort } from '../lib/format';
import type { LiveBall } from './useMatchSocket';

const WICKET_ALERTS_STORAGE_KEY = 'krikbuzz_wicket_alerts';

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
  latestLiveBall: LiveBall | null
): UseWicketNotificationsResult {
  const supported = isNotificationSupported();
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    supported ? window.Notification.permission : 'denied'
  );
  const [optedIn, setOptedIn] = useState<boolean>(() => readStoredPreference());
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  const enabled = supported && optedIn && permission === 'granted';

  // Deduplicate by matchId + seq so replayed/historical deliveries never trigger alerts
  useEffect(() => {
    if (!enabled || !latestLiveBall || !latestLiveBall.isWicket) {
      return;
    }
    if (latestLiveBall.matchId !== matchId) {
      return;
    }
    const key = `${latestLiveBall.matchId}:${latestLiveBall.cycle}:${latestLiveBall.seq}`;
    if (notifiedKeysRef.current.has(key)) {
      return;
    }
    notifiedKeysRef.current.add(key);

    const scoreTag = `${latestLiveBall.scoreAfter.runs}/${latestLiveBall.scoreAfter.wickets} (${latestLiveBall.scoreAfter.overs})`;
    const title = `WICKET! ${matchTitle || 'Krikbuzz Live'}`;
    const body = `${latestLiveBall.batter} (${getDismissalShort(latestLiveBall.dismissalType)}) off ${latestLiveBall.bowler} · ${scoreTag}`;

    try {
      new window.Notification(title, {
        body,
        icon: '/favicon.svg',
        tag: `wicket-${latestLiveBall.matchId}-${latestLiveBall.seq}`,
      });
    } catch {
      // Some mobile browsers require ServiceWorker.showNotification and throw on constructor use
    }
  }, [enabled, latestLiveBall, matchId, matchTitle]);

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
