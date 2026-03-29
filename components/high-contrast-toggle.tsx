"use client";

import { useEffect, useState } from "react";
import { Contrast, SunMoon } from "lucide-react";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "health-dashboard-contrast";

type Contrast = "default" | "high";

export function HighContrastToggle() {
  const [mode, setMode] = useState<Contrast>("default");

  useEffect(() => {
    const saved = (localStorage.getItem(STORAGE_KEY) as Contrast | null) ?? "default";
    setMode(saved);
    if (saved === "high") {
      document.documentElement.dataset.theme = "high-contrast";
      document.body.dataset.theme = "high-contrast";
    }
  }, []);

  const toggle = () => {
    const next: Contrast = mode === "default" ? "high" : "default";
    setMode(next);
    if (next === "high") {
      document.documentElement.dataset.theme = "high-contrast";
      document.body.dataset.theme = "high-contrast";
    } else {
      document.documentElement.removeAttribute("data-theme");
      document.body.removeAttribute("data-theme");
    }
    localStorage.setItem(STORAGE_KEY, next);
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-10 w-10 rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
      onClick={toggle}
      aria-pressed={mode === "high"}
      aria-label="Toggle high contrast mode"
      title={mode === "high" ? "High contrast on" : "High contrast off"}
    >
      {mode === "high" ? <SunMoon className="h-5 w-5" /> : <Contrast className="h-5 w-5" />}
    </Button>
  );
}
