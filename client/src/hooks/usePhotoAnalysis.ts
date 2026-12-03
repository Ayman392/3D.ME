"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const ANALYZE_URL = "/api/engine/cad/analyze-photo";
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 8 * 1024 * 1024;

export type AnalysisStatus = "idle" | "analyzing" | "done" | "error";

/** What the engine returns for a photo (dimensions are never guessed). */
interface PhotoAnalysisResponse {
  part_type: string;
  confidence: "low" | "medium" | "high";
  features: string[];
  measure_checklist: Array<{
    key: string;
    label: string;
    hint?: string | null;
    default?: number | null;
  }>;
  notes?: string | null;
  project_id?: string | null;
}

export interface PhotoFeature {
  key: string;
  label: string;
  detected: boolean;
}

export interface MeasurementItem {
  key: string;
  label: string;
  hint: string;
  default?: number;
}

export function usePhotoAnalysis() {
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [partType, setPartType] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [features, setFeatures] = useState<PhotoFeature[]>([]);
  const [checklist, setChecklist] = useState<MeasurementItem[]>([]);
  const [values, setValues] = useState<Record<string, number>>({});

  const abortRef = useRef<AbortController | null>(null);
  const runRef = useRef(0);

  const clear = useCallback(() => {
    abortRef.current?.abort();
    runRef.current += 1;
    setStatus("idle");
    setError(null);
    setPartType(null);
    setNotes(null);
    setProjectId(null);
    setFeatures([]);
    setChecklist([]);
    setValues({});
  }, []);

  /** Sends the photo to the engine. Returns true when analysis succeeded. */
  const analyze = useCallback(async (file: File): Promise<boolean> => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      setStatus("error");
      setError("Please choose a JPG, PNG or WebP image.");
      return false;
    }
    if (file.size > MAX_BYTES) {
      setStatus("error");
      setError("That photo is larger than 8 MB. Please choose a smaller one.");
      return false;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const runId = ++runRef.current;

    setStatus("analyzing");
    setError(null);
    setFeatures([]);
    setChecklist([]);
    setValues({});
    setNotes(null);

    try {
      const form = new FormData();
      form.append("file", file);
      form.append("mode", "part");

      const res = await fetch(ANALYZE_URL, {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          detail?: unknown;
        } | null;
        throw new Error(
          typeof body?.detail === "string"
            ? body.detail
            : `Photo analysis failed (${res.status}).`,
        );
      }
      const data = (await res.json()) as PhotoAnalysisResponse;
      if (runRef.current !== runId) return false;

      const items: MeasurementItem[] = data.measure_checklist.map((m) => ({
        key: m.key,
        label: m.label,
        hint: m.hint ?? "",
        default: m.default ?? undefined,
      }));

      setPartType(data.part_type);
      setNotes(data.notes ?? null);
      setProjectId(data.project_id ?? null);
      setFeatures(
        data.features.map((f) => ({ key: f, label: f, detected: true })),
      );
      setChecklist(items);
      setValues(
        Object.fromEntries(
          items
            .filter((m) => m.default !== undefined)
            .map((m) => [m.key, m.default as number]),
        ),
      );
      setStatus("done");
      return true;
    } catch (e) {
      if (runRef.current !== runId) return false;
      if (e instanceof DOMException && e.name === "AbortError") return false;
      setStatus("error");
      setError(
        e instanceof Error ? e.message : "Photo analysis failed. Try again.",
      );
      return false;
    }
  }, []);

  const toggleFeature = useCallback((label: string) => {
    setFeatures((prev) =>
      prev.map((f) =>
        f.label === label ? { ...f, detected: !f.detected } : f,
      ),
    );
  }, []);

  const setValue = useCallback((key: string, value: number) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  /** Only the measurements the user actually entered (greater than zero). */
  const measurements = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(values).filter(([, v]) => Number.isFinite(v) && v > 0),
      ),
    [values],
  );

  const detectedLabels = useMemo(
    () => features.filter((f) => f.detected).map((f) => f.label),
    [features],
  );

  const allMeasured = useMemo(
    () => checklist.every((m) => (measurements[m.key] ?? 0) > 0),
    [checklist, measurements],
  );

  useEffect(() => () => abortRef.current?.abort(), []);

  return {
    status,
    error,
    partType,
    notes,
    projectId,
    features,
    checklist,
    values,
    measurements,
    detectedLabels,
    allMeasured,
    analyze,
    toggleFeature,
    setValue,
    clear,
  };
}
