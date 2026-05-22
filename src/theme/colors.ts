export const lightColors = {
  primary:       '#7C3AED',
  primaryDark:   '#5B21B6',
  primaryLight:  '#EDE9FE',
  primaryMid:    '#A78BFA',
  white:         '#FFFFFF',
  background:    '#FFFFFF',
  surface:       '#F9FAFB',
  surfaceAlt:    '#F3F4F6',
  border:        '#E5E7EB',
  borderDark:    '#D1D5DB',
  textPrimary:   '#111827',
  textSecondary: '#6B7280',
  textTertiary:  '#9CA3AF',
  success:       '#10B981',
  successLight:  '#D1FAE5',
  successDark:   '#065F46',
  error:         '#EF4444',
  errorLight:    '#FEE2E2',
  warning:       '#F59E0B',
  warningLight:  '#FEF3C7',
  callGreen:     '#22C55E',
  callRed:       '#EF4444',
  online:        '#10B981',
  offline:       '#9CA3AF',
  sentBubble:    '#7C3AED',
  recvBubble:    '#F3F4F6',
  sentText:      '#FFFFFF',
  recvText:      '#111827',
  inputBg:       '#F3F4F6',
  cardBg:        '#FFFFFF',
  navBg:         '#FFFFFF',
  headerBg:      '#FFFFFF',
  modalBg:       '#FFFFFF',
  overlay:       'rgba(0,0,0,0.5)',
  shimmer1:      '#F3F4F6',
  shimmer2:      '#E5E7EB',
};

export const darkColors: typeof lightColors = {
  primary:       '#A78BFA',
  primaryDark:   '#7C3AED',
  primaryLight:  '#2E1065',
  primaryMid:    '#7C3AED',
  white:         '#FFFFFF',
  background:    '#0F0F13',
  surface:       '#1A1A23',
  surfaceAlt:    '#22222F',
  border:        '#2D2D3D',
  borderDark:    '#3D3D52',
  textPrimary:   '#F9FAFB',
  textSecondary: '#9CA3AF',
  textTertiary:  '#6B7280',
  success:       '#10B981',
  successLight:  '#022C22',
  successDark:   '#34D399',
  error:         '#F87171',
  errorLight:    '#450A0A',
  warning:       '#FCD34D',
  warningLight:  '#451A03',
  callGreen:     '#22C55E',
  callRed:       '#EF4444',
  online:        '#10B981',
  offline:       '#6B7280',
  sentBubble:    '#7C3AED',
  recvBubble:    '#22222F',
  sentText:      '#FFFFFF',
  recvText:      '#F9FAFB',
  inputBg:       '#22222F',
  cardBg:        '#1A1A23',
  navBg:         '#0F0F13',
  headerBg:      '#0F0F13',
  modalBg:       '#1A1A23',
  overlay:       'rgba(0,0,0,0.7)',
  shimmer1:      '#1A1A23',
  shimmer2:      '#22222F',
};

// Default export — switched at runtime by useTheme()
export let colors = lightColors;

export function setDarkMode(dark: boolean) {
  colors = lightColors;
}

export const avatarColors = [
  '#7C3AED','#0F6E56','#993C1D','#185FA5',
  '#854F0B','#993556','#3B6D11','#0C447C',
  '#6D2B8F','#1A6B4A','#7A2A1A','#154E8A',
];

export function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarColors[Math.abs(hash) % avatarColors.length];
}
