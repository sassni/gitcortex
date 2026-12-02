"use client";

import { useSyncExternalStore } from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "./icons";
import { Segmented } from "./Segmented";

type Pref = "light" | "dark" | "system";
const KEY = "gitcortex-theme";
const listeners = new Set<() => void>();

function readPref(): Pref {
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "dark" ? v : "system";
}

function apply(pref: Pref) {
  const dark = pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

function setPref(pref: Pref) {
  if (pref === "system") localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, pref);
  apply(pref);
  listeners.forEach((l) => l());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const mq = matchMedia("(prefers-color-scheme: dark)");
  const onSystem = () => {
    if (readPref() === "system") apply("system");
    onChange();
  };
  mq.addEventListener("change", onSystem);
  window.addEventListener("storage", onSystem);
  return () => {
    listeners.delete(onChange);
    mq.removeEventListener("change", onSystem);
    window.removeEventListener("storage", onSystem);
  };
}

export function ThemeToggle() {
  const pref = useSyncExternalStore(subscribe, readPref, () => null);
  return (
    <Segmented<Pref>
      label="Theme"
      size="sm"
      value={pref}
      onChange={setPref}
      options={[
        { value: "light", title: "Light theme", label: <SunIcon width={14} height={14} /> },
        { value: "dark", title: "Dark theme", label: <MoonIcon width={14} height={14} /> },
        { value: "system", title: "Match system", label: <MonitorIcon width={14} height={14} /> },
      ]}
    />
  );
}

/** Runs before paint to avoid a flash of the wrong theme. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${KEY}");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;if(d)document.documentElement.classList.add("dark")}catch(e){}})();`;
