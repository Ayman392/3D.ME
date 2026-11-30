"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import AppSidebar from "@/components/layout/AppSidebar";
import ModelViewer from "@/components/viewer/ModelViewer";
import {
  Sparkles,
  RefreshCw,
  Box,
  Layers,
  AlertTriangle,
  AlertCircle,
  Loader2,
  Download,
  Check,
  Wrench,
  ShieldCheck,
  ShieldAlert,
  Sliders,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from "lucide-react";

interface PrintReport {
  watertight: boolean;
  manifold: boolean;
  volume_mm3: number;
  bbox_mm: { x: number; y: number; z: number };
  min_wall_mm: number;
  overhang_percent: number;
  triangle_count: number;
  status: "pass" | "warn" | "fail";
  reasons: string[];
}

interface CandidateDetail {
  index: number;
  url: string;
  score: {
    single_object: boolean;
    fully_visible: boolean;
    background_clean: boolean;
    has_thin_or_floating_parts: boolean;
    printability_score: number;
    evaluated_by?: string;
  };
  printability_score: number;
}

interface Text3DJob {
  job_id: string;
  status: "candidates_ready" | "processing" | "completed" | "failed";
  progress: number;
  message: string;
  prompt: string;
  style?: string | null;
  formatted_prompt: string;
  seed: number;
  candidates: string[];
  candidate_details?: CandidateDetail[];
  top_3_indices?: number[];
  recommended_index?: number;
  selected_candidate?: number | null;
  glb_url?: string | null;
  stl_url?: string | null;
  three_mf_url?: string | null;
  download_url?: string | null;
  quality_mode?: "Preview" | "Final";
  printer_type?: "single" | "multi" | "full";
  print_report?: PrintReport | null;
  slicer_info?: { slicer: string; raw_output: string } | null;
  file_size?: number | null;
  vertex_count?: number | null;
  face_count?: number | null;
  generation_time?: number | null;
  error?: string | null;
  warning?: string;
}

const STYLE_OPTIONS = [
  { id: "robot", label: "Robot" },
  { id: "toy", label: "Toy" },
  { id: "product", label: "Product" },
  { id: "prop", label: "Prop" },
] as const;

const QUICK_PROMPTS = [
  {
    label: "Desktop Robot",
    prompt:
      "cute friendly desktop robot with rounded shell, cat ears, and square display face",
    style: "robot",
  },
  {
    label: "Vinyl Figurine",
    prompt: "cute stylized vinyl fox toy figurine with smooth rounded body",
    style: "toy",
  },
  {
    label: "Retro Radio",
    prompt:
      "portable retro radio with large brass dials, speaker grille, and antenna",
    style: "product",
  },
  {
    label: "Ceramic Mug",
    prompt:
      "modern matte ceramic mug with geometric faceted handle and thick rim",
    style: "product",
  },
];

const glassPanel =
  "border-white/80 bg-[#DCEBF5]/75 text-[#0B132B] backdrop-blur-xl dark:border-white/12 dark:bg-[#0A1228]/75 dark:text-[#F1F7FF]";

const glassCard =
  "rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const primaryBtn =
  "bg-[#00A2FF] hover:bg-[#008EE0] disabled:bg-black/15 disabled:text-[#0B132B]/40 text-white font-semibold shadow-[0_8px_20px_-6px_rgba(0,162,255,0.55)] dark:disabled:bg-white/10 dark:disabled:text-white/35";

export default function TextTo3DPage() {
  const router = useRouter();

  const [prompt, setPrompt] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<string>("robot");
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isGeneratingCandidates, setIsGeneratingCandidates] = useState(false);
  const [isSynthesizing3D, setIsSynthesizing3D] = useState(false);
  const [isRepairing, setIsRepairing] = useState(false);
  const [currentJob, setCurrentJob] = useState<Text3DJob | null>(null);
  const [selectedCandidateIdx, setSelectedCandidateIdx] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
  const [qualityMode, setQualityMode] = useState<"Preview" | "Final">("Final");
  const [printerType, setPrinterType] = useState<"single" | "multi" | "full">(
    "single",
  );
  const [numColors, setNumColors] = useState<number>(4);
  const [targetHeightMm, setTargetHeightMm] = useState<string>("100");
  const [flatBaseCut, setFlatBaseCut] = useState<boolean>(true);

  const [modelMode, setModelMode] = useState<"decorative" | "functional">(
    "decorative",
  );
  const [routedSuggestion, setRoutedSuggestion] = useState<{
    mode: "functional" | "decorative";
    reason: string;
  } | null>(null);
  const [activeSideTab, setActiveSideTab] = useState<"model" | "prompt">(
    "prompt",
  );

  const classifyTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const clearPollInterval = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPollInterval();
      if (classifyTimeoutRef.current) clearTimeout(classifyTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (classifyTimeoutRef.current) {
      clearTimeout(classifyTimeoutRef.current);
    }
    const trimmed = prompt.trim();
    if (!trimmed || trimmed.length < 4) {
      setRoutedSuggestion(null);
      return;
    }
    classifyTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/engine/route/classify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: trimmed }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.mode) {
            setRoutedSuggestion(data);
          }
        }
      } catch (err) {
        console.warn("Intent classification skipped:", err);
      }
    }, 350);

    return () => {
      if (classifyTimeoutRef.current) {
        clearTimeout(classifyTimeoutRef.current);
      }
    };
  }, [prompt]);

  useEffect(() => {
    if (currentJob?.status === "completed") {
      setActiveSideTab("model");
    }
  }, [currentJob?.status]);

  const handleEnhancePrompt = async () => {
    if (!prompt.trim()) return;
    setIsEnhancing(true);
    setError(null);
    try {
      const res = await fetch("/api/engine/text3d/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          style: selectedStyle || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to enhance prompt.");
      }
      const data = await res.json();
      if (data.enhanced_prompt) {
        setPrompt(data.enhanced_prompt);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to enhance prompt.",
      );
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleGenerateCandidates = async () => {
    if (!prompt.trim()) {
      setError("Please enter a text prompt to generate candidates.");
      return;
    }
    clearPollInterval();
    setIsGeneratingCandidates(true);
    setError(null);
    setCurrentJob(null);
    setActiveSideTab("prompt");

    try {
      const res = await fetch("/api/engine/text3d/candidates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          style: selectedStyle || undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to start candidate generation.");
      }

      const jobData: Text3DJob = await res.json();
      setCurrentJob(jobData);

      pollIntervalRef.current = setInterval(async () => {
        try {
          const pollRes = await fetch(
            `/api/engine/text3d/jobs/${jobData.job_id}`,
          );
          if (!pollRes.ok) return;

          const updatedJob: Text3DJob = await pollRes.json();
          setCurrentJob(updatedJob);

          if (updatedJob.status === "candidates_ready") {
            clearPollInterval();
            setIsGeneratingCandidates(false);
            if (
              updatedJob.top_3_indices &&
              updatedJob.top_3_indices.length > 0
            ) {
              setSelectedCandidateIdx(updatedJob.top_3_indices[0]);
            }
          } else if (updatedJob.status === "failed") {
            clearPollInterval();
            setIsGeneratingCandidates(false);
            setError(
              updatedJob.error || "Failed to generate candidate images.",
            );
          }
        } catch (pollErr) {
          console.error("Polling error for candidates:", pollErr);
        }
      }, 1000);
    } catch (err: unknown) {
      clearPollInterval();
      setIsGeneratingCandidates(false);
      setError(
        err instanceof Error
          ? err.message
          : "Failed to communicate with local diffusion engine.",
      );
    }
  };

  const handleGenerate3DFromCandidate = async () => {
    if (!currentJob) return;
    clearPollInterval();
    setIsSynthesizing3D(true);
    setError(null);

    try {
      const height = parseFloat(targetHeightMm) || 100.0;
      const res = await fetch(
        `/api/engine/text3d/jobs/${currentJob.job_id}/select`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            candidate_index: selectedCandidateIdx,
            quality: qualityMode,
            height_mm: height,
            printer_type: printerType,
            n_colors: numColors,
            flat_base_cut: flatBaseCut,
            taubin_iterations: qualityMode === "Final" ? 2 : 0,
          }),
        },
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to start 3D reconstruction.");
      }

      pollIntervalRef.current = setInterval(async () => {
        try {
          const pollRes = await fetch(
            `/api/engine/text3d/jobs/${currentJob.job_id}`,
          );
          if (!pollRes.ok) return;

          const updatedJob: Text3DJob = await pollRes.json();
          setCurrentJob(updatedJob);

          if (updatedJob.status === "completed") {
            clearPollInterval();
            setIsSynthesizing3D(false);
            setActiveSideTab("model");

            try {
              const localRecord = {
                id: updatedJob.job_id,
                name: `Text3D: ${prompt.slice(0, 24)}`,
                source_type: "text3d",
                source_image_preview: `/api/engine${updatedJob.candidates[selectedCandidateIdx]}`,
                glb_url: `/api/engine${updatedJob.glb_url}`,
                stl_url: updatedJob.stl_url
                  ? `/api/engine${updatedJob.stl_url}`
                  : null,
                three_mf_url: updatedJob.three_mf_url
                  ? `/api/engine${updatedJob.three_mf_url}`
                  : null,
                status: "completed",
                file_size: updatedJob.file_size,
                vertex_count: updatedJob.vertex_count,
                face_count: updatedJob.face_count,
                print_report: updatedJob.print_report,
                created_at: new Date().toISOString(),
              };
              const existing = JSON.parse(
                localStorage.getItem("3dme_history") || "[]",
              );
              existing.unshift(localRecord);
              localStorage.setItem(
                "3dme_history",
                JSON.stringify(existing.slice(0, 50)),
              );
            } catch (storageErr) {
              console.warn("Local storage write notice:", storageErr);
            }
          } else if (updatedJob.status === "failed") {
            clearPollInterval();
            setIsSynthesizing3D(false);
            setError(updatedJob.error || "3D reconstruction failed.");
          }
        } catch (pollErr) {
          console.error("Polling error:", pollErr);
        }
      }, 1000);
    } catch (err: unknown) {
      clearPollInterval();
      setIsSynthesizing3D(false);
      setError(
        err instanceof Error
          ? err.message
          : "Failed to dispatch 3D reconstruction task.",
      );
    }
  };

  const handleAutoRepair = async () => {
    if (!currentJob) return;
    setIsRepairing(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/engine/text3d/jobs/${currentJob.job_id}/repair`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            height_mm: parseFloat(targetHeightMm) || 100.0,
            printer_type: printerType,
            n_colors: numColors,
          }),
        },
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Auto-repair request failed.");
      }

      const data = await res.json();
      setCurrentJob((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          print_report: data.print_report,
          vertex_count: data.vertex_count,
          face_count: data.face_count,
        };
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Auto-repair failed.");
    } finally {
      setIsRepairing(false);
    }
  };

  const handleDownload = (format: "glb" | "stl" | "3mf") => {
    if (!currentJob) return;
    const url = `/api/engine/text3d/jobs/${currentJob.job_id}/export/${format}`;
    const filename = `3dme_${prompt.slice(0, 16).replace(/\s+/g, "_")}.${format}`;
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleReset = () => {
    clearPollInterval();
    setIsGeneratingCandidates(false);
    setIsSynthesizing3D(false);
    setCurrentJob(null);
    setPrompt("");
    setError(null);
    setActiveSideTab("prompt");
  };

  const topIndices =
    currentJob?.top_3_indices && currentJob.top_3_indices.length > 0
      ? currentJob.top_3_indices
      : [0, 1, 2];

  const report = currentJob?.print_report;
  const isModelCompleted =
    currentJob?.status === "completed" && !!currentJob.glb_url;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground">
      <AppSidebar />

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header
          className={`flex h-12 shrink-0 items-center justify-between border-b px-5 ${glassPanel}`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="font-mono text-xs font-semibold tracking-wider uppercase">
              Text to 3D
            </span>
            <span className="opacity-30">/</span>
            <span className="max-w-md truncate font-mono text-xs opacity-65">
              {prompt || "New Model"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isModelCompleted && (
              <div className="mr-2 flex items-center gap-1.5">
                {(["stl", "3mf", "glb"] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => handleDownload(fmt)}
                    className="flex items-center gap-1 rounded-full border border-white/80 bg-white/75 px-2.5 py-1 font-mono text-xs font-medium text-[#0B132B] shadow-xs transition hover:bg-white dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12]"
                  >
                    <Download className="size-3 text-[#00A2FF]" />
                    <span className="uppercase">{fmt}</span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs opacity-70 transition hover:bg-white/60 hover:opacity-100 dark:hover:bg-white/[0.08]"
              title="Start a new model"
            >
              <RotateCcw className="size-3" />
              <span>Reset</span>
            </button>
          </div>
        </header>

        <div className="flex flex-1 overflow-hidden">
          <div
            className={`flex w-[360px] shrink-0 flex-col justify-between overflow-y-auto border-r ${glassPanel}`}
          >
            <div className="space-y-4 p-4">
              {isModelCompleted && (
                <div className="grid grid-cols-2 rounded-full border border-white/80 bg-white/60 p-0.5 font-mono text-xs dark:border-white/10 dark:bg-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setActiveSideTab("model")}
                    className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 transition ${
                      activeSideTab === "model"
                        ? "bg-[#00A2FF] font-semibold text-white shadow-xs"
                        : "opacity-65 hover:opacity-100"
                    }`}
                  >
                    <Box className="size-3.5" />
                    <span>Print Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSideTab("prompt")}
                    className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 transition ${
                      activeSideTab === "prompt"
                        ? "bg-[#00A2FF] font-semibold text-white shadow-xs"
                        : "opacity-65 hover:opacity-100"
                    }`}
                  >
                    <Sliders className="size-3.5" />
                    <span>Edit Prompt</span>
                  </button>
                </div>
              )}

              {(!isModelCompleted || activeSideTab === "prompt") && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[10px] tracking-wider uppercase opacity-65">
                      <span>Model Mode</span>
                      {routedSuggestion && (
                        <span className="font-medium text-[#0077CC] normal-case dark:text-[#5CC8FF]">
                          Detected: {routedSuggestion.mode}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1 rounded-full border border-white/80 bg-white/60 p-0.5 font-mono text-xs dark:border-white/10 dark:bg-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => setModelMode("decorative")}
                        className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 transition ${
                          modelMode === "decorative"
                            ? "bg-[#00A2FF] font-semibold text-white shadow-xs"
                            : "opacity-65 hover:opacity-100"
                        }`}
                      >
                        <Box className="size-3.5" />
                        <span>Decorative</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModelMode("functional");
                          router.push(
                            `/cad?prompt=${encodeURIComponent(prompt)}`,
                          );
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 transition ${
                          modelMode === "functional"
                            ? "bg-[#00A2FF] font-semibold text-white shadow-xs"
                            : "opacity-65 hover:opacity-100"
                        }`}
                      >
                        <Layers className="size-3.5" />
                        <span>Functional (CAD)</span>
                      </button>
                    </div>
                  </div>

                  {routedSuggestion &&
                    routedSuggestion.mode === "functional" && (
                      <div
                        className={`${glassCard} space-y-2 p-3 font-mono text-xs`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-[#0077CC] uppercase dark:text-[#5CC8FF]">
                            <Layers className="size-3.5" />
                            <span>Functional Part Detected</span>
                          </span>
                          <span className="text-[10px] opacity-60">
                            B-Rep CAD
                          </span>
                        </div>
                        <p className="text-[11px] leading-snug opacity-80">
                          {routedSuggestion.reason ||
                            "For enclosures, brackets, clips, and replacement parts with caliper accuracy, switch to Parametric CAD."}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            router.push(
                              `/cad?prompt=${encodeURIComponent(prompt)}`,
                            )
                          }
                          className={`flex w-full items-center justify-center gap-1.5 rounded-full py-2 font-mono text-xs font-semibold transition ${primaryBtn}`}
                        >
                          <span>Open in Parametric CAD Studio</span>
                          <span>→</span>
                        </button>
                      </div>
                    )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="font-medium tracking-wide uppercase opacity-70">
                        Prompt
                      </span>
                      <button
                        type="button"
                        disabled={isEnhancing || !prompt.trim()}
                        onClick={handleEnhancePrompt}
                        className="flex items-center gap-1 text-[#0077CC] transition hover:opacity-80 disabled:opacity-40 dark:text-[#5CC8FF]"
                      >
                        {isEnhancing ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Sparkles className="size-3" />
                        )}
                        <span>Enhance</span>
                      </button>
                    </div>

                    <textarea
                      rows={3}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                          e.preventDefault();
                          if (!isGeneratingCandidates && prompt.trim()) {
                            void handleGenerateCandidates();
                          }
                        }
                      }}
                      placeholder="Describe what you want to create..."
                      className="w-full resize-none rounded-2xl border border-white/80 bg-white/75 p-3 font-mono text-xs leading-relaxed text-[#0B132B] placeholder:text-[#0B132B]/40 focus:border-[#00A2FF]/60 focus:ring-2 focus:ring-[#00A2FF]/20 focus:outline-none dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="font-mono text-[10px] tracking-wider uppercase opacity-65">
                      Style
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {STYLE_OPTIONS.map((style) => (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() =>
                            setSelectedStyle(
                              selectedStyle === style.id ? "" : style.id,
                            )
                          }
                          className={`rounded-xl border px-2 py-1.5 text-center font-mono text-xs transition ${
                            selectedStyle === style.id
                              ? "border-[#00A2FF] bg-[#00A2FF]/15 font-semibold text-[#0077CC] dark:text-[#5CC8FF]"
                              : "border-white/80 bg-white/60 opacity-75 hover:bg-white/85 hover:opacity-100 dark:border-white/12 dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
                          }`}
                        >
                          {style.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={`${glassCard} overflow-hidden`}>
                    <button
                      type="button"
                      onClick={() =>
                        setShowAdvancedSettings(!showAdvancedSettings)
                      }
                      className="flex w-full items-center justify-between px-3 py-2.5 font-mono text-xs opacity-80 transition hover:opacity-100"
                    >
                      <div className="flex items-center gap-1.5">
                        <Sliders className="size-3.5 text-[#00A2FF]" />
                        <span>Print & Quality Settings</span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[10px] opacity-65">
                        <span>
                          {qualityMode} · {printerType} · {targetHeightMm}mm
                        </span>
                        {showAdvancedSettings ? (
                          <ChevronUp className="size-3.5" />
                        ) : (
                          <ChevronDown className="size-3.5" />
                        )}
                      </div>
                    </button>

                    {showAdvancedSettings && (
                      <div className="space-y-3 border-t border-white/75 p-3 font-mono text-xs dark:border-white/10">
                        <div className="flex items-center justify-between">
                          <span className="opacity-70">Resolution</span>
                          <div className="flex items-center rounded-full border border-white/80 bg-white/60 p-0.5 dark:border-white/10 dark:bg-white/[0.06]">
                            <button
                              type="button"
                              onClick={() => setQualityMode("Preview")}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                                qualityMode === "Preview"
                                  ? "bg-[#00A2FF] font-semibold text-white"
                                  : "opacity-65"
                              }`}
                            >
                              Draft (128³)
                            </button>
                            <button
                              type="button"
                              onClick={() => setQualityMode("Final")}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                                qualityMode === "Final"
                                  ? "bg-[#00A2FF] font-semibold text-white"
                                  : "opacity-65"
                              }`}
                            >
                              Final (256³)
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="opacity-70">Printer Target</span>
                            <span className="text-[10px] capitalize opacity-60">
                              {printerType}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {(["single", "multi", "full"] as const).map(
                              (pt) => (
                                <button
                                  key={pt}
                                  type="button"
                                  onClick={() => setPrinterType(pt)}
                                  className={`rounded-lg border py-1 text-center font-mono text-[10px] transition ${
                                    printerType === pt
                                      ? "border-[#00A2FF] bg-[#00A2FF]/15 font-semibold text-[#0077CC] dark:text-[#5CC8FF]"
                                      : "border-white/75 bg-white/55 opacity-70 dark:border-white/10 dark:bg-white/[0.04]"
                                  }`}
                                >
                                  {pt === "multi"
                                    ? "Multi (AMS)"
                                    : pt === "single"
                                      ? "Single"
                                      : "Full Color"}
                                </button>
                              ),
                            )}
                          </div>
                        </div>

                        {printerType === "multi" && (
                          <div className="flex items-center justify-between pt-1">
                            <span className="opacity-70">Filament Slots</span>
                            <div className="flex items-center gap-1">
                              {[2, 3, 4].map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => setNumColors(c)}
                                  className={`h-6 w-6 rounded-md font-mono text-[10px] ${
                                    numColors === c
                                      ? "bg-[#00A2FF] font-bold text-white"
                                      : "border border-white/75 bg-white/60 opacity-70 dark:border-white/10 dark:bg-white/[0.05]"
                                  }`}
                                >
                                  {c}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          <span className="opacity-70">Target Height</span>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="10"
                              max="400"
                              step="5"
                              value={targetHeightMm}
                              onChange={(e) =>
                                setTargetHeightMm(e.target.value)
                              }
                              className="w-16 rounded-lg border border-white/80 bg-white/75 px-1.5 py-0.5 text-right font-mono text-xs outline-none focus:border-[#00A2FF] dark:border-white/12 dark:bg-white/[0.06]"
                            />
                            <span className="text-[10px] opacity-60">mm</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="opacity-70">Flat Base Cut</span>
                          <label className="relative inline-flex cursor-pointer items-center">
                            <input
                              type="checkbox"
                              checked={flatBaseCut}
                              onChange={(e) => setFlatBaseCut(e.target.checked)}
                              className="peer sr-only"
                            />
                            <div className="h-4 w-7 rounded-full bg-black/20 transition peer-checked:bg-[#00A2FF] after:absolute after:top-[2px] after:left-[2px] after:h-3 after:w-3 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-full dark:bg-white/20" />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>

                  {(!currentJob ||
                    !currentJob.candidates ||
                    currentJob.candidates.length === 0) && (
                    <button
                      type="button"
                      disabled={isGeneratingCandidates || !prompt.trim()}
                      onClick={() => {
                        void handleGenerateCandidates();
                      }}
                      className={`flex h-10 w-full items-center justify-center gap-2 rounded-full font-mono text-xs transition ${primaryBtn}`}
                    >
                      {isGeneratingCandidates ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>Generating 4 Views...</span>
                        </>
                      ) : (
                        <>
                          <Layers className="size-3.5" />
                          <span>Generate Candidates</span>
                        </>
                      )}
                    </button>
                  )}

                  {isGeneratingCandidates && (
                    <div className={`${glassCard} space-y-2 p-3`}>
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="flex items-center gap-1.5 opacity-85">
                          <Loader2 className="size-3 animate-spin text-[#00A2FF]" />
                          <span>
                            {currentJob?.message ||
                              "Generating 4 candidates..."}
                          </span>
                        </span>
                        <span className="font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                          {currentJob?.progress || 10}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                        <div
                          className="h-full bg-[#00A2FF] transition-all duration-300"
                          style={{ width: `${currentJob?.progress || 10}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {error && (
                    <div className="flex items-start gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/12 p-3 font-mono text-xs text-rose-800 dark:text-rose-300">
                      <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                      <span>{error}</span>
                    </div>
                  )}

                  {currentJob &&
                    currentJob.candidates &&
                    currentJob.candidates.length > 0 && (
                      <div className="space-y-3 border-t border-white/75 pt-3 dark:border-white/10">
                        <div className="flex items-center justify-between font-mono text-xs">
                          <span className="font-medium tracking-wide uppercase opacity-80">
                            Select Candidate View
                          </span>
                          <button
                            type="button"
                            disabled={
                              isGeneratingCandidates || isSynthesizing3D
                            }
                            onClick={() => {
                              void handleGenerateCandidates();
                            }}
                            className="flex items-center gap-1 text-[11px] opacity-65 transition hover:opacity-100"
                          >
                            <RefreshCw className="size-3" />
                            <span>Regenerate</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          {topIndices.map((idx, rankIdx) => {
                            const candUrl = currentJob.candidates[idx];
                            const detail = currentJob.candidate_details?.find(
                              (d) => d.index === idx,
                            );
                            const score = detail?.printability_score ?? 8.0;
                            const isSelected = selectedCandidateIdx === idx;

                            return (
                              <div
                                key={idx}
                                onClick={() => setSelectedCandidateIdx(idx)}
                                className={`relative aspect-square cursor-pointer overflow-hidden rounded-xl border-2 transition ${
                                  isSelected
                                    ? "scale-[1.02] border-[#00A2FF] ring-2 ring-[#00A2FF]/30"
                                    : "border-white/80 opacity-80 hover:opacity-100 dark:border-white/15"
                                }`}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={`/api/engine${candUrl}`}
                                  alt={`Candidate ${idx + 1}`}
                                  className="h-full w-full bg-white object-cover"
                                />
                                <div className="absolute top-1 left-1 rounded bg-[#0A1228]/80 px-1.5 py-0.5 font-mono text-[10px] text-white">
                                  #{rankIdx + 1}
                                </div>
                                <div className="absolute right-1 bottom-1 rounded bg-[#0A1228]/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#5CC8FF]">
                                  {score.toFixed(1)}
                                </div>
                                {isSelected && (
                                  <div className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-[#00A2FF] text-white">
                                    <Check className="size-2.5 stroke-[3]" />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          disabled={isSynthesizing3D}
                          onClick={() => {
                            void handleGenerate3DFromCandidate();
                          }}
                          className={`mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-full font-mono text-xs transition ${primaryBtn}`}
                        >
                          {isSynthesizing3D ? (
                            <>
                              <Loader2 className="size-3.5 animate-spin" />
                              <span>Building 3D Mesh...</span>
                            </>
                          ) : (
                            <>
                              <Box className="size-3.5" />
                              <span>Build 3D ({qualityMode} Mode)</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                  {isSynthesizing3D && currentJob && (
                    <div className={`${glassCard} space-y-2 p-3`}>
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="flex items-center gap-1.5 opacity-85">
                          <Loader2 className="size-3 animate-spin text-[#00A2FF]" />
                          <span>{currentJob.message}</span>
                        </span>
                        <span className="font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                          {currentJob.progress}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                        <div
                          className="h-full bg-[#00A2FF] transition-all duration-300"
                          style={{ width: `${currentJob.progress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {isModelCompleted && activeSideTab === "model" && report && (
                <div className="space-y-4">
                  <div
                    className={`flex items-center justify-between rounded-2xl border p-3 font-mono text-xs ${
                      report.status === "pass"
                        ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300"
                        : "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-medium">
                      {report.status === "pass" ? (
                        <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <ShieldAlert className="size-4 text-amber-600 dark:text-amber-400" />
                      )}
                      <span>
                        {report.status === "pass"
                          ? "Print-Ready Geometry"
                          : "Print Warnings Detected"}
                      </span>
                    </div>
                    <span className="rounded-full bg-white/70 px-2 py-0.5 font-mono text-[10px] font-bold uppercase dark:bg-white/10">
                      {report.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                    <div
                      className={`${glassCard} flex flex-col justify-between p-2.5`}
                    >
                      <span className="text-[10px] uppercase opacity-60">
                        Watertight
                      </span>
                      <span
                        className={`mt-0.5 font-semibold ${
                          report.watertight
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {report.watertight ? "Yes (0 holes)" : "No"}
                      </span>
                    </div>

                    <div
                      className={`${glassCard} flex flex-col justify-between p-2.5`}
                    >
                      <span className="text-[10px] uppercase opacity-60">
                        2-Manifold
                      </span>
                      <span
                        className={`mt-0.5 font-semibold ${
                          report.manifold
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {report.manifold ? "Yes (Valid)" : "No"}
                      </span>
                    </div>

                    <div
                      className={`${glassCard} flex flex-col justify-between p-2.5`}
                    >
                      <span className="text-[10px] uppercase opacity-60">
                        Est. Min Wall
                      </span>
                      <span className="mt-0.5 font-semibold">
                        ~{report.min_wall_mm.toFixed(2)} mm
                      </span>
                    </div>

                    <div
                      className={`${glassCard} flex flex-col justify-between p-2.5`}
                    >
                      <span className="text-[10px] uppercase opacity-60">
                        Overhang 45°
                      </span>
                      <span className="mt-0.5 font-semibold">
                        {report.overhang_percent}%
                      </span>
                    </div>

                    <div className={`${glassCard} col-span-2 space-y-1 p-2.5`}>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="uppercase opacity-60">
                          Bounding Box
                        </span>
                        <span className="font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                          {report.bbox_mm.x} × {report.bbox_mm.y} ×{" "}
                          {report.bbox_mm.z} mm
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="uppercase opacity-60">Volume</span>
                        <span>{(report.volume_mm3 / 1000).toFixed(1)} cm³</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="uppercase opacity-60">Triangles</span>
                        <span>{report.triangle_count.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  {report.status !== "pass" &&
                    report.reasons &&
                    report.reasons.length > 0 && (
                      <div className="space-y-1 rounded-2xl border border-amber-500/35 bg-amber-500/12 p-2.5 font-mono text-[11px]">
                        <div className="flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="size-3.5 shrink-0" />
                          <span>Slicer Advice:</span>
                        </div>
                        <ul className="list-inside list-disc space-y-0.5 text-[10px] opacity-80">
                          {report.reasons.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                  <button
                    type="button"
                    disabled={isRepairing}
                    onClick={() => {
                      void handleAutoRepair();
                    }}
                    className="flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-[#00A2FF]/40 bg-white/75 font-mono text-xs font-semibold text-[#0077CC] transition hover:bg-white disabled:opacity-50 dark:bg-white/[0.06] dark:text-[#5CC8FF] dark:hover:bg-white/[0.12]"
                  >
                    {isRepairing ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Wrench className="size-3.5" />
                    )}
                    <span>Auto-Repair Geometry</span>
                  </button>

                  <div className="space-y-1.5 border-t border-white/75 pt-3 dark:border-white/10">
                    <span className="block font-mono text-[10px] uppercase opacity-60">
                      Production Exports
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["stl", "3mf", "glb"] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => handleDownload(fmt)}
                          className="flex h-8 items-center justify-center gap-1 rounded-full border border-white/80 bg-white/75 font-mono text-xs font-medium transition hover:bg-white dark:border-white/12 dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
                        >
                          <Download className="size-3 text-[#00A2FF]" />
                          <span className="uppercase">{fmt}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="relative flex h-full flex-1 flex-col overflow-hidden bg-[#DCEBF5]/45 dark:bg-[#0A1228]">
            {isModelCompleted && currentJob?.glb_url ? (
              <div className="relative flex h-full w-full flex-col">
                <ModelViewer
                  glbUrl={`/api/engine${currentJob.glb_url}`}
                  modelName={`text3d_${prompt.slice(0, 16).replace(/\s+/g, "_")}.glb`}
                  generationTime={currentJob.generation_time || 0}
                  fileSize={currentJob.file_size || 0}
                  vertexCount={currentJob.vertex_count || 0}
                  faceCount={currentJob.face_count || 0}
                  onDownload={() => handleDownload("glb")}
                />
              </div>
            ) : isSynthesizing3D ? (
              <div className="flex flex-1 flex-col items-center justify-center space-y-4 p-8 text-center">
                <div
                  className={`${glassCard} flex size-14 items-center justify-center`}
                >
                  <Loader2 className="size-7 animate-spin text-[#00A2FF]" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-mono text-sm font-semibold">
                    Synthesizing & Print-Prepping Mesh
                  </h3>
                  <p className="max-w-sm font-mono text-xs opacity-65">
                    {currentJob?.message ||
                      "Reconstructing 3D geometry and verifying manifold mesh..."}
                  </p>
                </div>
                <div className="rounded-full border border-[#00A2FF]/35 bg-[#00A2FF]/15 px-3 py-1 font-mono text-[10px] font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                  {currentJob?.progress || 40}% Complete
                </div>
              </div>
            ) : currentJob &&
              currentJob.candidates &&
              currentJob.candidates.length > 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center space-y-5 p-8 text-center select-none">
                <div className="relative h-72 w-72 overflow-hidden rounded-3xl border border-white/85 bg-white shadow-xl dark:border-white/15">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/engine${currentJob.candidates[selectedCandidateIdx]}`}
                    alt="Selected Candidate Preview"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute top-2.5 left-2.5 rounded-full bg-[#0A1228]/85 px-2.5 py-0.5 font-mono text-xs text-white">
                    Candidate #{selectedCandidateIdx + 1}
                  </div>
                </div>
                <div className="max-w-sm space-y-1">
                  <h3 className="font-mono text-sm font-semibold">
                    Candidate #{selectedCandidateIdx + 1} Selected
                  </h3>
                  <p className="font-mono text-xs opacity-70">
                    Click{" "}
                    <span className="font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                      Build 3D
                    </span>{" "}
                    to reconstruct geometry and run manifold print-prep.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center space-y-6 p-8 text-center select-none">
                <div
                  className={`${glassCard} flex size-14 items-center justify-center`}
                >
                  <Box className="size-7 text-[#00A2FF]" />
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-mono text-sm font-semibold tracking-wide">
                    3d.me Print Studio
                  </h2>
                  <p className="font-mono text-xs leading-relaxed opacity-70">
                    Design and export clean, print-ready 3D models.
                  </p>
                </div>

                <div className="w-full space-y-2 pt-2">
                  <span className="block font-mono text-[10px] tracking-wider uppercase opacity-60">
                    Quick Start Ideas
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-left">
                    {QUICK_PROMPTS.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setPrompt(item.prompt);
                          setSelectedStyle(item.style);
                        }}
                        className={`${glassCard} group p-2.5 transition hover:border-[#00A2FF]/50`}
                      >
                        <div className="truncate font-mono text-xs font-semibold group-hover:text-[#0077CC] dark:group-hover:text-[#5CC8FF]">
                          {item.label}
                        </div>
                        <div className="mt-0.5 line-clamp-1 font-mono text-[10px] opacity-60">
                          {item.prompt}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
