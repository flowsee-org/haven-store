'use client';

import { createContext, useContext, useEffect, useState } from 'react';

export const themes = [
  { id: 'haven', name: 'هاون', color: '#bc264b', note: 'تم فعلی فروشگاه' },
  { id: 'paper', name: 'کاغذی', color: '#9a624a', note: 'گرم و مینیمال' },
  { id: 'graphite', name: 'گرافیتی', color: '#8a78dd', note: 'تیره و مدرن' },
  { id: 'turquoise', name: 'فیروزه‌ای', color: '#168b83', note: 'روشن و تازه' },
  { id: 'saffron', name: 'زعفرانی', color: '#b77a16', note: 'گرم و آفتابی' },
  { id: 'lapis', name: 'لاجوردی', color: '#3868b1', note: 'آبی و آرام' },
] as const;
type ThemeId = typeof themes[number]['id'];
const ThemeContext = createContext<{ theme: ThemeId; setTheme: (id: ThemeId) => void }>({ theme: 'haven', setTheme: () => {} });
export const useStoreTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>('haven');
  useEffect(() => {
    const saved = localStorage.getItem('haven-theme') as ThemeId | null;
    if (saved && themes.some((item) => item.id === saved)) setThemeState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themes.find((item) => item.id === theme)?.color ?? '#bc264b');
    localStorage.setItem('haven-theme', theme);
  }, [theme]);
  return <ThemeContext.Provider value={{ theme, setTheme: setThemeState }}>{children}</ThemeContext.Provider>;
}
