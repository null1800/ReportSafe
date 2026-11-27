import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { OfficerReport } from '@reportsafe/api-client';

interface WeeklyActivityChartProps {
  reports: OfficerReport[];
}

export default function WeeklyActivityChart({ reports }: WeeklyActivityChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Group reports by the last 7 calendar days
  const chartData = useMemo(() => {
    const days: { date: Date; label: string; fullDate: string; count: number; isToday: boolean }[] = [];
    const now = new Date();
    const dayFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
    const fullDateFormatter = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const isToday = i === 0;
      const count = reports.filter((r) => {
        const reportDate = new Date(r.createdAt);
        return (
          reportDate.getFullYear() === d.getFullYear() &&
          reportDate.getMonth() === d.getMonth() &&
          reportDate.getDate() === d.getDate()
        );
      }).length;

      days.push({
        date: d,
        label: dayFormatter.format(d),
        fullDate: fullDateFormatter.format(d),
        count,
        isToday,
      });
    }

    return days;
  }, [reports]);

  const maxVal = Math.max(1, ...chartData.map((d) => d.count));
  const totalVolume = chartData.reduce((acc, curr) => acc + curr.count, 0);
  const dailyAverage = (totalVolume / 7).toFixed(1);

  return (
    <div className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-1)] shadow-xs overflow-hidden">
      {/* 1. Header Band */}
      <div className="flex items-center justify-between border-b border-[var(--border)]/70 bg-[var(--surface-2)]/40 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded bg-[var(--brand-light)] text-[var(--brand)] text-xs font-bold" aria-hidden="true">
            ☵
          </span>
          <div>
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              7-Day Incident Volume
            </h3>
            <p className="text-[10px] text-[var(--text-muted)]">
              Coarse district timeline aggregate
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Total:
          </span>
          <span className="rounded-full bg-[var(--surface-2)] border border-[var(--border)] px-2 py-0.5 text-xs font-bold text-[var(--text-primary)]">
            {totalVolume} cases
          </span>
        </div>
      </div>

      {/* 2. Chart Body */}
      <div className="px-4 pt-6 pb-2">
        <div className="relative flex h-40 items-end justify-around gap-2">
          {chartData.map((day, idx) => {
            const heightPercent = Math.max(6, Math.round((day.count / maxVal) * 100));
            const isHovered = hoveredIndex === idx;

            return (
              <div
                key={idx}
                className="group relative flex h-full flex-1 flex-col items-center justify-end"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                {/* Floating Tooltip */}
                {isHovered && (
                  <div
                    role="tooltip"
                    className="absolute -top-10 z-20 flex flex-col items-center rounded-md bg-[var(--text-primary)] px-2 py-1 text-center text-white shadow-md animate-in fade-in-50 zoom-in-95 pointer-events-none"
                  >
                    <span className="text-[10px] font-bold">
                      {day.count} {day.count === 1 ? 'case' : 'cases'}
                    </span>
                    <span className="text-[9px] opacity-80">{day.fullDate}</span>
                    <div className="absolute -bottom-1 h-2 w-2 rotate-45 bg-[var(--text-primary)]" />
                  </div>
                )}

                {/* Bar */}
                <div
                  style={{ height: `${heightPercent}%` }}
                  className={`w-full max-w-[38px] rounded-t-md transition-all duration-200 ${
                    day.isToday
                      ? 'bg-[var(--brand)] shadow-xs'
                      : isHovered
                      ? 'bg-[var(--text-secondary)]'
                      : 'bg-[var(--surface-3)] hover:bg-[var(--text-muted)]'
                  }`}
                />

                {/* X-axis Label */}
                <span
                  className={`mt-2 text-[11px] font-bold ${
                    day.isToday
                      ? 'text-[var(--brand)] underline decoration-2 underline-offset-2'
                      : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                  }`}
                >
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Footer Band */}
      <div className="flex items-center justify-between border-t border-[var(--border)]/70 bg-[var(--surface-2)]/30 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
          <span className="font-semibold text-[var(--text-primary)]">{dailyAverage}</span>
          <span className="text-[11px] text-[var(--text-muted)]">avg reports / day</span>
        </div>

        <Link
          to="/inbox"
          className="flex items-center gap-1 text-[11px] font-bold text-[var(--brand)] hover:underline"
        >
          View full case list
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
