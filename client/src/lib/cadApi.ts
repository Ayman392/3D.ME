const BASE = "/api/engine";

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

export class CadApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "CadApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      detail?: unknown;
    } | null;
    const message =
      typeof body?.detail === "string"
        ? body.detail
        : `Request failed (${res.status})`;
    throw new CadApiError(message, res.status);
  }
  return (await res.json()) as T;
}

function postJson<T>(path: string, body: unknown, signal?: AbortSignal) {
  return request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

/* ------------------------------------------------------------------ */
/* Shared types                                                        */
/* ------------------------------------------------------------------ */

export type IssueLevel = "error" | "warn" | "info";

export interface ValidationIssue {
  level: IssueLevel;
  part?: string;
  code?: string;
  msg: string;
}

export interface ValidationReport {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  infos?: ValidationIssue[];
  info?: ValidationIssue[];
}

export interface OverhangRecommendation {
  best_orientation?: [number, number, number];
  rotation_euler_deg?: [number, number, number];
  steep_overhang_area_share?: number;
  notes?: string;
}

export interface IterationRecord {
  iteration: number;
  prompt: string;
  issues: ValidationIssue[];
  diff_summary?: string;
  duration_seconds: number;
  timestamp?: string;
}

export interface PartFiles {
  stl?: string;
  step?: string;
  glb?: string;
}

/** A component the design must fit around (board, battery, display...). */
export interface DesignComponent {
  id: string;
  name: string;
  size: [number, number, number];
  anchor: string;
  source: "measured" | "approximate" | "datasheet";
}

/* ------------------------------------------------------------------ */
/* Template designs (fast, deterministic Build123d templates)          */
/* ------------------------------------------------------------------ */

export interface CadTemplateInfo {
  name: string;
  description: string;
  /** JSON Schema of the template's parameters. */
  parameters: Record<string, unknown>;
}

export interface TemplateDesignRequest {
  prompt?: string;
  template?: string;
  parameters?: Record<string, unknown>;
  project_id?: string;
}

export interface TemplateDesignResult {
  job_id: string;
  /** "completed" on success; "unsupported_custom_design" means use the agent. */
  status: "completed" | "unsupported_custom_design" | (string & {});
  template: string | null;
  prompt: string;
  is_template: boolean;
  message?: string;
  verified?: boolean;
  clamping_notices?: string[];
  report?: unknown;
  parameters?: Record<string, unknown>;
  glb_url?: string;
  stl_url?: string;
  step_url?: string;
  download_url?: string;
  generation_time?: number;
  file_size?: number;
  vertex_count?: number;
  face_count?: number;
}

export function listTemplates(signal?: AbortSignal) {
  return request<CadTemplateInfo[]>("/cad/templates", { signal });
}

export function designFromTemplate(
  req: TemplateDesignRequest,
  signal?: AbortSignal,
) {
  return postJson<TemplateDesignResult>("/cad/template/design", req, signal);
}

/** Instant parameter change: re-runs the template without calling the LLM. */
export function rebuildTemplate(
  jobId: string,
  parameters: Record<string, unknown>,
  signal?: AbortSignal,
) {
  return postJson<TemplateDesignResult>(
    `/cad/jobs/${encodeURIComponent(jobId)}/rebuild`,
    { parameters },
    signal,
  );
}

/* ------------------------------------------------------------------ */
/* AI design agent (free-form CadQuery, validated and self-repairing)  */
/* ------------------------------------------------------------------ */

export interface AgentDesignRequest {
  prompt: string;
  project_id?: string;
  /** Full library parts (size, mount holes, ports...). */
  components?: Array<Record<string, unknown>>;
  user_measurements?: Record<string, number>;
  photo_features?: string[];
  /** Data URL or raw base64 of a reference photo. */
  image_base64?: string;
  dimensions_confirmed?: boolean;
  provider?: string;
  model_name?: string;
  send_preview_images?: boolean;
  // Note: api_key is deliberately not exposed. Keys are set server-side
  // through the CAD Settings modal (PUT /cad/llm-config).
}

export interface AgentStartResponse {
  job_id: string;
  status: string;
  project_id: string;
  message: string;
}

export interface AgentResult {
  parts: string[];
  /** Part name -> files, plus keys such as "assembled_glb". */
  files: Record<string, PartFiles | string>;
  validation: ValidationReport;
  overhang_recommendations: Record<string, OverhangRecommendation>;
  iteration_history: IterationRecord[];
  label?: string;
  code?: string;
  metrics?: Record<string, unknown>;
  renders?: unknown;
}

export interface AgentJob {
  job_id: string;
  /** "processing" while running; "success", "failed" or similar when done. */
  status: string;
  progress: number;
  message: string;
  project_id: string;
  prompt: string;
  iterations: unknown[];
  result?: AgentResult;
  error?: string;
}

export function startAgentDesign(
  req: AgentDesignRequest,
  signal?: AbortSignal,
) {
  return postJson<AgentStartResponse>("/cad/agent/design", req, signal);
}

export interface AgentEditRequest {
  /** Plain-language change, e.g. "make the walls 3 mm thick". */
  instruction: string;
  components?: Array<Record<string, unknown>>;
  measurements?: Record<string, number>;
}

/**
 * Applies a plain-language edit to an existing AI design. The engine edits
 * the saved CAD code and rebuilds, so the part is not designed from scratch.
 * Poll the returned job with pollAgentJob.
 */
export function startAgentEdit(
  projectId: string,
  req: AgentEditRequest,
  signal?: AbortSignal,
) {
  return postJson<AgentStartResponse>(
    `/cad/agent/design/${encodeURIComponent(projectId)}/edit`,
    req,
    signal,
  );
}

export function getAgentJob(jobId: string, signal?: AbortSignal) {
  return request<AgentJob>(`/cad/agent/jobs/${encodeURIComponent(jobId)}`, {
    signal,
  });
}

export function isAgentJobRunning(job: Pick<AgentJob, "status">): boolean {
  return job.status === "processing" || job.status === "queued";
}

export interface PollOptions {
  signal?: AbortSignal;
  intervalMs?: number;
  timeoutMs?: number;
  onProgress?: (job: AgentJob) => void;
}

/** Polls an agent job until it finishes, is aborted, or times out. */
export async function pollAgentJob(
  jobId: string,
  {
    signal,
    intervalMs = 1500,
    timeoutMs = 10 * 60_000,
    onProgress,
  }: PollOptions = {},
): Promise<AgentJob> {
  const startedAt = Date.now();
  for (;;) {
    if (signal?.aborted) {
      throw new DOMException("Design cancelled", "AbortError");
    }
    const job = await getAgentJob(jobId, signal);
    onProgress?.(job);
    if (!isAgentJobRunning(job)) return job;
    if (Date.now() - startedAt > timeoutMs) {
      throw new CadApiError("The design is taking too long. Try again.", 408);
    }
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, intervalMs);
      signal?.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          reject(new DOMException("Design cancelled", "AbortError"));
        },
        { once: true },
      );
    });
  }
}

/* ------------------------------------------------------------------ */
/* File URLs                                                           */
/* ------------------------------------------------------------------ */

/** Turns an engine path such as "/outputs/x.glb" into a browser URL. */
export function engineUrl(path: string): string {
  return path.startsWith("http") ? path : `${BASE}${path}`;
}

/** Direct download URL for a template job's STEP or STL file. */
export function jobExportUrl(jobId: string, format: "step" | "stl"): string {
  return `${BASE}/cad/jobs/${encodeURIComponent(jobId)}/export/${format}`;
}
