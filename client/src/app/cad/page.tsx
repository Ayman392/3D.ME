"use client";

import React, { useState } from "react";
import { Sliders, Ruler } from "lucide-react";
import AppSidebar from "@/components/layout/AppSidebar";
import { Button } from "@/components/ui/button";
import CadSettingsModal from "@/app/cad/CadSettingsModal";
import FitTestModal, { type FitTestSliceItem } from "@/app/cad/FitTestModal";

export default function CadPage() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fitTestOpen, setFitTestOpen] = useState(false);
  const [slices] = useState<FitTestSliceItem[]>([]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground">
      <AppSidebar />

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/75 bg-white/50 px-6 backdrop-blur-xl dark:border-white/10 dark:bg-[#0A1228]/55">
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-sm font-semibold tracking-wide text-[#0B132B] dark:text-[#F1F7FF]">
              CAD & PRECISION FIT
            </h1>
            <span className="text-[#0B132B]/30 dark:text-white/25">/</span>
            <span className="font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
              Parametric & Dimensional Workspace
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFitTestOpen(true)}
              className="h-8 gap-1.5 rounded-full border-white/80 bg-white/75 px-3.5 font-mono text-xs text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]"
            >
              <Ruler className="size-3.5 text-[#00A2FF]" />
              <span>Fit Test</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSettingsOpen(true)}
              className="h-8 gap-1.5 rounded-full border-white/80 bg-white/75 px-3.5 font-mono text-xs text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]"
            >
              <Sliders className="size-3.5 text-[#00A2FF]" />
              <span>CAD Settings</span>
            </Button>
          </div>
        </header>

        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md space-y-2 rounded-2xl border border-white/80 bg-white/60 p-6 text-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.16)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none">
            <h2 className="font-mono text-sm font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
              CAD Workspace Ready
            </h2>
            <p className="font-mono text-xs text-[#0B132B]/65 dark:text-[#F1F7FF]/65">
              Mount your CAD panels and viewport inside this flex workspace.
            </p>
          </div>
        </div>
      </main>

      <CadSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <FitTestModal
        isOpen={fitTestOpen}
        onClose={() => setFitTestOpen(false)}
        slices={slices}
        projectName="CAD Precision Fit"
      />
    </div>
  );
}
