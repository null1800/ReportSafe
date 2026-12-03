import { useColorScheme } from 'react-native';
import { colors, darkColors } from '@reportsafe/ui-tokens';

export function useThemeColors() {
  return useColorScheme() === 'dark' ? darkColors : colors;
}
