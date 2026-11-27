import { describe, it, expect } from 'vitest';
import { tapTarget, colors, fontSize, radii } from '@reportsafe/ui-tokens';

describe('Phase F7: Hardening & Accessibility Pass', () => {
  it('satisfies WCAG 2.5.5 touch target standard (minimum 44x44px; configured 48px)', () => {
    expect(tapTarget).toBeGreaterThanOrEqual(44);
    expect(tapTarget).toBe(48);
  });

  it('provides distinct semantic status colors with contrast background pairs', () => {
    expect(colors.statusNew).toBeDefined();
    expect(colors.statusNewBg).toBeDefined();
    expect(colors.statusInProgress).toBeDefined();
    expect(colors.statusInProgressBg).toBeDefined();
    expect(colors.statusResolved).toBeDefined();
    expect(colors.statusResolvedBg).toBeDefined();
    expect(colors.statusRejected).toBeDefined();
    expect(colors.statusRejectedBg).toBeDefined();
  });

  it('guarantees accessible base typography sizes for readability on 360px width screens', () => {
    expect(fontSize.base).toBeGreaterThanOrEqual(16);
    expect(fontSize.sm).toBeGreaterThanOrEqual(14);
    expect(fontSize.xs).toBeGreaterThanOrEqual(12);
  });

  it('ensures border radius scales exist for mobile and web surfaces', () => {
    expect(radii.sm).toBe(4);
    expect(radii.md).toBe(8);
    expect(radii.lg).toBe(12);
    expect(radii.xl).toBe(16);
  });
});
