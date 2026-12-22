import type { AppTab } from '../../types/cricket';

interface TabSkeletonProps {
  tab: Exclude<AppTab, 'live'>;
}

export function TabSkeleton({ tab }: TabSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading section..."
      className="flex flex-col gap-4"
    >
      <span className="sr-only">Loading {tab} section…</span>

      {tab === 'scorecard' && (
        <>
          <div className="flex items-center justify-between">
            <div className="h-6 w-48 animate-shimmer rounded-lg" />
            <div className="h-8 w-20 animate-shimmer rounded-xl" />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="h-24 animate-shimmer rounded-2xl" />
            <div className="h-24 animate-shimmer rounded-2xl" />
            <div className="h-24 animate-shimmer rounded-2xl" />
            <div className="h-24 animate-shimmer rounded-2xl" />
          </div>
          <div className="glass-card h-72 animate-shimmer rounded-2xl" />
          <div className="glass-card flex flex-col gap-2 rounded-2xl p-4">
            <div className="h-5 w-36 animate-shimmer rounded" />
            <div className="h-9 w-full animate-shimmer rounded-lg" />
            <div className="h-9 w-full animate-shimmer rounded-lg" />
            <div className="h-9 w-full animate-shimmer rounded-lg" />
            <div className="h-9 w-full animate-shimmer rounded-lg" />
          </div>
        </>
      )}

      {tab === 'predict' && (
        <>
          <div className="h-6 w-52 animate-shimmer rounded-lg" />
          <div className="glass-card h-12 animate-shimmer rounded-2xl" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="glass-card h-80 animate-shimmer rounded-2xl lg:col-span-7" />
            <div className="glass-card h-80 animate-shimmer rounded-2xl lg:col-span-5" />
          </div>
        </>
      )}

      {tab === 'chat' && (
        <>
          <div className="flex items-center justify-between">
            <div className="h-6 w-44 animate-shimmer rounded-lg" />
            <div className="h-8 w-20 animate-shimmer rounded-full" />
          </div>
          <div className="glass-card flex h-[50vh] min-h-[300px] flex-col justify-end gap-3 rounded-2xl p-4">
            <div className="h-11 w-3/5 animate-shimmer rounded-2xl" />
            <div className="ml-auto h-11 w-1/2 animate-shimmer rounded-2xl" />
            <div className="h-11 w-3/4 animate-shimmer rounded-2xl" />
            <div className="ml-auto h-11 w-2/3 animate-shimmer rounded-2xl" />
            <div className="h-11 w-2/5 animate-shimmer rounded-2xl" />
          </div>
          <div className="glass-card h-24 animate-shimmer rounded-2xl" />
        </>
      )}

      {tab === 'ask' && (
        <>
          <div className="flex items-center justify-between">
            <div className="h-6 w-40 animate-shimmer rounded-lg" />
            <div className="h-7 w-24 animate-shimmer rounded-full" />
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="h-9 w-48 animate-shimmer rounded-full" />
            <div className="h-9 w-40 animate-shimmer rounded-full" />
            <div className="h-9 w-44 animate-shimmer rounded-full" />
          </div>
          <div className="glass-card flex flex-col gap-4 rounded-2xl p-4">
            <div className="ml-auto h-10 w-2/3 animate-shimmer rounded-2xl" />
            <div className="h-24 w-11/12 animate-shimmer rounded-2xl" />
            <div className="ml-auto h-10 w-1/2 animate-shimmer rounded-2xl" />
            <div className="h-20 w-4/5 animate-shimmer rounded-2xl" />
          </div>
          <div className="glass-card h-16 animate-shimmer rounded-2xl" />
        </>
      )}
    </div>
  );
}
