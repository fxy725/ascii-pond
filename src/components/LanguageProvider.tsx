"use client";

import { createContext, useContext, useEffect, useState } from "react";

const LanguageContext = createContext({
  chinese: true,
  toggleLanguage: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [chinese, setChinese] = useState(true);
  useEffect(() => {
    document.documentElement.lang = chinese ? "zh-CN" : "en";
  }, [chinese]);
  return (
    <LanguageContext.Provider
      value={{ chinese, toggleLanguage: () => setChinese((value) => !value) }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
