"use client";

import React, { useCallback, useEffect, useState } from "react";
import AppSidebar from "@/components/layout/AppSidebar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Cpu, Database, RefreshCw } from "lucide-react";

interface EngineHealth {
  status?: string;
  device?: string;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/60 p-5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.16)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const innerTile =
  "rounded-xl border border-white/75 bg-white/65 p-3.5 dark:border-white/10 dark:bg-[#0B132B]/55";

export default function SettingsPage() {
  const [engineHealth, setEngineHealth] = useState<EngineHealth | null>(null);
  const [loadingEngine, setLoadingEngine] = useState(false);

  const fetchEngine = useCallback(async () => {
    setLoadingEngine(true);
    try {
      const res = await fetch("/api/engine/health", { cache: "no-store" });
      if (res.ok) {
        setEngineHealth(await res.json());
      } else {
        setEngineHealth({ status: "error" });
      }
    } catch {
      setEngineHealth({ status: "offline" });
    } finally {
      setLoadingEngine(false);
    }
  }, []);

  useEffect(() => {
    fetchEngine();
  }, [fetchEngine]);

  const supabaseConnected = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground">
      <AppSidebar />

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/75 bg-white/50 px-6 backdrop-blur-xl dark:border-white/10 dark:bg-[#0A1228]/55">
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-sm font-semibold tracking-wide text-[#0B132B] dark:text-[#F1F7FF]">
              SYSTEM SETTINGS
            </h1>
            <span className="text-[#0B132B]/30 dark:text-white/25">/</span>
            <span className="font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
              Diagnostics & Configuration
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchEngine}
            disabled={loadingEngine}
            className="h-8 gap-1.5 rounded-full border-white/80 bg-white/75 px-3.5 font-mono text-xs text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]"
          >
            <RefreshCw
              className={`size-3.5 text-[#00A2FF] ${loadingEngine ? "animate-spin" : ""}`}
            />
            <span>Refresh Diagnostics</span>
          </Button>
        </header>

        {/* Content */}
        <div className="max-w-4xl flex-1 space-y-6 overflow-y-auto p-6">
          {/* Hardware & Local AI Engine Section */}
          <section className={`${glassCard} space-y-4`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="size-4 text-[#00A2FF]" />
                <h2 className="font-mono text-xs font-semibold tracking-wider text-[#0B132B] uppercase dark:text-[#F1F7FF]">
                  Compute & System Resources
                </h2>
              </div>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                {engineHealth?.status === "offline"
                  ? "Offline"
                  : engineHealth?.status === "error"
                    ? "Error"
                    : "Active"}
              </span>
            </div>

            <Separator className="bg-[#0B132B]/10 dark:bg-white/10" />

            <div className="grid grid-cols-1 gap-3.5 font-mono text-xs sm:grid-cols-2">
              <div className={`${innerTile} space-y-1`}>
                <span className="text-[10px] text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                  Compute Environment
                </span>
                <p className="font-semibold">Local Workstation</p>
              </div>

              <div className={`${innerTile} space-y-1`}>
                <span className="text-[10px] text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                  Memory Allocation
                </span>
                <p className="font-semibold">Unified Architecture</p>
              </div>

              <div className={`${innerTile} space-y-1`}>
                <span className="text-[10px] text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                  Compute Backend
                </span>
                <p className="font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                  {engineHealth?.device
                    ? `${engineHealth.device.toUpperCase()} Accelerated`
                    : "Metal / GPU Accelerated"}
                </p>
              </div>

              <div className={`${innerTile} space-y-1`}>
                <span className="text-[10px] text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                  Engine Type
                </span>
                <p className="font-semibold">Parametric CAD & Neural 3D</p>
              </div>
            </div>
          </section>

          {/* Database & Storage Status */}
          <section className={`${glassCard} space-y-4`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="size-4 text-[#00A2FF]" />
                <h2 className="font-mono text-xs font-semibold tracking-wider text-[#0B132B] uppercase dark:text-[#F1F7FF]">
                  Supabase Authentication & Storage
                </h2>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                  supabaseConnected
                    ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                    : "border-[#0B132B]/15 bg-white/70 text-[#0B132B]/65 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF]/65"
                }`}
              >
                {supabaseConnected ? "Connected" : "Development Mode"}
              </span>
            </div>

            <Separator className="bg-[#0B132B]/10 dark:bg-white/10" />

            <div className="space-y-2.5 font-mono text-xs">
              <div
                className={`${innerTile} flex flex-wrap items-center justify-between gap-2`}
              >
                <span className="text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                  NEXT_PUBLIC_SUPABASE_URL
                </span>
                <span className="font-mono text-[11px] font-medium">
                  {process.env.NEXT_PUBLIC_SUPABASE_URL ||
                    "Using local development fallback"}
                </span>
              </div>

              <div
                className={`${innerTile} flex flex-wrap items-center justify-between gap-2`}
              >
                <span className="text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                  Storage Bucket
                </span>
                <span className="font-mono text-[11px] font-medium">
                  models (Private, signed URLs)
                </span>
              </div>

              <div
                className={`${innerTile} flex flex-wrap items-center justify-between gap-2`}
              >
                <span className="text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                  Database Table
                </span>
                <span className="font-mono text-[11px] font-medium">
                  public.generations (Row-Level Security Enabled)
                </span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
