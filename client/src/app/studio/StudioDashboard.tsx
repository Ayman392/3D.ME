"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";
import FitTestModal, { type FitTestSliceItem } from "@/app/cad/FitTestModal";
import CadSettingsModal from "@/app/cad/CadSettingsModal";
import { StudioToolRail, type StudioToolId } from "./StudioToolRail";
import {
  GeneratorPanel,
  type GenerationMode,
  type QualityTier,
} from "./GeneratorPanel";
import { ViewportStage } from "./ViewportStage";
import {
  AssetsPropertyDrawer,
  type DrawerTab,
  type StudioAsset,
} from "./AssetsPropertyDrawer";

export interface ActiveModelState {
  id?: string;
  name: string;
  glbUrl: string;
  generationTime?: number;
  fileSize?: number;
  vertexCount?: number;
  faceCount?: number;
}

interface GenerationRow {
  id: string | number;
  prompt: string | null;
  status: string | null;
  glb_path: string | null;
  vertex_count: number | null;
  face_count: number | null;
  created_at: string | null;
}

interface RawEngineGenerateResponse {
  glbUrl?: string;
  glb_url?: string;
  modelUrl?: string;
  model_url?: string;
  output_glb?: string;
  glb?: string;
  name?: string;
  title?: string;
  generationTime?: number;
  generation_time?: number;
  fileSize?: number;
  file_size?: number;
  vertexCount?: number;
  vertex_count?: number;
  faceCount?: number;
  face_count?: number;
  slices?: FitTestSliceItem[];
  message?: string;
  detail?: string;
}

const SCAN_EXTENSIONS = [".ply", ".obj", ".stl", ".glb", ".gltf"];

function isScanFileName(name: string): boolean {
  const lower = name.toLowerCase();
  return SCAN_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

function normalizeEngineUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  if (
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("blob:")
  ) {
    return raw;
  }
  if (raw.startsWith("/api/engine")) {
    return raw;
  }
  return `/api/engine${raw.startsWith("/") ? raw : `/${raw}`}`;
}

export function StudioDashboard() {
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState<User | null>(null);

  const [activeTool, setActiveTool] = useState<StudioToolId>("model");
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("assets");
  const [bannerVisible, setBannerVisible] = useState(true);

  const [generationMode, setGenerationMode] = useState<GenerationMode>("hd");
  const [quality, setQuality] = useState<QualityTier>("Standard");
  const [prompt, setPrompt] = useState("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(
    null,
  );
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [generateInParts, setGenerateInParts] = useState(false);
  const [highResTexture, setHighResTexture] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [aiModel, setAiModel] = useState("3DMe-v3.1-Pro");

  const [isGenerating, setIsGenerating] = useState(false);
  const [isImportingScan, setIsImportingScan] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activeModel, setActiveModel] = useState<ActiveModelState | null>(null);
  const [seeInside, setSeeInside] = useState(false);
  const [scaleAxis, setScaleAxis] = useState<"x" | "y" | "z">("x");
  const [targetLength, setTargetLength] = useState("75.0");

  const [cadSettingsOpen, setCadSettingsOpen] = useState(false);
  const [fitTestOpen, setFitTestOpen] = useState(false);
  const [fitTestSlices, setFitTestSlices] = useState<FitTestSliceItem[]>([]);

  const [assets, setAssets] = useState<StudioAsset[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);

  useEffect(() => {
    if (!configured) return;
    const supabase = createClient();

    void supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [configured]);

  const handleSignOut = useCallback(async () => {
    if (!configured) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
  }, [configured]);

  const loadGenerations = useCallback(async () => {
    if (!configured || !user) return;
    setLoadingAssets(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("generations")
        .select(
          "id, prompt, status, glb_path, vertex_count, face_count, created_at",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(24);

      if (!error && data) {
        const rows = data as GenerationRow[];
        const mapped: StudioAsset[] = rows.map((row: GenerationRow) => ({
          id: String(row.id),
          name: row.prompt || `Model ${String(row.id).slice(0, 6)}`,
          status: row.status || "ready",
          glbUrl: normalizeEngineUrl(row.glb_path || undefined),
          vertexCount: row.vertex_count ?? undefined,
          faceCount: row.face_count ?? undefined,
          createdAt: row.created_at ?? undefined,
        }));
        setAssets(mapped);
      }
    } finally {
      setLoadingAssets(false);
    }
  }, [configured, user]);

  useEffect(() => {
    void loadGenerations();
  }, [loadGenerations]);

  useEffect(() => {
    return () => {
      if (uploadedPreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(uploadedPreviewUrl);
      }
    };
  }, [uploadedPreviewUrl]);

  useEffect(() => {
    return () => {
      if (activeModel?.glbUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(activeModel.glbUrl);
      }
    };
  }, [activeModel?.glbUrl]);

  const handleSelectTool = (tool: StudioToolId) => {
    setActiveTool(tool);
    if (tool === "cad") {
      setDrawerTab("property");
      setCadSettingsOpen(true);
    }
  };

  const handleScanImport = useCallback(
    async (file: File) => {
      if (uploadedPreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(uploadedPreviewUrl);
      }
      setUploadedFile(file);
      setUploadedPreviewUrl(null);
      setUploadedFileName(file.name);
      setIsImportingScan(true);
      setStatusMessage(`Importing 3D scan "${file.name}"...`);

      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("quality", quality);
        if (prompt.trim()) {
          formData.append("prompt", prompt.trim());
        }

        const res = await fetch("/api/engine/scan/import", {
          method: "POST",
          body: formData,
        }).catch(() => null);

        if (!res || !res.ok) {
          setStatusMessage(
            `Scan "${file.name}" selected. Connect /api/engine/scan/import in the AI engine to process scan meshes.`,
          );
          return;
        }

        const data = (await res.json()) as RawEngineGenerateResponse;
        const resolvedUrl = normalizeEngineUrl(
          data.glbUrl ??
            data.glb_url ??
            data.modelUrl ??
            data.model_url ??
            data.output_glb ??
            data.glb,
        );

        if (resolvedUrl) {
          if (activeModel?.glbUrl?.startsWith("blob:")) {
            URL.revokeObjectURL(activeModel.glbUrl);
          }
          setActiveModel({
            name: data.name || data.title || file.name.replace(/\.[^/.]+$/, ""),
            glbUrl: resolvedUrl,
            generationTime: data.generationTime ?? data.generation_time,
            fileSize: data.fileSize ?? data.file_size ?? file.size,
            vertexCount: data.vertexCount ?? data.vertex_count,
            faceCount: data.faceCount ?? data.face_count,
          });
          setStatusMessage(null);
          await loadGenerations();
        } else {
          setStatusMessage(
            data.message ||
              data.detail ||
              `Imported scan "${file.name}". Select or inspect the output mesh in the viewport.`,
          );
        }
      } finally {
        setIsImportingScan(false);
      }
    },
    [activeModel?.glbUrl, loadGenerations, prompt, quality, uploadedPreviewUrl],
  );

  const handleFileUpload = (file: File) => {
    if (isScanFileName(file.name)) {
      void handleScanImport(file);
      return;
    }

    if (uploadedPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(uploadedPreviewUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    setUploadedFile(file);
    setUploadedPreviewUrl(objectUrl);
    setUploadedFileName(file.name);
    setStatusMessage(`Loaded reference: ${file.name}`);
  };

  const handleClearUpload = () => {
    if (uploadedPreviewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(uploadedPreviewUrl);
    }
    setUploadedFile(null);
    setUploadedPreviewUrl(null);
    setUploadedFileName(null);
  };

  const handleSelectAsset = (asset: StudioAsset) => {
    if (!asset.glbUrl) {
      setStatusMessage(`"${asset.name}" is in status: ${asset.status}`);
      return;
    }
    if (activeModel?.glbUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(activeModel.glbUrl);
    }
    setActiveModel({
      id: asset.id,
      name: asset.name,
      glbUrl: asset.glbUrl,
      vertexCount: asset.vertexCount,
      faceCount: asset.faceCount,
    });
    setStatusMessage(null);
  };

  const handleUploadModelFile = (file: File) => {
    if (activeModel?.glbUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(activeModel.glbUrl);
    }
    const url = URL.createObjectURL(file);
    setActiveModel({
      name: file.name.replace(/\.[^/.]+$/, ""),
      glbUrl: url,
      fileSize: file.size,
    });
    setStatusMessage(`Loaded 3D model: ${file.name}`);
  };

  const handleGenerate = async () => {
    if (uploadedFile && isScanFileName(uploadedFile.name)) {
      await handleScanImport(uploadedFile);
      return;
    }

    // The engine builds a 3D model from an image, so a text-only request cannot work.
    if (!uploadedFile) {
      setStatusMessage(
        "Upload a reference image first. The engine builds the 3D model from an image.",
      );
      return;
    }

    const displayName =
      prompt.trim() ||
      uploadedFileName ||
      `${generationMode.toUpperCase()} Studio Generation`;

    const markGeneration = async (
      id: string | number | undefined,
      values: Record<string, unknown>,
    ) => {
      if (!configured || !user || id === undefined) return;
      await createClient().from("generations").update(values).eq("id", id);
    };

    setIsGenerating(true);
    setStatusMessage(
      `Preparing ${generationMode === "hd" ? "HD Model" : "Smart Mesh"} (${quality}) with ${aiModel}...`,
    );

    let insertedId: string | number | undefined;

    try {
      if (configured && user) {
        const supabase = createClient();
        const { data } = await supabase
          .from("generations")
          .insert({
            user_id: user.id,
            name: displayName,
            prompt: displayName,
            status: "queued",
          })
          .select("id")
          .single();

        insertedId = data?.id;
        await loadGenerations();
      }

      // The engine's /generate endpoint expects multipart form data with the image file.
      const formData = new FormData();
      formData.append("file", uploadedFile);
      formData.append("quality", quality);

      const res = await fetch("/api/engine/generate", {
        method: "POST",
        body: formData,
      }).catch(() => null);

      if (!res || !res.ok) {
        let reason = "Cannot reach the AI engine. Check that it is running.";
        if (res) {
          const body = (await res.json().catch(() => null)) as {
            detail?: unknown;
            message?: string;
          } | null;
          const detail =
            typeof body?.detail === "string" ? body.detail : undefined;
          reason =
            detail ||
            body?.message ||
            `The engine returned an error (${res.status}).`;
        }
        await markGeneration(insertedId, { status: "failed" });
        await loadGenerations();
        setStatusMessage(`Generation failed: ${reason}`);
        return;
      }

      const data = (await res.json()) as RawEngineGenerateResponse;
      if (Array.isArray(data.slices)) {
        setFitTestSlices(data.slices);
      }

      const resolvedUrl = normalizeEngineUrl(
        data.glbUrl ?? data.glb_url ?? data.modelUrl ?? data.model_url,
      );

      if (resolvedUrl) {
        if (activeModel?.glbUrl?.startsWith("blob:")) {
          URL.revokeObjectURL(activeModel.glbUrl);
        }
        const generationTime = data.generationTime ?? data.generation_time;
        const fileSize = data.fileSize ?? data.file_size;
        const vertexCount = data.vertexCount ?? data.vertex_count;
        const faceCount = data.faceCount ?? data.face_count;

        setActiveModel({
          id: insertedId ? String(insertedId) : activeModel?.id,
          name: data.name || data.title || displayName,
          glbUrl: resolvedUrl,
          generationTime,
          fileSize,
          vertexCount,
          faceCount,
        });
        await markGeneration(insertedId, {
          status: "ready",
          glb_path: resolvedUrl,
          generation_time: generationTime,
          file_size: fileSize,
          vertex_count: vertexCount,
          face_count: faceCount,
        });
        setStatusMessage(null);
        await loadGenerations();
      } else {
        setStatusMessage(
          data.message ||
            data.detail ||
            "Generation job submitted. Select or upload a .GLB asset to inspect in the viewport.",
        );
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleOpenFitTest = async () => {
    setFitTestOpen(true);
    try {
      const res = await fetch("/api/engine/cad/fit-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelId: activeModel?.id,
          modelName: activeModel?.name,
          scaleAxis,
          targetLength: Number(targetLength) || 75,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { slices?: FitTestSliceItem[] };
        if (Array.isArray(data.slices)) {
          setFitTestSlices(data.slices);
        }
      }
    } catch {
      // Keep existing slices until engine route is live
    }
  };

  const creditCost =
    (generationMode === "hd" ? 45 : 25) +
    (quality === "High" ? 15 : quality === "Standard" ? 10 : 0) +
    (highResTexture ? 15 : 0);

  return (
    <div className="flex h-screen w-screen select-none overflow-hidden bg-background text-foreground transition-colors">
      <StudioToolRail
        activeTool={activeTool}
        onSelectTool={handleSelectTool}
        userEmail={user?.email}
        onSignOut={() => {
          void handleSignOut();
        }}
      />

      <main className="flex min-w-0 flex-1 gap-2.5 p-2.5">
        <GeneratorPanel
          activeTool={activeTool}
          generationMode={generationMode}
          onChangeGenerationMode={setGenerationMode}
          quality={quality}
          onChangeQuality={setQuality}
          prompt={prompt}
          onChangePrompt={setPrompt}
          uploadedPreviewUrl={uploadedPreviewUrl}
          uploadedFileName={uploadedFileName}
          onFileUpload={handleFileUpload}
          onClearUpload={handleClearUpload}
          onScanImport={(file) => {
            void handleScanImport(file);
          }}
          isImportingScan={isImportingScan}
          generateInParts={generateInParts}
          onToggleGenerateInParts={setGenerateInParts}
          highResTexture={highResTexture}
          onToggleHighResTexture={setHighResTexture}
          isPrivate={isPrivate}
          onTogglePrivate={setIsPrivate}
          aiModel={aiModel}
          onChangeAiModel={setAiModel}
          creditCost={creditCost}
          isGenerating={isGenerating}
          onGenerate={() => {
            void handleGenerate();
          }}
          onOpenCadSettings={() => setCadSettingsOpen(true)}
          onOpenFitTest={() => {
            void handleOpenFitTest();
          }}
        />

        <ViewportStage
          bannerVisible={bannerVisible}
          onDismissBanner={() => setBannerVisible(false)}
          activeModel={activeModel}
          statusMessage={statusMessage}
          seeInside={seeInside}
          onToggleSeeInside={() => setSeeInside((prev) => !prev)}
          onResetViewport={() => {
            if (activeModel?.glbUrl?.startsWith("blob:")) {
              URL.revokeObjectURL(activeModel.glbUrl);
            }
            setActiveModel(null);
            setStatusMessage(null);
          }}
          onFocusGenerator={() => setActiveTool("model")}
        />

        <AssetsPropertyDrawer
          drawerTab={drawerTab}
          onChangeDrawerTab={setDrawerTab}
          assets={assets}
          loadingAssets={loadingAssets}
          selectedAssetId={activeModel?.id}
          onSelectAsset={handleSelectAsset}
          onUploadModelFile={handleUploadModelFile}
          activeModel={activeModel}
          scaleAxis={scaleAxis}
          onChangeScaleAxis={setScaleAxis}
          targetLength={targetLength}
          onChangeTargetLength={setTargetLength}
        />
      </main>

      <CadSettingsModal
        isOpen={cadSettingsOpen}
        onClose={() => setCadSettingsOpen(false)}
        onRefreshProfiles={() => {
          void loadGenerations();
        }}
      />

      <FitTestModal
        isOpen={fitTestOpen}
        onClose={() => setFitTestOpen(false)}
        slices={fitTestSlices}
        projectName={activeModel?.name}
      />
    </div>
  );
}
