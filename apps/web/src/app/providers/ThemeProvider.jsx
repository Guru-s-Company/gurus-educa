import { useEffect, useMemo, useState } from "react";
import { ThemeContext } from "./ThemeContext";
const STORAGE_KEY = "gurus-educa-theme";
const MOTION_STORAGE_KEY = "gurus-educa-reduce-motion";

function getInitialTheme() {
  const savedTheme = window.localStorage.getItem(STORAGE_KEY);

  if (savedTheme === "light" || savedTheme === "dark") {
    return savedTheme;
  }

  return "light";
}

function getInitialReduceMotion() {
  return window.localStorage.getItem(MOTION_STORAGE_KEY) === "true";
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getInitialTheme);
  const [reduceMotion, setReduceMotion] = useState(getInitialReduceMotion);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    window.localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", reduceMotion);
    window.localStorage.setItem(MOTION_STORAGE_KEY, String(reduceMotion));
  }, [reduceMotion]);

  const value = useMemo(
    () => ({ theme, setTheme, reduceMotion, setReduceMotion }),
    [theme, reduceMotion],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
