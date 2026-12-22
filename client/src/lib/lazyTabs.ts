import { lazy } from 'react';
import type { AppTab } from '../types/cricket';

interface NetworkInformationLike {
  saveData?: boolean;
}

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformationLike;
}

const loadScorecard = () => import('../components/scorecard/ScorecardSection');
const loadPredict = () => import('../components/predict/PredictSection');
const loadChat = () => import('../components/chat/ChatSection');
const loadAsk = () => import('../components/ask/AskSection');

export const LazyScorecardSection = lazy(loadScorecard);
export const LazyPredictSection = lazy(loadPredict);
export const LazyChatSection = lazy(loadChat);
export const LazyAskSection = lazy(loadAsk);

const preloadedTabs = new Set<AppTab>();

/**
 * Warm lazy tab chunks on hover/focus while respecting Data Saver connections.
 */
export function preloadTab(tab: AppTab): void {
  if (tab === 'live' || preloadedTabs.has(tab)) {
    return;
  }

  if (typeof navigator !== 'undefined') {
    const conn = (navigator as NavigatorWithConnection).connection;
    if (conn?.saveData === true) {
      return;
    }
  }

  preloadedTabs.add(tab);

  const loader =
    tab === 'scorecard'
      ? loadScorecard
      : tab === 'predict'
        ? loadPredict
        : tab === 'chat'
          ? loadChat
          : loadAsk;

  void loader().catch(() => {
    // Remove failed entry so a later hover/navigation can retry cleanly
    preloadedTabs.delete(tab);
  });
}
