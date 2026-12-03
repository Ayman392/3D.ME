import JSZip from "jszip";
import type { CadDesign } from "@/hooks/useCadDesign";

const PROJECTS = "/api/engine/cad/projects";

export interface ExportFile {
  /** File name inside the ZIP, e.g. "lid.step". */
  name: string;
  url: string;
}

export function slugify(text: string, fallback = "cad-design"): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || fallback;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Every STEP, STL and GLB file a design has, named by part. */
export function designFiles(design: CadDesign): ExportFile[] {
  const files: ExportFile[] = [];
  for (const [part, f] of Object.entries(design.files)) {
    for (const ext of ["step", "stl", "glb"] as const) {
      const url = f[ext];
      if (url) files.push({ name: `${part}.${ext}`, url });
    }
  }
  return files;
}

/** Downloads the files and bundles them into a ZIP. */
export async function zipFiles(
  files: ExportFile[],
  fetchFile: (url: string) => Promise<Response> = (url) => fetch(url),
): Promise<Blob> {
  if (files.length === 0) {
    throw new Error("This design has no files to export.");
  }
  const zip = new JSZip();
  await Promise.all(
    files.map(async ({ name, url }) => {
      const res = await fetchFile(url);
      if (!res.ok) {
        throw new Error(`Could not download ${name} (${res.status}).`);
      }
      zip.file(name, await res.arrayBuffer());
    }),
  );
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

/** The engine refuses to export a design that still has errors; say why. */
export async function readExportError(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as {
    detail?: unknown;
  } | null;
  const detail = body?.detail;
  if (typeof detail === "string") return detail;
  if (detail && typeof detail === "object") {
    const { message, errors } = detail as {
      message?: unknown;
      errors?: unknown;
    };
    const reasons = Array.isArray(errors)
      ? errors
          .map((e) =>
            typeof e === "string" ? e : (e as { msg?: unknown })?.msg,
          )
          .filter((m): m is string => typeof m === "string")
      : [];
    const head =
      typeof message === "string"
        ? message
        : "The design cannot be exported yet.";
    return reasons.length > 0 ? `${head} ${reasons.join("; ")}` : head;
  }
  return `Export failed (${res.status}).`;
}

/**
 * AI designs are packaged by the engine, which also checks that no errors
 * remain. Template designs are packaged here from their three files.
 */
export async function exportDesign(
  design: CadDesign,
  baseName: string,
): Promise<void> {
  const filename = `${slugify(baseName, design.template ?? "cad-design")}.zip`;

  if (design.source === "agent" && design.projectId) {
    const res = await fetch(
      `${PROJECTS}/${encodeURIComponent(design.projectId)}/export`,
      { method: "POST" },
    );
    if (!res.ok) throw new Error(await readExportError(res));
    saveBlob(await res.blob(), filename);
    return;
  }

  saveBlob(await zipFiles(designFiles(design)), filename);
}
