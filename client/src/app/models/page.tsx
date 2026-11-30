"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Box,
  Cpu,
  Code2,
  Download,
  Eye,
  FolderKanban,
  Printer,
  Search,
  Star,
  Upload,
  Database,
  HardDrive,
} from "lucide-react";
import AppSidebar from "@/components/layout/AppSidebar";
import ProjectDetailModal from "@/components/catalog/ProjectDetailModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  CATEGORY_META,
  type CatalogLoadResult,
  type CatalogProject,
  loadCatalogProjects,
} from "@/lib/catalog";

const CATEGORY_TABS = [
  { id: "all", label: "All Kits" },
  { id: "deskbot", label: "Deskbots" },
  { id: "keychain", label: "Keychains" },
  { id: "cad_project", label: "CAD Projects" },
  { id: "3d_model", label: "3D Models" },
  { id: "enclosure", label: "Enclosures" },
] as const;

const glassCard =
  "rounded-2xl border border-white/80 bg-white/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.16)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const secondaryBtn =
  "rounded-xl border border-white/80 bg-white/75 font-mono text-xs text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

const primaryLinkBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#0B132B] px-4 font-mono text-xs font-medium text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] transition-all hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white";

export default function ModelsPage() {
  const [catalogState, setCatalogState] = useState<CatalogLoadResult>({
    projects: [],
    backend: "local",
    supabaseConfigured: false,
  });
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeProject, setActiveProject] = useState<CatalogProject | null>(
    null,
  );

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    const res = await loadCatalogProjects({ publishedOnly: true });
    setCatalogState(res);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const filteredProjects = catalogState.projects.filter(
    (project: CatalogProject) => {
      if (categoryFilter !== "all" && project.category !== categoryFilter) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        project.title.toLowerCase().includes(q) ||
        project.tagline.toLowerCase().includes(q) ||
        project.tags.some((t: string) => t.toLowerCase().includes(q)) ||
        project.components.some((c: { name: string }) =>
          c.name.toLowerCase().includes(q),
        )
      );
    },
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground">
      <AppSidebar />

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Storefront Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/75 bg-white/50 px-6 py-3 backdrop-blur-xl dark:border-white/10 dark:bg-[#0A1228]/55">
          <div className="flex min-w-0 items-center gap-3">
            <h1 className="whitespace-nowrap font-mono text-sm font-semibold tracking-wide text-[#0B132B] dark:text-[#F1F7FF]">
              MODELS & DIY KITS
            </h1>
            <span className="text-[#0B132B]/30 dark:text-white/25">/</span>
            <span className="truncate font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
              Open CAD Designs, Deskbots & Firmware Kits
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Box */}
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 size-3.5 text-[#0B132B]/45 dark:text-white/45" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, ESP32, OLED..."
                className="h-9 w-48 rounded-full border-white/80 bg-white/75 pl-8 pr-3 font-mono text-xs text-[#0B132B] placeholder:text-[#0B132B]/40 focus-visible:border-[#00A2FF]/60 focus-visible:ring-2 focus-visible:ring-[#00A2FF]/20 xl:w-56 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35"
              />
            </div>

            {/* Category Filter Pills */}
            <div
              role="toolbar"
              aria-label="Filter projects by category"
              className="inline-flex items-center gap-1 overflow-x-auto rounded-full border border-white/80 bg-[#DCEBF5]/75 p-1 font-mono text-[11px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] dark:border-white/10 dark:bg-white/[0.06] dark:shadow-none"
            >
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={categoryFilter === tab.id}
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`whitespace-nowrap rounded-full px-3 py-1 transition-all ${
                    categoryFilter === tab.id
                      ? "bg-white font-semibold text-[#0B132B] shadow-[0_2px_10px_rgba(0,40,90,0.12)] dark:bg-[#F1F7FF] dark:text-[#0B132B]"
                      : "text-[#0B132B]/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Link href="/studio" className={primaryLinkBtn}>
              <Upload className="size-3.5" />
              <span>Upload Studio</span>
            </Link>
          </div>
        </header>

        {/* Sub-info Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/60 bg-white/35 px-6 py-2 font-mono text-[11px] text-[#0B132B]/65 backdrop-blur-md dark:border-white/10 dark:bg-[#0A1228]/35 dark:text-[#F1F7FF]/65">
          <div className="flex items-center gap-2">
            {catalogState.backend === "supabase" ? (
              <Database className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <HardDrive className="size-3.5 text-[#00A2FF]" />
            )}
            <span>
              {filteredProjects.length} buildable kit
              {filteredProjects.length === 1 ? "" : "s"} shown · Includes 3D CAD
              (.GLB/.STL/.STEP), Hardware BOM & Runnable Code
            </span>
          </div>
          <Link
            href="/history"
            className="whitespace-nowrap font-medium text-[#0077CC] hover:underline dark:text-[#5CC8FF]"
          >
            View Generation History →
          </Link>
        </div>

        {/* Storefront Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="py-20 text-center font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
              Loading sellable projects & maker kits...
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="flex flex-col items-center justify-center space-y-3 py-24 text-center">
              <div className="flex size-16 items-center justify-center rounded-2xl border border-white/85 bg-white/60 text-[#00A2FF] shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_16px_40px_-16px_rgba(0,40,90,0.22)] backdrop-blur-xl dark:border-white/15 dark:bg-[#0A1228]/60">
                <FolderKanban className="size-7" />
              </div>
              <h3 className="font-mono text-sm font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                No Matching Kits Found
              </h3>
              <p className="max-w-sm font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                Try clearing your category filter or search term, or upload a
                new DIY project in Creator Studio.
              </p>
              <Link href="/studio" className={`mt-1 px-5 ${primaryLinkBtn}`}>
                Open Upload Studio
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProjects.map((project: CatalogProject) => {
                const cat = CATEGORY_META[project.category] || {
                  shortLabel: project.category,
                  accentClass:
                    "bg-[#00A2FF]/15 border-[#00A2FF]/35 text-[#0077CC] dark:text-[#5CC8FF]",
                };

                return (
                  <div
                    key={project.id}
                    onClick={() => setActiveProject(project)}
                    className={`${glassCard} group flex cursor-pointer flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#00A2FF]/45 hover:shadow-[0_14px_32px_-12px_rgba(0,80,160,0.22)] dark:hover:border-[#00A2FF]/40`}
                  >
                    {/* Cover Thumbnail */}
                    <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden border-b border-white/70 bg-[#DCEBF5]/60 dark:border-white/10 dark:bg-[#0B132B]/75">
                      {project.thumbnail_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={project.thumbnail_url}
                          alt={project.title}
                          className="h-full w-full object-contain p-1.5 transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <Box className="size-10 text-[#0B132B]/25 dark:text-white/25" />
                      )}

                      {/* Top Badges */}
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] backdrop-blur-md ${cat.accentClass}`}
                        >
                          {cat.shortLabel}
                        </span>
                        {project.is_featured && (
                          <span className="flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-400/20 px-2 py-0.5 font-mono text-[10px] text-amber-800 backdrop-blur-md dark:text-amber-200">
                            <Star className="size-2.5 fill-amber-400 text-amber-500" />
                            <span>Featured</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Card Details */}
                    <div className="flex flex-1 flex-col justify-between space-y-3 p-4">
                      <div className="space-y-1.5">
                        <h3 className="line-clamp-1 font-sans text-[13px] font-semibold leading-snug text-[#0B132B] dark:text-[#F1F7FF]">
                          {project.title}
                        </h3>
                        <p className="line-clamp-2 min-h-[2.25rem] text-[11px] leading-relaxed text-[#0B132B]/65 dark:text-[#F1F7FF]/65">
                          {project.tagline || project.description}
                        </p>

                        {/* Hardware Components Preview */}
                        {project.components.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {project.components
                              .slice(0, 3)
                              .map((comp: { name: string }, idx: number) => (
                                <span
                                  key={idx}
                                  className="max-w-[140px] truncate rounded-md border border-[#0B132B]/10 bg-white/70 px-1.5 py-0.5 font-mono text-[10px] text-[#0077CC] dark:border-white/10 dark:bg-white/[0.06] dark:text-[#7DD3FC]"
                                >
                                  {comp.name}
                                </span>
                              ))}
                            {project.components.length > 3 && (
                              <span className="rounded-md bg-[#0B132B]/5 px-1.5 py-0.5 font-mono text-[10px] text-[#0B132B]/55 dark:bg-white/[0.06] dark:text-white/55">
                                +{project.components.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <Separator className="mb-2.5 bg-[#0B132B]/10 dark:bg-white/10" />
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <div className="flex items-center gap-2 text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                            <span
                              className="flex items-center gap-1"
                              title="Print Time"
                            >
                              <Printer className="size-3 text-[#00A2FF]" />
                              {project.print_time || project.difficulty}
                            </span>
                            {project.components.length > 0 && (
                              <span
                                className="flex items-center text-[#0077CC] dark:text-[#7DD3FC]"
                                title="Includes BOM"
                              >
                                <Cpu className="size-3" />
                              </span>
                            )}
                            {(project.cad_code || project.firmware_code) && (
                              <span
                                className="flex items-center text-emerald-600 dark:text-emerald-400"
                                title="Includes CAD & Firmware Code"
                              >
                                <Code2 className="size-3" />
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveProject(project);
                              }}
                              title="Inspect 3D Model, Components & Code"
                              className={`h-7 gap-1 px-2.5 text-[10px] ${secondaryBtn}`}
                            >
                              <Eye className="size-3 text-[#00A2FF]" />
                              <span>Inspect</span>
                            </Button>
                            {project.bundle_url && (
                              <a
                                href={project.bundle_url}
                                download={`${project.slug}-kit.zip`}
                                onClick={(e) => e.stopPropagation()}
                                title="Download ZIP Kit (STL + CAD + Firmware)"
                                className={`inline-flex size-7 items-center justify-center transition-colors ${secondaryBtn}`}
                              >
                                <Download className="size-3.5 text-[#00A2FF]" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {activeProject && (
          <ProjectDetailModal
            project={activeProject}
            onClose={() => setActiveProject(null)}
          />
        )}
      </main>
    </div>
  );
}
