"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import AppSidebar from "@/components/layout/AppSidebar";
import ModelViewer from "@/components/viewer/ModelViewer";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  UploadCloud,
  FileImage,
  RefreshCw,
  Layers,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Download,
  Box,
  Ruler,
  Scissors,
  Wrench,
  Check,
  X,
} from "lucide-react";

interface ImageMetadata {
  file: File;
  name: string;
  size: number;
  width: number;
  height: number;
  previewUrl: string;
}

interface GenerationResult {
  jobId: string;
  glbUrl: string;
  generationTime: number;
  fileSize: number;
  vertexCount: number;
  faceCount: number;
  quality: string;
}

interface ScaledModelInfo {
  scaledModelId: string;
  glbUrl: string;
  dimensions: {
    length: number;
    width: number;
    height: number;
  };
  scaleFactor: number;
  axis: string;
  targetLengthMm: number;
  warning: string;
}

interface ScanStats {
  vertices: number;
  triangles: number;
  bounding_box: [number, number, number];
  watertight: boolean;
  loose_components: number;
}

interface ScanData {
  id: string;
  name: string;
  tag: string;
  glb_url: string;
  download_url: string;
  file_size: number;
  stats: ScanStats;
  units_suspected: string;
  suggested_scale_factor: number;
  unit_hint?: string | null;
  warning: string;
}

interface CleanedScanData {
  cleaned_id: string;
  glb_url: string;
  stl_url: string;
  obj_url: string;
  download_url: string;
  file_size: number;
  before_stats: ScanStats;
  after_stats: ScanStats;
  changes: string[];
  warning: string;
}

interface LocalHistoryRecord {
  id: string;
  name: string;
  source_type: "image" | "scan";
  source_image_preview?: string;
  glb_url: string;
  status: string;
  quality?: string;
  generation_time?: number;
  file_size: number;
  vertex_count: number;
  face_count: number;
  created_at: string;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/60 p-3.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.16)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const glassInput =
  "h-9 rounded-xl border-white/80 bg-white/75 px-3 font-mono text-xs text-[#0B132B] placeholder:text-[#0B132B]/40 focus-visible:border-[#00A2FF]/60 focus-visible:ring-2 focus-visible:ring-[#00A2FF]/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35";

const primaryBtn =
  "w-full rounded-full bg-[#0B132B] font-mono text-xs font-medium text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] transition-all hover:bg-[#162244] active:scale-[0.99] disabled:opacity-50 dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:shadow-[0_10px_24px_-8px_rgba(0,162,255,0.2)] dark:hover:bg-white";

const secondaryBtn =
  "rounded-xl border border-white/80 bg-white/75 font-mono text-xs text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

function appendHistoryRecord(record: LocalHistoryRecord) {
  try {
    const raw =
      window.localStorage.getItem("3dme_history") ||
      window.localStorage.getItem("meshforge_history") ||
      "[]";
    const parsed: unknown = JSON.parse(raw);
    const existing = Array.isArray(parsed)
      ? (parsed as LocalHistoryRecord[])
      : [];
    window.localStorage.setItem(
      "3dme_history",
      JSON.stringify([record, ...existing].slice(0, 50)),
    );
  } catch {
    // Ignore storage quota or serialization errors
  }
}

function triggerFileDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

interface ImageModelInfo {
  id: string;
  name: string;
  description?: string;
  available: boolean;
  reason?: string | null;
}

export default function DashboardPage() {
  const [dashboardMode, setDashboardMode] = useState<"image" | "scan">("image");

  // Image -> 3D State
  const [imageMeta, setImageMeta] = useState<ImageMetadata | null>(null);
  const [quality, setQuality] = useState<"Draft" | "Standard" | "High">(
    "Standard",
  );
  const [model, setModel] = useState<"triposr" | "sf3d">("triposr");
  const [imageModels, setImageModels] = useState<ImageModelInfo[] | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [generationResult, setGenerationResult] =
    useState<GenerationResult | null>(null);

  // Real size scaling state (Image mode)
  const [scaleAxis, setScaleAxis] = useState<"x" | "y" | "z">("x");
  const [targetLength, setTargetLength] = useState<string>("75.0");
  const [isScaling, setIsScaling] = useState(false);
  const [scaleError, setScaleError] = useState<string | null>(null);
  const [scaledResult, setScaledResult] = useState<ScaledModelInfo | null>(
    null,
  );
  const [activeModelView, setActiveModelView] = useState<"original" | "scaled">(
    "original",
  );

  // Scan Import & Cleanup State
  const [importedScan, setImportedScan] = useState<ScanData | null>(null);
  const [cleanedScan, setCleanedScan] = useState<CleanedScanData | null>(null);
  const [scanViewerMode, setScanViewerMode] = useState<
    "before" | "after" | "scaled"
  >("before");
  const [isUploadingScan, setIsUploadingScan] = useState(false);
  const [isCleaningScan, setIsCleaningScan] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isScanDragging, setIsScanDragging] = useState(false);

  // Scan cleanup options
  const [removeFloating, setRemoveFloating] = useState(true);
  const [floatingThreshold, setFloatingThreshold] = useState(5.0);
  const [fillHoles, setFillHoles] = useState(false);
  const [centerAndGround, setCenterAndGround] = useState(true);
  const [decimate, setDecimate] = useState(false);
  const [targetTriangles, setTargetTriangles] = useState<number>(5000);
  const [unitsConfirmed, setUnitsConfirmed] = useState(false);

  // Scan scale
  const [scanScaleAxis, setScanScaleAxis] = useState<"x" | "y" | "z">("x");
  const [scanTargetLength, setScanTargetLength] = useState<string>("50.0");
  const [isScalingScan, setIsScalingScan] = useState(false);
  const [scaledScanResult, setScaledScanResult] =
    useState<ScaledModelInfo | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scanFileInputRef = useRef<HTMLInputElement>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    previewUrlRef.current = imageMeta?.previewUrl ?? null;
  }, [imageMeta?.previewUrl]);

  // Ask the engine which image-to-3D models are available (SF3D needs setup).
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/engine/image-to-3d/models", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error("model list unavailable");
        return (await res.json()) as { models: ImageModelInfo[] };
      })
      .then((data) => setImageModels(data.models))
      .catch(() => {
        // Engine offline: TripoSR stays the only choice.
      });
    return () => controller.abort();
  }, []);

  const sf3d = imageModels?.find((m) => m.id === "sf3d");
  const sf3dAvailable = sf3d?.available === true;

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const handleFileSelection = (file: File) => {
    if (!file) return;

    const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (!allowedTypes.includes(file.type.toLowerCase())) {
      setErrorMessage(
        "Unsupported file type. Please upload a PNG, JPG, JPEG, or WEBP image.",
      );
      return;
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }

    setErrorMessage(null);
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImageMeta({
        file,
        name: file.name,
        size: file.size,
        width: img.naturalWidth,
        height: img.naturalHeight,
        previewUrl: objectUrl,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setErrorMessage(
        "Could not parse image file. Please choose another image.",
      );
    };
    img.src = objectUrl;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleScanSelection = async (file: File) => {
    if (!file) return;

    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    const validExts = [".glb", ".gltf", ".obj", ".stl"];
    if (!validExts.includes(ext)) {
      setScanError(
        `Unsupported file format '${ext}'. Allowed: .glb, .gltf, .obj, .stl`,
      );
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      setScanError(
        `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds 100 MB limit.`,
      );
      return;
    }

    setScanError(null);
    setIsUploadingScan(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/engine/models/import", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || "Failed to import 3D scan.");
      }

      const data = (await res.json()) as Omit<
        ScanData,
        "glb_url" | "download_url"
      > & {
        glb_url: string;
        download_url: string;
      };

      const scanData: ScanData = {
        ...data,
        glb_url: `/api/engine${data.glb_url}`,
        download_url: `/api/engine${data.download_url}`,
      };

      setImportedScan(scanData);
      setCleanedScan(null);
      setScaledScanResult(null);
      setScanViewerMode("before");
      setUnitsConfirmed(data.units_suspected === "millimeters");
      setTargetTriangles(Math.max(500, Math.floor(data.stats.triangles * 0.5)));

      appendHistoryRecord({
        id: scanData.id,
        name: scanData.name.replace(/\.[^/.]+$/, ""),
        source_type: "scan",
        glb_url: scanData.glb_url,
        status: "completed",
        file_size: scanData.file_size,
        vertex_count: scanData.stats.vertices,
        face_count: scanData.stats.triangles,
        created_at: new Date().toISOString(),
      });
    } catch (err: unknown) {
      setScanError(
        err instanceof Error ? err.message : "Failed to import 3D file.",
      );
    } finally {
      setIsUploadingScan(false);
    }
  };

  const handleScanDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsScanDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      void handleScanSelection(e.dataTransfer.files[0]);
    }
  };

  const handleApplyCleanup = async () => {
    if (!importedScan) return;

    setIsCleaningScan(true);
    setScanError(null);

    try {
      const res = await fetch(`/api/engine/models/${importedScan.id}/cleanup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          remove_floating: removeFloating,
          floating_threshold_pct: floatingThreshold,
          fill_holes: fillHoles,
          center_and_ground: centerAndGround,
          decimate,
          target_triangles: decimate ? targetTriangles : undefined,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || "Cleanup failed.");
      }

      const data = (await res.json()) as Omit<
        CleanedScanData,
        "glb_url" | "stl_url" | "obj_url" | "download_url"
      > & {
        glb_url: string;
        stl_url: string;
        obj_url: string;
        download_url: string;
      };

      setCleanedScan({
        ...data,
        glb_url: `/api/engine${data.glb_url}`,
        stl_url: `/api/engine${data.stl_url}`,
        obj_url: `/api/engine${data.obj_url}`,
        download_url: `/api/engine${data.download_url}`,
      });
      setScanViewerMode("after");
    } catch (err: unknown) {
      setScanError(
        err instanceof Error ? err.message : "Failed to clean scan mesh.",
      );
    } finally {
      setIsCleaningScan(false);
    }
  };

  const handleConfirmUnitsScale = async () => {
    if (!importedScan) return;

    setIsScalingScan(true);
    setScanError(null);

    try {
      const activeModelId = cleanedScan
        ? cleanedScan.cleaned_id
        : importedScan.id;
      const res = await fetch("/api/engine/models/scale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model_id: activeModelId,
          scale_factor: importedScan.suggested_scale_factor,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || "Failed to scale units.");
      }

      const data = (await res.json()) as {
        scaled_model_id: string;
        glb_url: string;
        dimensions: { length: number; width: number; height: number };
        scale_factor: number;
        axis: string;
        target_length_mm: number;
        warning: string;
      };

      setScaledScanResult({
        scaledModelId: data.scaled_model_id,
        glbUrl: `/api/engine${data.glb_url}`,
        dimensions: data.dimensions,
        scaleFactor: data.scale_factor,
        axis: data.axis,
        targetLengthMm: data.target_length_mm,
        warning: data.warning,
      });
      setScanViewerMode("scaled");
      setUnitsConfirmed(true);
    } catch (err: unknown) {
      setScanError(
        err instanceof Error ? err.message : "Failed to scale units.",
      );
    } finally {
      setIsScalingScan(false);
    }
  };

  const handleScaleScanByAxis = async () => {
    if (!importedScan) return;
    const len = parseFloat(scanTargetLength);
    if (Number.isNaN(len) || len <= 0) {
      setScanError("Please enter a target length greater than 0 mm.");
      return;
    }

    setIsScalingScan(true);
    setScanError(null);

    try {
      const activeModelId = cleanedScan
        ? cleanedScan.cleaned_id
        : importedScan.id;
      const res = await fetch("/api/engine/models/scale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model_id: activeModelId,
          axis: scanScaleAxis,
          target_length_mm: len,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || "Failed to scale model.");
      }

      const data = (await res.json()) as {
        scaled_model_id: string;
        glb_url: string;
        dimensions: { length: number; width: number; height: number };
        scale_factor: number;
        axis: string;
        target_length_mm: number;
        warning: string;
      };

      setScaledScanResult({
        scaledModelId: data.scaled_model_id,
        glbUrl: `/api/engine${data.glb_url}`,
        dimensions: data.dimensions,
        scaleFactor: data.scale_factor,
        axis: data.axis,
        targetLengthMm: data.target_length_mm,
        warning: data.warning,
      });
      setScanViewerMode("scaled");
    } catch (err: unknown) {
      setScanError(
        err instanceof Error
          ? err.message
          : "Failed to scale model to real size.",
      );
    } finally {
      setIsScalingScan(false);
    }
  };

  const startGeneration = async () => {
    if (!imageMeta) return;

    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }

    setIsGenerating(true);
    setIsCancelling(false);
    setActiveJobId(null);
    setProgress(5);
    setStatusMessage("Sending image to 3D engine...");
    setErrorMessage(null);
    setGenerationResult(null);
    setScaledResult(null);
    setActiveModelView("original");
    setScaleError(null);

    try {
      const formData = new FormData();
      formData.append("file", imageMeta.file);
      formData.append("quality", quality);
      formData.append("model", model);

      const response = await fetch("/api/engine/generate", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({}))) as {
          detail?: string;
        };
        throw new Error(errorData.detail || "Failed to start 3D generation.");
      }

      const jobData = (await response.json()) as { job_id: string };
      const jobId = jobData.job_id;
      setActiveJobId(jobId);

      pollIntervalRef.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/engine/jobs/${jobId}`);
          if (!res.ok) return;

          const job = (await res.json()) as {
            status: string;
            progress?: number;
            message?: string;
            glb_url?: string;
            generation_time?: number;
            file_size?: number;
            vertex_count?: number;
            face_count?: number;
            error?: string;
          };

          setProgress(job.progress || 10);
          setStatusMessage(job.message || "Generating 3D mesh...");

          if (job.status === "completed" && job.glb_url) {
            if (pollIntervalRef.current) {
              clearInterval(pollIntervalRef.current);
              pollIntervalRef.current = null;
            }
            const fullGlbUrl = `/api/engine${job.glb_url}`;

            const result: GenerationResult = {
              jobId,
              glbUrl: fullGlbUrl,
              generationTime: job.generation_time || 0,
              fileSize: job.file_size || 0,
              vertexCount: job.vertex_count || 0,
              faceCount: job.face_count || 0,
              quality,
            };

            setGenerationResult(result);
            setIsGenerating(false);
            setIsCancelling(false);
            setActiveJobId(null);

            await recordGenerationInSupabase(result, imageMeta);
          } else if (job.status === "failed" || job.status === "cancelled") {
            if (pollIntervalRef.current) {
              clearInterval(pollIntervalRef.current);
              pollIntervalRef.current = null;
            }
            setIsGenerating(false);
            setIsCancelling(false);
            setActiveJobId(null);
            setErrorMessage(
              job.status === "cancelled"
                ? "Generation cancelled."
                : job.error || "3D generation failed.",
            );
          }
        } catch (err) {
          console.error("Polling error:", err);
        }
      }, 1000);
    } catch (err: unknown) {
      setIsGenerating(false);
      setActiveJobId(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Failed to communicate with 3D engine.",
      );
    }
  };

  const cancelGeneration = async () => {
    if (!activeJobId || isCancelling) return;
    setIsCancelling(true);
    setStatusMessage("Cancelling...");
    try {
      const res = await fetch(`/api/engine/jobs/${activeJobId}/cancel`, {
        method: "POST",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          detail?: string;
        };
        throw new Error(body.detail || "Could not cancel the job.");
      }
      // The polling loop sees the "cancelled" status and resets the page.
    } catch (err) {
      setIsCancelling(false);
      setErrorMessage(
        err instanceof Error ? err.message : "Could not cancel the job.",
      );
    }
  };

  const recordGenerationInSupabase = async (
    result: GenerationResult,
    meta: ImageMetadata,
  ) => {
    try {
      const glbBlob = await fetch(result.glbUrl).then((r) => r.blob());

      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const modelPath = `models/${user.id}/${result.jobId}.glb`;

          const { error: storageError } = await supabase.storage
            .from("models")
            .upload(`${user.id}/${result.jobId}.glb`, glbBlob, {
              contentType: "model/gltf-binary",
              upsert: true,
            });

          if (storageError) {
            console.warn("Storage upload note:", storageError.message);
          }

          const { error: dbError } = await supabase.from("generations").insert({
            id: result.jobId,
            user_id: user.id,
            name: meta.name.replace(/\.[^/.]+$/, ""),
            source_type: "image",
            source_image_path: meta.name,
            model_path: modelPath,
            status: "completed",
            quality: result.quality,
            generation_time: result.generationTime,
            file_size: result.fileSize,
            vertex_count: result.vertexCount,
            face_count: result.faceCount,
          });

          if (dbError) {
            console.warn("DB insert note:", dbError.message);
          }
        }
      } catch (supaErr) {
        console.warn("Supabase record skipped:", supaErr);
      }

      appendHistoryRecord({
        id: result.jobId,
        name: meta.name.replace(/\.[^/.]+$/, ""),
        source_type: "image",
        source_image_preview: meta.previewUrl,
        glb_url: result.glbUrl,
        status: "completed",
        quality: result.quality,
        generation_time: result.generationTime,
        file_size: result.fileSize,
        vertex_count: result.vertexCount,
        face_count: result.faceCount,
        created_at: new Date().toISOString(),
      });
    } catch (err) {
      console.warn("Could not save to Supabase or localStorage:", err);
    }
  };

  const handleDownload = () => {
    if (!generationResult) return;
    triggerFileDownload(
      `/api/engine/download/${generationResult.jobId}`,
      `${imageMeta?.name.replace(/\.[^/.]+$/, "") || "model"}.glb`,
    );
  };

  const handleScaleModel = async () => {
    if (!generationResult) return;
    const len = parseFloat(targetLength);
    if (Number.isNaN(len) || len <= 0) {
      setScaleError("Please enter a target length greater than 0 mm.");
      return;
    }
    setIsScaling(true);
    setScaleError(null);
    try {
      const res = await fetch("/api/engine/models/scale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model_id: generationResult.jobId,
          axis: scaleAxis,
          target_length_mm: len,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || "Failed to scale model");
      }
      const data = (await res.json()) as {
        scaled_model_id: string;
        glb_url: string;
        dimensions: { length: number; width: number; height: number };
        scale_factor: number;
        axis: string;
        target_length_mm: number;
        warning: string;
      };
      setScaledResult({
        scaledModelId: data.scaled_model_id,
        glbUrl: `/api/engine${data.glb_url}`,
        dimensions: data.dimensions,
        scaleFactor: data.scale_factor,
        axis: data.axis,
        targetLengthMm: data.target_length_mm,
        warning: data.warning,
      });
      setActiveModelView("scaled");
    } catch (err: unknown) {
      setScaleError(
        err instanceof Error
          ? err.message
          : "Failed to scale model to real size.",
      );
    } finally {
      setIsScaling(false);
    }
  };

  const handleDownloadScaled = () => {
    if (!scaledResult) return;
    triggerFileDownload(
      scaledResult.glbUrl,
      `${imageMeta?.name.replace(/\.[^/.]+$/, "") || "model"}_scaled_${scaledResult.targetLengthMm}mm.glb`,
    );
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground">
      <AppSidebar />

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Workspace Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/75 bg-white/50 px-6 backdrop-blur-xl dark:border-white/10 dark:bg-[#0A1228]/55">
          <div className="flex items-center gap-4">
            <h1 className="font-mono text-sm font-semibold tracking-wide text-[#0B132B] dark:text-[#F1F7FF]">
              CREATE 3D
            </h1>
            <span className="text-[#0B132B]/30 dark:text-white/25">/</span>

            {/* Mode Switcher Pill */}
            <div className="inline-flex items-center gap-1 rounded-full border border-white/80 bg-[#DCEBF5]/75 p-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] dark:border-white/10 dark:bg-white/[0.06] dark:shadow-none">
              <button
                type="button"
                onClick={() => setDashboardMode("image")}
                className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1 font-mono text-xs transition-colors ${
                  dashboardMode === "image"
                    ? "font-semibold text-[#0B132B]"
                    : "text-[#0B132B]/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:text-white"
                }`}
              >
                {dashboardMode === "image" && (
                  <motion.span
                    layoutId="dashboard-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_rgba(0,40,90,0.12)] dark:bg-[#F1F7FF]"
                  />
                )}
                <FileImage className="relative z-10 size-3.5" />
                <span className="relative z-10">Image → 3D</span>
              </button>
              <button
                type="button"
                onClick={() => setDashboardMode("scan")}
                className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1 font-mono text-xs transition-colors ${
                  dashboardMode === "scan"
                    ? "font-semibold text-[#0B132B]"
                    : "text-[#0B132B]/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:text-white"
                }`}
              >
                {dashboardMode === "scan" && (
                  <motion.span
                    layoutId="dashboard-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_rgba(0,40,90,0.12)] dark:bg-[#F1F7FF]"
                  />
                )}
                <Layers className="relative z-10 size-3.5" />
                <span className="relative z-10">Import Scan</span>
              </button>
            </div>
          </div>
        </header>

        {/* Content Area: Split between controls & 3D Viewer */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Panel: Controls */}
          <div className="flex w-[430px] shrink-0 flex-col justify-between overflow-y-auto border-r border-white/75 bg-white/40 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-[#0A1228]/45">
            <AnimatePresence mode="wait" initial={false}>
              {dashboardMode === "image" ? (
                <motion.div
                  key="image-mode"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="space-y-5"
                >
                  {/* Upload Card */}
                  <div>
                    <Label className="mb-2 block font-mono text-[11px] font-semibold tracking-wider text-[#0B132B]/65 uppercase dark:text-[#F1F7FF]/65">
                      Input Image
                    </Label>

                    {!imageMeta ? (
                      <div
                        onDrop={handleDrop}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onClick={() => fileInputRef.current?.click()}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
                          isDragging
                            ? "border-[#00A2FF] bg-[#00A2FF]/10"
                            : "border-[#0B132B]/15 bg-white/55 hover:border-[#00A2FF]/50 hover:bg-white/75 dark:border-white/15 dark:bg-white/[0.04] dark:hover:border-[#00A2FF]/50 dark:hover:bg-white/[0.08]"
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleFileSelection(e.target.files[0]);
                            }
                          }}
                        />
                        <div className="mb-3 flex size-10 items-center justify-center rounded-full border border-[#00A2FF]/25 bg-[#00A2FF]/12 text-[#00A2FF]">
                          <UploadCloud className="size-5" />
                        </div>
                        <p className="mb-1 text-xs font-medium text-[#0B132B] dark:text-[#F1F7FF]">
                          Drag and drop your image here
                        </p>
                        <p className="mb-3 font-mono text-[11px] text-[#0B132B]/55 dark:text-[#F1F7FF]/55">
                          PNG, JPG, JPEG, or WEBP (up to 25MB)
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={secondaryBtn}
                        >
                          Browse files
                        </Button>
                      </div>
                    ) : (
                      <div className={`${glassCard} space-y-3`}>
                        <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-white/70 bg-[#DCEBF5]/50 dark:border-white/10 dark:bg-[#0B132B]/70">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imageMeta.previewUrl}
                            alt="Preview"
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>

                        <div className="space-y-1 font-mono text-xs">
                          <div className="flex justify-between">
                            <span className="text-[#0B132B]/50 dark:text-[#F1F7FF]/50">
                              File:
                            </span>
                            <span className="max-w-[220px] truncate font-medium text-[#0B132B] dark:text-[#F1F7FF]">
                              {imageMeta.name}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#0B132B]/50 dark:text-[#F1F7FF]/50">
                              Dimensions:
                            </span>
                            <span>
                              {imageMeta.width} × {imageMeta.height} px
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#0B132B]/50 dark:text-[#F1F7FF]/50">
                              Size:
                            </span>
                            <span>{(imageMeta.size / 1024).toFixed(1)} KB</span>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isGenerating}
                          onClick={() => fileInputRef.current?.click()}
                          className={`w-full gap-1.5 ${secondaryBtn}`}
                        >
                          <RefreshCw className="size-3.5" />
                          <span>Replace Image</span>
                        </Button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleFileSelection(e.target.files[0]);
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Generation Controls */}
                  <div className="space-y-2.5">
                    <Label className="block font-mono text-[11px] font-semibold tracking-wider text-[#0B132B]/65 uppercase dark:text-[#F1F7FF]/65">
                      3D Model
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          {
                            id: "triposr",
                            name: "TripoSR",
                            hint: "Fast, default",
                          },
                          { id: "sf3d", name: "SF3D", hint: "Textured" },
                        ] as const
                      ).map((m) => {
                        const unavailable = m.id === "sf3d" && !sf3dAvailable;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            disabled={isGenerating || unavailable}
                            aria-pressed={model === m.id}
                            title={
                              unavailable
                                ? `SF3D is not available${sf3d?.reason ? `: ${sf3d.reason}` : "."}`
                                : undefined
                            }
                            onClick={() => setModel(m.id)}
                            className={`rounded-xl border px-3 py-2 text-center font-mono text-xs transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                              model === m.id
                                ? "border-[#00A2FF]/60 bg-[#00A2FF]/12 font-semibold text-[#0077CC] shadow-xs dark:text-[#5CC8FF]"
                                : "border-white/75 bg-white/55 text-[#0B132B]/65 hover:bg-white/80 hover:text-[#0B132B] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F1F7FF]/65 dark:hover:bg-white/[0.08] dark:hover:text-[#F1F7FF]"
                            }`}
                          >
                            <div>{m.name}</div>
                            <div className="text-[10px] opacity-65">
                              {unavailable ? "unavailable" : m.hint}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {model === "sf3d" && (
                      <p className="font-mono text-[11px] text-[#0B132B]/55 dark:text-[#F1F7FF]/55">
                        SF3D builds a textured mesh and ignores the mesh quality
                        setting below.
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <Label className="block font-mono text-[11px] font-semibold tracking-wider text-[#0B132B]/65 uppercase dark:text-[#F1F7FF]/65">
                      Mesh Quality
                    </Label>
                    <div className="grid grid-cols-3 gap-2">
                      {(["Draft", "Standard", "High"] as const).map((q) => (
                        <button
                          key={q}
                          type="button"
                          disabled={isGenerating || model === "sf3d"}
                          onClick={() => setQuality(q)}
                          className={`rounded-xl border px-3 py-2 text-center font-mono text-xs transition-all ${
                            quality === q
                              ? "border-[#00A2FF]/60 bg-[#00A2FF]/12 font-semibold text-[#0077CC] shadow-xs dark:text-[#5CC8FF]"
                              : "border-white/75 bg-white/55 text-[#0B132B]/65 hover:bg-white/80 hover:text-[#0B132B] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F1F7FF]/65 dark:hover:bg-white/[0.08] dark:hover:text-[#F1F7FF]"
                          }`}
                        >
                          <div>{q}</div>
                          <div className="text-[10px] opacity-65">
                            {q === "Draft"
                              ? "160 res"
                              : q === "Standard"
                                ? "256 res"
                                : "320 res"}
                          </div>
                        </button>
                      ))}
                    </div>
                    <p className="font-mono text-[11px] text-[#0B132B]/55 dark:text-[#F1F7FF]/55">
                      Standard (256 resolution) produces balanced geometric
                      detail.
                    </p>
                  </div>

                  {/* Error Display */}
                  {errorMessage && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 p-3 font-mono text-xs text-red-700 dark:text-red-300">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Progress Display */}
                  {isGenerating && (
                    <div className={`${glassCard} space-y-2`}>
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="flex items-center gap-1.5 text-[#0B132B]/80 dark:text-[#F1F7FF]/80">
                          <Loader2 className="size-3.5 animate-spin text-[#00A2FF]" />
                          <span>{statusMessage}</span>
                        </span>
                        <span className="font-semibold text-[#00A2FF]">
                          {progress}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B132B]/10 dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-[#00A2FF] transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Scale to Real Size Tool */}
                  {generationResult && (
                    <div className={`${glassCard} space-y-3`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                          <Ruler className="size-3.5" />
                          <span>Scale to Real Size</span>
                        </div>
                        {scaledResult && (
                          <span className="rounded-full border border-[#00A2FF]/30 bg-[#00A2FF]/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                            {scaledResult.scaleFactor}x
                          </span>
                        )}
                      </div>

                      <p className="font-mono text-[11px] text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                        Pick an axis and specify measured real-world
                        millimeters:
                      </p>

                      <div className="space-y-1.5">
                        <Label className="font-mono text-[10px] text-[#0B132B]/55 uppercase dark:text-[#F1F7FF]/55">
                          Target Axis
                        </Label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(["x", "y", "z"] as const).map((ax) => (
                            <button
                              key={ax}
                              type="button"
                              onClick={() => setScaleAxis(ax)}
                              className={`rounded-xl border py-1.5 font-mono text-xs transition-all ${
                                scaleAxis === ax
                                  ? "border-[#00A2FF]/60 bg-[#00A2FF]/12 font-semibold text-[#0077CC] dark:text-[#5CC8FF]"
                                  : "border-white/75 bg-white/60 text-[#0B132B]/65 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F1F7FF]/65 dark:hover:bg-white/[0.08]"
                              }`}
                            >
                              {ax.toUpperCase()} Axis
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="font-mono text-[10px] text-[#0B132B]/55 uppercase dark:text-[#F1F7FF]/55">
                          Measured Length (mm)
                        </Label>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            step="0.5"
                            min="1"
                            max="1000"
                            value={targetLength}
                            onChange={(e) => setTargetLength(e.target.value)}
                            placeholder="75.0"
                            className={`flex-1 ${glassInput}`}
                          />
                          <span className="font-mono text-xs text-[#0B132B]/50 dark:text-[#F1F7FF]/50">
                            mm
                          </span>
                        </div>
                      </div>

                      {scaleError && (
                        <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-2 font-mono text-[11px] text-red-700 dark:text-red-300">
                          {scaleError}
                        </div>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        disabled={isScaling || !targetLength}
                        onClick={() => {
                          void handleScaleModel();
                        }}
                        className="h-9 w-full gap-2 rounded-xl border-[#00A2FF]/40 bg-[#00A2FF]/10 font-mono text-xs font-medium text-[#0077CC] hover:bg-[#00A2FF]/20 dark:text-[#5CC8FF]"
                      >
                        {isScaling ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin" />
                            <span>Scaling Geometry...</span>
                          </>
                        ) : (
                          <>
                            <Ruler className="size-3.5" />
                            <span>Apply Real Size</span>
                          </>
                        )}
                      </Button>

                      {scaledResult && (
                        <div className="space-y-2.5 pt-2">
                          <Separator className="bg-[#0B132B]/10 dark:bg-white/10" />
                          <div className="space-y-0.5 font-mono text-[11px]">
                            <div className="text-[10px] text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                              New Dimensions:
                            </div>
                            <div className="font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                              {scaledResult.dimensions.length} ×{" "}
                              {scaledResult.dimensions.width} ×{" "}
                              {scaledResult.dimensions.height} mm
                            </div>
                          </div>

                          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 font-mono text-[11px] leading-tight text-amber-800 dark:text-amber-300">
                            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                            <span>{scaledResult.warning}</span>
                          </div>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleDownloadScaled}
                            className={`w-full gap-1.5 ${secondaryBtn}`}
                          >
                            <Download className="size-3.5 text-[#00A2FF]" />
                            <span>Download Scaled GLB</span>
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="scan-mode"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="space-y-5"
                >
                  <div>
                    <Label className="mb-2 block font-mono text-[11px] font-semibold tracking-wider text-[#0B132B]/65 uppercase dark:text-[#F1F7FF]/65">
                      3D Scan File (.glb, .gltf, .obj, .stl)
                    </Label>

                    {!importedScan ? (
                      <div
                        onDrop={handleScanDrop}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsScanDragging(true);
                        }}
                        onDragLeave={() => setIsScanDragging(false)}
                        onClick={() => scanFileInputRef.current?.click()}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
                          isScanDragging
                            ? "border-[#00A2FF] bg-[#00A2FF]/10"
                            : "border-[#0B132B]/15 bg-white/55 hover:border-[#00A2FF]/50 hover:bg-white/75 dark:border-white/15 dark:bg-white/[0.04] dark:hover:border-[#00A2FF]/50 dark:hover:bg-white/[0.08]"
                        }`}
                      >
                        <input
                          ref={scanFileInputRef}
                          type="file"
                          accept=".glb,.gltf,.obj,.stl"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              void handleScanSelection(e.target.files[0]);
                            }
                          }}
                        />
                        <div className="mb-3 flex size-10 items-center justify-center rounded-full border border-[#00A2FF]/25 bg-[#00A2FF]/12 text-[#00A2FF]">
                          {isUploadingScan ? (
                            <Loader2 className="size-5 animate-spin" />
                          ) : (
                            <UploadCloud className="size-5" />
                          )}
                        </div>
                        <p className="mb-1 text-xs font-medium text-[#0B132B] dark:text-[#F1F7FF]">
                          {isUploadingScan
                            ? "Importing & parsing scan..."
                            : "Drag and drop your 3D scan here"}
                        </p>
                        <p className="mb-3 font-mono text-[11px] text-[#0B132B]/55 dark:text-[#F1F7FF]/55">
                          GLB, GLTF, OBJ, or STL (up to 100MB)
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isUploadingScan}
                          className={secondaryBtn}
                        >
                          Browse scan files
                        </Button>
                      </div>
                    ) : (
                      <div className={`${glassCard} space-y-3`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 overflow-hidden">
                            <Box className="size-4 shrink-0 text-[#00A2FF]" />
                            <span className="truncate font-mono text-xs font-medium text-[#0B132B] dark:text-[#F1F7FF]">
                              {importedScan.name}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] text-[#0B132B]/55 dark:text-[#F1F7FF]/55">
                            {(importedScan.file_size / (1024 * 1024)).toFixed(
                              1,
                            )}{" "}
                            MB
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/70 bg-white/55 p-2.5 font-mono text-xs dark:border-white/10 dark:bg-[#0B132B]/50">
                          <div>
                            <div className="text-[10px] text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                              Vertices
                            </div>
                            <div className="font-semibold">
                              {importedScan.stats.vertices.toLocaleString()}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                              Triangles
                            </div>
                            <div className="font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                              {importedScan.stats.triangles.toLocaleString()}
                            </div>
                          </div>
                          <div className="col-span-2">
                            <div className="text-[10px] text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                              Bounding Box (X × Y × Z)
                            </div>
                            <div className="text-[11px]">
                              {importedScan.stats.bounding_box[0]} ×{" "}
                              {importedScan.stats.bounding_box[1]} ×{" "}
                              {importedScan.stats.bounding_box[2]} mm
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                              Watertight
                            </div>
                            <div className="mt-0.5">
                              {importedScan.stats.watertight ? (
                                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                                  Sealed
                                </span>
                              ) : (
                                <span className="rounded-full border border-amber-500/30 bg-amber-500/12 px-2 py-0.5 text-[10px] text-amber-800 dark:text-amber-300">
                                  Open Mesh
                                </span>
                              )}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                              Components
                            </div>
                            <div className="font-semibold">
                              {importedScan.stats.loose_components}{" "}
                              {importedScan.stats.loose_components === 1
                                ? "piece"
                                : "pieces"}
                            </div>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => scanFileInputRef.current?.click()}
                          className={`w-full gap-1.5 ${secondaryBtn}`}
                        >
                          <RefreshCw className="size-3.5" />
                          <span>Upload Different Scan</span>
                        </Button>
                        <input
                          ref={scanFileInputRef}
                          type="file"
                          accept=".glb,.gltf,.obj,.stl"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              void handleScanSelection(e.target.files[0]);
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {scanError && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 p-3 font-mono text-xs text-red-700 dark:text-red-300">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" />
                      <span>{scanError}</span>
                    </div>
                  )}

                  {importedScan &&
                    importedScan.units_suspected !== "millimeters" &&
                    !unitsConfirmed && (
                      <div className="space-y-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 font-mono text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                          <Ruler className="size-4" />
                          <span>
                            {importedScan.units_suspected === "meters"
                              ? "Suspected Meters — Scale to mm?"
                              : "Suspected Micrometers — Scale to mm?"}
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-amber-900/80 dark:text-amber-200/80">
                          {importedScan.unit_hint ||
                            `Real scans often lack unit metadata. Model extent is ${importedScan.stats.bounding_box[0]} mm.`}
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isScalingScan}
                          onClick={() => {
                            void handleConfirmUnitsScale();
                          }}
                          className="w-full gap-1.5 rounded-full bg-amber-500 font-mono text-xs font-semibold text-[#0B132B] hover:bg-amber-400"
                        >
                          {isScalingScan ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Check className="size-3.5" />
                          )}
                          <span>
                            Convert Units to Millimeters (
                            {importedScan.suggested_scale_factor}x)
                          </span>
                        </Button>
                      </div>
                    )}

                  {importedScan && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 font-mono text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                      <span>
                        Scans are surface models. Use CAD mode for parts with
                        exact holes and mating surfaces.
                      </span>
                    </div>
                  )}

                  {/* Cleanup Tools Panel */}
                  {importedScan && (
                    <div className={`${glassCard} space-y-3.5`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-mono text-xs font-semibold tracking-wide text-[#0077CC] uppercase dark:text-[#5CC8FF]">
                          <Wrench className="size-3.5" />
                          <span>Mesh Cleanup Tools</span>
                        </div>
                        <span className="rounded-full border border-[#0B132B]/10 bg-white/70 px-2 py-0.5 font-mono text-[10px] text-[#0B132B]/60 dark:border-white/10 dark:bg-white/[0.06] dark:text-[#F1F7FF]/60">
                          Safe Copy
                        </span>
                      </div>

                      <Separator className="bg-[#0B132B]/10 dark:bg-white/10" />

                      {/* 1. Remove Small Floating Components */}
                      <div className="space-y-1.5">
                        <label className="flex cursor-pointer items-center justify-between">
                          <span className="flex items-center gap-2 font-mono text-xs">
                            <input
                              type="checkbox"
                              checked={removeFloating}
                              onChange={(e) =>
                                setRemoveFloating(e.target.checked)
                              }
                              className="accent-[#00A2FF]"
                            />
                            <span>Remove Floating Fragments</span>
                          </span>
                          <span className="font-mono text-[10px] text-[#0B132B]/55 dark:text-[#F1F7FF]/55">
                            {floatingThreshold}% threshold
                          </span>
                        </label>
                        {removeFloating && (
                          <div className="space-y-1 pl-5">
                            <input
                              type="range"
                              min="0.5"
                              max="25"
                              step="0.5"
                              value={floatingThreshold}
                              onChange={(e) =>
                                setFloatingThreshold(parseFloat(e.target.value))
                              }
                              className="h-1 w-full cursor-pointer accent-[#00A2FF]"
                            />
                            <p className="font-mono text-[10px] text-[#0B132B]/50 dark:text-[#F1F7FF]/50">
                              Discards disconnected components with{" "}
                              {floatingThreshold}% of primary mesh faces.
                            </p>
                          </div>
                        )}
                      </div>

                      <Separator className="bg-[#0B132B]/10 dark:bg-white/10" />

                      {/* 2. Fill Holes */}
                      <label className="flex cursor-pointer items-center justify-between">
                        <span className="flex items-center gap-2 font-mono text-xs">
                          <input
                            type="checkbox"
                            checked={fillHoles}
                            onChange={(e) => setFillHoles(e.target.checked)}
                            className="accent-[#00A2FF]"
                          />
                          <span>Fill Small Holes</span>
                        </span>
                        <span className="font-mono text-[10px] text-[#0B132B]/50 dark:text-[#F1F7FF]/50">
                          Auto-cap
                        </span>
                      </label>

                      <Separator className="bg-[#0B132B]/10 dark:bg-white/10" />

                      {/* 3. Center and Ground */}
                      <label className="flex cursor-pointer items-center justify-between">
                        <span className="flex items-center gap-2 font-mono text-xs">
                          <input
                            type="checkbox"
                            checked={centerAndGround}
                            onChange={(e) =>
                              setCenterAndGround(e.target.checked)
                            }
                            className="accent-[#00A2FF]"
                          />
                          <span>Center & Ground (Z=0)</span>
                        </span>
                        <span className="font-mono text-[10px] text-[#0B132B]/50 dark:text-[#F1F7FF]/50">
                          Print bed
                        </span>
                      </label>

                      <Separator className="bg-[#0B132B]/10 dark:bg-white/10" />

                      {/* 4. Decimate Mesh */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="flex cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              checked={decimate}
                              onChange={(e) => setDecimate(e.target.checked)}
                              className="accent-[#00A2FF]"
                            />
                            <span className="font-mono text-xs">
                              Decimate Triangles
                            </span>
                          </label>
                          <span className="rounded-full border border-[#00A2FF]/30 bg-[#00A2FF]/10 px-2 py-0.5 font-mono text-[10px] text-[#0077CC] dark:text-[#5CC8FF]">
                            fast_simplification
                          </span>
                        </div>

                        {decimate && (
                          <div className="space-y-2 pl-5">
                            <div className="flex items-center justify-between font-mono text-xs">
                              <span className="text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                                Target Triangles:
                              </span>
                              <Input
                                type="number"
                                min="100"
                                max={importedScan.stats.triangles}
                                step="500"
                                value={targetTriangles}
                                onChange={(e) =>
                                  setTargetTriangles(
                                    Math.max(
                                      100,
                                      parseInt(e.target.value, 10) || 100,
                                    ),
                                  )
                                }
                                className={`h-8 w-28 text-right ${glassInput}`}
                              />
                            </div>
                            <input
                              type="range"
                              min="200"
                              max={importedScan.stats.triangles}
                              step="200"
                              value={targetTriangles}
                              onChange={(e) =>
                                setTargetTriangles(parseInt(e.target.value, 10))
                              }
                              className="h-1 w-full cursor-pointer accent-[#00A2FF]"
                            />
                            <div className="flex justify-between font-mono text-[11px] font-medium text-[#0077CC] dark:text-[#5CC8FF]">
                              <span>
                                Target: {targetTriangles.toLocaleString()} tris
                              </span>
                              <span>
                                {Math.max(
                                  0,
                                  Math.round(
                                    (1 -
                                      targetTriangles /
                                        importedScan.stats.triangles) *
                                      100,
                                  ),
                                )}
                                % reduction
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <Button
                        type="button"
                        disabled={isCleaningScan}
                        onClick={() => {
                          void handleApplyCleanup();
                        }}
                        className={`h-10 gap-2 ${primaryBtn}`}
                      >
                        {isCleaningScan ? (
                          <>
                            <Loader2 className="size-4 animate-spin" />
                            <span>Cleaning Mesh...</span>
                          </>
                        ) : (
                          <>
                            <Scissors className="size-4" />
                            <span>Apply Cleanup</span>
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                  {/* Cleaned Result Summary & Export */}
                  {cleanedScan && (
                    <div className="space-y-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 backdrop-blur-md">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="size-3.5" />
                          <span>Mesh Cleaned Successfully</span>
                        </span>
                        <span className="font-mono text-[10px] text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                          {(cleanedScan.file_size / (1024 * 1024)).toFixed(1)}{" "}
                          MB
                        </span>
                      </div>

                      <div className="space-y-1 rounded-xl border border-white/70 bg-white/60 p-2.5 font-mono text-xs dark:border-white/10 dark:bg-[#0B132B]/50">
                        <div className="flex justify-between text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                          <span>Original Triangles:</span>
                          <span>
                            {cleanedScan.before_stats.triangles.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between font-semibold text-emerald-700 dark:text-emerald-300">
                          <span>Cleaned Triangles:</span>
                          <span>
                            {cleanedScan.after_stats.triangles.toLocaleString()}
                          </span>
                        </div>
                        {cleanedScan.changes.length > 0 && (
                          <div className="mt-1 space-y-0.5 border-t border-[#0B132B]/10 pt-1.5 dark:border-white/10">
                            {cleanedScan.changes.map((ch, idx) => (
                              <div
                                key={idx}
                                className="flex items-center gap-1 text-[10px] text-[#0B132B]/70 dark:text-[#F1F7FF]/70"
                              >
                                <span className="font-bold text-emerald-500">
                                  •
                                </span>
                                <span>{ch}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="font-mono text-[10px] text-[#0B132B]/55 uppercase dark:text-[#F1F7FF]/55">
                          Export Cleaned Mesh
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              triggerFileDownload(
                                cleanedScan.glb_url,
                                `${importedScan?.name || "scan"}_cleaned.glb`,
                              )
                            }
                            className="gap-1 rounded-xl border-[#00A2FF]/40 bg-[#00A2FF]/12 font-mono text-xs text-[#0077CC] hover:bg-[#00A2FF]/20 dark:text-[#5CC8FF]"
                          >
                            <Download className="size-3" />
                            <span>GLB</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              triggerFileDownload(
                                cleanedScan.stl_url,
                                `${importedScan?.name || "scan"}_cleaned.stl`,
                              )
                            }
                            className={`gap-1 ${secondaryBtn}`}
                          >
                            <Download className="size-3" />
                            <span>STL</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              triggerFileDownload(
                                cleanedScan.obj_url,
                                `${importedScan?.name || "scan"}_cleaned.obj`,
                              )
                            }
                            className={`gap-1 ${secondaryBtn}`}
                          >
                            <Download className="size-3" />
                            <span>OBJ</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Scale to Real Size Tool (for Scan) */}
                  {importedScan && (
                    <div className={`${glassCard} space-y-3`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                          <Ruler className="size-3.5" />
                          <span>Scale to Real Size</span>
                        </div>
                        {scaledScanResult && (
                          <span className="rounded-full border border-[#00A2FF]/30 bg-[#00A2FF]/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                            {scaledScanResult.scaleFactor}x
                          </span>
                        )}
                      </div>

                      <p className="font-mono text-[11px] text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                        Pick axis and enter caliper-measured length in
                        millimeters:
                      </p>

                      <div className="grid grid-cols-3 gap-1.5">
                        {(["x", "y", "z"] as const).map((ax) => (
                          <button
                            key={ax}
                            type="button"
                            onClick={() => setScanScaleAxis(ax)}
                            className={`rounded-xl border py-1.5 font-mono text-xs transition-all ${
                              scanScaleAxis === ax
                                ? "border-[#00A2FF]/60 bg-[#00A2FF]/12 font-semibold text-[#0077CC] dark:text-[#5CC8FF]"
                                : "border-white/75 bg-white/60 text-[#0B132B]/65 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-[#F1F7FF]/65 dark:hover:bg-white/[0.08]"
                            }`}
                          >
                            {ax.toUpperCase()} Axis
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          step="0.5"
                          min="1"
                          max="2000"
                          value={scanTargetLength}
                          onChange={(e) => setScanTargetLength(e.target.value)}
                          placeholder="50.0"
                          className={`flex-1 ${glassInput}`}
                        />
                        <span className="font-mono text-xs text-[#0B132B]/50 dark:text-[#F1F7FF]/50">
                          mm
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isScalingScan || !scanTargetLength}
                          onClick={() => {
                            void handleScaleScanByAxis();
                          }}
                          className="h-9 gap-1.5 rounded-xl border-[#00A2FF]/40 bg-[#00A2FF]/10 px-3 font-mono text-xs font-medium text-[#0077CC] hover:bg-[#00A2FF]/20 dark:text-[#5CC8FF]"
                        >
                          {isScalingScan ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Ruler className="size-3.5" />
                          )}
                          <span>Scale</span>
                        </Button>
                      </div>

                      {scaledScanResult && (
                        <div className="space-y-0.5 rounded-xl border border-white/70 bg-white/60 p-2.5 font-mono text-[11px] dark:border-white/10 dark:bg-[#0B132B]/50">
                          <div className="text-[#0B132B]/55 dark:text-[#F1F7FF]/55">
                            Scaled Dimensions:
                          </div>
                          <div className="font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                            {scaledScanResult.dimensions.length} ×{" "}
                            {scaledScanResult.dimensions.width} ×{" "}
                            {scaledScanResult.dimensions.height} mm
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Bottom Actions for Image Mode */}
            {dashboardMode === "image" && (
              <div className="mt-5 pt-4">
                <Separator className="mb-4 bg-[#0B132B]/10 dark:bg-white/10" />
                <Button
                  type="button"
                  disabled={!imageMeta || isGenerating}
                  onClick={() => {
                    void startGeneration();
                  }}
                  className={`h-11 gap-2 ${primaryBtn}`}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Synthesizing...</span>
                    </>
                  ) : (
                    <>
                      <Box className="size-4" />
                      <span>Generate 3D Model</span>
                    </>
                  )}
                </Button>
                {isGenerating && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!activeJobId || isCancelling}
                    onClick={() => {
                      void cancelGeneration();
                    }}
                    className={`mt-2 h-10 w-full gap-2 ${secondaryBtn}`}
                  >
                    <X className="size-4" />
                    <span>{isCancelling ? "Cancelling..." : "Cancel"}</span>
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Right Panel: 3D Viewport Workspace */}
          <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-background">
            {dashboardMode === "image" ? (
              generationResult ? (
                <div className="relative flex h-full w-full flex-col">
                  {scaledResult && (
                    <div className="absolute top-12 left-4 z-20 flex items-center gap-1 rounded-full border border-white/80 bg-white/75 p-1 font-mono text-xs shadow-md backdrop-blur-md dark:border-white/15 dark:bg-[#0A1228]/80">
                      <button
                        type="button"
                        onClick={() => setActiveModelView("original")}
                        className={`rounded-full px-3 py-1 transition-all ${
                          activeModelView === "original"
                            ? "bg-[#0B132B] font-medium text-[#F1F7FF] dark:bg-[#F1F7FF] dark:text-[#0B132B]"
                            : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
                        }`}
                      >
                        Original
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveModelView("scaled")}
                        className={`rounded-full px-3 py-1 transition-all ${
                          activeModelView === "scaled"
                            ? "bg-[#00A2FF] font-semibold text-white"
                            : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
                        }`}
                      >
                        Scaled ({scaledResult.targetLengthMm}mm)
                      </button>
                    </div>
                  )}
                  <ModelViewer
                    glbUrl={
                      activeModelView === "scaled" && scaledResult
                        ? scaledResult.glbUrl
                        : generationResult.glbUrl
                    }
                    modelName={
                      activeModelView === "scaled" && scaledResult
                        ? `${imageMeta?.name.replace(/\.[^/.]+$/, "")}_scaled.glb`
                        : `${imageMeta?.name.replace(/\.[^/.]+$/, "")}.glb`
                    }
                    generationTime={generationResult.generationTime}
                    fileSize={generationResult.fileSize}
                    vertexCount={generationResult.vertexCount}
                    faceCount={generationResult.faceCount}
                    onDownload={
                      activeModelView === "scaled"
                        ? handleDownloadScaled
                        : handleDownload
                    }
                  />
                </div>
              ) : isGenerating ? (
                <div className="flex flex-1 flex-col items-center justify-center space-y-4 p-8 text-center">
                  <div className="flex size-16 items-center justify-center rounded-2xl border border-white/85 bg-white/60 shadow-lg backdrop-blur-xl dark:border-white/15 dark:bg-[#0A1228]/60">
                    <Loader2 className="size-8 animate-spin text-[#00A2FF]" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-mono text-sm font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                      Synthesizing 3D Geometry
                    </h3>
                    <p className="max-w-sm font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                      {statusMessage ||
                        "Reconstructing 3D geometry from image..."}
                    </p>
                  </div>
                  <div className="rounded-full border border-white/80 bg-white/65 px-3.5 py-1.5 font-mono text-[11px] font-medium text-[#0B132B]/75 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF]/75">
                    Progress: {progress}%
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 select-none flex-col items-center justify-center space-y-4 p-8 text-center">
                  <div className="flex size-16 items-center justify-center rounded-2xl border border-white/85 bg-white/60 text-[#0B132B]/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_16px_40px_-16px_rgba(0,40,90,0.22)] backdrop-blur-xl dark:border-white/15 dark:bg-[#0A1228]/60 dark:text-white/40">
                    <Box className="size-8" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-mono text-sm font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                      3D Viewport Ready
                    </h3>
                    <p className="max-w-sm font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                      Upload an image and click{" "}
                      <span className="font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                        Generate 3D Model
                      </span>{" "}
                      to create and inspect an interactive 3D model.
                    </p>
                  </div>
                </div>
              )
            ) : importedScan ? (
              <div className="relative flex h-full w-full flex-col">
                <div className="absolute top-12 left-4 z-20 flex items-center gap-1 rounded-full border border-white/80 bg-white/75 p-1 font-mono text-xs shadow-md backdrop-blur-md dark:border-white/15 dark:bg-[#0A1228]/80">
                  <button
                    type="button"
                    onClick={() => setScanViewerMode("before")}
                    className={`rounded-full px-3 py-1 transition-all ${
                      scanViewerMode === "before"
                        ? "bg-[#0B132B] font-medium text-[#F1F7FF] dark:bg-[#F1F7FF] dark:text-[#0B132B]"
                        : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
                    }`}
                  >
                    Original ({importedScan.stats.triangles.toLocaleString()}{" "}
                    tris)
                  </button>
                  <button
                    type="button"
                    disabled={!cleanedScan}
                    onClick={() => setScanViewerMode("after")}
                    className={`rounded-full px-3 py-1 transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                      scanViewerMode === "after"
                        ? "bg-[#00A2FF] font-semibold text-white"
                        : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
                    }`}
                  >
                    Cleaned (
                    {cleanedScan
                      ? `${cleanedScan.after_stats.triangles.toLocaleString()} tris`
                      : "Not cleaned"}
                    )
                  </button>
                  {scaledScanResult && (
                    <button
                      type="button"
                      onClick={() => setScanViewerMode("scaled")}
                      className={`rounded-full px-3 py-1 transition-all ${
                        scanViewerMode === "scaled"
                          ? "bg-amber-500 font-semibold text-[#0B132B]"
                          : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
                      }`}
                    >
                      Scaled ({scaledScanResult.targetLengthMm}mm)
                    </button>
                  )}
                </div>

                <ModelViewer
                  glbUrl={
                    scanViewerMode === "scaled" && scaledScanResult
                      ? scaledScanResult.glbUrl
                      : scanViewerMode === "after" && cleanedScan
                        ? cleanedScan.glb_url
                        : importedScan.glb_url
                  }
                  modelName={
                    scanViewerMode === "scaled" && scaledScanResult
                      ? `${importedScan.name.replace(/\.[^/.]+$/, "")}_scaled.glb`
                      : scanViewerMode === "after" && cleanedScan
                        ? `${importedScan.name.replace(/\.[^/.]+$/, "")}_cleaned.glb`
                        : importedScan.name
                  }
                  fileSize={
                    scanViewerMode === "after" && cleanedScan
                      ? cleanedScan.file_size
                      : importedScan.file_size
                  }
                  vertexCount={
                    scanViewerMode === "after" && cleanedScan
                      ? cleanedScan.after_stats.vertices
                      : importedScan.stats.vertices
                  }
                  faceCount={
                    scanViewerMode === "after" && cleanedScan
                      ? cleanedScan.after_stats.triangles
                      : importedScan.stats.triangles
                  }
                  onDownload={() => {
                    if (scanViewerMode === "after" && cleanedScan) {
                      triggerFileDownload(
                        cleanedScan.glb_url,
                        `${importedScan.name.replace(/\.[^/.]+$/, "")}_cleaned.glb`,
                      );
                    } else if (
                      scanViewerMode === "scaled" &&
                      scaledScanResult
                    ) {
                      triggerFileDownload(
                        scaledScanResult.glbUrl,
                        `${importedScan.name.replace(/\.[^/.]+$/, "")}_scaled.glb`,
                      );
                    } else {
                      triggerFileDownload(
                        importedScan.download_url,
                        importedScan.name,
                      );
                    }
                  }}
                />
              </div>
            ) : (
              <div className="flex flex-1 select-none flex-col items-center justify-center space-y-4 p-8 text-center">
                <div className="flex size-16 items-center justify-center rounded-2xl border border-white/85 bg-white/60 text-[#0B132B]/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_16px_40px_-16px_rgba(0,40,90,0.22)] backdrop-blur-xl dark:border-white/15 dark:bg-[#0A1228]/60 dark:text-white/40">
                  <Layers className="size-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-mono text-sm font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                    Scan Viewport Ready
                  </h3>
                  <p className="max-w-sm font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                    Upload a 3D scan (
                    <span className="font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                      .glb, .gltf, .obj, .stl
                    </span>
                    ) to inspect, clean, decimate, and scale geometry.
                  </p>
                </div>
                <div className="flex items-center gap-3 font-mono text-[11px] text-[#0B132B]/55 dark:text-[#F1F7FF]/55">
                  <span>● Fast Simplification</span>
                  <span>·</span>
                  <span>● Hole Repair</span>
                  <span>·</span>
                  <span>● Up to 100MB</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
