"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  IconPhotoSpark,
  IconCube3dSphere,
  IconLayersSubtract,
  IconGrid4x4,
  IconWand,
  IconBrush,
  IconRulerMeasure,
  IconHistory,
  IconSettings,
  IconLogout,
  IconSmartHome,
  IconSun,
  IconMoon,
  type IconProps,
} from "@tabler/icons-react";

export type StudioToolId =
  | "image"
  | "model"
  | "segment"
  | "retopo"
  | "uv"
  | "texture"
  | "cad";

export interface StudioToolRailProps {
  activeTool: StudioToolId;
  onSelectTool: (tool: StudioToolId) => void;
  userEmail?: string | null;
  onSignOut?: () => Promise<void> | void;
}

const RAIL_ITEMS: Array<{
  id: StudioToolId;
  label: string;
  icon: React.ComponentType<IconProps>;
  badge?: string;
}> = [
  { id: "image", label: "Image", icon: IconPhotoSpark },
  { id: "model", label: "Model", icon: IconCube3dSphere },
  { id: "segment", label: "Segment", icon: IconLayersSubtract },
  { id: "retopo", label: "Retopo", icon: IconGrid4x4 },
  { id: "uv", label: "Smart UV", icon: IconWand },
  { id: "texture", label: "Texture", icon: IconBrush },
  { id: "cad", label: "CAD / Fit", icon: IconRulerMeasure, badge: "3D" },
];

const activeBadgeClass =
  "inline-flex items-center justify-center rounded-xl border border-[#00A2FF]/50 bg-[#00A2FF] p-1 text-white shadow-[0_6px_16px_-4px_rgba(0,162,255,0.55)]";

const idleBadgeClass =
  "inline-flex items-center justify-center rounded-xl border border-white/80 bg-white/75 p-1 text-[#0077CC] shadow-xs transition-colors group-hover:border-[#00A2FF]/50 group-hover:bg-[#00A2FF]/15 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#5CC8FF]";

export function StudioToolRail({
  activeTool,
  onSelectTool,
  userEmail,
  onSignOut,
}: StudioToolRailProps) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const saved = window.localStorage.getItem("theme");
    const initialDark =
      saved === "dark" ||
      (!saved &&
        (root.classList.contains("dark") ||
          window.matchMedia("(prefers-color-scheme: dark)").matches));

    root.classList.toggle("dark", initialDark);
    setIsDark(initialDark);
  }, []);

  const handleToggleTheme = () => {
    const next = !isDark;
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("theme", next ? "dark" : "light");
    setIsDark(next);
  };

  const handleSignOutClick = () => {
    if (!onSignOut) return;
    void Promise.resolve(onSignOut()).catch(() => {});
  };

  return (
    <aside
      aria-label="Studio Tool Rail"
      className="my-2.5 ml-2.5 flex h-[calc(100vh-1.25rem)] w-16 shrink-0 flex-col items-center justify-between overflow-hidden rounded-3xl border border-white/80 bg-[#DCEBF5]/75 py-3 text-[#0B132B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_16px_40px_-16px_rgba(0,40,90,0.2)] backdrop-blur-xl transition-colors dark:border-white/12 dark:bg-[#0A1228]/75 dark:text-[#F1F7FF] dark:shadow-none"
    >
      <div className="flex w-full flex-col items-center gap-1.5 px-1.5">
        <Link
          href="/"
          title="3D.me Home"
          aria-label="3D.me Home"
          className="mb-1 flex size-8 items-center justify-center rounded-full border border-white/80 bg-white/80 font-mono text-[11px] font-bold tracking-tight text-[#0B132B] shadow-xs transition hover:-translate-y-0.5 hover:bg-white dark:border-white/15 dark:bg-white/[0.08] dark:text-[#F1F7FF] dark:hover:bg-white/[0.14]"
        >
          <motion.span
            whileHover={{ scale: 1.12, rotate: -4 }}
            whileTap={{ scale: 0.92 }}
          >
            3d<span className="text-[#00A2FF]">.</span>
          </motion.span>
        </Link>

        {RAIL_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTool === item.id;

          return (
            <motion.button
              key={item.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectTool(item.id)}
              whileHover="hover"
              whileTap={{ scale: 0.94 }}
              className={`group relative flex w-full flex-col items-center justify-center gap-1 rounded-2xl py-1.5 font-mono text-[10px] font-semibold transition-colors ${
                isActive
                  ? "bg-[#00A2FF]/15 text-[#0B132B] dark:text-[#F1F7FF]"
                  : "text-[#0B132B]/60 hover:bg-white/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:bg-white/[0.06] dark:hover:text-white"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="active-tool-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 28 }}
                  className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-[#00A2FF]"
                />
              )}

              {item.badge && (
                <span className="absolute top-0.5 right-0.5 rounded-full bg-[#00A2FF] px-1 text-[7px] font-bold leading-tight text-white">
                  {item.badge}
                </span>
              )}

              <motion.span
                variants={{
                  hover: {
                    scale: 1.14,
                    rotate:
                      item.id === "model" ? 12 : item.id === "uv" ? -10 : -5,
                    y: -1.5,
                  },
                }}
                animate={
                  isActive
                    ? { scale: 1.06, y: -1 }
                    : { scale: 1, rotate: 0, y: 0 }
                }
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className={isActive ? activeBadgeClass : idleBadgeClass}
              >
                <Icon size={15} stroke={2.1} className="shrink-0" />
              </motion.span>

              <span className="max-w-full truncate leading-tight">
                {item.label}
              </span>
            </motion.button>
          );
        })}
      </div>

      <div className="flex w-full flex-col items-center gap-1.5 border-t border-white/75 px-1.5 pt-2.5 dark:border-white/10">
        <motion.button
          type="button"
          onClick={handleToggleTheme}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          whileTap={{ scale: 0.94 }}
          className="flex w-8 flex-col items-center gap-0.5 rounded-full border border-white/80 bg-white/75 p-0.5 shadow-xs transition hover:border-[#00A2FF]/50 dark:border-white/15 dark:bg-white/[0.08]"
        >
          <span
            className={`flex size-5 items-center justify-center rounded-full transition-all ${
              !isDark
                ? "bg-[#00A2FF] text-white shadow-xs"
                : "text-[#0B132B]/45 dark:text-white/45"
            }`}
          >
            <IconSun size={12} stroke={2.2} />
          </span>
          <span
            className={`flex size-5 items-center justify-center rounded-full transition-all ${
              isDark
                ? "bg-[#00A2FF] text-white shadow-xs"
                : "text-[#0B132B]/45 dark:text-white/45"
            }`}
          >
            <IconMoon size={12} stroke={2.2} />
          </span>
        </motion.button>

        <Link
          href="/"
          title="Home"
          aria-label="Home"
          className="group flex w-full flex-col items-center justify-center gap-1 rounded-2xl py-1 font-mono text-[10px] font-medium text-[#0B132B]/60 transition hover:bg-white/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:bg-white/[0.06] dark:hover:text-white"
        >
          <motion.span
            whileHover={{ scale: 1.14, y: -1.5 }}
            whileTap={{ scale: 0.92 }}
            className={idleBadgeClass}
          >
            <IconSmartHome size={14} stroke={2.1} className="shrink-0" />
          </motion.span>
          <span className="leading-tight">Home</span>
        </Link>

        <Link
          href="/history"
          title="History"
          aria-label="History"
          className="group flex w-full flex-col items-center justify-center gap-1 rounded-2xl py-1 font-mono text-[10px] font-medium text-[#0B132B]/60 transition hover:bg-white/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:bg-white/[0.06] dark:hover:text-white"
        >
          <motion.span
            whileHover={{ rotate: -25, scale: 1.14, y: -1.5 }}
            whileTap={{ scale: 0.92 }}
            className={idleBadgeClass}
          >
            <IconHistory size={14} stroke={2.1} className="shrink-0" />
          </motion.span>
          <span className="leading-tight">History</span>
        </Link>

        <Link
          href="/settings"
          title={userEmail ? `Settings (${userEmail})` : "Settings"}
          aria-label="Settings"
          className="group flex w-full flex-col items-center justify-center gap-1 rounded-2xl py-1 font-mono text-[10px] font-medium text-[#0B132B]/60 transition hover:bg-white/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:bg-white/[0.06] dark:hover:text-white"
        >
          <motion.span
            whileHover={{ rotate: 45, scale: 1.14, y: -1.5 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", stiffness: 320, damping: 18 }}
            className={idleBadgeClass}
          >
            <IconSettings size={14} stroke={2.1} className="shrink-0" />
          </motion.span>
          <span className="leading-tight">App</span>
        </Link>

        {userEmail && onSignOut && (
          <motion.button
            type="button"
            onClick={handleSignOutClick}
            title="Sign Out"
            aria-label="Sign Out"
            whileHover={{ x: 2, scale: 1.08 }}
            whileTap={{ scale: 0.9 }}
            className="mt-0.5 flex size-7 items-center justify-center rounded-full border border-white/80 bg-white/75 text-[#0B132B]/70 shadow-xs transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-700 dark:border-white/12 dark:bg-white/[0.06] dark:text-white/70 dark:hover:text-rose-300"
          >
            <IconLogout size={14} stroke={2.1} />
          </motion.button>
        )}
      </div>
    </aside>
  );
}
