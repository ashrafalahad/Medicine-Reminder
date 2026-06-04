import { createContext, useContext, useEffect, useState, ReactNode } from "react";

type Theme = "light" | "dark" | "system";
type ColorTheme = "default" | "blue" | "purple" | "green" | "amber" | "rose";
type Ctx = {
  theme: Theme;
  resolved: "light" | "dark";
  setTheme: (t: Theme) => void;
  colorTheme: ColorTheme;
  setColorTheme: (c: ColorTheme) => void;
};

const ThemeCtx = createContext<Ctx>({
  theme: "system",
  resolved: "light",
  setTheme: () => {},
  colorTheme: "default",
  setColorTheme: () => {},
});
const KEY = "medimind-theme";
const COLOR_KEY = "medimind-color-theme";

function applyTheme(t: Theme, c: ColorTheme): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  const sys = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const resolved = t === "system" ? sys : t;
  document.documentElement.classList.toggle("dark", resolved === "dark");

  // Remove all theme- classes
  document.documentElement.classList.forEach((cls) => {
    if (cls.startsWith("theme-")) document.documentElement.classList.remove(cls);
  });
  if (c !== "default") {
    document.documentElement.classList.add(`theme-${c}`);
  }

  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", resolved === "dark" ? "#0a1628" : "#0d80b8");
  return resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("system");
  const [colorTheme, setColorThemeState] = useState<ColorTheme>("default");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = (localStorage.getItem(KEY) as Theme | null) ?? "system";
    const savedColor = (localStorage.getItem(COLOR_KEY) as ColorTheme | null) ?? "default";
    setThemeState(saved);
    setColorThemeState(savedColor);
    setResolved(applyTheme(saved, savedColor));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const cur = (localStorage.getItem(KEY) as Theme | null) ?? "system";
      const curC = (localStorage.getItem(COLOR_KEY) as ColorTheme | null) ?? "default";
      if (cur === "system") setResolved(applyTheme("system", curC));
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const setTheme = (t: Theme) => {
    localStorage.setItem(KEY, t);
    setThemeState(t);
    setResolved(applyTheme(t, colorTheme));
  };

  const setColorTheme = (c: ColorTheme) => {
    localStorage.setItem(COLOR_KEY, c);
    setColorThemeState(c);
    applyTheme(theme, c);
  };

  return (
    <ThemeCtx.Provider value={{ theme, resolved, setTheme, colorTheme, setColorTheme }}>
      {children}
    </ThemeCtx.Provider>
  );
}

export const useTheme = () => useContext(ThemeCtx);
