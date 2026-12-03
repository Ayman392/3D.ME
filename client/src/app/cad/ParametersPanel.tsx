"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listTemplates, type CadTemplateInfo } from "@/lib/cadApi";

/* ------------------------------------------------------------------ */
/* Schema -> editable fields                                           */
/* ------------------------------------------------------------------ */

type FieldKind = "number" | "integer" | "boolean" | "enum";

interface FieldSpec {
  key: string;
  label: string;
  description: string;
  kind: FieldKind;
  min?: number;
  max?: number;
  options?: string[];
}

type Draft = Record<string, string | boolean>;

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function asNumber(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

/** Reads a JSON Schema (as produced by the engine) into simple fields. */
function toFields(schema: Record<string, unknown> | null): FieldSpec[] {
  const props = asRecord(schema?.properties);
  if (!props) return [];

  const fields: FieldSpec[] = [];
  for (const [key, raw] of Object.entries(props)) {
    const p = asRecord(raw);
    if (!p) continue;

    // Optional numbers arrive as anyOf: [number, null]. Use the number branch.
    const branch =
      (Array.isArray(p.anyOf)
        ? p.anyOf
            .map(asRecord)
            .find((b) => b && (b.type === "number" || b.type === "integer"))
        : null) ?? p;

    const label = typeof p.title === "string" ? p.title : key;
    const description = typeof p.description === "string" ? p.description : "";
    const base = { key, label, description };

    if (Array.isArray(p.enum) && p.enum.every((o) => typeof o === "string")) {
      fields.push({ ...base, kind: "enum", options: p.enum as string[] });
    } else if (branch.type === "boolean") {
      fields.push({ ...base, kind: "boolean" });
    } else if (branch.type === "integer" || branch.type === "number") {
      fields.push({
        ...base,
        kind: branch.type,
        min: asNumber(branch.minimum),
        max: asNumber(branch.maximum),
      });
    }
    // Other shapes (lists, nested objects) are not editable here.
  }
  return fields;
}

function toDraft(fields: FieldSpec[], values: Record<string, unknown>): Draft {
  const draft: Draft = {};
  for (const f of fields) {
    const v = values[f.key];
    draft[f.key] =
      f.kind === "boolean" ? Boolean(v) : v == null ? "" : String(v);
  }
  return draft;
}

/** Validates the draft; returns changed values and per-field problems. */
function readDraft(
  fields: FieldSpec[],
  draft: Draft,
  values: Record<string, unknown>,
) {
  const changes: Record<string, unknown> = {};
  const problems: Record<string, string> = {};

  for (const f of fields) {
    const entry = draft[f.key];
    if (f.kind === "boolean") {
      if (entry !== Boolean(values[f.key])) changes[f.key] = entry;
      continue;
    }
    const text = String(entry ?? "").trim();
    if (f.kind === "enum") {
      if (text !== String(values[f.key] ?? "")) changes[f.key] = text;
      continue;
    }
    if (text === "") continue; // empty optional number: leave unchanged
    const n = Number(text);
    if (!Number.isFinite(n)) {
      problems[f.key] = "Enter a number";
    } else if (f.kind === "integer" && !Number.isInteger(n)) {
      problems[f.key] = "Whole numbers only";
    } else if (
      (f.min !== undefined && n < f.min) ||
      (f.max !== undefined && n > f.max)
    ) {
      problems[f.key] = `Use ${f.min ?? "…"} to ${f.max ?? "…"}`;
    } else if (n !== Number(values[f.key])) {
      changes[f.key] = n;
    }
  }
  return { changes, problems };
}

/* ------------------------------------------------------------------ */
/* Template schema cache                                               */
/* ------------------------------------------------------------------ */

let templatesPromise: Promise<CadTemplateInfo[]> | null = null;

function loadTemplates(): Promise<CadTemplateInfo[]> {
  if (!templatesPromise) {
    templatesPromise = listTemplates().catch((e: unknown) => {
      templatesPromise = null; // allow a retry on the next mount
      throw e;
    });
  }
  return templatesPromise;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

interface ParametersPanelProps {
  template: string;
  /** Current parameter values of the design. */
  values: Record<string, unknown>;
  busy: boolean;
  error: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onApply: (changes: Record<string, unknown>) => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const secondaryBtn =
  "border-white/80 bg-white/75 font-mono text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

const primaryBtn =
  "bg-[#0B132B] font-mono text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white";

const glassInput =
  "rounded-xl border-white/80 bg-white/75 font-mono text-xs text-[#0B132B] placeholder:text-[#0B132B]/40 focus-visible:border-[#00A2FF]/60 focus-visible:ring-2 focus-visible:ring-[#00A2FF]/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35";

/**
 * Give this component a `key` that changes after every rebuild, so the draft
 * is re-initialised from the new values.
 */
export default function ParametersPanel({
  template,
  values,
  busy,
  error,
  canUndo,
  canRedo,
  onApply,
  onUndo,
  onRedo,
  onReset,
}: ParametersPanelProps) {
  const [schema, setSchema] = useState<Record<string, unknown> | null>(null);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadTemplates()
      .then((list) => {
        if (cancelled) return;
        const info = list.find((t) => t.name === template);
        setSchema(info ? info.parameters : null);
        setSchemaError(
          info ? null : "This template has no editable parameters.",
        );
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setSchemaError(
          e instanceof Error ? e.message : "Could not load the parameters.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [template]);

  const fields = useMemo(() => toFields(schema), [schema]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const current = draft ?? toDraft(fields, values);
  const { changes, problems } = useMemo(
    () => readDraft(fields, current, values),
    [fields, current, values],
  );
  const hasChanges = Object.keys(changes).length > 0;
  const hasProblems = Object.keys(problems).length > 0;

  const setField = (key: string, value: string | boolean) =>
    setDraft({ ...current, [key]: value });

  return (
    <div
      className={`${glassCard} m-3.5 mb-0 overflow-hidden font-sans text-xs text-[#0B132B] dark:text-[#F1F7FF]`}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex items-center gap-2 font-medium opacity-90 transition-opacity hover:opacity-100"
        >
          <SlidersHorizontal className="size-3.5 text-[#00A2FF]" />
          <span>Adjust parameters</span>
          {open ? (
            <ChevronUp className="size-3.5 opacity-55" />
          ) : (
            <ChevronDown className="size-3.5 opacity-55" />
          )}
        </button>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!canUndo || busy}
            onClick={onUndo}
            aria-label="Undo"
            title="Undo"
            className={`size-7 rounded-full ${secondaryBtn}`}
          >
            <Undo2 className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!canRedo || busy}
            onClick={onRedo}
            aria-label="Redo"
            title="Redo"
            className={`size-7 rounded-full ${secondaryBtn}`}
          >
            <Redo2 className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!canUndo || busy}
            onClick={onReset}
            aria-label="Reset to the first version"
            title="Reset to the first version"
            className={`size-7 rounded-full ${secondaryBtn}`}
          >
            <RotateCcw className="size-3.5" />
          </Button>
        </div>
      </div>

      {open && (
        <div className="space-y-2.5 border-t border-white/75 p-3 dark:border-white/10">
          {schemaError && (
            <p
              role="alert"
              className="flex items-start gap-1.5 text-[11px] text-destructive"
            >
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <span>{schemaError}</span>
            </p>
          )}

          {!schema && !schemaError && (
            <div className="flex items-center gap-2 py-2 text-[11px] opacity-70">
              <Loader2 className="size-3.5 animate-spin text-[#00A2FF]" />
              <span>Loading parameters...</span>
            </div>
          )}

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {fields.map((f) => {
              const entry = current[f.key];
              const problem = problems[f.key];
              return (
                <div
                  key={f.key}
                  className="flex items-center justify-between gap-2"
                >
                  <label
                    htmlFor={`param-${f.key}`}
                    title={f.description}
                    className="min-w-0 flex-1 truncate font-mono text-[11px]"
                  >
                    {f.label}
                    {f.kind !== "boolean" && f.kind !== "enum" && (
                      <span className="ml-1 opacity-50">
                        {f.min ?? ""}–{f.max ?? ""}
                      </span>
                    )}
                  </label>

                  {f.kind === "boolean" ? (
                    <input
                      id={`param-${f.key}`}
                      type="checkbox"
                      checked={entry === true}
                      disabled={busy}
                      onChange={(e) => setField(f.key, e.target.checked)}
                      className="size-4 accent-[#00A2FF]"
                    />
                  ) : f.kind === "enum" ? (
                    <select
                      id={`param-${f.key}`}
                      value={String(entry ?? "")}
                      disabled={busy}
                      onChange={(e) => setField(f.key, e.target.value)}
                      className="h-7 w-28 rounded-xl border border-white/80 bg-white/75 px-1.5 font-mono text-xs text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF]"
                    >
                      {(f.options ?? []).map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      id={`param-${f.key}`}
                      type="number"
                      step={f.kind === "integer" ? 1 : 0.1}
                      min={f.min}
                      max={f.max}
                      value={String(entry ?? "")}
                      disabled={busy}
                      aria-invalid={problem ? true : undefined}
                      title={problem}
                      onChange={(e) => setField(f.key, e.target.value)}
                      className={`h-7 w-20 px-2 text-right ${glassInput} ${problem ? "border-destructive" : ""}`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {hasProblems && (
            <p role="alert" className="text-[11px] text-destructive">
              {Object.entries(problems)
                .map(
                  ([k, msg]) =>
                    `${fields.find((f) => f.key === k)?.label ?? k}: ${msg}`,
                )
                .join(". ")}
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="flex items-start gap-1.5 text-[11px] text-destructive"
            >
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <span>{error}</span>
            </p>
          )}

          <Button
            type="button"
            size="sm"
            disabled={busy || !hasChanges || hasProblems}
            onClick={() => onApply(changes)}
            className={`h-8 w-full gap-1.5 rounded-full text-xs ${primaryBtn}`}
          >
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Check className="size-3.5" />
            )}
            <span>{busy ? "Rebuilding..." : "Apply changes"}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
