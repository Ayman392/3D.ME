"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Sliders,
  X,
  Cloud,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Check,
  Printer,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface PrinterProfile {
  name: string;
  hole_offset: number;
  peg_offset: number;
  lip_clearance: number;
  wall_offset: number;
  updated_at?: string;
}

interface PrinterConfigResponse {
  active_profile: string;
  bed: [number, number, number];
  nozzle: number;
  profiles: Record<string, PrinterProfile>;
}

interface CadLlmConfigStatus {
  provider: "auto" | "gemini" | "anthropic";
  effective_provider: "gemini" | "anthropic" | "unconfigured";
  gemini_configured: boolean;
  gemini_model: string;
  anthropic_configured: boolean;
  anthropic_model: string;
}

interface CadSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRefreshProfiles?: () => void;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const secondaryBtn =
  "border-white/80 bg-white/75 font-mono text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

const primaryBtn =
  "bg-[#0B132B] font-mono text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white";

const glassInput =
  "rounded-xl border-white/80 bg-white/75 font-mono text-xs text-[#0B132B] placeholder:text-[#0B132B]/40 focus-visible:border-[#00A2FF]/60 focus-visible:ring-2 focus-visible:ring-[#00A2FF]/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35";

const glassSelect =
  "rounded-xl border border-white/80 bg-white/80 font-mono text-xs text-[#0B132B] focus:border-[#00A2FF]/60 focus:outline-none dark:border-white/12 dark:bg-[#0B132B]/85 dark:text-[#F1F7FF]";

export default function CadSettingsModal({
  isOpen,
  onClose,
  onRefreshProfiles,
}: CadSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<"brain" | "calibration">("brain");
  const [printerConfig, setPrinterConfig] =
    useState<PrinterConfigResponse | null>(null);
  const [isDownloadingCoupon, setIsDownloadingCoupon] = useState(false);
  const [isSavingCalibration, setIsSavingCalibration] = useState(false);
  const [calibSuccessMsg, setCalibSuccessMsg] = useState<string | null>(null);
  const [calibErrorMsg, setCalibErrorMsg] = useState<string | null>(null);

  // CAD Design Brain State (Gemini Free API / Anthropic Claude)
  const [llmStatus, setLlmStatus] = useState<CadLlmConfigStatus | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<
    "auto" | "gemini" | "anthropic"
  >("auto");
  const [geminiModel, setGeminiModel] = useState("gemini-3-flash-preview");
  const [anthropicModel, setAnthropicModel] = useState("claude-sonnet-4-5");
  const [geminiApiKeyInput, setGeminiApiKeyInput] = useState("");
  const [anthropicApiKeyInput, setAnthropicApiKeyInput] = useState("");
  const [isSavingBrain, setIsSavingBrain] = useState(false);
  const [brainMsg, setBrainMsg] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  // Caliper Form State
  const [newProfileName, setNewProfileName] = useState("my_calibrated_printer");
  const [holeValues, setHoleValues] = useState<number[]>([
    2.0, 3.0, 4.0, 5.0, 6.0, 8.0,
  ]);
  const [pegValues, setPegValues] = useState<number[]>([
    2.0, 3.0, 4.0, 5.0, 6.0, 8.0,
  ]);
  const [wallValues, setWallValues] = useState<number[]>([
    0.8, 1.2, 1.6, 2.0, 2.4, 3.0,
  ]);
  const [clearanceValue, setClearanceValue] = useState<number>(0.2);
  const [bedSize, setBedSize] = useState<[number, number, number]>([
    256, 256, 256,
  ]);
  const [nozzleSize, setNozzleSize] = useState<number>(0.4);

  const fetchLlmConfig = useCallback(async () => {
    try {
      const res = await fetch("/api/engine/cad/llm-config", {
        cache: "no-store",
      });
      if (res.ok) {
        const data: CadLlmConfigStatus = await res.json();
        setLlmStatus(data);
        setSelectedProvider(data.provider || "auto");
        if (data.gemini_model) setGeminiModel(data.gemini_model);
        if (data.anthropic_model) setAnthropicModel(data.anthropic_model);
      }
    } catch {
      // ignore if engine offline
    }
  }, []);

  const fetchProfiles = useCallback(async () => {
    try {
      const res = await fetch("/api/engine/cad/calibration/profiles", {
        cache: "no-store",
      });
      if (res.ok) {
        const data: PrinterConfigResponse = await res.json();
        setPrinterConfig(data);
        if (data.bed) setBedSize(data.bed);
        if (data.nozzle) setNozzleSize(data.nozzle);
      }
    } catch (e) {
      console.error("Failed to load printer profiles:", e);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void fetchProfiles();
    void fetchLlmConfig();
  }, [isOpen, fetchProfiles, fetchLlmConfig]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const handleSaveBrainSettings = async (
    clearTarget?: "gemini" | "anthropic",
  ) => {
    setIsSavingBrain(true);
    setBrainMsg(null);
    try {
      const payload: Record<string, string> = {
        provider: selectedProvider,
        gemini_model: geminiModel,
        anthropic_model: anthropicModel,
      };
      if (clearTarget === "gemini") {
        payload.gemini_api_key = "__CLEAR__";
      } else if (geminiApiKeyInput.trim()) {
        payload.gemini_api_key = geminiApiKeyInput.trim();
      }
      if (clearTarget === "anthropic") {
        payload.anthropic_api_key = "__CLEAR__";
      } else if (anthropicApiKeyInput.trim()) {
        payload.anthropic_api_key = anthropicApiKeyInput.trim();
      }

      const res = await fetch("/api/engine/cad/llm-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const updated: CadLlmConfigStatus = await res.json();
      setLlmStatus(updated);
      setGeminiApiKeyInput("");
      setAnthropicApiKeyInput("");
      setBrainMsg({
        kind: "ok",
        text: `Saved! Active CAD engine resolves to ${updated.effective_provider.toUpperCase()}. Keys stay strictly on the local server.`,
      });
      onRefreshProfiles?.();
    } catch (e: unknown) {
      setBrainMsg({
        kind: "err",
        text:
          e instanceof Error ? e.message : "Failed to save CAD brain settings.",
      });
    } finally {
      setIsSavingBrain(false);
    }
  };

  const handleDownloadCoupon = async () => {
    setIsDownloadingCoupon(true);
    setCalibSuccessMsg(null);
    setCalibErrorMsg(null);
    try {
      const res = await fetch("/api/engine/cad/calibration/coupon", {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to generate coupon STL");
      const data = (await res.json()) as { file: string };
      const a = document.createElement("a");
      a.href = `/api/engine${data.file}`;
      a.download = "calibration_coupon.stl";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setCalibSuccessMsg(
        "Calibration coupon STL downloaded. Print with 0.2mm layers & 0.4mm nozzle.",
      );
    } catch (e: unknown) {
      setCalibErrorMsg(
        e instanceof Error ? e.message : "Could not generate coupon.",
      );
    } finally {
      setIsDownloadingCoupon(false);
    }
  };

  const handleSaveCalibration = async () => {
    setIsSavingCalibration(true);
    setCalibSuccessMsg(null);
    setCalibErrorMsg(null);
    try {
      const res = await fetch("/api/engine/cad/calibration/measurements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile_name: newProfileName.trim() || "my_printer",
          measurements: {
            holes: holeValues,
            pegs: pegValues,
            walls: wallValues,
            clearance: clearanceValue,
          },
          bed: bedSize,
          nozzle: nozzleSize,
        }),
      });

      if (!res.ok)
        throw new Error("Failed to compute and save calibration profile.");
      const data = (await res.json()) as {
        active_profile: string;
        offsets: {
          hole_offset: number;
          peg_offset: number;
          wall_offset: number;
          lip_clearance: number;
        };
      };
      setCalibSuccessMsg(
        `Profile '${data.active_profile}' saved! Offsets applied: Holes +${data.offsets.hole_offset.toFixed(2)}mm, Pegs ${data.offsets.peg_offset.toFixed(2)}mm, Walls ${data.offsets.wall_offset.toFixed(2)}mm, Clearance ${data.offsets.lip_clearance.toFixed(2)}mm.`,
      );
      void fetchProfiles();
      onRefreshProfiles?.();
    } catch (e: unknown) {
      setCalibErrorMsg(
        e instanceof Error ? e.message : "Failed to save calibration.",
      );
    } finally {
      setIsSavingCalibration(false);
    }
  };

  const activeProfileData = printerConfig
    ? printerConfig.profiles[printerConfig.active_profile]
    : undefined;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B132B]/45 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/85 bg-[#DCEBF5]/85 font-mono text-[#0B132B] shadow-[0_24px_70px_-15px_rgba(0,40,90,0.45)] backdrop-blur-2xl dark:border-white/15 dark:bg-[#0A1228]/90 dark:text-[#F1F7FF]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/75 bg-white/50 px-5 py-4 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex items-center gap-2.5">
                <motion.span
                  whileHover={{ rotate: 45 }}
                  transition={{ type: "spring", stiffness: 360, damping: 20 }}
                  className="inline-flex"
                >
                  <Sliders className="size-4 text-[#00A2FF]" />
                </motion.span>
                <h3 className="font-sans text-sm font-semibold">
                  CAD & Agent Settings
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
                  aria-label="Close Settings"
                  className={`size-8 rounded-full ${secondaryBtn}`}
                >
                  <X className="size-4" />
                </Button>
              </motion.div>
            </div>

            {/* Navigation Tabs */}
            <div className="border-b border-white/75 bg-white/35 px-5 pt-3 pb-2.5 dark:border-white/10 dark:bg-white/[0.02]">
              <div className="inline-flex items-center gap-1 rounded-full border border-white/80 bg-[#DCEBF5]/75 p-1 font-sans text-xs shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] dark:border-white/10 dark:bg-white/[0.06] dark:shadow-none">
                <button
                  type="button"
                  onClick={() => setActiveTab("brain")}
                  className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                    activeTab === "brain"
                      ? "text-white"
                      : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
                  }`}
                >
                  {activeTab === "brain" && (
                    <motion.span
                      layoutId="cad-settings-tab-pill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 30,
                      }}
                      className="absolute inset-0 rounded-full bg-[#00A2FF] shadow-[0_4px_14px_-3px_rgba(0,162,255,0.55)]"
                    />
                  )}
                  <Sparkles className="relative z-10 size-3.5" />
                  <span className="relative z-10">Design Brain</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("calibration")}
                  className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                    activeTab === "calibration"
                      ? "text-white"
                      : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
                  }`}
                >
                  {activeTab === "calibration" && (
                    <motion.span
                      layoutId="cad-settings-tab-pill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 30,
                      }}
                      className="absolute inset-0 rounded-full bg-[#00A2FF] shadow-[0_4px_14px_-3px_rgba(0,162,255,0.55)]"
                    />
                  )}
                  <Printer className="relative z-10 size-3.5" />
                  <span className="relative z-10">Printer Calibration</span>
                </button>
              </div>
            </div>

            {/* Content Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <AnimatePresence mode="wait">
                {activeTab === "brain" ? (
                  <motion.div
                    key="brain"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-4 font-sans"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <label className="font-mono text-[10px] font-semibold tracking-wider text-[#0B132B]/60 uppercase dark:text-[#F1F7FF]/60">
                          CAD AI Reasoning & Photo Vision Engine
                        </label>
                        <p className="mt-0.5 text-[11px] opacity-65">
                          Keys are stored server-side only (~/.3dme/cad_llm.json
                          or .env) and never sent to the browser.
                        </p>
                      </div>
                      {llmStatus && (
                        <span className="shrink-0 rounded-full border border-[#00A2FF]/35 bg-[#00A2FF]/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                          Using: {llmStatus.effective_provider.toUpperCase()}
                        </span>
                      )}
                    </div>

                    {/* Provider Selector Strip */}
                    <div className="grid grid-cols-3 gap-1 rounded-full border border-white/80 bg-[#DCEBF5]/75 p-1 font-mono text-[11px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] dark:border-white/10 dark:bg-white/[0.06] dark:shadow-none">
                      {(
                        [
                          { id: "auto", label: "Auto (Gemini)" },
                          { id: "gemini", label: "Gemini (Free)" },
                          { id: "anthropic", label: "Claude" },
                        ] as const
                      ).map((opt) => (
                        <motion.button
                          key={opt.id}
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => setSelectedProvider(opt.id)}
                          className={`rounded-full px-2 py-1.5 font-semibold transition-all ${
                            selectedProvider === opt.id
                              ? "bg-[#00A2FF] text-white shadow-[0_4px_14px_-3px_rgba(0,162,255,0.55)]"
                              : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
                          }`}
                        >
                          {opt.label}
                        </motion.button>
                      ))}
                    </div>

                    {/* Google Gemini Free Tier Card */}
                    <motion.div
                      whileHover={{ y: -1 }}
                      transition={{ duration: 0.15 }}
                      className={`${glassCard} space-y-3 p-4`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Cloud className="size-4 text-[#00A2FF]" />
                          <span className="text-xs font-semibold">
                            Google Gemini API
                          </span>
                          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                            Free Tier (AI Studio)
                          </span>
                        </div>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                            llmStatus?.gemini_configured
                              ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                              : "border-white/80 bg-white/60 opacity-65 dark:border-white/12 dark:bg-white/[0.06]"
                          }`}
                        >
                          {llmStatus?.gemini_configured
                            ? "Key Configured ✓"
                            : "Not Set"}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed opacity-70">
                        Multimodal vision + CadQuery code generation. Sees
                        uploaded reference photos directly to match round,
                        bunny, or custom geometry. Get a free key at{" "}
                        <a
                          href="https://aistudio.google.com/apikey"
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-[#0077CC] underline dark:text-[#5CC8FF]"
                        >
                          aistudio.google.com/apikey
                        </a>
                        .
                      </p>
                      <div className="grid grid-cols-1 gap-2.5 font-mono sm:grid-cols-2">
                        <Input
                          type="password"
                          value={geminiApiKeyInput}
                          onChange={(e) => setGeminiApiKeyInput(e.target.value)}
                          placeholder={
                            llmStatus?.gemini_configured
                              ? "•••••••••••••••• (paste to replace)"
                              : "Paste GEMINI_API_KEY (AIza...)"
                          }
                          className={`h-8 ${glassInput}`}
                        />
                        <div className="flex items-center gap-2">
                          <select
                            value={geminiModel}
                            onChange={(e) => setGeminiModel(e.target.value)}
                            className={`h-8 flex-1 px-2.5 ${glassSelect}`}
                          >
                            <option value="gemini-3-flash-preview">
                              gemini-3-flash-preview (Free Tier · Recommended)
                            </option>
                            <option value="gemini-flash-lite-latest">
                              gemini-flash-lite-latest (Free Tier · Fastest)
                            </option>
                            <option value="gemini-3.8-flash">
                              gemini-3.8-flash
                            </option>
                            <option value="gemini-flash-latest">
                              gemini-flash-latest
                            </option>
                          </select>
                          {llmStatus?.gemini_configured && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                void handleSaveBrainSettings("gemini");
                              }}
                              disabled={isSavingBrain}
                              className={`h-8 px-2.5 text-[11px] text-rose-600 dark:text-rose-400 ${secondaryBtn}`}
                            >
                              Clear
                            </Button>
                          )}
                        </div>
                      </div>
                    </motion.div>

                    {/* Anthropic Claude Card */}
                    <motion.div
                      whileHover={{ y: -1 }}
                      transition={{ duration: 0.15 }}
                      className={`${glassCard} space-y-2.5 p-4`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="size-4 text-[#00A2FF]" />
                          <span className="text-xs font-semibold">
                            Anthropic Claude API
                          </span>
                          <span className="rounded-full border border-white/80 bg-white/70 px-2 py-0.5 font-mono text-[10px] opacity-65 dark:border-white/12 dark:bg-white/[0.06]">
                            Paid Credits
                          </span>
                        </div>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                            llmStatus?.anthropic_configured
                              ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                              : "border-white/80 bg-white/60 opacity-65 dark:border-white/12 dark:bg-white/[0.06]"
                          }`}
                        >
                          {llmStatus?.anthropic_configured
                            ? "Key Configured ✓"
                            : "Not Set"}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 font-mono sm:grid-cols-2">
                        <Input
                          type="password"
                          value={anthropicApiKeyInput}
                          onChange={(e) =>
                            setAnthropicApiKeyInput(e.target.value)
                          }
                          placeholder={
                            llmStatus?.anthropic_configured
                              ? "•••••••••••••••• (paste to replace)"
                              : "Paste ANTHROPIC_API_KEY (sk-ant-...)"
                          }
                          className={`h-8 ${glassInput}`}
                        />
                        <div className="flex items-center gap-2">
                          <select
                            value={anthropicModel}
                            onChange={(e) => setAnthropicModel(e.target.value)}
                            className={`h-8 flex-1 px-2.5 ${glassSelect}`}
                          >
                            <option value="claude-sonnet-4-5">
                              claude-sonnet-4-5
                            </option>
                            <option value="claude-3-5-haiku-latest">
                              claude-3-5-haiku-latest
                            </option>
                          </select>
                          {llmStatus?.anthropic_configured && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                void handleSaveBrainSettings("anthropic");
                              }}
                              disabled={isSavingBrain}
                              className={`h-8 px-2.5 text-[11px] text-rose-600 dark:text-rose-400 ${secondaryBtn}`}
                            >
                              Clear
                            </Button>
                          )}
                        </div>
                      </div>
                    </motion.div>

                    <p className="px-1 font-mono text-[11px] opacity-60">
                      Built-in deterministic Build123d templates work locally
                      without any API key; Gemini / Claude powers custom
                      CadQuery AI Design & photo vision.
                    </p>

                    <motion.div
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <Button
                        type="button"
                        onClick={() => {
                          void handleSaveBrainSettings();
                        }}
                        disabled={isSavingBrain}
                        className={`h-10 w-full gap-2 rounded-full text-xs ${primaryBtn}`}
                      >
                        {isSavingBrain ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Check className="size-3.5" />
                        )}
                        <span>Save Design Brain Configuration</span>
                      </Button>
                    </motion.div>

                    <AnimatePresence>
                      {brainMsg && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className={`flex items-center gap-2 rounded-2xl border p-3 font-mono text-xs backdrop-blur-md ${
                            brainMsg.kind === "ok"
                              ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300"
                              : "border-rose-500/35 bg-rose-500/12 text-rose-800 dark:text-rose-300"
                          }`}
                        >
                          {brainMsg.kind === "ok" ? (
                            <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                          )}
                          <span>{brainMsg.text}</span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                ) : (
                  <motion.div
                    key="calibration"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-5"
                  >
                    {/* Active Profile Info */}
                    {printerConfig && (
                      <div className={`${glassCard} space-y-2.5 p-4`}>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold opacity-75">
                            Active Profile:
                          </span>
                          <span className="rounded-full border border-[#00A2FF]/35 bg-[#00A2FF]/15 px-2.5 py-0.5 text-xs font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                            {printerConfig.active_profile}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] opacity-75 sm:grid-cols-4">
                          <div>
                            Hole Offset:{" "}
                            <span className="font-semibold opacity-100">
                              +{activeProfileData?.hole_offset ?? 0} mm
                            </span>
                          </div>
                          <div>
                            Peg Offset:{" "}
                            <span className="font-semibold opacity-100">
                              {activeProfileData?.peg_offset ?? 0} mm
                            </span>
                          </div>
                          <div>
                            Wall Offset:{" "}
                            <span className="font-semibold opacity-100">
                              {activeProfileData?.wall_offset ?? 0} mm
                            </span>
                          </div>
                          <div>
                            Lip Clearance:{" "}
                            <span className="font-semibold opacity-100">
                              {activeProfileData?.lip_clearance ?? 0.2} mm
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Step 1: Download Calibration Coupon */}
                    <div className={`${glassCard} space-y-2.5 p-4`}>
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h4 className="font-sans text-xs font-semibold">
                            Step 1: Calibration Test Coupon
                          </h4>
                          <p className="mt-1 font-sans text-[11px] opacity-65">
                            Prints all 6 features on one coupon: stepped holes,
                            test pegs, wall thicknesses, and slip-fit joint.
                          </p>
                        </div>
                        <motion.div
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.96 }}
                        >
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              void handleDownloadCoupon();
                            }}
                            disabled={isDownloadingCoupon}
                            className={`h-8 shrink-0 gap-1.5 rounded-xl px-3 font-sans text-xs font-semibold ${secondaryBtn}`}
                          >
                            {isDownloadingCoupon ? (
                              <Loader2 className="size-3.5 animate-spin text-[#00A2FF]" />
                            ) : (
                              <Download className="size-3.5 text-[#00A2FF]" />
                            )}
                            <span>Download Coupon STL</span>
                          </Button>
                        </motion.div>
                      </div>
                    </div>

                    {/* Step 2: Caliper Measurement Input Form */}
                    <div className={`${glassCard} space-y-4 p-4`}>
                      <h4 className="font-sans text-xs font-semibold">
                        Step 2: Enter Caliper Measurements
                      </h4>

                      <div>
                        <label className="mb-1.5 block text-[11px] opacity-65">
                          New Profile Name:
                        </label>
                        <Input
                          type="text"
                          value={newProfileName}
                          onChange={(e) => setNewProfileName(e.target.value)}
                          className={`h-8 w-full px-3 ${glassInput}`}
                          placeholder="e.g. Ender3_PLA_04"
                        />
                      </div>

                      {/* 1. Holes */}
                      <div>
                        <span className="mb-1.5 block text-[11px] font-semibold opacity-80">
                          1. Measured Hole Diameters (Nominal: 2, 3, 4, 5, 6, 8
                          mm):
                        </span>
                        <div className="grid grid-cols-6 gap-2">
                          {[2, 3, 4, 5, 6, 8].map((nom, i) => (
                            <div key={nom} className="text-center">
                              <span className="mb-0.5 block text-[10px] opacity-55">
                                Ø{nom}
                              </span>
                              <Input
                                type="number"
                                step="0.05"
                                value={holeValues[i]}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || nom;
                                  const next = [...holeValues];
                                  next[i] = val;
                                  setHoleValues(next);
                                }}
                                className={`h-7 w-full px-1.5 text-center ${glassInput}`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 2. Pegs */}
                      <div>
                        <span className="mb-1.5 block text-[11px] font-semibold opacity-80">
                          2. Measured Peg Diameters (Nominal: 2, 3, 4, 5, 6, 8
                          mm):
                        </span>
                        <div className="grid grid-cols-6 gap-2">
                          {[2, 3, 4, 5, 6, 8].map((nom, i) => (
                            <div key={nom} className="text-center">
                              <span className="mb-0.5 block text-[10px] opacity-55">
                                Ø{nom}
                              </span>
                              <Input
                                type="number"
                                step="0.05"
                                value={pegValues[i]}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || nom;
                                  const next = [...pegValues];
                                  next[i] = val;
                                  setPegValues(next);
                                }}
                                className={`h-7 w-full px-1.5 text-center ${glassInput}`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 3. Walls */}
                      <div>
                        <span className="mb-1.5 block text-[11px] font-semibold opacity-80">
                          3. Measured Wall Thicknesses (Nominal: 0.8, 1.2, 1.6,
                          2.0, 2.4, 3.0 mm):
                        </span>
                        <div className="grid grid-cols-6 gap-2">
                          {[0.8, 1.2, 1.6, 2.0, 2.4, 3.0].map((nom, i) => (
                            <div key={nom} className="text-center">
                              <span className="mb-0.5 block text-[10px] opacity-55">
                                {nom}mm
                              </span>
                              <Input
                                type="number"
                                step="0.05"
                                value={wallValues[i]}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || nom;
                                  const next = [...wallValues];
                                  next[i] = val;
                                  setWallValues(next);
                                }}
                                className={`h-7 w-full px-1.5 text-center ${glassInput}`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 4. Clearance, Bed, and Nozzle */}
                      <div className="grid grid-cols-1 gap-2.5 border-t border-white/75 pt-3 sm:grid-cols-3 dark:border-white/10">
                        <div>
                          <label className="mb-1 block text-[11px] opacity-65">
                            Slip-fit Clearance (mm):
                          </label>
                          <Input
                            type="number"
                            step="0.02"
                            value={clearanceValue}
                            onChange={(e) =>
                              setClearanceValue(
                                parseFloat(e.target.value) || 0.2,
                              )
                            }
                            className={`h-7 w-full px-2.5 ${glassInput}`}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] opacity-65">
                            Printer Bed [X, Y, Z]:
                          </label>
                          <div className="flex gap-1">
                            <Input
                              type="number"
                              value={bedSize[0]}
                              onChange={(e) =>
                                setBedSize([
                                  parseFloat(e.target.value) || 220,
                                  bedSize[1],
                                  bedSize[2],
                                ])
                              }
                              className={`h-7 w-1/3 px-1 text-center ${glassInput}`}
                            />
                            <Input
                              type="number"
                              value={bedSize[1]}
                              onChange={(e) =>
                                setBedSize([
                                  bedSize[0],
                                  parseFloat(e.target.value) || 220,
                                  bedSize[2],
                                ])
                              }
                              className={`h-7 w-1/3 px-1 text-center ${glassInput}`}
                            />
                            <Input
                              type="number"
                              value={bedSize[2]}
                              onChange={(e) =>
                                setBedSize([
                                  bedSize[0],
                                  bedSize[1],
                                  parseFloat(e.target.value) || 250,
                                ])
                              }
                              className={`h-7 w-1/3 px-1 text-center ${glassInput}`}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] opacity-65">
                            Nozzle (mm):
                          </label>
                          <Input
                            type="number"
                            step="0.1"
                            value={nozzleSize}
                            onChange={(e) =>
                              setNozzleSize(parseFloat(e.target.value) || 0.4)
                            }
                            className={`h-7 w-full px-2.5 ${glassInput}`}
                          />
                        </div>
                      </div>

                      {/* Save Button */}
                      <motion.div
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        <Button
                          type="button"
                          onClick={() => {
                            void handleSaveCalibration();
                          }}
                          disabled={isSavingCalibration}
                          className={`h-10 w-full gap-1.5 rounded-full font-sans text-xs ${primaryBtn}`}
                        >
                          {isSavingCalibration ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Check className="size-3.5" />
                          )}
                          <span>Calculate Offsets & Save Profile</span>
                        </Button>
                      </motion.div>
                    </div>

                    {/* Status messages */}
                    <AnimatePresence>
                      {calibSuccessMsg && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="flex items-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 p-3.5 text-xs text-emerald-800 backdrop-blur-md dark:text-emerald-300"
                        >
                          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{calibSuccessMsg}</span>
                        </motion.div>
                      )}
                      {calibErrorMsg && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="flex items-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/12 p-3.5 text-xs text-rose-800 backdrop-blur-md dark:text-rose-300"
                        >
                          <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                          <span>{calibErrorMsg}</span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
