"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  X,
  Download,
  Copy,
  Check,
  Cpu,
  Code2,
  FileCode2,
  Wrench,
  Package,
  Clock,
  Weight,
  Printer,
  Edit3,
  Box,
} from "lucide-react";
import ModelViewer from "@/components/viewer/ModelViewer";
import { Button } from "@/components/ui/button";
import {
  CATEGORY_META,
  type CatalogBuildStep,
  type CatalogComponentItem,
  type CatalogProject,
} from "@/lib/catalog";

interface ProjectDetailModalProps {
  project: CatalogProject;
  onClose: () => void;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const secondaryBtn =
  "rounded-xl border border-white/80 bg-white/75 font-mono text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

const sectionLabel =
  "font-mono text-[10px] font-semibold tracking-wider text-[#0B132B]/55 uppercase dark:text-[#F1F7FF]/55";

export default function ProjectDetailModal({
  project,
  onClose,
}: ProjectDetailModalProps) {
  const [activeTab, setActiveTab] = useState<
    "overview" | "components" | "cad" | "firmware"
  >("overview");
  const [copiedTarget, setCopiedTarget] = useState<
    "cad" | "firmware" | "bom" | null
  >(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const catMeta = CATEGORY_META[project.category] || {
    label: project.category,
    shortLabel: project.category,
    accentClass:
      "bg-[#00A2FF]/15 border-[#00A2FF]/40 text-[#0077CC] dark:text-[#5CC8FF]",
  };

  const copyCode = async (kind: "cad" | "firmware" | "bom", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(kind);
      setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  const downloadTextFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cadExt = project.cad_language === "openscad" ? "scad" : "py";
  const fwExt =
    project.firmware_language === "cpp"
      ? "ino"
      : project.firmware_language === "python"
        ? "py"
        : "json";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B132B]/45 p-4 backdrop-blur-md xl:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/85 bg-[#DCEBF5]/85 text-[#0B132B] shadow-[0_24px_70px_-15px_rgba(0,40,90,0.45)] backdrop-blur-2xl dark:border-white/15 dark:bg-[#0A1228]/90 dark:text-[#F1F7FF]"
      >
        {/* Top Modal Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/75 bg-white/50 px-5 py-3.5 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${catMeta.accentClass}`}
            >
              {catMeta.label}
            </span>
            <h2 className="truncate font-sans text-sm font-semibold">
              {project.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={`/studio?edit=${encodeURIComponent(project.id)}`}
              className={`inline-flex h-8 items-center gap-1.5 px-3 text-[11px] transition-colors ${secondaryBtn}`}
            >
              <Edit3 className="size-3.5 text-[#00A2FF]" />
              <span>Edit in Studio</span>
            </Link>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={onClose}
              aria-label="Close project details"
              className={`size-8 ${secondaryBtn}`}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
          {/* Left: Interactive 3D CAD Preview & CAD Asset Downloads */}
          <div className="flex min-h-[300px] flex-1 flex-col border-b border-white/75 bg-white/30 lg:border-r lg:border-b-0 dark:border-white/10 dark:bg-[#061021]/50">
            <div className="relative min-h-0 flex-1">
              {project.glb_url ? (
                <ModelViewer
                  glbUrl={project.glb_url}
                  modelName={`${project.slug}.glb`}
                  fileSize={project.file_size}
                  vertexCount={project.vertex_count}
                  faceCount={project.face_count}
                />
              ) : project.thumbnail_url ? (
                <div className="flex h-full w-full items-center justify-center p-6">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={project.thumbnail_url}
                    alt={project.title}
                    className="max-h-full max-w-full rounded-2xl border border-white/80 object-contain dark:border-white/10"
                  />
                </div>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 font-mono text-xs opacity-50">
                  <Box className="size-10 text-[#00A2FF]/70" />
                  <span>No 3D preview asset attached</span>
                </div>
              )}
            </div>

            {/* Direct CAD Mesh Download Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/75 bg-white/50 px-4 py-2.5 dark:border-white/10 dark:bg-white/[0.02]">
              <span className="font-mono text-[11px] opacity-65">
                CAD Assets:{" "}
                {project.vertex_count
                  ? `${project.vertex_count.toLocaleString()} verts`
                  : "Ready"}
                {project.face_count
                  ? ` · ${project.face_count.toLocaleString()} tris`
                  : ""}
              </span>
              <div className="flex items-center gap-2">
                {project.glb_url && (
                  <a
                    href={project.glb_url}
                    download={`${project.slug}.glb`}
                    className={`inline-flex h-7 items-center gap-1 px-2.5 text-[11px] transition-colors ${secondaryBtn}`}
                  >
                    <Download className="size-3 text-[#00A2FF]" />
                    <span>GLB</span>
                  </a>
                )}
                {project.stl_url && (
                  <a
                    href={project.stl_url}
                    download={`${project.slug}.stl`}
                    className={`inline-flex h-7 items-center gap-1 px-2.5 text-[11px] transition-colors ${secondaryBtn}`}
                  >
                    <Download className="size-3 text-[#00A2FF]" />
                    <span>STL</span>
                  </a>
                )}
                {project.step_url && (
                  <a
                    href={project.step_url}
                    download={`${project.slug}.step`}
                    className={`inline-flex h-7 items-center gap-1 px-2.5 text-[11px] transition-colors ${secondaryBtn}`}
                  >
                    <Download className="size-3 text-[#00A2FF]" />
                    <span>STEP</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Right: BOM, CAD Source, Firmware Code & Build Guide */}
          <div className="flex min-h-0 w-full flex-col bg-white/35 lg:w-[460px] xl:w-[520px] dark:bg-white/[0.02]">
            {/* Tab Bar */}
            <div className="shrink-0 border-b border-white/75 p-3 dark:border-white/10">
              <div className="grid grid-cols-4 gap-1 rounded-full border border-white/80 bg-[#DCEBF5]/75 p-1 font-mono text-[11px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] dark:border-white/10 dark:bg-white/[0.06] dark:shadow-none">
                {(
                  [
                    { id: "overview", label: "Guide", icon: Wrench },
                    {
                      id: "components",
                      label: `Parts (${project.components.length})`,
                      icon: Cpu,
                    },
                    { id: "cad", label: "CAD", icon: Code2 },
                    { id: "firmware", label: "Code", icon: FileCode2 },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex items-center justify-center gap-1 rounded-full px-2 py-1.5 transition-all ${
                        active
                          ? "bg-[#0B132B] font-semibold text-[#F1F7FF] shadow-xs dark:bg-[#F1F7FF] dark:text-[#0B132B]"
                          : "text-[#0B132B]/65 hover:text-[#0B132B] dark:text-white/65 dark:hover:text-white"
                      }`}
                    >
                      <Icon className="size-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Content */}
            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              {activeTab === "overview" && (
                <>
                  <div className="space-y-2">
                    {project.tagline && (
                      <p className="text-[13px] font-semibold leading-snug text-[#0077CC] dark:text-[#5CC8FF]">
                        {project.tagline}
                      </p>
                    )}
                    <p className="leading-relaxed opacity-80">
                      {project.description}
                    </p>
                  </div>

                  {/* Key Metrics */}
                  <div className="grid grid-cols-3 gap-2 font-mono">
                    <div className={`${glassCard} space-y-1 p-3`}>
                      <div className="flex items-center gap-1 text-[10px] uppercase opacity-60">
                        <Printer className="size-3 text-[#00A2FF]" />
                        <span>Print Time</span>
                      </div>
                      <div className="text-xs font-semibold">
                        {project.print_time || "—"}
                      </div>
                    </div>
                    <div className={`${glassCard} space-y-1 p-3`}>
                      <div className="flex items-center gap-1 text-[10px] uppercase opacity-60">
                        <Weight className="size-3 text-[#00A2FF]" />
                        <span>Filament</span>
                      </div>
                      <div className="text-xs font-semibold">
                        {project.filament_grams
                          ? `${project.filament_grams} g`
                          : "—"}
                      </div>
                    </div>
                    <div className={`${glassCard} space-y-1 p-3`}>
                      <div className="flex items-center gap-1 text-[10px] uppercase opacity-60">
                        <Clock className="size-3 text-[#00A2FF]" />
                        <span>Assembly</span>
                      </div>
                      <div className="text-xs font-semibold">
                        {project.estimated_build_time || project.difficulty}
                      </div>
                    </div>
                  </div>

                  {project.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {project.tags.map((tag: string) => (
                        <span
                          key={tag}
                          className="rounded-full border border-white/80 bg-white/65 px-2.5 py-0.5 font-mono text-[10px] opacity-80 dark:border-white/10 dark:bg-white/[0.06]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {project.wiring_notes && (
                    <div className={`${glassCard} space-y-1.5 p-3.5`}>
                      <span className={`${sectionLabel} block`}>
                        Wiring & Pinout Notes
                      </span>
                      <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#0077CC] dark:text-[#BAE6FD]">
                        {project.wiring_notes}
                      </pre>
                    </div>
                  )}

                  {project.build_steps.length > 0 && (
                    <div className="space-y-2">
                      <span className={`${sectionLabel} block`}>
                        DIY Build Steps
                      </span>
                      {project.build_steps.map((s: CatalogBuildStep) => (
                        <div
                          key={s.step}
                          className={`${glassCard} flex gap-3 p-3`}
                        >
                          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-[#00A2FF]/40 bg-[#00A2FF]/15 font-mono text-[10px] font-semibold text-[#0077CC] dark:text-[#5CC8FF]">
                            {s.step}
                          </span>
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold">
                              {s.title}
                            </div>
                            <p className="text-[11px] leading-relaxed opacity-75">
                              {s.detail}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeTab === "components" && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={sectionLabel}>
                      Hardware Bill of Materials (BOM)
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] opacity-60">
                        {project.components.length} items
                      </span>
                      {project.components.length > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            copyCode(
                              "bom",
                              project.components
                                .map(
                                  (c: CatalogComponentItem) =>
                                    `${c.qty || 1}x ${c.name}${c.spec ? ` (${c.spec})` : ""}`,
                                )
                                .join("\n"),
                            )
                          }
                          className={`h-7 gap-1 px-2.5 text-[10px] ${secondaryBtn}`}
                        >
                          {copiedTarget === "bom" ? (
                            <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="size-3 text-[#00A2FF]" />
                          )}
                          <span>
                            {copiedTarget === "bom" ? "Copied" : "Copy BOM"}
                          </span>
                        </Button>
                      )}
                    </div>
                  </div>
                  {project.components.length === 0 ? (
                    <div
                      className={`${glassCard} p-6 text-center font-mono opacity-60`}
                    >
                      No hardware components listed for this project.
                    </div>
                  ) : (
                    project.components.map(
                      (comp: CatalogComponentItem, idx: number) => (
                        <div
                          key={idx}
                          className={`${glassCard} space-y-1.5 p-3.5`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-semibold">
                              {comp.qty || 1}× {comp.name}
                            </div>
                            <span className="shrink-0 rounded-full border border-[#00A2FF]/35 bg-[#00A2FF]/12 px-2 py-0.5 font-mono text-[10px] text-[#0077CC] dark:text-[#5CC8FF]">
                              {comp.category || "Part"}
                            </span>
                          </div>
                          {comp.spec && (
                            <div className="font-mono text-[11px] opacity-70">
                              {comp.spec}
                            </div>
                          )}
                          {comp.pinout && (
                            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-800 dark:text-emerald-300">
                              Pinout: {comp.pinout}
                            </div>
                          )}
                        </div>
                      ),
                    )
                  )}
                </div>
              )}

              {activeTab === "cad" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className={sectionLabel}>
                      Parametric CAD Code ({project.cad_language})
                    </span>
                    {project.cad_code && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => copyCode("cad", project.cad_code)}
                          className={`h-7 gap-1 px-2.5 text-[11px] ${secondaryBtn}`}
                        >
                          {copiedTarget === "cad" ? (
                            <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="size-3 text-[#00A2FF]" />
                          )}
                          <span>
                            {copiedTarget === "cad" ? "Copied" : "Copy"}
                          </span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            downloadTextFile(
                              `${project.slug}_cad.${cadExt}`,
                              project.cad_code,
                            )
                          }
                          className={`h-7 gap-1 px-2.5 text-[11px] ${secondaryBtn}`}
                        >
                          <Download className="size-3 text-[#00A2FF]" />
                          <span>.{cadExt}</span>
                        </Button>
                      </div>
                    )}
                  </div>
                  <pre
                    className={`${glassCard} overflow-x-auto whitespace-pre p-3.5 font-mono text-[11px] leading-relaxed`}
                  >
                    {project.cad_code ||
                      "// No parametric CAD source attached."}
                  </pre>
                </div>
              )}

              {activeTab === "firmware" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className={sectionLabel}>
                      Device Firmware / Build Code ({project.firmware_language})
                    </span>
                    {project.firmware_code && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            copyCode("firmware", project.firmware_code)
                          }
                          className={`h-7 gap-1 px-2.5 text-[11px] ${secondaryBtn}`}
                        >
                          {copiedTarget === "firmware" ? (
                            <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="size-3 text-[#00A2FF]" />
                          )}
                          <span>
                            {copiedTarget === "firmware" ? "Copied" : "Copy"}
                          </span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            downloadTextFile(
                              `${project.slug}_firmware.${fwExt}`,
                              project.firmware_code,
                            )
                          }
                          className={`h-7 gap-1 px-2.5 text-[11px] ${secondaryBtn}`}
                        >
                          <Download className="size-3 text-[#00A2FF]" />
                          <span>.{fwExt}</span>
                        </Button>
                      </div>
                    )}
                  </div>
                  <pre
                    className={`${glassCard} overflow-x-auto whitespace-pre p-3.5 font-mono text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-200`}
                  >
                    {project.firmware_code ||
                      "// No microcontroller firmware attached."}
                  </pre>
                </div>
              )}
            </div>

            {/* Bottom Bundle Action */}
            <div className="flex shrink-0 items-center gap-2 border-t border-white/75 bg-white/50 p-3.5 dark:border-white/10 dark:bg-white/[0.02]">
              {project.bundle_url ? (
                <a
                  href={project.bundle_url}
                  download={`${project.slug}-kit.zip`}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[#0B132B] px-4 font-mono text-xs font-medium text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] transition-all hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white"
                >
                  <Package className="size-4" />
                  <span>Download Maker Kit Bundle (.ZIP)</span>
                </a>
              ) : project.stl_url || project.glb_url ? (
                <a
                  href={project.stl_url || project.glb_url || "#"}
                  download={`${project.slug}.${project.stl_url ? "stl" : "glb"}`}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[#0B132B] px-4 font-mono text-xs font-medium text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] transition-all hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white"
                >
                  <Download className="size-4" />
                  <span>Download 3D Model Files</span>
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
