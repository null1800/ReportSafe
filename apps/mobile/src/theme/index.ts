/**
 * ReportSafe theme
 * Maps ui-tokens into a React Native style object so components
 * never import raw values directly.
 */
import { colors, spacing, fontSize, fontWeight, radii, tapTarget } from '@reportsafe/ui-tokens';

export const theme = {
  colors,
  spacing,
  fontSize,
  fontWeight,
  radii,
  tapTarget,
} as const;

export type Theme = typeof theme;
