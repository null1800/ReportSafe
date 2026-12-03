import { ForbiddenError } from './errors.js';

export type InternalReportStatus = 'new' | 'in_progress' | 'resolved' | 'rejected';

const ALLOWED_TRANSITIONS: Record<InternalReportStatus, InternalReportStatus[]> = {
  new: ['in_progress', 'rejected'],
  in_progress: ['resolved', 'rejected', 'new'],
  resolved: ['in_progress'],
  rejected: ['in_progress'],
};

export function validateStatusTransition(
  current: InternalReportStatus,
  next: InternalReportStatus,
  reason: string
): void {
  if (!ALLOWED_TRANSITIONS[current]?.includes(next)) {
    throw new ForbiddenError(`Status transition ${current} -> ${next} is not permitted`);
  }
  if ((next === 'resolved' || next === 'rejected') && reason.trim().length < 3) {
    throw new ForbiddenError('A reason is required when resolving or rejecting a report');
  }
}

export function citizenStatusDescription(status: InternalReportStatus): string {
  const descriptions: Record<InternalReportStatus, string> = {
    new: 'Report received',
    in_progress: 'Under review',
    resolved: 'Outcome recorded',
    rejected: 'Report could not be accepted',
  };
  return descriptions[status];
}
