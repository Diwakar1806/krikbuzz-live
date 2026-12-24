import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/useAuth';
import {
  askMatchQuestion,
  createPrediction,
  fetchChatHistory,
  fetchHealth,
  fetchLeaderboard,
  fetchMatch,
  fetchMatches,
  fetchMyPredictions,
  fetchScorecard,
  sendChatMessage,
  simulateNextBall,
} from '../lib/api';
import { queryClient, queryKeys } from '../lib/queryClient';
import type {
  ChatMessage,
  CreatePredictionPayload,
} from '../types/cricket';

const MAX_CHAT_CACHE = 100;

function mergeChatMessage(
  existing: ChatMessage[] | undefined,
  incoming: ChatMessage
): ChatMessage[] {
  const list = existing ?? [];
  if (list.some((item) => item.id === incoming.id)) {
    return list;
  }
  const next = [...list, incoming];
  return next.length > MAX_CHAT_CACHE ? next.slice(-MAX_CHAT_CACHE) : next;
}

export function useHealthQuery() {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: fetchHealth,
  });
}

export function useMatchesQuery(options?: {
  refetchInterval?: number | false;
}) {
  return useQuery({
    queryKey: queryKeys.matches,
    queryFn: async () => (await fetchMatches()).matches,
    refetchInterval: options?.refetchInterval ?? false,
  });
}

export function useMatchQuery(matchId: string) {
  return useQuery({
    queryKey: queryKeys.match(matchId),
    queryFn: async () => (await fetchMatch(matchId)).match,
    enabled: Boolean(matchId),
  });
}

export function useScorecardQuery(
  matchId: string,
  options?: { refetchInterval?: number | false }
) {
  return useQuery({
    queryKey: queryKeys.scorecard(matchId),
    queryFn: async () => (await fetchScorecard(matchId)).scorecard,
    enabled: Boolean(matchId),
    refetchInterval: options?.refetchInterval ?? false,
  });
}

export function useLeaderboardQuery(matchId: string) {
  return useQuery({
    queryKey: queryKeys.leaderboard(matchId),
    queryFn: async () => (await fetchLeaderboard(matchId)).leaderboard,
    enabled: Boolean(matchId),
  });
}

export function useMyPredictionsQuery(matchId: string) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  return useQuery({
    queryKey: queryKeys.myPredictions(matchId, userId),
    queryFn: () => fetchMyPredictions(matchId),
    enabled: Boolean(userId && matchId),
  });
}

export function useChatHistoryQuery(matchId: string, limit = 50) {
  return useQuery({
    queryKey: queryKeys.chat(matchId, limit),
    queryFn: async () => (await fetchChatHistory(matchId, limit)).messages,
    enabled: Boolean(matchId),
    // Kept fresh live via WebSocket `chat` events
    staleTime: 30_000,
  });
}

export function useCreatePredictionMutation(matchId: string) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  return useMutation({
    mutationFn: (payload: CreatePredictionPayload) =>
      createPrediction(matchId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.myPredictions(matchId, userId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.leaderboard(matchId),
      });
    },
  });
}

export function useSimulateBallMutation(matchId: string) {
  return useMutation({
    mutationFn: () => simulateNextBall(matchId),
  });
}

export function useSendChatMutation(matchId: string) {
  return useMutation({
    mutationFn: (text: string) => sendChatMessage(matchId, text),
    // Merge sender's accepted message immediately, deduped by id so WS broadcast never doubles it
    onSuccess: (res) => {
      queryClient.setQueriesData<ChatMessage[]>(
        { queryKey: queryKeys.chat(matchId) },
        (prev) => (prev ? mergeChatMessage(prev, res.message) : prev)
      );
    },
  });
}

export function useAskMatchMutation(matchId: string) {
  return useMutation({
    mutationFn: (question: string) => askMatchQuestion(matchId, question),
  });
}
