"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Box,
  Check,
  Copy,
  FolderOpen,
  Loader2,
  Pencil,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CadDesign } from "@/hooks/useCadDesign";
import {
  deleteProject,
  duplicateProject,
  getProject,
  listProjects,
  renameProject,
  saveTemplateProject,
  type ProjectFull,
  type ProjectSummary,
} from "@/lib/cadProjects";

interface ProjectsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  design: CadDesign | null;
  /** The prompt in the left panel, saved with a template design. */
  prompt: string;
  /** Opens a saved project in the workspace. Rejects with a message on failure. */
  onOpenProject: (project: ProjectFull) => Promise<void>;
  onSaved: (projectId: string) => void;
  onDeleted: (projectId: string) => void;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const secondaryBtn =
  "border-white/80 bg-white/75 font-mono text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

const primaryBtn =
  "bg-[#0B132B] font-mono text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white";

const glassInput =
  "rounded-xl border-white/80 bg-white/75 font-mono text-xs text-[#0B132B] placeholder:text-[#0B132B]/40 focus-visible:border-[#00A2FF]/60 focus-visible:ring-2 focus-visible:ring-[#00A2FF]/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35";

function describe(p: ProjectSummary): string {
  const kind =
    p.mode === "template"
      ? "Template"
      : p.mode === "design"
        ? "AI design"
        : p.mode;
  const when = p.updated ? new Date(p.updated).toLocaleString() : "";
  return [kind, p.part_type, when].filter(Boolean).join(" · ");
}

function message(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

export default function ProjectsDialog({
  isOpen,
  onClose,
  design,
  prompt,
  onOpenProject,
  onSaved,
  onDeleted,
}: ProjectsDialogProps) {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [saveName, setSaveName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  // Reload the list whenever the dialog opens, and after every change.
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    listProjects(controller.signal)
      .then((data) => {
        setProjects(data);
        setLoadError(null);
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setLoadError(message(e, "Could not load your projects."));
      });
    return () => controller.abort();
  }, [isOpen, reloadKey]);

  const refresh = () => setReloadKey((k) => k + 1);

  // Projects without a built design have nothing to open.
  const built = (projects ?? []).filter((p) => p.last_build_id);
  const loading = projects === null && loadError === null;

  const handleSave = async () => {
    if (!design || saving) return;
    const name = saveName.trim() || prompt.trim().slice(0, 40) || "My design";
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      let id: string;
      if (design.source === "agent" && design.projectId) {
        // The engine already saved this design; only the name is new.
        await renameProject(design.projectId, name);
        id = design.projectId;
      } else {
        id = await saveTemplateProject({
          design,
          name,
          prompt,
          existingId: design.projectId,
        });
      }
      onSaved(id);
      setSaveName("");
      setSaveMessage(`Saved as "${name}".`);
      refresh();
    } catch (e) {
      setSaveError(message(e, "Could not save the design."));
    } finally {
      setSaving(false);
    }
  };

  const handleOpen = async (summary: ProjectSummary) => {
    setBusyId(summary.id);
    setRowError(null);
    try {
      const full = await getProject(summary.id);
      await onOpenProject(full);
      onClose();
    } catch (e) {
      setRowError(message(e, "Could not open that project."));
    } finally {
      setBusyId(null);
    }
  };

  const handleRename = async (id: string) => {
    const name = renameText.trim();
    if (!name) {
      setRenamingId(null);
      return;
    }
    setBusyId(id);
    setRowError(null);
    try {
      await renameProject(id, name);
      setRenamingId(null);
      refresh();
    } catch (e) {
      setRowError(message(e, "Could not rename that project."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (id: string) => {
    setBusyId(id);
    setRowError(null);
    try {
      await duplicateProject(id);
      refresh();
    } catch (e) {
      setRowError(message(e, "Could not duplicate that project."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setRowError(null);
    try {
      await deleteProject(id);
      setConfirmDeleteId(null);
      onDeleted(id);
      refresh();
    } catch (e) {
      setRowError(message(e, "Could not delete that project."));
    } finally {
      setBusyId(null);
    }
  };

  const saveLabel =
    design?.source === "agent" ? "Save with this name" : "Save design";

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
            role="dialog"
            aria-modal="true"
            aria-label="My projects"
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
                <FolderOpen className="size-4 text-[#00A2FF]" />
                <h3 className="font-sans text-sm font-semibold">My Projects</h3>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={onClose}
                aria-label="Close projects"
                className={`size-8 rounded-full ${secondaryBtn}`}
              >
                <X className="size-4" />
              </Button>
            </div>

            {/* Save current design */}
            {design && (
              <div className="space-y-2 border-b border-white/75 px-5 py-3.5 dark:border-white/10">
                <p className="text-[11px] opacity-70">
                  {design.source === "agent"
                    ? "AI designs are saved automatically. Give this one a name."
                    : "Save this template design so you can reopen it later."}
                </p>
                <div className="flex gap-2">
                  <Input
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void handleSave();
                    }}
                    placeholder={prompt.trim().slice(0, 40) || "Project name"}
                    aria-label="Project name"
                    className={`h-8 flex-1 ${glassInput}`}
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className={`h-8 shrink-0 gap-1.5 rounded-full px-3.5 text-[11px] ${primaryBtn}`}
                  >
                    {saving ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    <span>{saveLabel}</span>
                  </Button>
                </div>
                {saveMessage && (
                  <p
                    role="status"
                    className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400"
                  >
                    <Check className="size-3.5" />
                    {saveMessage}
                  </p>
                )}
                {saveError && (
                  <p
                    role="alert"
                    className="flex items-start gap-1.5 text-[11px] text-destructive"
                  >
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                    {saveError}
                  </p>
                )}
              </div>
            )}

            {/* List */}
            <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
              {loading && (
                <div className="flex items-center justify-center gap-2 py-8 text-xs opacity-70">
                  <Loader2 className="size-4 animate-spin text-[#00A2FF]" />
                  <span>Loading projects...</span>
                </div>
              )}

              {loadError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <div className="space-y-1.5">
                    <p>{loadError}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setLoadError(null);
                        refresh();
                      }}
                      className="font-semibold underline"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              )}

              {rowError && (
                <p
                  role="alert"
                  className="flex items-start gap-1.5 text-[11px] text-destructive"
                >
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                  {rowError}
                </p>
              )}

              {projects && built.length === 0 && (
                <div className="py-8 text-center text-xs opacity-60">
                  No saved designs yet. Build a part, then save it here.
                </div>
              )}

              {built.map((p) => {
                const busy = busyId === p.id;
                const renaming = renamingId === p.id;
                const confirming = confirmDeleteId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`${glassCard} flex items-center gap-3 p-3`}
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/80 bg-white/70 dark:border-white/12 dark:bg-white/[0.06]">
                      <Box className="size-4 text-[#00A2FF]" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      {renaming ? (
                        <Input
                          autoFocus
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void handleRename(p.id);
                            if (e.key === "Escape") {
                              e.stopPropagation();
                              setRenamingId(null);
                            }
                          }}
                          onBlur={() => void handleRename(p.id)}
                          aria-label="New project name"
                          className={`h-7 ${glassInput}`}
                        />
                      ) : (
                        <p className="truncate font-sans text-xs font-semibold">
                          {p.name}
                        </p>
                      )}
                      <p className="truncate text-[11px] opacity-60">
                        {describe(p)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {busy ? (
                        <Loader2 className="mx-2 size-4 animate-spin text-[#00A2FF]" />
                      ) : confirming ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void handleDelete(p.id)}
                            className="h-7 rounded-full bg-destructive px-3 font-mono text-[11px] text-white hover:bg-destructive/90"
                          >
                            Delete
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmDeleteId(null)}
                            className={`h-7 rounded-full px-3 text-[11px] ${secondaryBtn}`}
                          >
                            Keep
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void handleOpen(p)}
                            className={`h-7 rounded-full px-3 text-[11px] ${primaryBtn}`}
                          >
                            Open
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Rename ${p.name}`}
                            title="Rename"
                            onClick={() => {
                              setRenamingId(p.id);
                              setRenameText(p.name);
                            }}
                            className={`size-7 rounded-full ${secondaryBtn}`}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Duplicate ${p.name}`}
                            title="Duplicate"
                            onClick={() => void handleDuplicate(p.id)}
                            className={`size-7 rounded-full ${secondaryBtn}`}
                          >
                            <Copy className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Delete ${p.name}`}
                            title="Delete"
                            onClick={() => setConfirmDeleteId(p.id)}
                            className={`size-7 rounded-full ${secondaryBtn} hover:border-rose-500/40 hover:bg-rose-500/15`}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
