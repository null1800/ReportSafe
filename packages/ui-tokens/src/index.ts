/**
 * ReportSafe Design Tokens
 * Single source of truth for colors, spacing, typography and other
 * design decisions. Both the mobile app and dashboard import from here.
 *
 * Rules:
 *  - No hardcoded values anywhere in the apps — always import a token.
 *  - Semantic tokens (e.g. colorDanger) reference primitive tokens.
 *  - Add a comment explaining any non-obvious choice.
 */

// ─── Primitive palette ────────────────────────────────────────────────────────
// These are the raw colors. Apps should prefer semantic tokens below.

export const palette = {
  // Brand — calm, trustworthy, accessible blue
  blue50: '#EFF6FF',
  blue100: '#DBEAFE',
  blue200: '#BFDBFE',
  blue400: '#60A5FA',
  blue500: '#3B82F6',
  blue600: '#2563EB',
  blue700: '#1D4ED8',
  blue900: '#1E3A5F',

  // Neutral — warm-grey so the UI feels approachable, not cold
  neutral50: '#F8FAFC',
  neutral100: '#F1F5F9',
  neutral200: '#E2E8F0',
  neutral300: '#CBD5E1',
  neutral400: '#94A3B8',
  neutral500: '#64748B',
  neutral600: '#475569',
  neutral700: '#334155',
  neutral800: '#1E293B',
  neutral900: '#0F172A',

  // Status
  green50: '#F0FDF4',
  green500: '#22C55E',
  green700: '#15803D',

  amber50: '#FFFBEB',
  amber500: '#F59E0B',
  amber700: '#B45309',

  red50: '#FFF1F2',
  red400: '#F87171',
  red500: '#EF4444',
  red700: '#B91C1C',

  // Always
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
} as const;

// ─── Semantic color tokens ────────────────────────────────────────────────────
// Use these in component code. Never reach into `palette` from a component.

export const colors = {
  // Backgrounds
  bgDefault: palette.white,
  bgSubtle: palette.neutral50,
  bgMuted: palette.neutral100,

  // Surfaces (cards, modals)
  surfaceDefault: palette.white,
  surfaceRaised: palette.neutral50,

  // Borders
  borderDefault: palette.neutral200,
  borderFocus: palette.blue500,

  // Text
  textPrimary: palette.neutral900,
  textSecondary: palette.neutral500,
  textDisabled: palette.neutral400,
  textInverse: palette.white,
  textLink: palette.blue600,

  // Brand / interactive
  brandPrimary: palette.blue600,
  brandPrimaryHover: palette.blue700,
  brandPrimarySubtle: palette.blue50,

  // Status chips and banners
  statusNew: palette.blue600,
  statusNewBg: palette.blue50,
  statusInProgress: palette.amber500,
  statusInProgressBg: palette.amber50,
  statusResolved: palette.green700,
  statusResolvedBg: palette.green50,
  statusRejected: palette.red700,
  statusRejectedBg: palette.red50,

  // Danger / destructive
  danger: palette.red500,
  dangerSubtle: palette.red50,

  // Success
  success: palette.green500,
  successSubtle: palette.green50,

  // Warning
  warning: palette.amber500,
  warningSubtle: palette.amber50,
} as const;

export const darkColors = {
  bgDefault: '#131B26',
  bgSubtle: '#0B0F17',
  bgMuted: '#1B2533',
  surfaceDefault: '#131B26',
  surfaceRaised: '#1B2533',
  borderDefault: '#263345',
  borderFocus: '#60A5FA',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textDisabled: '#64748B',
  textInverse: '#FFFFFF',
  textLink: '#60A5FA',
  brandPrimary: '#3B82F6',
  brandPrimaryHover: '#1D4ED8',
  brandPrimarySubtle: 'rgba(37, 99, 235, 0.15)',
  statusNew: '#60A5FA',
  statusNewBg: 'rgba(37, 99, 235, 0.2)',
  statusInProgress: '#FBBF24',
  statusInProgressBg: 'rgba(245, 158, 11, 0.2)',
  statusResolved: '#34D399',
  statusResolvedBg: 'rgba(16, 185, 129, 0.2)',
  statusRejected: '#F87171',
  statusRejectedBg: 'rgba(239, 68, 68, 0.2)',
  danger: '#F87171',
  dangerSubtle: 'rgba(239, 68, 68, 0.2)',
  success: '#34D399',
  successSubtle: 'rgba(16, 185, 129, 0.2)',
  warning: '#FBBF24',
  warningSubtle: 'rgba(245, 158, 11, 0.2)',
} as const;

export type ColorTokens = Record<keyof typeof colors, string>;

// ─── Spacing ─────────────────────────────────────────────────────────────────
// 4-point grid. Use multiples of 4 for all spacing.

export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  20: 80,
} as const;

// ─── Typography ───────────────────────────────────────────────────────────────
// Using system fonts on mobile keeps the APK small and respects user settings.
// The dashboard can override with a web font later.

export const fontFamily = {
  // Mobile: system default (Inter is loaded on web via CSS)
  sans: 'System',
  mono: 'Menlo, Monaco, Consolas, monospace',
} as const;

export const fontSize = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 30,
  '4xl': 36,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const lineHeight = {
  tight: 1.25,
  normal: 1.5,
  relaxed: 1.75,
} as const;

// ─── Radii ────────────────────────────────────────────────────────────────────

export const radii = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
} as const;

// ─── Shadows ─────────────────────────────────────────────────────────────────
// Defined as CSS shadow strings for the dashboard.
// Mobile maps these to elevation values separately.

export const shadows = {
  sm: '0 1px 2px 0 rgba(0,0,0,0.05)',
  md: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)',
  lg: '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)',
} as const;

// ─── Minimum tap target ───────────────────────────────────────────────────────
// WCAG 2.5.5 (AA): 44×44px. We use 48px to be safe on small phones.

export const tapTarget = 48 as const;

// ─── Z-index scale ────────────────────────────────────────────────────────────

export const zIndex = {
  base: 0,
  raised: 10,
  dropdown: 100,
  sticky: 200,
  overlay: 300,
  modal: 400,
  toast: 500,
} as const;

// ─── Status label map ─────────────────────────────────────────────────────────
// Shared between mobile and dashboard. Keep this in sync with the API enum.

export const statusLabels = {
  new: 'New',
  in_progress: 'In review',
  resolved: 'Resolved',
  rejected: 'Rejected',
} as const;

export type ReportStatus = keyof typeof statusLabels;

// ─── Category label map ───────────────────────────────────────────────────────
// Mirrored from the API schema: Crime and Safety categories for Report Safe.

export const categoryLabels = {
  theft: 'Theft',
  assault: 'Assault',
  drugs: 'Drugs',
  vandalism: 'Vandalism',
  suspicious_activity: 'Suspicious activity',
  gender_based_violence: 'Gender-based violence',
  other: 'Other',
} as const;

export type ReportCategory = keyof typeof categoryLabels;

// ─── Lusaka Areas ─────────────────────────────────────────────────────────────
export const lusakaAreas = [
  'Matero',
  'Kalingalinga',
  'Woodlands',
  'Chawama',
  'Chelstone',
  'Kabwata',
  'Emmasdale',
  'Munali',
  'Rhodes Park',
] as const;

export type LusakaArea = (typeof lusakaAreas)[number];
