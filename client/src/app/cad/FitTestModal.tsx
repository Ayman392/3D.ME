"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Scissors, Download, Clock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface FitTestSliceItem {
  id: string;
  name?: string;
  label?: string;
  path?: string;
  file?: string;
  download_url?: string;
  url?: string;
  description?: string;
  instructions?: string;
}

interface FitTestModalProps {
  isOpen: boolean;
  onClose: () => void;
  slices: FitTestSliceItem[];
  projectName?: string;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const secondaryBtn =
  "border-white/80 bg-white/75 font-mono text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

const primaryBtn =
  "bg-[#0B132B] font-mono text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white";

export default function FitTestModal({
  isOpen,
  onClose,
  slices,
  projectName = "Design",
}: FitTestModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B132B]/45 p-4 font-mono backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-white/85 bg-[#DCEBF5]/85 text-[#0B132B] shadow-[0_24px_70px_-15px_rgba(0,40,90,0.45)] backdrop-blur-2xl dark:border-white/15 dark:bg-[#0A1228]/90 dark:text-[#F1F7FF]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/75 bg-white/50 px-5 py-4 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex items-center gap-2.5">
                <Scissors className="size-4 text-[#00A2FF]" />
                <h3 className="font-sans text-sm font-semibold">
                  Targeted Fit-Test Slices
                </h3>
              </div>
              <motion.div
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
              >
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={onClose}
                  aria-label="Close Fit-Test Modal"
                  className={`size-8 rounded-full ${secondaryBtn}`}
                >
                  <X className="size-4" />
                </Button>
              </motion.div>
            </div>

            {/* Info Banner */}
            <div className="flex items-start gap-2.5 border-b border-[#00A2FF]/25 bg-[#00A2FF]/12 px-5 py-3.5 text-xs">
              <Clock className="mt-0.5 size-4 shrink-0 text-[#00A2FF]" />
              <div>
                <span className="font-sans font-semibold">
                  Save hours of 3D printing time:
                </span>
                <p className="mt-0.5 font-sans text-[11px] leading-relaxed opacity-75">
                  These lightweight 15 mm ring slices isolate critical
                  interfaces (display pocket, lip joint, mounting bosses). Print
                  in ~10 minutes to verify caliper fit before committing to a
                  4-hour print!
                </p>
              </div>
            </div>

            {/* Slice List */}
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {slices.length === 0 ? (
                <div className="py-8 text-center text-xs opacity-60">
                  No critical interface slices generated.
                </div>
              ) : (
                slices.map((slice) => {
                  const title = slice.label || slice.name || slice.id;
                  const desc =
                    slice.instructions ||
                    slice.description ||
                    "Tests mating clearance, wall rigidity and snap tolerance.";
                  const rawUrl = slice.url || slice.download_url || "";
                  const dlUrl =
                    rawUrl.startsWith("/api/engine") ||
                    rawUrl.startsWith("http")
                      ? rawUrl
                      : rawUrl
                        ? `/api/engine${rawUrl}`
                        : "#";

                  return (
                    <motion.div
                      key={slice.id}
                      whileHover={{ y: -1.5 }}
                      transition={{ duration: 0.15 }}
                      className={`${glassCard} flex items-center justify-between gap-3 p-4 transition-colors hover:border-[#00A2FF]/45 hover:bg-white/75 dark:hover:bg-white/[0.08]`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-sans text-xs font-semibold">
                            {title}
                          </span>
                          <span className="rounded-full border border-white/80 bg-white/70 px-2 py-0.5 text-[10px] opacity-75 dark:border-white/12 dark:bg-white/[0.06]">
                            15 mm slice
                          </span>
                        </div>
                        <p className="font-sans text-[11px] leading-snug opacity-65">
                          {desc}
                        </p>
                      </div>

                      <motion.a
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        href={dlUrl}
                        download={`${projectName}_fit_test_${slice.id}.stl`}
                        className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 font-sans text-xs font-semibold transition-colors ${primaryBtn}`}
                      >
                        <Download className="size-3.5 text-[#00A2FF]" />
                        <span>Download STL</span>
                      </motion.a>
                    </motion.div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-white/75 bg-white/45 px-5 py-3.5 text-xs dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Watertight STL ready for PrusaSlicer / Bambu Studio</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                className={`h-8 rounded-full px-3.5 font-sans text-xs font-medium ${secondaryBtn}`}
              >
                Done
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
