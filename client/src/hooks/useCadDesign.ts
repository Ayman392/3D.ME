"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CadApiError,
  designFromTemplate,
  engineUrl,
  pollAgentJob,
  rebuildTemplate,
  startAgentDesign,
  startAgentEdit,
  type AgentJob,
  type IterationRecord,
  type OverhangRecommendation,
  type PartFiles,
  type TemplateDesignResult,
  type ValidationReport,
} from "@/lib/cadApi";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

/** auto = try a template first, then hand over to the AI designer. */
export type DesignMode = "auto" | "template" | "agent";

export type DesignPhase = "idle" | "designing" | "done" | "error";

/** One finished design, shaped for the viewport and the right panel. */
export interface CadDesign {
  source: "template" | "agent";
  jobId: string;
  projectId: string | null;
  template: string | null;
  parameters: Record<string, unknown> | null;
  /** Browser URL of the model to show in the 3D viewer. */
  viewerUrl: string | null;
  parts: string[];
  /** Part name -> browser URLs of its STL / STEP / GLB files. */
  files: Record<string, PartFiles>;
  validation: ValidationReport;
  overhangs: Record<string, OverhangRecommendation>;
  iterations: IterationRecord[];
  notices: string[];
  label: string;
}

export interface GenerateInput {
  prompt: string;
  mode?: DesignMode;
  components?: Array<Record<string, unknown>>;
  measurements?: Record<string, number>;
  photoFeatures?: string[];
  imageBase64?: string;
  dimensionsConfirmed?: boolean;
  projectId?: string;
}

/* ------------------------------------------------------------------ */
/* Mapping: engine results -> CadDesign                                */
/* ------------------------------------------------------------------ */

const EMPTY_VALIDATION: ValidationReport = {
  valid: true,
  errors: [],
  warnings: [],
  infos: [],
};

function absolutePartFiles(files: PartFiles): PartFiles {
  const out: PartFiles = {};
  if (files.glb) out.glb = engineUrl(files.glb);
  if (files.stl) out.stl = engineUrl(files.stl);
  if (files.step) out.step = engineUrl(files.step);
  return out;
}

export function designFromTemplateResult(r: TemplateDesignResult): CadDesign {
  const name = r.template ?? "part";
  const notices = r.clamping_notices ?? [];
  const files = absolutePartFiles({
    glb: r.glb_url,
    stl: r.stl_url,
    step: r.step_url,
  });

  return {
    source: "template",
    jobId: r.job_id,
    projectId: null,
    template: r.template,
    parameters: r.parameters ?? null,
    viewerUrl: files.glb ?? null,
    parts: [name],
    files: { [name]: files },
    // Templates are built as valid solids; the engine returns no scorecard,
    // so parameter adjustments are shown as informational notes.
    validation: {
      ...EMPTY_VALIDATION,
      infos: notices.map((msg) => ({ level: "info" as const, msg })),
    },
    overhangs: {},
    iterations: [],
    notices,
    label: r.verified ? "verified template" : "template",
  };
}

export function designFromAgentJob(job: AgentJob): CadDesign {
  const result = job.result;
  const files: Record<string, PartFiles> = {};
  let assembled: string | null = null;

  for (const [key, value] of Object.entries(result?.files ?? {})) {
    if (typeof value === "string") {
      if (key === "assembled_glb" || key === "assembly_glb") {
        assembled = engineUrl(value);
      }
    } else {
      files[key] = absolutePartFiles(value);
    }
  }

  const parts = result?.parts ?? Object.keys(files);
  const firstGlb = parts.map((p) => files[p]?.glb).find(Boolean) ?? null;

  return {
    source: "agent",
    jobId: job.job_id,
    projectId: job.project_id ?? null,
    template: null,
    parameters: null,
    viewerUrl: assembled ?? firstGlb,
    parts,
    files,
    validation: result?.validation ?? EMPTY_VALIDATION,
    overhangs: result?.overhang_recommendations ?? {},
    iterations: result?.iteration_history ?? [],
    notices: [],
    label: result?.label ?? "AI design",
  };
}

/**
 * The engine rebuilds a template in place (same file URL), so browsers would
 * show the old model. A changing query string forces a fresh download.
 */
export function withRevision(design: CadDesign, revision: number): CadDesign {
  const tag = (url: string | undefined) =>
    url ? `${url}${url.includes("?") ? "&" : "?"}v=${revision}` : undefined;

  const files: Record<string, PartFiles> = {};
  for (const [part, f] of Object.entries(design.files)) {
    const next: PartFiles = {};
    const glb = tag(f.glb);
    const stl = tag(f.stl);
    const step = tag(f.step);
    if (glb) next.glb = glb;
    if (stl) next.stl = stl;
    if (step) next.step = step;
    files[part] = next;
  }
  return {
    ...design,
    files,
    viewerUrl: design.viewerUrl ? (tag(design.viewerUrl) ?? null) : null,
  };
}

type Params = Record<string, unknown>;

/** Parameter versions of one template design, for undo / redo / reset. */
interface ParamHistory {
  jobId: string;
  initial: Params;
  past: Params[];
  future: Params[];
}

/* ------------------------------------------------------------------ */
/* Hook                                                                */
/* ------------------------------------------------------------------ */

function isAbort(e: unknown): boolean {
  return e instanceof DOMException && e.name === "AbortError";
}

export function useCadDesign() {
  const [phase, setPhase] = useState<DesignPhase>("idle");
  const [design, setDesign] = useState<CadDesign | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState("");

  const [history, setHistory] = useState<ParamHistory | null>(null);
  const [isRebuilding, setIsRebuilding] = useState(false);
  const [rebuildError, setRebuildError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editProgress, setEditProgress] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const runRef = useRef(0);
  const editAbortRef = useRef<AbortController | null>(null);
  const editRunRef = useRef(0);

  // History belongs to one design; a new design starts with a clean slate.
  const activeHistory =
    design && history && history.jobId === design.jobId ? history : null;

  const generate = useCallback(async (input: GenerateInput) => {
    editAbortRef.current?.abort();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const runId = ++runRef.current;
    const isCurrent = () => runRef.current === runId;

    setPhase("designing");
    setError(null);
    setProgress(5);
    setProgressText("Starting design...");

    try {
      const mode = input.mode ?? "auto";

      if (mode !== "agent") {
        setProgressText("Building from parametric templates...");
        const template = await designFromTemplate(
          { prompt: input.prompt, project_id: input.projectId },
          controller.signal,
        );
        if (!isCurrent()) return;

        if (template.status === "completed") {
          setDesign(designFromTemplateResult(template));
          setProgress(100);
          setProgressText("Done");
          setPhase("done");
          return;
        }
        if (mode === "template") {
          throw new CadApiError(
            template.message ??
              "No template fits this request. Try the AI designer.",
            422,
          );
        }
        setProgress(15);
        setProgressText("No template fits. Handing over to the AI designer...");
      }

      const start = await startAgentDesign(
        {
          prompt: input.prompt,
          project_id: input.projectId,
          components: input.components,
          user_measurements: input.measurements,
          photo_features: input.photoFeatures,
          image_base64: input.imageBase64,
          dimensions_confirmed: input.dimensionsConfirmed,
        },
        controller.signal,
      );
      if (!isCurrent()) return;

      const job = await pollAgentJob(start.job_id, {
        signal: controller.signal,
        onProgress: (j) => {
          if (!isCurrent()) return;
          setProgress(Math.max(15, j.progress));
          setProgressText(j.message);
        },
      });
      if (!isCurrent()) return;

      if (!job.result) {
        throw new CadApiError(
          job.error ??
            job.message ??
            "The AI designer could not build this part.",
          422,
        );
      }
      setDesign(designFromAgentJob(job));
      setProgress(100);
      setProgressText("Done");
      setPhase("done");
    } catch (e) {
      if (!isCurrent()) return;
      if (isAbort(e)) {
        setPhase("idle");
        setProgress(0);
        setProgressText("");
        return;
      }
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setPhase("error");
    }
  }, []);

  /** Stops waiting for the current design. The engine finishes it quietly. */
  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    editAbortRef.current?.abort();
    abortRef.current?.abort();
    runRef.current += 1;
    setPhase("idle");
    setDesign(null);
    setError(null);
    setProgress(0);
    setProgressText("");
  }, []);

  /** Lets later pieces (rebuild, open project) swap in a finished design. */
  const loadDesign = useCallback((next: CadDesign) => {
    setDesign(next);
    setError(null);
    setPhase("done");
  }, []);

  /**
   * Rebuilds the current template design with new parameters. This is instant
   * and never calls the AI. `nextHistory` says how undo/redo should change.
   */
  const rebuild = useCallback(
    async (
      params: Params,
      nextHistory: (base: ParamHistory, current: Params) => ParamHistory,
    ): Promise<boolean> => {
      if (!design || design.source !== "template" || !design.parameters) {
        return false;
      }
      const current = design.parameters;
      const base: ParamHistory = activeHistory ?? {
        jobId: design.jobId,
        initial: current,
        past: [],
        future: [],
      };
      setIsRebuilding(true);
      setRebuildError(null);
      try {
        const result = await rebuildTemplate(design.jobId, params);
        if (result.status !== "completed") {
          throw new CadApiError(result.message ?? "The rebuild failed.", 422);
        }
        setDesign(withRevision(designFromTemplateResult(result), Date.now()));
        setHistory(nextHistory(base, current));
        return true;
      } catch (e) {
        setRebuildError(
          e instanceof Error ? e.message : "The rebuild failed. Try again.",
        );
        return false;
      } finally {
        setIsRebuilding(false);
      }
    },
    [design, activeHistory],
  );

  /** Applies edited parameters (only the changed ones are needed). */
  const applyParameters = useCallback(
    (params: Params) =>
      rebuild(params, (base, current) => ({
        ...base,
        past: [...base.past, current],
        future: [],
      })),
    [rebuild],
  );

  const undo = useCallback(async () => {
    const past = activeHistory?.past ?? [];
    const target = past[past.length - 1];
    if (!target) return false;
    return rebuild(target, (base, current) => ({
      ...base,
      past: base.past.slice(0, -1),
      future: [current, ...base.future],
    }));
  }, [activeHistory, rebuild]);

  const redo = useCallback(async () => {
    const target = activeHistory?.future[0];
    if (!target) return false;
    return rebuild(target, (base, current) => ({
      ...base,
      past: [...base.past, current],
      future: base.future.slice(1),
    }));
  }, [activeHistory, rebuild]);

  /** Back to the parameters the design was first built with. */
  const resetParameters = useCallback(async () => {
    const initial = activeHistory?.initial;
    if (!initial || activeHistory.past.length === 0) return false;
    return rebuild(initial, (base) => ({ ...base, past: [], future: [] }));
  }, [activeHistory, rebuild]);

  /**
   * Applies a plain-language edit to the current AI design. The design stays
   * on screen while the engine works, then is replaced by the edited one.
   */
  const applyEdit = useCallback(
    async (instruction: string): Promise<boolean> => {
      const text = instruction.trim();
      if (!design || design.source !== "agent" || !design.projectId || !text) {
        return false;
      }
      editAbortRef.current?.abort();
      const controller = new AbortController();
      editAbortRef.current = controller;
      const runId = ++editRunRef.current;
      const isCurrent = () => editRunRef.current === runId;

      setIsEditing(true);
      setEditError(null);
      setEditProgress("Sending your edit...");
      try {
        const start = await startAgentEdit(
          design.projectId,
          { instruction: text },
          controller.signal,
        );
        const job = await pollAgentJob(start.job_id, {
          signal: controller.signal,
          onProgress: (j) => {
            if (isCurrent()) setEditProgress(j.message);
          },
        });
        if (!isCurrent()) return false;
        if (!job.result) {
          throw new CadApiError(
            job.error ?? job.message ?? "The edit could not be applied.",
            422,
          );
        }
        setDesign(withRevision(designFromAgentJob(job), Date.now()));
        return true;
      } catch (e) {
        if (!isCurrent() || isAbort(e)) return false;
        setEditError(
          e instanceof Error ? e.message : "The edit could not be applied.",
        );
        return false;
      } finally {
        if (isCurrent()) {
          setIsEditing(false);
          setEditProgress("");
        }
      }
    },
    [design],
  );

  /** Stops waiting for the current edit. The engine finishes it quietly. */
  const cancelEdit = useCallback(() => {
    editAbortRef.current?.abort();
  }, []);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      editAbortRef.current?.abort();
    },
    [],
  );

  return {
    phase,
    design,
    error,
    progress,
    progressText,
    isDesigning: phase === "designing",
    generate,
    cancel,
    reset,
    loadDesign,
    isRebuilding,
    rebuildError,
    canUndo: (activeHistory?.past.length ?? 0) > 0,
    canRedo: (activeHistory?.future.length ?? 0) > 0,
    applyParameters,
    undo,
    redo,
    resetParameters,
    isEditing,
    editProgress,
    editError,
    applyEdit,
    cancelEdit,
  };
}
