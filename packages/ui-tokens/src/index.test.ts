import { describe, it, expect } from 'vitest';
import { statusLabels, categoryLabels, lusakaAreas } from '@reportsafe/ui-tokens';
import type { ReportStatus, ReportCategory } from '@reportsafe/ui-tokens';

describe('UI Tokens & Components Contract', () => {
  it('maps all expected ReportStatus enums to human readable titles', () => {
    const statuses: ReportStatus[] = ['new', 'in_progress', 'resolved', 'rejected'];
    statuses.forEach((s) => {
      expect(statusLabels[s]).toBeDefined();
      expect(typeof statusLabels[s]).toBe('string');
    });
  });

  it('ensures correct labeling for status chips', () => {
    expect(statusLabels.new).toBe('New');
    expect(statusLabels.in_progress).toBe('In review');
    expect(statusLabels.resolved).toBe('Resolved');
    expect(statusLabels.rejected).toBe('Rejected');
  });

  it('provides crime and safety category labels', () => {
    const categories: ReportCategory[] = [
      'theft',
      'assault',
      'drugs',
      'vandalism',
      'suspicious_activity',
      'gender_based_violence',
      'other',
    ];
    categories.forEach((cat) => {
      expect(categoryLabels[cat]).toBeDefined();
      expect(typeof categoryLabels[cat]).toBe('string');
    });
    expect(categoryLabels.theft).toBe('Theft');
    expect(categoryLabels.gender_based_violence).toBe('Gender-based violence');
  });

  it('includes key Lusaka areas', () => {
    expect(lusakaAreas).toContain('Matero');
    expect(lusakaAreas).toContain('Kalingalinga');
    expect(lusakaAreas).toContain('Woodlands');
    expect(lusakaAreas.length).toBeGreaterThanOrEqual(9);
  });
});
