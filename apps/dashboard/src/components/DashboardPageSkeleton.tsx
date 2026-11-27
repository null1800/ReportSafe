export default function DashboardPageSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading dashboard overview">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2">
        <div className="space-y-2">
          <div className="h-3 w-28 rounded bg-[var(--surface-3)]" />
          <div className="h-7 w-64 rounded bg-[var(--surface-3)]" />
          <div className="h-4 w-96 max-w-full rounded bg-[var(--surface-3)]" />
        </div>
        <div className="h-9 w-36 rounded-lg bg-[var(--surface-3)]" />
      </div>

      {/* 4-KPI Grid Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex min-h-[140px] flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-1)] p-4"
          >
            <div className="flex justify-between items-start">
              <div className="space-y-2">
                <div className="h-3 w-20 rounded bg-[var(--surface-3)]" />
                <div className="h-8 w-16 rounded bg-[var(--surface-3)]" />
              </div>
              <div className="h-9 w-9 rounded-lg bg-[var(--surface-3)]" />
            </div>
            <div className="h-3 w-32 rounded bg-[var(--surface-3)]" />
          </div>
        ))}
      </div>

      {/* Middle Grid Skeleton (Chart + Checklist) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Chart Skeleton (2 cols) */}
        <div className="lg:col-span-2 rounded-xl border border-[var(--border)] bg-[var(--surface-1)] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)]/60 pb-3">
            <div className="h-4 w-44 rounded bg-[var(--surface-3)]" />
            <div className="h-4 w-16 rounded bg-[var(--surface-3)]" />
          </div>
          <div className="flex items-end justify-around h-44 gap-2 pt-6">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-2 flex-1">
                <div
                  className="w-full max-w-[36px] rounded-t bg-[var(--surface-3)]"
                  style={{ height: `${30 + (i % 4) * 20}%` }}
                />
                <div className="h-3 w-6 rounded bg-[var(--surface-3)]" />
              </div>
            ))}
          </div>
          <div className="border-t border-[var(--border)]/60 pt-3 flex justify-between">
            <div className="h-3 w-32 rounded bg-[var(--surface-3)]" />
            <div className="h-3 w-24 rounded bg-[var(--surface-3)]" />
          </div>
        </div>

        {/* Readiness Checklist Skeleton (1 col) */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-1)] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)]/60 pb-3">
            <div className="h-4 w-36 rounded bg-[var(--surface-3)]" />
            <div className="h-4 w-12 rounded bg-[var(--surface-3)]" />
          </div>
          <div className="space-y-3 pt-1">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg border border-[var(--border)]/40 bg-[var(--surface-2)]/40">
                <div className="h-4 w-4 rounded-full bg-[var(--surface-3)]" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-3 w-28 rounded bg-[var(--surface-3)]" />
                  <div className="h-2.5 w-40 rounded bg-[var(--surface-3)]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activity Table Skeleton */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-1)] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)]/60 pb-3">
          <div className="h-4 w-32 rounded bg-[var(--surface-3)]" />
          <div className="h-4 w-20 rounded bg-[var(--surface-3)]" />
        </div>
        <div className="space-y-3 pt-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 rounded-lg bg-[var(--surface-2)]" />
          ))}
        </div>
      </div>
    </div>
  );
}
