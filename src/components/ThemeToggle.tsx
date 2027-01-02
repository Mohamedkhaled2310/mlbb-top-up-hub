import { useCallback, useEffect } from "react";

type Theme = "light" | "dark";

const STORAGE_KEY = "meto-theme";
const LIGHT_COLOR = "#f6f9fc";

function applyLightTheme() {
  if (typeof document === "undefined") return;
  document.documentElement.classList.remove("dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", LIGHT_COLOR);
}

export function useTheme() {
  useEffect(() => {
    applyLightTheme();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const setTheme = useCallback((_next: "light" | "dark") => {
    applyLightTheme();
  }, []);

  const toggle = useCallback(() => {
    applyLightTheme();
  }, []);

  return { theme: "light" as Theme, setTheme, toggle };
}

export function ThemeToggle(_props: { className?: string }) {
  return null;
}
