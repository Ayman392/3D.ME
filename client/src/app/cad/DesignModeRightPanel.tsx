"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  Wrench,
  RotateCw,
  Download,
  Scissors,
  ChevronDown,
  ChevronUp,
  Layers,
  ShieldCheck,
  Package,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface RightPanelValidationIssue {
  level: "error" | "warn" | "info";
  part?: string;
  code?: string;
  msg: string;
}

export interface RightPanelOverhangRec {
  best_orientation?: [number, number, number];
  rotation_euler_deg?: [number, number, number];
  steep_overhang_area_share?: number;
  notes?: string;
}

export interface RightPanelIteration {
  iteration: number;
  prompt: string;
  issues: RightPanelValidationIssue[];
  diff_summary?: string;
  duration_seconds: number;
  timestamp?: string;
}

interface DesignModeRightPanelProps {
  validation: {
    valid: boolean;
    errors: RightPanelValidationIssue[];
    warnings: RightPanelValidationIssue[];
    infos?: RightPanelValidationIssue[];
    info?: RightPanelValidationIssue[];
  };
  overhangs: Record<string, RightPanelOverhangRec>;
  iterations: RightPanelIteration[];
  parts?: string[];
  files?: Record<string, { stl?: string; step?: string; glb?: string }>;
  onFixIssue: (issue: RightPanelValidationIssue) => void;
  onRotateForBestPrint: (partName: string) => void;
  onDownloadPart?: (url: string | undefined, filename: string) => void;
  onExport: () => void;
  onOpenFitTest: () => void;
  isExporting?: boolean;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const secondaryBtn =
  "border-white/80 bg-white/75 font-mono text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

const primaryBtn =
  "bg-[#0B132B] font-mono text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white";

export default function DesignModeRightPanel({
  validation,
  overhangs,
  iterations,
  parts = [],
  files = {},
  onFixIssue,
  onRotateForBestPrint,
  onDownloadPart,
  onExport,
  onOpenFitTest,
  isExporting,
}: DesignModeRightPanelProps) {
  const [activeTab, setActiveTab] = useState<"export" | "checks">("export");
  const [expandedIssueIdx, setExpandedIssueIdx] = useState<number | null>(null);
  const [expandedIterationIdx, setExpandedIterationIdx] = useState<
    number | null
  >(null);

  const errors = validation?.errors || [];
  const warnings = validation?.warnings || [];
  const infos = validation?.infos || validation?.info || [];
  const allIssues = [...errors, ...warnings, ...infos];
  const hasErrors = errors.length > 0;
  const hasModel =
    parts.length > 0 ||
    Object.keys(overhangs).length > 0 ||
    iterations.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="flex min-h-0 flex-1 flex-col justify-between space-y-3.5 p-3.5 font-sans text-xs text-[#0B132B] dark:text-[#F1F7FF]"
    >
      <div className="space-y-3.5 overflow-y-auto pr-0.5">
        {/* Segmented Tab Switcher */}
        <div
          role="tablist"
          aria-label="Design inspector tabs"
          className="grid grid-cols-2 gap-1 rounded-full border border-white/80 bg-[#DCEBF5]/75 p-1 font-sans text-[11px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] dark:border-white/10 dark:bg-white/[0.06] dark:shadow-none"
        >
          <button
            type="button"
            role="tab"
            id="design-tab-export"
            aria-selected={activeTab === "export"}
            onClick={() => setActiveTab("export")}
            className={`relative flex items-center justify-center gap-1.5 rounded-full px-2 py-1.5 font-medium whitespace-nowrap transition-colors ${
              activeTab === "export"
                ? "text-white"
                : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
            }`}
          >
            {activeTab === "export" && (
              <motion.span
                layoutId="design-right-tab-pill"
                transition={{ type: "spring", stiffness: 420, damping: 30 }}
                className="absolute inset-0 rounded-full bg-[#00A2FF] shadow-[0_4px_14px_-3px_rgba(0,162,255,0.55)]"
              />
            )}
            <Package className="relative z-10 size-3.5 shrink-0" />
            <span className="relative z-10">Export</span>
          </button>

          <button
            type="button"
            role="tab"
            id="design-tab-checks"
            aria-selected={activeTab === "checks"}
            onClick={() => setActiveTab("checks")}
            className={`relative flex items-center justify-center gap-1.5 rounded-full px-2 py-1.5 font-medium whitespace-nowrap transition-colors ${
              activeTab === "checks"
                ? "text-white"
                : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
            }`}
          >
            {activeTab === "checks" && (
              <motion.span
                layoutId="design-right-tab-pill"
                transition={{ type: "spring", stiffness: 420, damping: 30 }}
                className="absolute inset-0 rounded-full bg-[#00A2FF] shadow-[0_4px_14px_-3px_rgba(0,162,255,0.55)]"
              />
            )}
            <ShieldCheck
              className={`relative z-10 size-3.5 shrink-0 ${
                activeTab === "checks"
                  ? "text-white"
                  : hasErrors
                    ? "text-rose-500 dark:text-rose-400"
                    : "text-emerald-600 dark:text-emerald-400"
              }`}
            />
            <span className="relative z-10">Checks</span>
            {hasModel && allIssues.length > 0 && (
              <span
                className={`relative z-10 rounded-full px-1.5 font-mono text-[10px] font-semibold ${
                  hasErrors
                    ? "border border-rose-500/35 bg-rose-500/20 text-rose-800 dark:text-rose-200"
                    : "bg-white/60 text-[#0B132B] dark:bg-white/15 dark:text-white/85"
                }`}
              >
                {allIssues.length}
              </span>
            )}
          </button>
        </div>

        {/* TAB 1: EXPORT */}
        <div
          role="tabpanel"
          aria-labelledby="design-tab-export"
          hidden={activeTab !== "export"}
          className="space-y-3"
        >
          {!hasModel ? (
            <div className={`${glassCard} space-y-1.5 p-4 text-center`}>
              <p className="text-xs font-semibold">No build yet</p>
              <p className="font-mono text-[11px] leading-relaxed opacity-60">
                Generate a CAD design to inspect orientation and download STL /
                STEP files.
              </p>
            </div>
          ) : (
            <>
              <div
                className={`flex items-center justify-between rounded-2xl border p-3 font-mono text-xs backdrop-blur-md ${
                  hasErrors
                    ? "border-rose-500/35 bg-rose-500/12 text-rose-800 dark:text-rose-200"
                    : "border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200"
                }`}
              >
                <div className="flex items-center gap-2">
                  {hasErrors ? (
                    <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  ) : (
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span className="font-medium">
                    {hasErrors
                      ? `${errors.length} Physical Error(s)`
                      : "Print-Ready & Watertight"}
                  </span>
                </div>
                {hasErrors && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("checks")}
                    className="shrink-0 text-[11px] font-bold underline hover:opacity-80"
                  >
                    Inspect
                  </button>
                )}
              </div>

              {parts.length > 0 && onDownloadPart && (
                <div className={`${glassCard} space-y-2 p-3`}>
                  <span className="block border-b border-white/75 pb-1.5 font-mono text-[10px] font-semibold tracking-wider opacity-60 uppercase dark:border-white/10">
                    Parts ({parts.length})
                  </span>
                  <div className="space-y-1.5">
                    {parts.map((partName) => {
                      const pf = files?.[partName];
                      if (!pf || typeof pf !== "object") return null;
                      return (
                        <div
                          key={partName}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/75 bg-white/60 p-2 font-mono text-xs dark:border-white/10 dark:bg-white/[0.04]"
                        >
                          <span className="truncate font-medium">
                            {partName}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            {pf.stl && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  onDownloadPart(pf.stl, `${partName}.stl`)
                                }
                                className={`h-6 rounded-lg px-2 text-[10px] ${secondaryBtn}`}
                              >
                                STL
                              </Button>
                            )}
                            {pf.step && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  onDownloadPart(pf.step, `${partName}.step`)
                                }
                                className={`h-6 rounded-lg px-2 text-[10px] ${secondaryBtn}`}
                              >
                                STEP
                              </Button>
                            )}
                            {pf.glb && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  onDownloadPart(pf.glb, `${partName}.glb`)
                                }
                                className={`h-6 rounded-lg px-2 text-[10px] text-[#0077CC] dark:text-[#5CC8FF] ${secondaryBtn}`}
                              >
                                GLB
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {Object.keys(overhangs).length > 0 && (
                <div className={`${glassCard} space-y-2 p-3`}>
                  <span className="flex items-center gap-1.5 border-b border-white/75 pb-1.5 font-mono text-[10px] font-semibold tracking-wider opacity-60 uppercase dark:border-white/10">
                    <Layers className="size-3.5 text-[#00A2FF]" />
                    <span>Print Orientation</span>
                  </span>
                  <div className="space-y-1.5">
                    {Object.entries(overhangs).map(([partName, rec]) => (
                      <div
                        key={partName}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/75 bg-white/60 p-2 font-mono text-xs dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-medium">
                            {partName}
                          </span>
                          <span className="block truncate text-[11px] opacity-60">
                            {rec.notes || "Optimal bed adhesion"}
                          </span>
                        </div>
                        <motion.div
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onRotateForBestPrint(partName)}
                            className={`h-7 shrink-0 gap-1 rounded-xl px-2 text-[11px] text-[#0077CC] dark:text-[#5CC8FF] ${secondaryBtn}`}
                            title="Rotate preview to recommended print orientation"
                          >
                            <RotateCw className="size-3 text-[#00A2FF]" />
                            <span>Rotate</span>
                          </Button>
                        </motion.div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onOpenFitTest}
                  title="Slices a 15mm section around mating joints and screw holes for a quick test print"
                  className={`h-9 w-full gap-1.5 rounded-xl px-3 font-sans text-xs font-medium text-[#0077CC] dark:text-[#5CC8FF] ${secondaryBtn}`}
                >
                  <Scissors className="size-3.5 text-[#00A2FF]" />
                  <span>Generate Fit-Test Slice</span>
                </Button>
              </motion.div>
            </>
          )}
        </div>

        {/* TAB 2: CHECKS & HISTORY */}
        <div
          role="tabpanel"
          aria-labelledby="design-tab-checks"
          hidden={activeTab !== "checks"}
          className="space-y-3"
        >
          {!hasModel ? (
            <div
              className={`${glassCard} p-4 text-center font-mono text-[11px] opacity-60`}
            >
              Validation checks appear after generating a design.
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-white/75 pb-1 dark:border-white/10">
                  <span className="font-mono text-[10px] font-semibold tracking-wider opacity-60 uppercase">
                    Checks
                  </span>
                  <span className="font-mono text-[11px] opacity-60">
                    {allIssues.length} items
                  </span>
                </div>

                {allIssues.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 p-3 font-mono text-xs text-emerald-800 backdrop-blur-md dark:text-emerald-200">
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>All checks passed.</span>
                  </div>
                ) : (
                  <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                    {allIssues.map((issue, idx) => {
                      const isExpanded = expandedIssueIdx === idx;
                      const isError = issue.level === "error";
                      const isWarn = issue.level === "warn";

                      return (
                        <div
                          key={idx}
                          className={`rounded-2xl border p-2.5 font-mono text-xs backdrop-blur-md ${
                            isError
                              ? "border-rose-500/35 bg-rose-500/12 text-rose-900 dark:text-rose-100"
                              : isWarn
                                ? "border-amber-500/35 bg-amber-500/12 text-amber-900 dark:text-amber-100"
                                : glassCard
                          }`}
                        >
                          <div
                            onClick={() =>
                              setExpandedIssueIdx(isExpanded ? null : idx)
                            }
                            className="flex cursor-pointer items-start justify-between gap-2"
                          >
                            <div className="flex items-start gap-2">
                              {isError ? (
                                <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                              ) : isWarn ? (
                                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                              ) : (
                                <Info className="mt-0.5 size-3.5 shrink-0 text-[#00A2FF]" />
                              )}
                              <div>
                                <div className="flex items-center gap-1.5">
                                  {issue.part && (
                                    <span className="font-bold">
                                      [{issue.part}]
                                    </span>
                                  )}
                                  <span className="text-[10px] font-semibold uppercase opacity-75">
                                    {issue.level}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[11px] leading-snug opacity-85">
                                  {issue.msg}
                                </p>
                              </div>
                            </div>
                            {isExpanded ? (
                              <ChevronUp className="size-3.5 shrink-0 opacity-55" />
                            ) : (
                              <ChevronDown className="size-3.5 shrink-0 opacity-55" />
                            )}
                          </div>

                          <AnimatePresence initial={false}>
                            {isExpanded && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.16 }}
                                className="overflow-hidden"
                              >
                                <div className="mt-2 border-t border-black/10 pt-2 dark:border-white/10">
                                  <Button
                                    type="button"
                                    onClick={() => onFixIssue(issue)}
                                    className={`h-8 w-full gap-1.5 rounded-xl font-sans text-xs ${primaryBtn}`}
                                  >
                                    <Wrench className="size-3 text-[#00A2FF]" />
                                    <span>Auto-Fix with AI</span>
                                  </Button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {iterations.length > 0 && (
                <div className="space-y-2 font-mono text-xs">
                  <div className="flex items-center justify-between border-b border-white/75 pb-1 dark:border-white/10">
                    <span className="font-mono text-[10px] font-semibold tracking-wider opacity-60 uppercase">
                      Revisions
                    </span>
                    <span className="text-[11px] opacity-60">
                      {iterations.length}
                    </span>
                  </div>
                  <div className="max-h-44 space-y-1.5 overflow-y-auto">
                    {iterations.map((it, idx) => {
                      const isExpanded = expandedIterationIdx === idx;
                      return (
                        <div
                          key={idx}
                          className={`${glassCard} space-y-1 p-2.5`}
                        >
                          <div
                            onClick={() =>
                              setExpandedIterationIdx(isExpanded ? null : idx)
                            }
                            className="flex cursor-pointer items-center justify-between text-xs"
                          >
                            <span className="font-bold text-[#0077CC] dark:text-[#5CC8FF]">
                              Rev #{it.iteration}
                            </span>
                            <span className="text-[11px] opacity-70">
                              {it.issues.length === 0
                                ? "Clean ✓"
                                : `${it.issues.length} issues`}
                            </span>
                          </div>
                          {isExpanded && (
                            <div className="border-t border-white/75 pt-1 text-[11px] opacity-75 dark:border-white/10">
                              {it.prompt}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Primary Export CTA */}
      <div className="shrink-0 space-y-1.5 border-t border-white/75 pt-2.5 dark:border-white/10">
        <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
          <Button
            type="button"
            onClick={onExport}
            disabled={!hasModel || hasErrors || isExporting}
            className={`h-10 w-full gap-2 rounded-full px-4 font-sans text-xs font-semibold disabled:opacity-45 ${primaryBtn}`}
          >
            <Download className="size-3.5 text-[#00A2FF]" />
            <span>{isExporting ? "Packaging ZIP..." : "Export CAD (ZIP)"}</span>
          </Button>
        </motion.div>

        {hasModel && hasErrors && (
          <p className="text-center font-mono text-[11px] text-rose-700 dark:text-rose-300">
            Resolve {errors.length} error(s) before export.
          </p>
        )}
      </div>
    </motion.div>
  );
}
