import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext({
  isDarkTheme: false,
  toggleTheme: () => {},
  setDarkTheme: () => {},
});

export function ThemeProvider({ children }) {
  const [isDarkTheme, setIsDarkTheme] = useState(() => {
    try {
      return localStorage.getItem('dark_theme') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDarkTheme ? 'dark' : 'light');
    try {
      localStorage.setItem('dark_theme', String(isDarkTheme));
    } catch {
      // ignore storage failure
    }
  }, [isDarkTheme]);

  const toggleTheme = () => setIsDarkTheme((prev) => !prev);

  return (
    <ThemeContext.Provider value={{ isDarkTheme, toggleTheme, setDarkTheme: setIsDarkTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
