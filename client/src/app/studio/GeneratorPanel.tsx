"use client";

import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  IconPlus,
  IconCloudUpload,
  IconSparkles,
  IconChevronRight,
  IconChevronUp,
  IconPhotoSpark,
  IconTypography,
  IconLayersSubtract,
  IconWand,
  IconScan,
  Icon3dCubeSphere,
  IconX,
  IconCpu,
  IconRulerMeasure,
  IconScissors,
  type IconProps,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

export type StudioToolId =
  | "generate"
  | "cad"
  | "clean"
  | "scale"
  | "export"
  | string;

export type GenerationMode = "hd" | "smart";
export type QualityTier = "Draft" | "Standard" | "High";
export type GeneratorInputTab =
  | "image"
  | "text"
  | "multiview"
  | "refine"
  | "scan";

export interface GeneratorPanelProps {
  activeTool: StudioToolId;
  generationMode: GenerationMode;
  onChangeGenerationMode: (mode: GenerationMode) => void;
  quality: QualityTier;
  onChangeQuality: (q: QualityTier) => void;
  prompt: string;
  onChangePrompt: (val: string) => void;
  uploadedPreviewUrl: string | null;
  uploadedFileName: string | null;
  onFileUpload: (file: File) => void;
  onClearUpload: () => void;
  onScanImport?: (file: File) => void;
  isImportingScan?: boolean;
  generateInParts: boolean;
  onToggleGenerateInParts: (v: boolean) => void;
  highResTexture: boolean;
  onToggleHighResTexture: (v: boolean) => void;
  isPrivate: boolean;
  onTogglePrivate: (v: boolean) => void;
  aiModel: string;
  onChangeAiModel: (m: string) => void;
  creditCost?: number;
  isGenerating: boolean;
  onGenerate: () => void;
  onOpenCadSettings?: () => void;
  onOpenFitTest?: () => void;
}

const INPUT_TABS: Array<{
  id: GeneratorInputTab;
  icon: React.ComponentType<IconProps>;
  label: string;
}> = [
  { id: "image", icon: IconPhotoSpark, label: "Image" },
  { id: "multiview", icon: IconLayersSubtract, label: "Multi" },
  { id: "text", icon: IconTypography, label: "Text" },
  { id: "refine", icon: IconWand, label: "Prompt" },
  { id: "scan", icon: IconScan, label: "Import Scan" },
];

const SCAN_EXTENSIONS = [".ply", ".obj", ".stl", ".glb", ".gltf"];

function isScanFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return SCAN_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const activeIconBadge =
  "inline-flex items-center justify-center rounded-xl border border-[#00A2FF]/50 bg-[#00A2FF] p-1 text-white shadow-[0_6px_16px_-4px_rgba(0,162,255,0.55)]";

const idleIconBadge =
  "inline-flex items-center justify-center rounded-xl border border-white/80 bg-white/75 p-1 text-[#0077CC] shadow-xs transition-colors group-hover:border-[#00A2FF]/50 group-hover:bg-[#00A2FF]/15 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#5CC8FF]";

export function GeneratorPanel({
  activeTool,
  generationMode,
  onChangeGenerationMode,
  quality,
  onChangeQuality,
  prompt,
  onChangePrompt,
  uploadedPreviewUrl,
  uploadedFileName,
  onFileUpload,
  onClearUpload,
  onScanImport,
  isImportingScan = false,
  generateInParts,
  onToggleGenerateInParts,
  highResTexture,
  onToggleHighResTexture,
  isPrivate,
  onTogglePrivate,
  aiModel,
  onChangeAiModel,
  isGenerating,
  onGenerate,
  onOpenCadSettings,
  onOpenFitTest,
}: GeneratorPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanInputRef = useRef<HTMLInputElement | null>(null);
  const [inputTab, setInputTab] = useState<GeneratorInputTab>("image");
  const [isDragging, setIsDragging] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleImageDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      onFileUpload(file);
    }
  };

  const handleScanFile = (file: File) => {
    if (!isScanFile(file)) return;
    if (onScanImport) {
      onScanImport(file);
    } else {
      onFileUpload(file);
    }
  };

  const handleScanDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && isScanFile(file)) {
      handleScanFile(file);
    }
  };

  const isBusy = isGenerating || isImportingScan;

  return (
    <section className="flex w-[320px] shrink-0 flex-col overflow-y-auto rounded-3xl border border-white/80 bg-[#DCEBF5]/75 p-3.5 text-[#0B132B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_16px_40px_-16px_rgba(0,40,90,0.2)] backdrop-blur-xl dark:border-white/12 dark:bg-[#0A1228]/75 dark:text-[#F1F7FF] dark:shadow-none">
      <div className="space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <motion.span
              whileHover={{ rotate: 90, scale: 1.12 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
              className={activeIconBadge}
            >
              <IconPlus size={14} stroke={2.3} />
            </motion.span>
            <h2 className="font-mono text-sm font-semibold tracking-tight">
              {inputTab === "scan"
                ? "Import 3D Scan"
                : activeTool === "cad"
                  ? "CAD & Precision Fit"
                  : "Generate Model"}
            </h2>
          </div>
          <span className="rounded-full border border-white/80 bg-white/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#0077CC] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#5CC8FF]">
            {inputTab === "scan" ? "Scan" : quality}
          </span>
        </div>

        {/* CAD Quick Actions when CAD tool is selected */}
        {activeTool === "cad" && (onOpenCadSettings || onOpenFitTest) && (
          <div className={`${glassCard} grid grid-cols-2 gap-1.5 p-2`}>
            {onOpenCadSettings && (
              <button
                type="button"
                onClick={onOpenCadSettings}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/80 bg-white/75 px-2 py-1.5 font-mono text-[11px] font-semibold transition hover:border-[#00A2FF]/50 hover:bg-white dark:border-white/12 dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
              >
                <IconRulerMeasure
                  size={13}
                  stroke={2.1}
                  className="text-[#00A2FF]"
                />
                <span>Calibration</span>
              </button>
            )}
            {onOpenFitTest && (
              <button
                type="button"
                onClick={onOpenFitTest}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/80 bg-white/75 px-2 py-1.5 font-mono text-[11px] font-semibold transition hover:border-[#00A2FF]/50 hover:bg-white dark:border-white/12 dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
              >
                <IconScissors
                  size={13}
                  stroke={2.1}
                  className="text-[#00A2FF]"
                />
                <span>Fit Slices</span>
              </button>
            )}
          </div>
        )}

        {/* Mode Segmented Switch */}
        <div className="grid grid-cols-2 gap-1 rounded-full border border-white/80 bg-[#DCEBF5]/75 p-1 font-mono shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] dark:border-white/10 dark:bg-white/[0.06] dark:shadow-none">
          <button
            type="button"
            onClick={() => onChangeGenerationMode("hd")}
            className={`rounded-full py-1.5 text-xs font-semibold transition ${
              generationMode === "hd"
                ? "bg-[#00A2FF] text-white shadow-[0_4px_14px_-3px_rgba(0,162,255,0.55)]"
                : "text-[#0B132B]/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:text-white"
            }`}
          >
            HD Model
          </button>
          <button
            type="button"
            onClick={() => onChangeGenerationMode("smart")}
            className={`flex items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold transition ${
              generationMode === "smart"
                ? "bg-[#00A2FF] text-white shadow-[0_4px_14px_-3px_rgba(0,162,255,0.55)]"
                : "text-[#0B132B]/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:text-white"
            }`}
          >
            <span>Smart Mesh</span>
            <motion.span
              animate={
                generationMode === "smart" ? { rotate: [0, 15, -15, 0] } : {}
              }
              transition={{ duration: 0.5 }}
              className="inline-flex items-center"
            >
              <IconSparkles
                size={13}
                stroke={2.2}
                className={
                  generationMode === "smart"
                    ? "text-amber-200"
                    : "text-[#00A2FF]"
                }
              />
            </motion.span>
          </button>
        </div>

        {/* Input Mode Strip + Dropzone */}
        <div className={`${glassCard} space-y-2.5 p-2.5`}>
          <div className="grid grid-cols-5 gap-1 rounded-xl border border-white/75 bg-white/55 p-1 dark:border-white/10 dark:bg-[#0B132B]/50">
            {INPUT_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = inputTab === tab.id;
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  title={tab.label}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    setIsDragging(false);
                    setInputTab(tab.id);
                  }}
                  className="group flex items-center justify-center rounded-lg py-1"
                >
                  <motion.span
                    animate={
                      active ? { scale: 1.08, y: -0.5 } : { scale: 1, y: 0 }
                    }
                    transition={{ type: "spring", stiffness: 420, damping: 22 }}
                    className={active ? activeIconBadge : idleIconBadge}
                  >
                    <Icon size={14} stroke={2.1} />
                  </motion.span>
                </motion.button>
              );
            })}
          </div>

          {inputTab === "text" ? (
            <textarea
              value={prompt}
              onChange={(e) => onChangePrompt(e.target.value)}
              rows={5}
              placeholder="Describe your 3D object, enclosure, or prop..."
              className="w-full resize-none rounded-xl border border-white/80 bg-white/75 p-2.5 font-mono text-xs text-[#0B132B] placeholder:text-[#0B132B]/40 focus:border-[#00A2FF]/60 focus:ring-2 focus:ring-[#00A2FF]/20 focus:outline-none dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35"
            />
          ) : inputTab === "scan" ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleScanDrop}
              onClick={() => scanInputRef.current?.click()}
              className={`group relative flex h-44 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-3 text-center transition ${
                isDragging
                  ? "border-[#00A2FF] bg-[#00A2FF]/15"
                  : "border-[#00A2FF]/45 bg-white/45 hover:border-[#00A2FF] hover:bg-white/65 dark:border-white/15 dark:bg-white/[0.03] dark:hover:border-[#00A2FF]/60"
              }`}
            >
              <input
                ref={scanInputRef}
                type="file"
                accept=".ply,.obj,.stl,.glb,.gltf"
                className="hidden"
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleScanFile(file);
                }}
              />

              <motion.span
                whileHover={{ scale: 1.14, y: -2 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className={`mb-2 p-2 ${idleIconBadge} group-hover:bg-[#00A2FF] group-hover:text-white`}
              >
                <Icon3dCubeSphere size={18} stroke={2.1} />
              </motion.span>
              <p className="font-mono text-xs font-semibold">
                {uploadedFileName &&
                isScanFile({ name: uploadedFileName } as File)
                  ? uploadedFileName
                  : isImportingScan
                    ? "Importing Scan..."
                    : "Import 3D Scan"}
              </p>
              <p className="mt-0.5 font-mono text-[11px] opacity-60">
                PLY, OBJ, STL, GLB, or GLTF
              </p>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleImageDrop}
              onClick={() =>
                !uploadedPreviewUrl && fileInputRef.current?.click()
              }
              className={`group relative flex h-44 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-3 text-center transition ${
                isDragging
                  ? "border-[#00A2FF] bg-[#00A2FF]/15"
                  : "border-[#00A2FF]/45 bg-white/45 hover:border-[#00A2FF] hover:bg-white/65 dark:border-white/15 dark:bg-white/[0.03] dark:hover:border-[#00A2FF]/60"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onFileUpload(file);
                }}
              />

              {uploadedPreviewUrl ? (
                <div className="relative flex h-full w-full items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={uploadedPreviewUrl}
                    alt={uploadedFileName || "Uploaded preview"}
                    className="max-h-full max-w-full rounded-xl object-contain"
                  />
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearUpload();
                    }}
                    className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full border border-white/80 bg-white/85 text-[#0B132B] shadow-xs hover:text-rose-600 dark:border-white/15 dark:bg-[#0B132B]/85 dark:text-[#F1F7FF]"
                  >
                    <IconX size={13} stroke={2.2} />
                  </motion.button>
                </div>
              ) : (
                <>
                  <motion.span
                    whileHover={{ scale: 1.14, y: -2 }}
                    transition={{ type: "spring", stiffness: 420, damping: 22 }}
                    className={`mb-2 p-2 ${idleIconBadge} group-hover:bg-[#00A2FF] group-hover:text-white`}
                  >
                    <IconCloudUpload size={18} stroke={2.1} />
                  </motion.span>
                  <p className="font-mono text-xs font-semibold">Upload</p>
                  <p className="mt-0.5 font-mono text-[11px] opacity-60">
                    Drag & drop or click to choose image
                  </p>
                </>
              )}

              <motion.button
                type="button"
                whileHover={{ y: -1.5 }}
                whileTap={{ scale: 0.96 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setInputTab("text");
                }}
                className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/80 px-3 py-1 font-mono text-[11px] font-semibold shadow-xs transition hover:border-[#00A2FF]/50 hover:bg-white dark:border-white/12 dark:bg-white/[0.08] dark:hover:bg-white/[0.14]"
              >
                <IconSparkles
                  size={12}
                  stroke={2.2}
                  className="text-[#00A2FF]"
                />
                <span>Generate Image for 3D</span>
                <IconChevronRight
                  size={13}
                  stroke={2.2}
                  className="text-[#00A2FF]"
                />
              </motion.button>
            </div>
          )}
        </div>

        {/* General Settings */}
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-medium opacity-60">
            General Settings
          </p>
          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            className={`${glassCard} flex w-full items-center justify-between px-3 py-2 font-mono text-xs font-medium transition hover:border-[#00A2FF]/45`}
          >
            <span>Geometry & Texture</span>
            {settingsOpen ? (
              <IconChevronUp
                size={15}
                stroke={2.1}
                className="text-[#00A2FF]"
              />
            ) : (
              <IconChevronRight
                size={15}
                stroke={2.1}
                className="text-[#00A2FF]"
              />
            )}
          </button>

          {settingsOpen && (
            <div className="grid grid-cols-3 gap-1 rounded-full border border-white/80 bg-[#DCEBF5]/75 p-1 font-mono dark:border-white/10 dark:bg-white/[0.06]">
              {(["Draft", "Standard", "High"] as QualityTier[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => onChangeQuality(tier)}
                  className={`rounded-full py-1 text-[11px] font-semibold transition ${
                    quality === tier
                      ? "bg-[#00A2FF] text-white shadow-xs"
                      : "opacity-65 hover:opacity-100"
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Studio Options */}
        <div className={`${glassCard} space-y-2 p-2.5 font-mono`}>
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
              Studio Options
            </span>
            <span className="rounded-full border border-[#00A2FF]/35 bg-[#00A2FF]/15 px-2 py-0.5 text-[10px] font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
              Pro Ready
            </span>
          </div>

          <label className="flex cursor-pointer items-center justify-between py-0.5 text-xs font-medium">
            <span>Generate in Parts</span>
            <input
              type="checkbox"
              checked={generateInParts}
              onChange={(e) => onToggleGenerateInParts(e.target.checked)}
              className="size-4 rounded accent-[#00A2FF]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between py-0.5 text-xs font-medium">
            <span>High-Res PBR Texture</span>
            <input
              type="checkbox"
              checked={highResTexture}
              onChange={(e) => onToggleHighResTexture(e.target.checked)}
              className="size-4 rounded accent-[#00A2FF]"
            />
          </label>

          <div className="flex items-center justify-between border-t border-white/60 pt-1.5 text-xs dark:border-white/10">
            <span className="opacity-65">Privacy</span>
            <button
              type="button"
              onClick={() => onTogglePrivate(!isPrivate)}
              className="rounded-full border border-white/80 bg-white/75 px-2.5 py-0.5 text-[11px] font-semibold transition hover:border-[#00A2FF]/50 dark:border-white/12 dark:bg-white/[0.06]"
            >
              {isPrivate ? "Private" : "Public"}
            </button>
          </div>
        </div>

        {/* AI Model Selector */}
        <div className="space-y-1.5 font-mono">
          <p className="text-[11px] font-medium opacity-60">AI Model</p>
          <div
            className={`${glassCard} group flex items-center justify-between px-2.5 py-2`}
          >
            <div className="flex items-center gap-2">
              <motion.span
                whileHover={{ scale: 1.12, rotate: -6 }}
                transition={{ type: "spring", stiffness: 400, damping: 20 }}
                className={`p-1.5 ${idleIconBadge} group-hover:bg-[#00A2FF] group-hover:text-white`}
              >
                <IconCpu size={15} stroke={2.1} />
              </motion.span>
              <div>
                <p className="text-xs font-semibold">{aiModel}</p>
                <p className="text-[10px] opacity-60">
                  Balanced geometry & topology
                </p>
              </div>
            </div>
            <select
              aria-label="Select AI Model"
              value={aiModel}
              onChange={(e) => onChangeAiModel(e.target.value)}
              className="rounded-xl border border-white/80 bg-white/80 px-2 py-1 font-mono text-[11px] font-semibold text-[#0B132B] focus:border-[#00A2FF]/60 focus:outline-none dark:border-white/12 dark:bg-[#0B132B]/80 dark:text-[#F1F7FF]"
            >
              <option value="3DMe-v3.1-Pro">v3.1 Pro</option>
              <option value="3DMe-Fast-Mesh">Fast Mesh</option>
              <option value="CAD-Precision-v2">CAD v2</option>
            </select>
          </div>
        </div>

        {/* Generate CTA */}
        <motion.div
          whileHover={{ y: -1.5 }}
          whileTap={{ scale: 0.98, y: 1 }}
          className="mt-1"
        >
          <Button
            type="button"
            disabled={isBusy}
            onClick={onGenerate}
            className="h-10 w-full gap-2 rounded-full bg-[#0B132B] px-4 font-mono text-xs font-semibold text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] hover:bg-[#162244] disabled:opacity-60 dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white"
          >
            <motion.span
              animate={isBusy ? { rotate: 360 } : { rotate: 0 }}
              transition={
                isBusy
                  ? { repeat: Infinity, duration: 1.3, ease: "linear" }
                  : { duration: 0.2 }
              }
              className="inline-flex items-center justify-center rounded-full bg-[#00A2FF] p-1 text-white"
            >
              <IconSparkles size={13} stroke={2.2} />
            </motion.span>
            <span>
              {isImportingScan
                ? "Importing Scan..."
                : isGenerating
                  ? "Generating..."
                  : inputTab === "scan"
                    ? "Import Scan"
                    : "Generate"}
            </span>
          </Button>
        </motion.div>
      </div>
    </section>
  );
}
