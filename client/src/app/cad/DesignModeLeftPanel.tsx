"use client";

import React, { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Sparkles,
  Camera,
  Upload,
  Plus,
  Trash2,
  Box,
  Check,
  Loader2,
  Ruler,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const QUICK_CAD_TEMPLATES = [
  {
    label: 'Cat 3.4" Case',
    prompt:
      "Create a cat-themed casing box for a 3.4 inch display connected to an ESP32 and a battery, with cat ears on top and a USB-C port hole",
  },
  {
    label: "Pi 4 Case",
    prompt: "enclosure for raspberry pi 4 with snap lid and vents",
  },
  {
    label: "ESP32 Box",
    prompt: "case for esp32 with screw lid",
  },
  {
    label: "L-Bracket",
    prompt: "heavy duty L-bracket 50x50x30mm with M4 mounting holes and gusset",
  },
  {
    label: "Cable Clip",
    prompt: "cable clip for 6mm cable",
  },
  {
    label: "D-Shaft Knob",
    prompt: "control knob 25mm diameter with 6mm D-shaft",
  },
  {
    label: "Snap Clip",
    prompt: "snap fit cantilever clip 25mm length",
  },
  {
    label: "Wall Hook",
    prompt: "heavy duty wall hook with countersunk screw hole",
  },
  {
    label: "Pin Hinge",
    prompt: "two leaf pin hinge with 3mm pin",
  },
];

export interface MissingMeasurementItem {
  key: string;
  label: string;
  hint: string;
  default?: number;
}

export interface DesignComponentItem {
  id: string;
  name: string;
  size: [number, number, number];
  anchor: string;
  source: "measured" | "approximate" | "datasheet";
}

interface DesignModeLeftPanelProps {
  prompt: string;
  onChangePrompt: (val: string) => void;
  referencePhotoUrl: string | null;
  onPhotoSelected: (file: File) => void;
  onRemovePhoto: () => void;
  detectedFeatures: Array<{ key: string; label: string; detected: boolean }>;
  onToggleFeature: (featureLabel: string) => void;
  components: DesignComponentItem[];
  onAddComponent?: () => void;
  onRemoveComponent: (id: string) => void;
  onChangeAnchor: (id: string, anchor: string) => void;
  missingMeasurements: MissingMeasurementItem[];
  missingValues: Record<string, number>;
  onSetMissingValue: (key: string, val: number) => void;
  onSubmitMissingMeasurements: () => void;
  onGenerateDesign: () => void;
  isDesigning: boolean;
  designProgressText: string;
  activeBrainLabel?: string;
  onOpenBrainSettings?: () => void;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const secondaryBtn =
  "border-white/80 bg-white/75 font-mono text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

const primaryBtn =
  "bg-[#0B132B] font-mono text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white";

const glassInput =
  "rounded-xl border-white/80 bg-white/75 font-mono text-xs text-[#0B132B] placeholder:text-[#0B132B]/40 focus-visible:border-[#00A2FF]/60 focus-visible:ring-2 focus-visible:ring-[#00A2FF]/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35";

export default function DesignModeLeftPanel({
  prompt,
  onChangePrompt,
  referencePhotoUrl,
  onPhotoSelected,
  onRemovePhoto,
  detectedFeatures,
  onToggleFeature,
  components,
  onAddComponent,
  onRemoveComponent,
  missingMeasurements,
  missingValues,
  onSetMissingValue,
  onSubmitMissingMeasurements,
  onGenerateDesign,
  isDesigning,
  designProgressText,
  activeBrainLabel,
  onOpenBrainSettings,
}: DesignModeLeftPanelProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [isPhotoOpen, setIsPhotoOpen] = useState(Boolean(referencePhotoUrl));
  const [isComponentsOpen, setIsComponentsOpen] = useState(
    components.length > 0,
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onPhotoSelected(e.target.files[0]);
      setIsPhotoOpen(true);
    }
  };

  const hasMissing = missingMeasurements.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-3 p-3.5 font-sans text-xs text-[#0B132B] dark:text-[#F1F7FF]"
    >
      {/* Primary Prompt & AI Brain Selector */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#0B132B]/65 uppercase dark:text-[#F1F7FF]/65">
            <Sparkles className="size-3.5 text-[#00A2FF]" />
            <span>Prompt</span>
          </span>
          {onOpenBrainSettings && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={onOpenBrainSettings}
              title="Configure CAD AI Brain (Gemini / Claude)"
              className="max-w-[130px] truncate rounded-full border border-[#00A2FF]/35 bg-[#00A2FF]/15 px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[#0077CC] transition-colors hover:bg-[#00A2FF]/25 dark:text-[#5CC8FF]"
            >
              {activeBrainLabel || "Gemini 3"} ⚙
            </motion.button>
          )}
        </div>

        <textarea
          rows={4}
          value={prompt}
          onChange={(e) => onChangePrompt(e.target.value)}
          disabled={isDesigning}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              if (!isDesigning && prompt.trim()) onGenerateDesign();
            }
          }}
          placeholder="Describe part or enclosure (e.g. Pi 4 snap case, L-bracket 50x50mm with M4 holes)..."
          className="w-full resize-none rounded-2xl border border-white/80 bg-white/75 p-2.5 font-mono text-xs leading-relaxed text-[#0B132B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] placeholder:text-[#0B132B]/40 focus:border-[#00A2FF]/60 focus:ring-2 focus:ring-[#00A2FF]/20 focus:outline-none dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:shadow-none dark:placeholder:text-white/35"
        />

        <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
          <Button
            type="button"
            onClick={onGenerateDesign}
            disabled={isDesigning || !prompt.trim()}
            className={`h-10 w-full gap-2 rounded-full px-4 font-sans text-xs font-semibold ${primaryBtn}`}
          >
            {isDesigning ? (
              <>
                <Loader2 className="size-4 animate-spin text-[#00A2FF]" />
                <span className="truncate">
                  {designProgressText || "Synthesizing CAD..."}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="size-4 text-[#00A2FF]" />
                <span>Generate 3D CAD</span>
              </>
            )}
          </Button>
        </motion.div>

        {/* Secondary Presets */}
        <details className={`${glassCard} group overflow-hidden`}>
          <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 font-mono text-[11px] opacity-75 select-none transition-colors hover:opacity-100">
            <span>Quick Presets ({QUICK_CAD_TEMPLATES.length})</span>
            <ChevronDown className="size-3.5 opacity-55 transition-transform group-open:rotate-180" />
          </summary>
          <div className="flex flex-wrap gap-1.5 border-t border-white/75 px-3 pt-2 pb-3 dark:border-white/10">
            {QUICK_CAD_TEMPLATES.map((item) => (
              <motion.button
                key={item.label}
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => onChangePrompt(item.prompt)}
                disabled={isDesigning}
                className={`rounded-full border px-2.5 py-1 text-[11px] whitespace-nowrap transition-colors ${secondaryBtn}`}
              >
                {item.label}
              </motion.button>
            ))}
          </div>
        </details>
      </div>

      {/* Missing Caliper Dimensions */}
      <AnimatePresence>
        {hasMissing && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-2.5 overflow-hidden rounded-2xl border border-amber-500/35 bg-amber-500/12 p-3 backdrop-blur-md"
          >
            <div className="flex items-center justify-between font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
              <div className="flex items-center gap-1.5">
                <Ruler className="size-3.5" />
                <span>Dimensions Needed</span>
              </div>
            </div>

            <div className="space-y-2">
              {missingMeasurements.map((m) => (
                <div
                  key={m.key}
                  className={`${glassCard} flex items-center justify-between gap-2 p-2`}
                >
                  <div className="min-w-0">
                    <span className="block truncate font-mono text-xs font-medium">
                      {m.label}
                    </span>
                    {m.hint && (
                      <p className="truncate text-[11px] opacity-60">
                        {m.hint}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Input
                      type="number"
                      step="0.1"
                      placeholder="mm"
                      value={
                        missingValues[m.key] !== undefined
                          ? missingValues[m.key]
                          : ""
                      }
                      onChange={(e) =>
                        onSetMissingValue(
                          m.key,
                          parseFloat(e.target.value) || 0,
                        )
                      }
                      className={`h-7 w-16 px-2 text-right ${glassInput}`}
                    />
                    <span className="font-mono text-[11px] opacity-60">mm</span>
                  </div>
                </div>
              ))}
            </div>

            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
              <Button
                type="button"
                onClick={onSubmitMissingMeasurements}
                disabled={isDesigning}
                className={`h-8 w-full gap-1.5 rounded-full font-sans text-xs ${primaryBtn}`}
              >
                {isDesigning ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Check className="size-3.5" />
                )}
                <span>Confirm & Rebuild</span>
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Optional Reference Photo */}
      <div className={`${glassCard} overflow-hidden`}>
        <button
          type="button"
          onClick={() => setIsPhotoOpen(!isPhotoOpen)}
          className="flex w-full items-center justify-between px-3 py-2.5 font-sans text-xs opacity-85 transition-opacity hover:opacity-100"
        >
          <div className="flex items-center gap-2">
            <Camera className="size-3.5 text-[#00A2FF]" />
            <span className="font-medium">Reference Photo</span>
            {referencePhotoUrl && (
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                Active
              </span>
            )}
          </div>
          {isPhotoOpen ? (
            <ChevronUp className="size-3.5 opacity-55" />
          ) : (
            <ChevronDown className="size-3.5 opacity-55" />
          )}
        </button>

        <AnimatePresence initial={false}>
          {isPhotoOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden border-t border-white/75 dark:border-white/10"
            >
              <div className="space-y-2.5 p-3">
                {referencePhotoUrl ? (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={referencePhotoUrl}
                      alt="Reference"
                      className="size-12 shrink-0 rounded-xl border border-white/80 object-cover dark:border-white/15"
                    />
                    <div className="min-w-0 space-y-1">
                      <span className="block font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Photo loaded
                      </span>
                      <button
                        type="button"
                        onClick={onRemovePhoto}
                        className="font-mono text-[11px] text-rose-600 transition-colors hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <motion.div
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => photoInputRef.current?.click()}
                    className="group flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#00A2FF]/45 bg-white/45 p-3 text-center transition-all hover:border-[#00A2FF] hover:bg-white/70 dark:border-white/15 dark:bg-white/[0.03] dark:hover:border-[#00A2FF]/60 dark:hover:bg-white/[0.06]"
                  >
                    <Upload className="size-3.5 opacity-60 transition-colors group-hover:text-[#00A2FF]" />
                    <span className="text-xs font-medium opacity-80 group-hover:opacity-100">
                      Upload reference image
                    </span>
                  </motion.div>
                )}

                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {detectedFeatures && detectedFeatures.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {detectedFeatures.map((feat) => (
                      <motion.button
                        key={feat.key}
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onToggleFeature(feat.label)}
                        className={`flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] transition-all ${
                          feat.detected
                            ? "border-[#00A2FF] bg-[#00A2FF]/15 text-[#0077CC] dark:text-[#5CC8FF]"
                            : "border-white/80 bg-white/65 opacity-75 hover:opacity-100 dark:border-white/12 dark:bg-white/[0.05]"
                        }`}
                      >
                        <span>{feat.detected ? "✓" : "+"}</span>
                        <span>{feat.label}</span>
                      </motion.button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Internal Components */}
      <div
        className={`${glassCard} overflow-hidden ${onAddComponent ? "" : "hidden"}`}
      >
        <button
          type="button"
          onClick={() => setIsComponentsOpen(!isComponentsOpen)}
          className="flex w-full items-center justify-between px-3 py-2.5 font-sans text-xs opacity-85 transition-opacity hover:opacity-100"
        >
          <div className="flex items-center gap-2">
            <Box className="size-3.5 text-[#00A2FF]" />
            <span className="font-medium">Hardware ({components.length})</span>
          </div>
          {isComponentsOpen ? (
            <ChevronUp className="size-3.5 opacity-55" />
          ) : (
            <ChevronDown className="size-3.5 opacity-55" />
          )}
        </button>

        <AnimatePresence initial={false}>
          {isComponentsOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden border-t border-white/75 dark:border-white/10"
            >
              <div className="space-y-2.5 p-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onAddComponent}
                  className={`h-8 w-full gap-1 rounded-xl text-[11px] text-[#0077CC] dark:text-[#5CC8FF] ${secondaryBtn}`}
                >
                  <Plus className="size-3.5 text-[#00A2FF]" />
                  <span>Add from Library</span>
                </Button>

                {components.length === 0 ? (
                  <div className="py-1.5 text-center font-mono text-[11px] opacity-55">
                    No boards or sensors added
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {components.map((c) => (
                      <motion.div
                        key={c.id}
                        layout
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/75 bg-white/60 p-2.5 font-mono text-xs dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-medium">
                            {c.name}
                          </span>
                          <span className="text-[11px] opacity-60">
                            {c.size[0]} × {c.size[1]} × {c.size[2]} mm
                          </span>
                        </div>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.08 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => onRemoveComponent(c.id)}
                          aria-label={`Remove ${c.name}`}
                          className="shrink-0 rounded-xl border border-white/80 bg-white/75 p-1.5 opacity-65 transition-colors hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-700 hover:opacity-100 dark:border-white/12 dark:bg-white/[0.06] dark:hover:text-rose-300"
                        >
                          <Trash2 className="size-3.5" />
                        </motion.button>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
