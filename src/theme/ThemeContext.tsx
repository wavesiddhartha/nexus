import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { MMKV } from 'react-native-mmkv';
import { lightColors, darkColors, setDarkMode } from './colors';

const storage = new MMKV({ id: 'nexus-settings' });

interface ThemeContextValue {
  isDark: boolean;
  colors: typeof lightColors;
  toggleDark: () => void;
  setDark: (dark: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  isDark: false,
  colors: lightColors,
  toggleDark: () => {},
  setDark: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark] = useState(false);

  useEffect(() => {
    setDarkMode(false);
  }, []);

  const toggleDark = () => {};
  const setDark = () => {};

  const value: ThemeContextValue = {
    isDark: false,
    colors: lightColors,
    toggleDark,
    setDark,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
