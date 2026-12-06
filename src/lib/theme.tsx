import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type AppTheme = "earth" | "sunlight" | "night";

interface ThemeCtx {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
}

const THEME_STORAGE_KEY = "mr-ui-theme";
const ThemeContext = createContext<ThemeCtx | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>("earth");

  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(THEME_STORAGE_KEY) : null;
    if (saved === "earth" || saved === "sunlight" || saved === "night") {
      setThemeState(saved);
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.classList.remove("theme-earth", "theme-sunlight", "theme-night", "dark");
    root.classList.add(`theme-${theme}`);
    if (theme === "night") {
      root.classList.add("dark");
    }
  }, [theme]);

  const setTheme = (next: AppTheme) => {
    setThemeState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

export const THEME_OPTIONS: Array<{
  id: AppTheme;
  label: string;
  desc: string;
  swatch: string;
}> = [
  {
    id: "earth",
    label: "Kisan Earth",
    desc: "Natural warm cream & lush leaf green",
    swatch: "bg-gradient-to-br from-emerald-700 to-orange-600",
  },
  {
    id: "sunlight",
    label: "Field Sun",
    desc: "High-contrast crisp mode for bright outdoors",
    swatch: "bg-gradient-to-br from-stone-900 to-emerald-600",
  },
  {
    id: "night",
    label: "Night Guard",
    desc: "Low-glare dark mode for evening farm planning",
    swatch: "bg-gradient-to-br from-slate-900 to-emerald-900",
  },
];
