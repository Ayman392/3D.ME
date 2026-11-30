"use client";

import React, { useEffect, useState } from "react";
import AppSidebar from "@/components/layout/AppSidebar";
import ModelViewer from "@/components/viewer/ModelViewer";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { History, Box, X, Cpu } from "lucide-react";

interface GenerationItem {
  id: string;
  name: string;
  source_type: string;
  source_image_preview?: string;
  model_path?: string;
  glb_url?: string;
  status: string;
  quality?: string;
  generation_time?: number;
  file_size?: number;
  vertex_count?: number;
  face_count?: number;
  created_at: string;
}

const glassRow =
  "rounded-2xl border border-white/80 bg-white/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md transition-all hover:border-[#00A2FF]/45 hover:bg-white/75 dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none dark:hover:bg-white/[0.08]";

export default function HistoryPage() {
  const [generations, setGenerations] = useState<GenerationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeModel, setActiveModel] = useState<GenerationItem | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadHistory() {
      setLoading(true);
      const isSupabaseMode =
        process.env.NEXT_PUBLIC_STORAGE_MODE === "supabase";
      const localCache: GenerationItem[] = JSON.parse(
        localStorage.getItem("3dme_history") ||
          localStorage.getItem("meshforge_history") ||
          "[]",
      );

      if (isSupabaseMode && process.env.NEXT_PUBLIC_SUPABASE_URL) {
        try {
          const supabase = createClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (user) {
            const { data, error } = await supabase
              .from("generations")
              .select("*")
              .order("created_at", { ascending: false });

            if (!error && data && data.length > 0) {
              const resolved = await Promise.all(
                data.map(async (row) => {
                  let glbUrl = `/api/engine/outputs/${row.id}.glb`;
                  if (row.model_path) {
                    const { data: signedData } = await supabase.storage
                      .from("models")
                      .createSignedUrl(`${user.id}/${row.id}.glb`, 3600);
                    if (signedData?.signedUrl) {
                      glbUrl = signedData.signedUrl;
                    }
                  }
                  return {
                    ...row,
                    glb_url: glbUrl,
                  } as GenerationItem;
                }),
              );
              if (isMounted) {
                setGenerations(resolved);
                setLoading(false);
              }
              return;
            }
          }
        } catch (e) {
          console.warn("Could not load from Supabase:", e);
        }
      }

      try {
        const res = await fetch("/api/engine/storage/jobs");
        if (res.ok) {
          const storedJobs = await res.json();
          if (Array.isArray(storedJobs) && storedJobs.length > 0) {
            if (isMounted) {
              setGenerations(storedJobs);
              setLoading(false);
            }
            return;
          }
        }
      } catch (err) {
        console.debug("Local storage API note:", err);
      }

      if (isMounted) {
        setGenerations(localCache);
        setLoading(false);
      }
    }

    loadHistory();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground">
      <AppSidebar />

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/75 bg-white/50 px-6 backdrop-blur-xl dark:border-white/10 dark:bg-[#0A1228]/55">
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-sm font-semibold tracking-wide text-[#0B132B] dark:text-[#F1F7FF]">
              GENERATION HISTORY
            </h1>
            <span className="text-[#0B132B]/30 dark:text-white/25">/</span>
            <span className="font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
              Activity Log
            </span>
          </div>
          <div className="rounded-full border border-white/80 bg-white/65 px-3 py-1 font-mono text-xs text-[#0B132B]/70 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF]/70">
            {generations.length} records
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="py-20 text-center font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
              Loading generation activity...
            </div>
          ) : generations.length === 0 ? (
            <div className="flex flex-col items-center justify-center space-y-3 py-24 text-center">
              <div className="flex size-16 items-center justify-center rounded-2xl border border-white/85 bg-white/60 text-[#0B132B]/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_16px_40px_-16px_rgba(0,40,90,0.22)] backdrop-blur-xl dark:border-white/15 dark:bg-[#0A1228]/60 dark:text-white/40">
                <History className="size-7" />
              </div>
              <h3 className="font-mono text-sm font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                No Generations Found
              </h3>
              <p className="max-w-sm font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                Generated 3D meshes will appear here with processing logs,
                timestamps, and model statistics.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-12 px-4 py-2 font-mono text-[10px] font-semibold tracking-wider text-[#0B132B]/50 uppercase dark:text-[#F1F7FF]/50">
                <div className="col-span-1">Preview</div>
                <div className="col-span-4">Model Name</div>
                <div className="col-span-2">Date</div>
                <div className="col-span-2">Status</div>
                <div className="col-span-2">Provider</div>
                <div className="col-span-1 text-right">Action</div>
              </div>

              <Separator className="bg-[#0B132B]/10 dark:bg-white/10" />

              {generations.map((item) => (
                <div
                  key={item.id}
                  className={`${glassRow} grid grid-cols-12 items-center px-4 py-3 font-mono text-xs`}
                >
                  {/* Thumbnail */}
                  <div className="col-span-1">
                    <div className="flex size-9 items-center justify-center overflow-hidden rounded-xl border border-white/75 bg-[#DCEBF5]/60 dark:border-white/10 dark:bg-[#0B132B]/70">
                      {item.source_image_preview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.source_image_preview}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Box className="size-4 text-[#0B132B]/35 dark:text-white/35" />
                      )}
                    </div>
                  </div>

                  {/* Name */}
                  <div className="col-span-4 truncate pr-4 font-medium text-[#0B132B] dark:text-[#F1F7FF]">
                    {item.name}
                  </div>

                  {/* Date */}
                  <div className="col-span-2 text-[11px] text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                    {new Date(item.created_at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>

                  {/* Status */}
                  <div className="col-span-2 flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-emerald-500" />
                    <span className="text-[11px] font-medium capitalize text-emerald-700 dark:text-emerald-400">
                      {item.status}
                    </span>
                  </div>

                  {/* Provider */}
                  <div className="col-span-2 flex items-center gap-1.5 text-[11px] text-[#0B132B]/65 dark:text-[#F1F7FF]/65">
                    <Cpu className="size-3.5 text-[#00A2FF]" />
                    <span>Neural 3D</span>
                  </div>

                  {/* Open button */}
                  <div className="col-span-1 text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveModel(item)}
                      className="h-7 rounded-xl border-white/80 bg-white/75 px-3 font-mono text-[11px] text-[#0B132B] shadow-xs hover:bg-[#0B132B] hover:text-[#F1F7FF] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-[#F1F7FF] dark:hover:text-[#0B132B]"
                    >
                      Open
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal 3D Viewer popup */}
        {activeModel && (
          <div
            onClick={() => setActiveModel(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B132B]/45 p-6 backdrop-blur-md"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex h-[80vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/85 bg-[#DCEBF5]/85 shadow-[0_24px_70px_-15px_rgba(0,40,90,0.45)] backdrop-blur-2xl dark:border-white/15 dark:bg-[#0A1228]/90"
            >
              <div className="flex h-11 shrink-0 items-center justify-between border-b border-white/75 bg-white/55 px-4 dark:border-white/10 dark:bg-white/[0.03]">
                <span className="font-mono text-xs font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                  {activeModel.name}.glb
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setActiveModel(null)}
                  aria-label="Close 3D preview"
                  className="size-7 rounded-full"
                >
                  <X className="size-4" />
                </Button>
              </div>
              <div className="relative flex-1 min-h-0">
                <ModelViewer
                  glbUrl={
                    activeModel.glb_url ||
                    `/api/engine/outputs/${activeModel.id}.glb`
                  }
                  modelName={`${activeModel.name}.glb`}
                  generationTime={activeModel.generation_time}
                  fileSize={activeModel.file_size}
                  vertexCount={activeModel.vertex_count}
                  faceCount={activeModel.face_count}
                  onDownload={() => {
                    const a = document.createElement("a");
                    a.href = `/api/engine/download/${activeModel.id}`;
                    a.download = `${activeModel.name}.glb`;
                    a.click();
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
