"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  Box,
  Image as ImageIcon,
  Type,
  FolderKanban,
  History,
  Settings,
  LogOut,
  Layers,
  Sun,
  Moon,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { LiquidToggle, NimbusToggleIcons } from "@/components/ui/theme-toggle";
import { applyTheme, useTheme } from "@/lib/theme";

interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  active: boolean;
  badge?: string;
}

export default function AppSidebar() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const theme = useTheme();
  const [engineStatus, setEngineStatus] = useState<
    "ready" | "offline" | "checking"
  >("checking");
  const [engineDevice, setEngineDevice] = useState<string>("mps");
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  const metadata =
    user &&
    "user_metadata" in user &&
    typeof user.user_metadata === "object" &&
    user.user_metadata !== null
      ? (user.user_metadata as Record<string, unknown>)
      : undefined;

  const fullName =
    typeof metadata?.full_name === "string" && metadata.full_name.trim()
      ? metadata.full_name.trim()
      : typeof metadata?.name === "string" && metadata.name.trim()
        ? metadata.name.trim()
        : null;

  const avatarUrl =
    typeof metadata?.avatar_url === "string" && metadata.avatar_url.trim()
      ? metadata.avatar_url.trim()
      : typeof metadata?.picture === "string" && metadata.picture.trim()
        ? metadata.picture.trim()
        : null;

  useEffect(() => {
    setAvatarLoadError(false);
  }, [avatarUrl]);

  const displayName = fullName || user?.email || "Local User";
  const initials = (fullName || user?.email || "3D")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    let isMounted = true;
    const checkEngine = async () => {
      try {
        const res = await fetch("/api/engine/health", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { device?: string };
          if (isMounted) {
            setEngineStatus("ready");
            setEngineDevice(data.device || "mps");
          }
        } else if (isMounted) {
          setEngineStatus("offline");
        }
      } catch {
        if (isMounted) setEngineStatus("offline");
      }
    };

    void checkEngine();
    const interval = setInterval(() => {
      void checkEngine();
    }, 8000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const navLinks: { section: string; items: NavItem[] }[] = [
    {
      section: "CREATE",
      items: [
        {
          name: "Image → 3D",
          href: "/dashboard",
          icon: ImageIcon,
          active: pathname === "/dashboard",
        },
        {
          name: "CAD",
          href: "/cad",
          icon: Layers,
          active: pathname === "/cad",
        },
        {
          name: "Text → 3D",
          href: "/text-to-3d",
          icon: Type,
          active: pathname === "/text-to-3d",
        },
      ],
    },
    {
      section: "LIBRARY",
      items: [
        {
          name: "Models",
          href: "/models",
          icon: FolderKanban,
          active: pathname === "/models",
        },
        {
          name: "History",
          href: "/history",
          icon: History,
          active: pathname === "/history",
        },
      ],
    },
  ];

  const isSettingsActive = pathname === "/settings";

  return (
    <motion.aside
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
      className="flex h-screen w-60 shrink-0 flex-col justify-between border-r border-white/80 bg-[#DCEBF5]/75 text-[#0B132B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_16px_40px_-16px_rgba(0,40,90,0.2)] backdrop-blur-xl select-none dark:border-white/12 dark:bg-[#0A1228]/80 dark:text-[#F1F7FF] dark:shadow-none"
    >
      <div>
        {/* Logo / Brand Header */}
        <div className="flex h-12 items-center justify-between border-b border-white/75 bg-white/45 px-4 dark:border-white/10 dark:bg-white/[0.03]">
          <Link href="/" className="flex items-center gap-2.5">
            <motion.div
              whileHover={{ scale: 1.08, rotate: -4 }}
              whileTap={{ scale: 0.94 }}
              className="flex size-6 items-center justify-center rounded-lg border border-[#00A2FF]/40 bg-[#00A2FF]/15 text-[#0077CC] dark:text-[#5CC8FF]"
            >
              <Box className="size-3.5" />
            </motion.div>
            <span className="font-mono text-xs font-semibold tracking-wide">
              3d.me
            </span>
          </Link>
          <div
            className="flex items-center gap-1.5"
            title={`Engine: ${engineStatus} (${engineDevice})`}
          >
            <span
              className={`size-2 rounded-full ${
                engineStatus === "ready"
                  ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]"
                  : engineStatus === "checking"
                    ? "bg-amber-500"
                    : "bg-rose-500"
              }`}
            />
          </div>
        </div>

        {/* Navigation Sections */}
        <div className="space-y-6 px-2.5 py-4">
          {navLinks.map((section) => (
            <div key={section.section} className="space-y-1">
              <div className="px-3 font-mono text-[10px] font-semibold tracking-wider text-[#0B132B]/55 uppercase dark:text-[#F1F7FF]/55">
                {section.section}
              </div>
              <div className="space-y-1 pt-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      className={`relative flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                        item.active
                          ? "text-[#0B132B] dark:text-[#F1F7FF]"
                          : "text-[#0B132B]/65 hover:bg-white/55 hover:text-[#0B132B] dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white"
                      }`}
                    >
                      {item.active && (
                        <motion.span
                          layoutId="sidebar-active-pill"
                          transition={{
                            type: "spring",
                            stiffness: 400,
                            damping: 30,
                          }}
                          className="absolute inset-0 rounded-xl border border-white/85 bg-white/75 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_4px_14px_-6px_rgba(0,40,90,0.18)] dark:border-white/12 dark:bg-white/[0.1] dark:shadow-none"
                        />
                      )}
                      <div className="relative z-10 flex items-center gap-2.5">
                        <Icon
                          className={`size-3.5 ${
                            item.active
                              ? "text-[#00A2FF]"
                              : "text-[#0B132B]/50 dark:text-white/50"
                          }`}
                        />
                        <span>{item.name}</span>
                      </div>
                      {item.badge && (
                        <span className="relative z-10 rounded-full border border-[#00A2FF]/35 bg-[#00A2FF]/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Settings Section */}
          <div className="space-y-1">
            <div className="px-3 font-mono text-[10px] font-semibold tracking-wider text-[#0B132B]/55 uppercase dark:text-[#F1F7FF]/55">
              SYSTEM
            </div>
            <div className="pt-1">
              <Link
                href="/settings"
                className={`relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                  isSettingsActive
                    ? "text-[#0B132B] dark:text-[#F1F7FF]"
                    : "text-[#0B132B]/65 hover:bg-white/55 hover:text-[#0B132B] dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white"
                }`}
              >
                {isSettingsActive && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{
                      type: "spring",
                      stiffness: 400,
                      damping: 30,
                    }}
                    className="absolute inset-0 rounded-xl border border-white/85 bg-white/75 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_4px_14px_-6px_rgba(0,40,90,0.18)] dark:border-white/12 dark:bg-white/[0.1] dark:shadow-none"
                  />
                )}
                <Settings
                  className={`relative z-10 size-3.5 ${
                    isSettingsActive
                      ? "text-[#00A2FF]"
                      : "text-[#0B132B]/50 dark:text-white/50"
                  }`}
                />
                <span className="relative z-10">Settings</span>
              </Link>
              <div className="flex items-center justify-between rounded-xl px-3 py-2 text-xs text-[#0B132B]/65 dark:text-white/65">
                <div className="flex items-center gap-2.5">
                  {theme === "dark" ? (
                    <Moon
                      className="size-3.5 text-[#00A2FF]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Sun
                      className="size-3.5 text-[#00A2FF]"
                      aria-hidden="true"
                    />
                  )}
                  <span>Theme</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#0B132B]/50 dark:text-white/50">
                    {theme === "dark" ? "Dark" : "Light"}
                  </span>
                  <LiquidToggle
                    size={24}
                    tone={theme}
                    checked={theme === "dark"}
                    onCheckedChange={(checked) =>
                      applyTheme(checked ? "dark" : "light")
                    }
                    icons={{
                      off: NimbusToggleIcons.sun,
                      on: NimbusToggleIcons.moon,
                    }}
                    label="Toggle color theme"
                    className="shrink-0"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer / User Account */}
      <div className="border-t border-white/75 bg-white/40 p-3 dark:border-white/10 dark:bg-white/[0.02]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {avatarUrl && !avatarLoadError ? (
              <Image
                width={24}
                height={24}
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarLoadError(true)}
                className="size-6 shrink-0 rounded-lg border border-white/80 object-cover dark:border-white/12"
              />
            ) : (
              <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border border-white/80 bg-white/75 font-mono text-[10px] font-semibold text-[#0077CC] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#5CC8FF]">
                {initials}
              </div>
            )}
            <div className="min-w-0 overflow-hidden">
              <div
                title={
                  user?.email ? `${displayName} (${user.email})` : displayName
                }
                className="max-w-[120px] truncate font-mono text-xs opacity-80"
              >
                {displayName}
              </div>
            </div>
          </div>
          <motion.div whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                void signOut();
              }}
              title="Sign Out"
              aria-label="Sign Out"
              className="size-7 rounded-xl text-[#0B132B]/65 hover:bg-rose-500/15 hover:text-rose-700 dark:text-white/65 dark:hover:text-rose-300"
            >
              <LogOut className="size-3.5" />
            </Button>
          </motion.div>
        </div>
      </div>
    </motion.aside>
  );
}
