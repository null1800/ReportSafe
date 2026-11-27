import type { ReportStatus } from '@reportsafe/ui-tokens';
import { statusLabels } from '@reportsafe/ui-tokens';

const variantClasses: Record<ReportStatus, { pill: string; dot: string }> = {
  new: {
    pill: 'bg-[var(--brand-light)] text-[var(--brand-ink)] border-[var(--brand)]/30',
    dot: 'bg-[var(--brand)]',
  },
  in_progress: {
    pill: 'bg-[var(--warning-bg)] text-[var(--warning-text)] border-[var(--warning-border)]',
    dot: 'bg-[var(--warning-dot)]',
  },
  resolved: {
    pill: 'bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success-border)]',
    dot: 'bg-[var(--success-dot)]',
  },
  rejected: {
    pill: 'bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger-border)]',
    dot: 'bg-[var(--danger-dot)]',
  },
};

interface StatusChipProps {
  status: ReportStatus;
  size?: 'sm' | 'md';
}

export default function StatusChip({ status, size = 'sm' }: StatusChipProps) {
  const variant = variantClasses[status] ?? variantClasses.new;
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide ${sizeClasses} ${variant.pill}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${variant.dot}`} aria-hidden="true" />
      {statusLabels[status] ?? status}
    </span>
  );
}
