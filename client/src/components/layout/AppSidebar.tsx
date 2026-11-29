"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Box,
  Image as ImageIcon,
  Type,
  FolderKanban,
  History,
  Settings,
  LogOut,
  Layers,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

const NAV_SECTIONS: { section: string; items: NavItem[] }[] = [
  {
    section: "CREATE",
    items: [
      { name: "Image → 3D", href: "/dashboard", icon: ImageIcon },
      { name: "CAD", href: "/cad", icon: Layers },
      { name: "Text → 3D", href: "/text-to-3d", icon: Type },
    ],
  },
  {
    section: "LIBRARY",
    items: [
      { name: "Models", href: "/models", icon: FolderKanban },
      { name: "History", href: "/history", icon: History },
    ],
  },
  {
    section: "SYSTEM",
    items: [{ name: "Settings", href: "/settings", icon: Settings }],
  },
];

export default function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [engineStatus, setEngineStatus] = useState<
    "ready" | "offline" | "checking"
  >("checking");
  const [engineDevice, setEngineDevice] = useState<string>("mps");

  // Load current Supabase user
  useEffect(() => {
    let mounted = true;
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      if (mounted) {
        setUserEmail(data.user?.email ?? null);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUserEmail(session?.user?.email ?? null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Poll local AI engine health
  useEffect(() => {
    let isMounted = true;
    const checkEngine = async () => {
      try {
        const res = await fetch("/api/engine/health", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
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

    checkEngine();
    const interval = setInterval(checkEngine, 8000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const statusColor =
    engineStatus === "ready"
      ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]"
      : engineStatus === "checking"
        ? "bg-amber-400"
        : "bg-red-500/80";

  return (
    <aside className="flex h-screen w-60 shrink-0 select-none flex-col justify-between border-r border-white/75 bg-white/55 backdrop-blur-xl shadow-[inset_-1px_0_0_rgba(255,255,255,0.85)] dark:border-white/10 dark:bg-[#0A1228]/65 dark:shadow-none">
      <div className="flex flex-col overflow-y-auto">
        {/* Brand Header */}
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex size-7 items-center justify-center rounded-xl border border-[#00A2FF]/30 bg-[#00A2FF]/12 text-[#00A2FF] shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] dark:shadow-none">
              <Box className="size-3.5" />
            </div>
            <span className="font-mono text-xs font-semibold tracking-wide text-[#0B132B] dark:text-[#F1F7FF]">
              3d.me
            </span>
          </Link>

          <div
            className="flex items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-2 py-0.5 dark:border-white/10 dark:bg-white/[0.06]"
            title={
              engineStatus === "ready"
                ? `Engine Ready (${engineDevice.toUpperCase()})`
                : `Engine ${engineStatus}`
            }
          >
            <span className={`size-2 rounded-full ${statusColor}`} />
            <span className="font-mono text-[10px] uppercase text-[#0B132B]/65 dark:text-[#F1F7FF]/65">
              {engineStatus === "ready" ? engineDevice : engineStatus}
            </span>
          </div>
        </div>

        <Separator className="bg-[#0B132B]/10 dark:bg-white/10" />

        {/* Navigation Sections */}
        <nav className="space-y-5 px-2.5 py-4" aria-label="Dashboard">
          {NAV_SECTIONS.map((group) => (
            <div key={group.section} className="space-y-1">
              <div className="px-3 font-mono text-[10px] font-semibold tracking-wider text-[#0B132B]/45 dark:text-[#F1F7FF]/45">
                {group.section}
              </div>

              <div className="space-y-0.5 pt-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;

                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all ${
                        active
                          ? "border border-white/85 bg-white/90 text-[#0B132B] shadow-[0_2px_10px_rgba(0,40,90,0.08)] dark:border-white/15 dark:bg-white/[0.1] dark:text-[#F1F7FF] dark:shadow-none"
                          : "border border-transparent text-[#0B132B]/65 hover:bg-white/50 hover:text-[#0B132B] dark:text-[#F1F7FF]/60 dark:hover:bg-white/[0.06] dark:hover:text-[#F1F7FF]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className={`size-3.5 ${
                            active
                              ? "text-[#00A2FF]"
                              : "text-[#0B132B]/45 dark:text-[#F1F7FF]/45"
                          }`}
                        />
                        <span>{item.name}</span>
                      </div>

                      {item.badge && (
                        <span className="rounded-full border border-[#0B132B]/10 bg-white/70 px-1.5 py-0.5 font-mono text-[9px] text-[#0B132B]/65 dark:border-white/10 dark:bg-white/[0.06] dark:text-[#F1F7FF]/65">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Footer / User Account */}
      <div>
        <Separator className="bg-[#0B132B]/10 dark:bg-white/10" />
        <div className="flex items-center justify-between gap-2 p-3">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-white/80 bg-white/80 font-mono text-[10px] font-semibold text-[#0B132B] shadow-xs dark:border-white/15 dark:bg-white/[0.08] dark:text-[#F1F7FF]">
              {userEmail ? userEmail.slice(0, 2).toUpperCase() : "3D"}
            </div>
            <div className="truncate font-mono text-xs text-[#0B132B]/80 dark:text-[#F1F7FF]/80">
              {userEmail || "Local User"}
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleSignOut}
            title="Sign Out"
            aria-label="Sign Out"
            className="size-7 shrink-0 rounded-lg text-[#0B132B]/55 hover:bg-red-500/10 hover:text-red-600 dark:text-[#F1F7FF]/55 dark:hover:bg-red-500/15 dark:hover:text-red-400"
          >
            <LogOut className="size-3.5" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
