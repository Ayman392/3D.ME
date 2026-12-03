"use client";

import React, { useCallback, useState } from "react";
import {
  AlertTriangle,
  Box,
  FolderOpen,
  Loader2,
  Ruler,
  Sliders,
  X,
} from "lucide-react";
import AppSidebar from "@/components/layout/AppSidebar";
import { Button } from "@/components/ui/button";
import CadSettingsModal from "@/app/cad/CadSettingsModal";
import FitTestModal, { type FitTestSliceItem } from "@/app/cad/FitTestModal";
import DesignModeLeftPanel from "@/app/cad/DesignModeLeftPanel";
import DesignModeRightPanel, {
  type RightPanelValidationIssue,
} from "@/app/cad/DesignModeRightPanel";
import ModelViewer from "@/components/viewer/ModelViewer";
import ComponentLibraryDialog, {
  type LibraryComponent,
} from "@/app/cad/ComponentLibraryDialog";
import AiEditBox from "@/app/cad/AiEditBox";
import ParametersPanel from "@/app/cad/ParametersPanel";
import ProjectsDialog from "@/app/cad/ProjectsDialog";
import { Progress } from "@/components/ui/progress";
import { useCadDesign, type DesignMode } from "@/hooks/useCadDesign";
import { usePhotoAnalysis } from "@/hooks/usePhotoAnalysis";
import { exportDesign } from "@/lib/cadExport";
import { designFromProject, type ProjectFull } from "@/lib/cadProjects";

const MODES: Array<{ value: DesignMode; label: string; hint: string }> = [
  {
    value: "auto",
    label: "Auto",
    hint: "Try a template, then the AI designer",
  },
  { value: "template", label: "Template", hint: "Fast, standard parts only" },
  { value: "agent", label: "AI designer", hint: "Free-form parts, slower" },
];

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const noop = () => {};
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Reads the hardware list saved in a project, ignoring anything malformed. */
function parseComponents(value: unknown): LibraryComponent[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (c): c is LibraryComponent =>
      !!c &&
      typeof c === "object" &&
      typeof (c as LibraryComponent).id === "string" &&
      typeof (c as LibraryComponent).name === "string" &&
      Array.isArray((c as LibraryComponent).size) &&
      (c as LibraryComponent).size.length === 3,
  );
}

export default function CadPage() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fitTestOpen, setFitTestOpen] = useState(false);
  const [slices] = useState<FitTestSliceItem[]>([]);

  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<DesignMode>("auto");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [rotation, setRotation] = useState<
    [number, number, number] | undefined
  >();

  const [dimensionsConfirmed, setDimensionsConfirmed] = useState(false);
  const [components, setComponents] = useState<LibraryComponent[]>([]);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const {
    phase,
    design,
    error,
    progress,
    progressText,
    isDesigning,
    generate,
    cancel,
    isRebuilding,
    rebuildError,
    canUndo,
    canRedo,
    applyParameters,
    undo,
    redo,
    resetParameters,
    isEditing,
    editProgress,
    editError,
    applyEdit,
    cancelEdit,
    loadDesign,
    reset,
  } = useCadDesign();
  const analysis = usePhotoAnalysis();
  const {
    analyze: analyzePhoto,
    clear: clearAnalysis,
    projectId: analysisProjectId,
    detectedLabels,
    measurements,
    checklist,
    partType,
    allMeasured,
  } = analysis;

  const runDesign = useCallback(
    (text: string, designMode: DesignMode, confirmed: boolean) => {
      setRotation(undefined);
      void generate({
        prompt: text,
        // Photos and hardware to fit around can only be used by the AI designer.
        mode:
          (photoUrl || components.length > 0) && designMode === "auto"
            ? "agent"
            : designMode,
        components: components.length > 0 ? components : undefined,
        imageBase64: photoUrl ?? undefined,
        projectId: analysisProjectId ?? undefined,
        photoFeatures: detectedLabels.length > 0 ? detectedLabels : undefined,
        measurements:
          Object.keys(measurements).length > 0 ? measurements : undefined,
        dimensionsConfirmed: checklist.length > 0 ? confirmed : undefined,
      });
    },
    [
      generate,
      photoUrl,
      components,
      analysisProjectId,
      detectedLabels,
      measurements,
      checklist.length,
    ],
  );

  const handleGenerate = useCallback(() => {
    const text = prompt.trim();
    if (!text || isDesigning) return;
    runDesign(text, mode, dimensionsConfirmed);
  }, [prompt, mode, isDesigning, dimensionsConfirmed, runDesign]);

  const handleConfirmMeasurements = useCallback(() => {
    if (isDesigning) return;
    if (!allMeasured) {
      setPhotoError("Enter every measurement above before confirming.");
      return;
    }
    setPhotoError(null);
    setDimensionsConfirmed(true);
    const fallback = partType
      ? `Recreate the ${partType} shown in the reference photo.`
      : "Recreate the part shown in the reference photo.";
    runDesign(prompt.trim() || fallback, "agent", true);
  }, [isDesigning, allMeasured, partType, prompt, runDesign]);

  const handlePhotoSelected = useCallback(
    (file: File) => {
      if (!PHOTO_TYPES.includes(file.type)) {
        setPhotoError("Please choose a JPG, PNG or WebP image.");
        return;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setPhotoError(
          "That photo is larger than 8 MB. Please choose a smaller one.",
        );
        return;
      }
      setPhotoError(null);
      setDimensionsConfirmed(false);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") setPhotoUrl(reader.result);
      };
      reader.onerror = () => setPhotoError("Could not read that photo.");
      reader.readAsDataURL(file);
      void analyzePhoto(file);
    },
    [analyzePhoto],
  );

  const handleAddComponent = useCallback((component: LibraryComponent) => {
    setComponents((prev) =>
      prev.some((c) => c.id === component.id) ? prev : [...prev, component],
    );
  }, []);

  const handleRemoveComponent = useCallback((id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const handleOpenProject = useCallback(
    async (project: ProjectFull) => {
      const opened = await designFromProject(project);
      reset();
      loadDesign(opened);
      setRotation(undefined);
      setPhotoUrl(null);
      setPhotoError(null);
      setDimensionsConfirmed(false);
      clearAnalysis();
      const spec = project.spec ?? {};
      setPrompt(typeof spec.prompt === "string" ? spec.prompt : "");
      setComponents(parseComponents(spec.components));
    },
    [reset, loadDesign, clearAnalysis],
  );

  const handleProjectSaved = useCallback(
    (projectId: string) => {
      if (design) loadDesign({ ...design, projectId });
    },
    [design, loadDesign],
  );

  const handleProjectDeleted = useCallback(
    (projectId: string) => {
      if (!design || design.projectId !== projectId) return;
      // An AI design lives inside its project, so deleting it clears the workspace.
      if (design.source === "agent") reset();
      else loadDesign({ ...design, projectId: null });
    },
    [design, loadDesign, reset],
  );

  const handleRemovePhoto = useCallback(() => {
    setPhotoUrl(null);
    setPhotoError(null);
    setDimensionsConfirmed(false);
    clearAnalysis();
  }, [clearAnalysis]);

  const handleFixIssue = useCallback(
    (issue: RightPanelValidationIssue) => {
      if (isDesigning || isEditing) return;
      // An AI design is edited in place, so the part is not rebuilt from scratch.
      if (design?.source === "agent" && design.projectId) {
        void applyEdit(`Fix this problem in the design: ${issue.msg}`);
        return;
      }
      const text = prompt.trim();
      if (!text) return;
      runDesign(
        `${text}\n\nFix this problem in the design: ${issue.msg}`,
        "agent",
        dimensionsConfirmed,
      );
    },
    [
      design,
      prompt,
      isDesigning,
      isEditing,
      dimensionsConfirmed,
      applyEdit,
      runDesign,
    ],
  );

  const handleRotateForBestPrint = useCallback(
    (part: string) => {
      const euler = design?.overhangs[part]?.rotation_euler_deg;
      if (euler) setRotation(euler);
    },
    [design],
  );

  const downloadFile = useCallback(
    (url: string | undefined, filename: string) => {
      if (!url) return;
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    },
    [],
  );

  const handleExport = useCallback(async () => {
    if (!design || isExporting) return;
    setIsExporting(true);
    setExportError(null);
    try {
      await exportDesign(
        design,
        prompt.trim() || design.template || "cad-design",
      );
    } catch (e) {
      setExportError(
        e instanceof Error ? e.message : "The export failed. Please try again.",
      );
    } finally {
      setIsExporting(false);
    }
  }, [design, isExporting, prompt]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-foreground">
      <AppSidebar />

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/75 bg-white/50 px-6 backdrop-blur-xl dark:border-white/10 dark:bg-[#0A1228]/55">
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-sm font-semibold tracking-wide text-[#0B132B] dark:text-[#F1F7FF]">
              CAD & PRECISION FIT
            </h1>
            <span className="text-[#0B132B]/30 dark:text-white/25">/</span>
            <span className="font-mono text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
              Parametric & Dimensional Workspace
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Design mode"
              className="flex items-center gap-0.5 rounded-full border border-white/80 bg-white/75 p-0.5 dark:border-white/12 dark:bg-white/[0.06]"
            >
              {MODES.map((m) => (
                <Button
                  key={m.value}
                  type="button"
                  size="sm"
                  variant={mode === m.value ? "default" : "ghost"}
                  title={m.hint}
                  aria-pressed={mode === m.value}
                  disabled={isDesigning}
                  onClick={() => setMode(m.value)}
                  className="h-7 rounded-full px-3 font-mono text-xs"
                >
                  {m.label}
                </Button>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setProjectsOpen(true)}
              className="h-8 gap-1.5 rounded-full border-white/80 bg-white/75 px-3.5 font-mono text-xs text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]"
            >
              <FolderOpen className="size-3.5 text-[#00A2FF]" />
              <span>Projects</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFitTestOpen(true)}
              className="h-8 gap-1.5 rounded-full border-white/80 bg-white/75 px-3.5 font-mono text-xs text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]"
            >
              <Ruler className="size-3.5 text-[#00A2FF]" />
              <span>Fit Test</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSettingsOpen(true)}
              className="h-8 gap-1.5 rounded-full border-white/80 bg-white/75 px-3.5 font-mono text-xs text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]"
            >
              <Sliders className="size-3.5 text-[#00A2FF]" />
              <span>CAD Settings</span>
            </Button>
          </div>
        </header>

        {(photoError ?? exportError) && (
          <div
            role="alert"
            className="shrink-0 border-b border-destructive/30 bg-destructive/10 px-6 py-2 font-mono text-xs text-destructive"
          >
            {photoError ?? exportError}
          </div>
        )}

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <aside className="w-[320px] shrink-0 overflow-y-auto border-r border-white/75 p-3.5 dark:border-white/10">
            {analysis.status !== "idle" && (
              <div
                role={analysis.status === "error" ? "alert" : "status"}
                className={`mb-2 rounded-xl border px-3 py-2 font-mono text-[11px] ${
                  analysis.status === "error"
                    ? "border-destructive/30 bg-destructive/10 text-destructive"
                    : "border-white/80 bg-white/65 text-[#0B132B]/80 dark:border-white/12 dark:bg-white/[0.05] dark:text-[#F1F7FF]/80"
                }`}
              >
                {analysis.status === "analyzing" && (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="size-3.5 animate-spin text-[#00A2FF]" />
                    Analyzing photo...
                  </span>
                )}
                {analysis.status === "error" && analysis.error}
                {analysis.status === "done" && (
                  <>
                    Detected: {analysis.partType ?? "part"}
                    {analysis.notes ? `. ${analysis.notes}` : ""}
                  </>
                )}
              </div>
            )}
            <DesignModeLeftPanel
              prompt={prompt}
              onChangePrompt={setPrompt}
              referencePhotoUrl={photoUrl}
              onPhotoSelected={handlePhotoSelected}
              onRemovePhoto={handleRemovePhoto}
              detectedFeatures={analysis.features}
              onToggleFeature={analysis.toggleFeature}
              components={components.map((c) => ({
                id: c.id,
                name: c.name,
                size: c.size,
                anchor: "center",
                source: c.source,
              }))}
              onAddComponent={() => setLibraryOpen(true)}
              onRemoveComponent={handleRemoveComponent}
              onChangeAnchor={noop}
              missingMeasurements={analysis.checklist}
              missingValues={analysis.values}
              onSetMissingValue={analysis.setValue}
              onSubmitMissingMeasurements={handleConfirmMeasurements}
              onGenerateDesign={handleGenerate}
              isDesigning={isDesigning}
              designProgressText={progressText}
              onOpenBrainSettings={() => setSettingsOpen(true)}
            />
          </aside>

          <section className="relative min-w-0 flex-1">
            {phase === "done" && design?.viewerUrl ? (
              <ModelViewer
                key={design.viewerUrl}
                glbUrl={design.viewerUrl}
                modelName={design.label}
                rotationEuler={rotation}
              />
            ) : (
              <div className="flex h-full items-center justify-center p-6">
                <div className="w-full max-w-sm space-y-3 rounded-2xl border border-white/80 bg-white/60 p-6 text-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/10 dark:bg-white/[0.05] dark:shadow-none">
                  {isDesigning ? (
                    <>
                      <h2 className="font-mono text-sm font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                        Designing your part
                      </h2>
                      <Progress value={progress} className="w-full" />
                      <p className="font-mono text-xs text-[#0B132B]/65 dark:text-[#F1F7FF]/65">
                        {progressText || "Working..."}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={cancel}
                        className="h-8 gap-1.5 rounded-full px-3.5 font-mono text-xs"
                      >
                        <X className="size-3.5" />
                        <span>Cancel</span>
                      </Button>
                    </>
                  ) : phase === "error" ? (
                    <>
                      <AlertTriangle className="mx-auto size-5 text-destructive" />
                      <h2 className="font-mono text-sm font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                        The design could not be built
                      </h2>
                      <p
                        role="alert"
                        className="font-mono text-xs text-[#0B132B]/65 dark:text-[#F1F7FF]/65"
                      >
                        {error}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleGenerate}
                        className="h-8 rounded-full px-3.5 font-mono text-xs"
                      >
                        Try again
                      </Button>
                    </>
                  ) : phase === "done" ? (
                    <>
                      <Box className="mx-auto size-5 text-[#00A2FF]" />
                      <h2 className="font-mono text-sm font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                        Design ready
                      </h2>
                      <p className="font-mono text-xs text-[#0B132B]/65 dark:text-[#F1F7FF]/65">
                        No 3D preview is available for this design. Use the
                        panel on the right to download its files.
                      </p>
                    </>
                  ) : (
                    <>
                      <Box className="mx-auto size-5 text-[#00A2FF]" />
                      <h2 className="font-mono text-sm font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
                        Describe a part to begin
                      </h2>
                      <p className="font-mono text-xs text-[#0B132B]/65 dark:text-[#F1F7FF]/65">
                        Type what you need, pick a quick preset, or add a photo
                        of the object.
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
          </section>

          {phase === "done" && design && (
            <aside className="flex w-[340px] shrink-0 flex-col overflow-y-auto border-l border-white/75 dark:border-white/10">
              {design.source === "template" &&
                design.template &&
                design.parameters && (
                  <ParametersPanel
                    key={design.viewerUrl ?? design.jobId}
                    template={design.template}
                    values={design.parameters}
                    busy={isRebuilding}
                    error={rebuildError}
                    canUndo={canUndo}
                    canRedo={canRedo}
                    onApply={(changes) => void applyParameters(changes)}
                    onUndo={() => void undo()}
                    onRedo={() => void redo()}
                    onReset={() => void resetParameters()}
                  />
                )}
              {design.source === "agent" && design.projectId && (
                <AiEditBox
                  onSubmit={applyEdit}
                  onCancel={cancelEdit}
                  busy={isEditing}
                  progressText={editProgress}
                  error={editError}
                />
              )}
              <DesignModeRightPanel
                validation={design.validation}
                overhangs={design.overhangs}
                iterations={design.iterations}
                parts={design.parts}
                files={design.files}
                onFixIssue={handleFixIssue}
                onRotateForBestPrint={handleRotateForBestPrint}
                onDownloadPart={downloadFile}
                onExport={() => void handleExport()}
                isExporting={isExporting}
                onOpenFitTest={() => setFitTestOpen(true)}
              />
            </aside>
          )}
        </div>
      </main>

      <CadSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <ProjectsDialog
        isOpen={projectsOpen}
        onClose={() => setProjectsOpen(false)}
        design={phase === "done" ? design : null}
        prompt={prompt}
        onOpenProject={handleOpenProject}
        onSaved={handleProjectSaved}
        onDeleted={handleProjectDeleted}
      />

      <ComponentLibraryDialog
        isOpen={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        addedIds={components.map((c) => c.id)}
        onAdd={handleAddComponent}
      />

      <FitTestModal
        isOpen={fitTestOpen}
        onClose={() => setFitTestOpen(false)}
        slices={slices}
        projectName="CAD Precision Fit"
      />
    </div>
  );
}
