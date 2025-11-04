import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';

export interface Theme {
  colors: {
    background: string;
    surface: string;
    text: string;
    textSecondary: string;
    border: string;
    primary: string;
    primaryDark: string;
    error: string;
    success: string;
    verified: string;
    tabBar: string;
    tabBarActive: string;
    tabBarInactive: string;
    inputBackground: string;
    inputBorder: string;
    placeholder: string;
  };
}

const lightTheme: Theme = {
  colors: {
    background: '#ffffff',
    surface: '#f7f9fa',
    text: '#000000',
    textSecondary: '#666666',
    border: '#e1e8ed',
    primary: '#1DA1F2',
    primaryDark: '#1a8cd8',
    error: '#e0245e',
    success: '#00ba7c',
    verified: '#f7931a',
    tabBar: '#ffffff',
    tabBarActive: '#1DA1F2',
    tabBarInactive: '#666666',
    inputBackground: '#f7f9fa',
    inputBorder: '#e1e8ed',
    placeholder: '#666666',
  },
};

const darkTheme: Theme = {
  colors: {
    background: '#000000',
    surface: '#16181c',
    text: '#ffffff',
    textSecondary: '#8b98a5',
    border: '#2f3336',
    primary: '#1DA1F2',
    primaryDark: '#1a8cd8',
    error: '#f4212e',
    success: '#00ba7c',
    verified: '#f7931a',
    tabBar: '#000000',
    tabBarActive: '#1DA1F2',
    tabBarInactive: '#8b98a5',
    inputBackground: '#16181c',
    inputBorder: '#2f3336',
    placeholder: '#8b98a5',
  },
};

interface ThemeContextType {
  theme: Theme;
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Default to dark mode
  const [isDark, setIsDark] = useState(true);
  const theme = isDark ? darkTheme : lightTheme;

  const toggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
