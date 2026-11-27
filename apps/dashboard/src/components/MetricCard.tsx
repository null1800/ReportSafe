import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface MetricCardProps {
  label: string;
  value: number | string;
  description: string;
  tone?: 'blue' | 'amber' | 'violet' | 'green';
  icon?: ReactNode;
  loading?: boolean;
  urgent?: boolean;
  to?: string;
  badge?: string;
}

const tones = {
  blue: 'metric-icon-blue',
  amber: 'metric-icon-amber',
  violet: 'metric-icon-violet',
  green: 'metric-icon-green',
};

export default function MetricCard({
  label,
  value,
  description,
  tone = 'blue',
  icon = '•',
  loading,
  urgent = false,
  to,
  badge,
}: MetricCardProps) {
  const content = (
    <article
      className={`metric-card group relative overflow-hidden transition-all duration-150 ${
        urgent
          ? 'border-amber-400 ring-1 ring-amber-300 dark:border-amber-600 dark:ring-amber-500/50 bg-amber-50/20 dark:bg-amber-950/10'
          : 'hover:border-[var(--brand)]/50'
      } ${to ? 'cursor-pointer hover:-translate-y-0.5' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="metric-label">{label}</h2>
            {badge && (
              <span className="rounded-full bg-[var(--surface-2)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--text-secondary)]">
                {badge}
              </span>
            )}
          </div>
          {loading ? (
            <div className="mt-2 h-8 w-20 animate-pulse rounded-md bg-[var(--surface-3)]" />
          ) : (
            <p className="metric-value">{value}</p>
          )}
        </div>
        <span className={`metric-icon shrink-0 ${tones[tone]}`} aria-hidden="true">
          {icon}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border)]/50">
        <p className={`metric-description truncate ${urgent ? 'font-semibold text-amber-700 dark:text-amber-400' : ''}`}>
          {description}
        </p>
        {to && (
          <span
            aria-hidden="true"
            className="text-xs font-bold text-[var(--brand)] opacity-0 transition-opacity group-hover:opacity-100"
          >
            →
          </span>
        )}
      </div>
    </article>
  );

  if (to) {
    return (
      <Link to={to} className="block no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] rounded-xl">
        {content}
      </Link>
    );
  }

  return content;
}
