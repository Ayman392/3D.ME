import {
  CadApiError,
  rebuildTemplate,
  type AgentJob,
  type AgentResult,
  type ValidationReport,
} from "@/lib/cadApi";
import {
  designFromAgentJob,
  designFromTemplateResult,
  withRevision,
  type CadDesign,
} from "@/hooks/useCadDesign";

const BASE = "/api/engine/cad/projects";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface ProjectSummary {
  id: string;
  name: string;
  created: string;
  updated: string;
  /** Set once a design has been built; projects without one have no model. */
  last_build_id: string | null;
  thumbnail: string | null;
  mode: string;
  part_type?: string | null;
}

export interface ProjectFull {
  id: string;
  name: string;
  created: string;
  updated: string;
  last_build_id?: string | null;
  spec: Record<string, unknown>;
}

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      detail?: unknown;
    } | null;
    throw new CadApiError(
      typeof body?.detail === "string"
        ? body.detail
        : `Request failed (${res.status}).`,
      res.status,
    );
  }
  return (await res.json()) as T;
}

function json(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function listProjects(signal?: AbortSignal) {
  return call<ProjectSummary[]>("", { signal });
}

export function getProject(id: string, signal?: AbortSignal) {
  return call<ProjectFull>(`/${encodeURIComponent(id)}`, { signal });
}

export function renameProject(id: string, name: string) {
  return call<ProjectFull>(`/${encodeURIComponent(id)}`, json("PUT", { name }));
}

export function duplicateProject(id: string) {
  return call<ProjectFull>(`/${encodeURIComponent(id)}/duplicate`, {
    method: "POST",
  });
}

export async function deleteProject(id: string) {
  await call<{ status: string }>(`/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/**
 * Saves a template design. AI designs are saved by the engine automatically,
 * so they only need a name (renameProject). Returns the project id.
 */
export async function saveTemplateProject(args: {
  design: CadDesign;
  name: string;
  prompt: string;
  existingId: string | null;
}): Promise<string> {
  const { design, name, prompt, existingId } = args;
  if (design.source !== "template" || !design.template || !design.parameters) {
    throw new CadApiError("Only template designs are saved this way.", 400);
  }
  const spec = {
    mode: "template",
    prompt,
    template: design.template,
    parameters: design.parameters,
    job_id: design.jobId,
  };

  if (existingId) {
    await call<ProjectFull>(
      `/${encodeURIComponent(existingId)}`,
      json("PUT", { name, spec, last_build_id: design.jobId }),
    );
    return existingId;
  }

  const created = await call<ProjectFull>("", json("POST", { name, spec }));
  // The create call cannot set the build id, so it is set right after.
  await call<ProjectFull>(
    `/${encodeURIComponent(created.id)}`,
    json("PUT", { last_build_id: design.jobId }),
  );
  return created.id;
}

/* ------------------------------------------------------------------ */
/* Saved project -> open design                                        */
/* ------------------------------------------------------------------ */

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function asString(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

const EMPTY_VALIDATION: ValidationReport = {
  valid: true,
  errors: [],
  warnings: [],
};

export async function designFromProject(
  project: ProjectFull,
  signal?: AbortSignal,
): Promise<CadDesign> {
  const spec = asRecord(project.spec) ?? {};

  // Template design: rebuild from the saved parameters. This is instant, and
  // it guarantees the files match what was saved.
  if (spec.mode === "template") {
    const jobId = asString(spec.job_id);
    const parameters = asRecord(spec.parameters);
    if (!jobId || !parameters) {
      throw new CadApiError("This project is missing its template data.", 422);
    }
    const result = await rebuildTemplate(jobId, parameters, signal);
    if (result.status !== "completed") {
      throw new CadApiError(result.message ?? "The rebuild failed.", 422);
    }
    return {
      ...withRevision(designFromTemplateResult(result), Date.now()),
      projectId: project.id,
    };
  }

  // AI design: the engine saved the finished result in the project.
  const parts = Array.isArray(spec.parts)
    ? spec.parts.filter((p): p is string => typeof p === "string")
    : [];
  const files = asRecord(spec.files) ?? {};
  if (parts.length === 0 && Object.keys(files).length === 0) {
    throw new CadApiError("This project has no built design yet.", 422);
  }

  const result: AgentResult = {
    parts,
    files: files as AgentResult["files"],
    validation:
      (asRecord(spec.validation) as ValidationReport | null) ??
      EMPTY_VALIDATION,
    overhang_recommendations:
      (asRecord(spec.overhang_recommendations) as
        | AgentResult["overhang_recommendations"]
        | null) ?? {},
    iteration_history: Array.isArray(spec.iteration_history)
      ? (spec.iteration_history as AgentResult["iteration_history"])
      : [],
    label: "saved design",
    code: asString(spec.code) ?? undefined,
  };
  const job: AgentJob = {
    job_id: project.last_build_id ?? project.id,
    status: "success",
    progress: 100,
    message: "",
    project_id: project.id,
    prompt: asString(spec.prompt) ?? "",
    iterations: [],
    result,
  };
  return withRevision(designFromAgentJob(job), Date.now());
}
