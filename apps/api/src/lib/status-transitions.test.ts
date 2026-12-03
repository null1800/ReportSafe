import { describe, expect, it } from 'vitest';
import { citizenStatusDescription, validateStatusTransition } from './status-transitions.js';

describe('report status transitions', () => {
  it('allows receiving to become in review', () => {
    expect(() => validateStatusTransition('new', 'in_progress', 'Starting investigation')).not.toThrow();
  });

  it('requires a reason for resolution', () => {
    expect(() => validateStatusTransition('in_progress', 'resolved', 'x')).toThrow();
  });

  it('rejects invalid resolved to rejected transitions', () => {
    expect(() => validateStatusTransition('resolved', 'rejected', 'Review outcome')).toThrow();
  });

  it('uses citizen-safe status descriptions', () => {
    expect(citizenStatusDescription('in_progress')).toBe('Under review');
  });
});
