"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Box,
  Check,
  Loader2,
  Plus,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const LIBRARY_URL = "/api/engine/cad/library";

export type LibraryCategory =
  | "board"
  | "display"
  | "servo"
  | "battery"
  | "connector"
  | "custom";

/** A hardware part from the engine library. Extra fields are kept as-is. */
export type LibraryComponent = {
  id: string;
  name: string;
  category: LibraryCategory;
  size: [number, number, number];
  source: "measured" | "approximate" | "datasheet";
  notes?: string;
  tags?: string[];
  mount_holes?: unknown[];
  screen?: unknown;
  ports?: unknown[];
};

interface ComponentLibraryDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Ids already in the design, shown as "Added". */
  addedIds: string[];
  onAdd: (component: LibraryComponent) => void;
}

const CATEGORIES: Array<{ value: "all" | LibraryCategory; label: string }> = [
  { value: "all", label: "All" },
  { value: "board", label: "Boards" },
  { value: "display", label: "Displays" },
  { value: "servo", label: "Servos" },
  { value: "battery", label: "Batteries" },
  { value: "connector", label: "Connectors" },
  { value: "custom", label: "Custom" },
];

const glassCard =
  "rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const secondaryBtn =
  "border-white/80 bg-white/75 font-mono text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

const primaryBtn =
  "bg-[#0B132B] font-mono text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white";

const glassInput =
  "rounded-xl border-white/80 bg-white/75 font-mono text-xs text-[#0B132B] placeholder:text-[#0B132B]/40 focus-visible:border-[#00A2FF]/60 focus-visible:ring-2 focus-visible:ring-[#00A2FF]/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35";

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return slug || "part";
}

async function readError(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as {
    detail?: unknown;
  } | null;
  return typeof body?.detail === "string"
    ? body.detail
    : `Request failed (${res.status}).`;
}

export default function ComponentLibraryDialog({
  isOpen,
  onClose,
  addedIds,
  onAdd,
}: ComponentLibraryDialogProps) {
  const [items, setItems] = useState<LibraryComponent[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"all" | LibraryCategory>("all");

  const [showCustom, setShowCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customSize, setCustomSize] = useState({ l: "", w: "", h: "" });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  // Reload the library every time the dialog opens (or on Retry).
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    fetch(LIBRARY_URL, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readError(res));
        return (await res.json()) as LibraryComponent[];
      })
      .then((data) => {
        setItems(data);
        setLoadError(null);
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setLoadError(
          e instanceof Error ? e.message : "Could not load the library.",
        );
      });
    return () => controller.abort();
  }, [isOpen, reloadKey]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (items ?? []).filter((c) => {
      if (category !== "all" && c.category !== category) return false;
      if (!query) return true;
      return (
        c.name.toLowerCase().includes(query) ||
        c.id.toLowerCase().includes(query) ||
        (c.tags ?? []).some((t) => t.toLowerCase().includes(query)) ||
        (c.notes ?? "").toLowerCase().includes(query)
      );
    });
  }, [items, search, category]);

  const loading = items === null && loadError === null;

  const handleCreate = async () => {
    const name = customName.trim();
    const size = [customSize.l, customSize.w, customSize.h].map(Number);
    if (!name) {
      setCreateError("Give the part a name.");
      return;
    }
    if (size.some((n) => !Number.isFinite(n) || n < 0.5 || n > 400)) {
      setCreateError("Each dimension must be between 0.5 and 400 mm.");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch(LIBRARY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: `custom_${slugify(name)}_${Date.now().toString(36)}`,
          name,
          category: "custom",
          size,
          source: "measured",
        }),
      });
      if (!res.ok) throw new Error(await readError(res));
      const created = (await res.json()) as LibraryComponent;
      setItems((prev) => [...(prev ?? []), created]);
      onAdd(created);
      setCustomName("");
      setCustomSize({ l: "", w: "", h: "" });
      setShowCustom(false);
    } catch (e) {
      setCreateError(
        e instanceof Error ? e.message : "Could not save the part.",
      );
    } finally {
      setCreating(false);
    }
  };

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
            aria-label="Hardware library"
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
                <Box className="size-4 text-[#00A2FF]" />
                <h3 className="font-sans text-sm font-semibold">
                  Hardware Library
                </h3>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={onClose}
                aria-label="Close hardware library"
                className={`size-8 rounded-full ${secondaryBtn}`}
              >
                <X className="size-4" />
              </Button>
            </div>

            {/* Search + categories */}
            <div className="space-y-2.5 border-b border-white/75 px-5 py-3.5 dark:border-white/10">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 opacity-50" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search boards, displays, batteries..."
                  aria-label="Search the hardware library"
                  className={`h-8 pl-8 ${glassInput}`}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setCategory(c.value)}
                    aria-pressed={category === c.value}
                    className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                      category === c.value
                        ? "border-[#00A2FF] bg-[#00A2FF]/15 text-[#0077CC] dark:text-[#5CC8FF]"
                        : secondaryBtn
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* List */}
            <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
              {loading && (
                <div className="flex items-center justify-center gap-2 py-8 text-xs opacity-70">
                  <Loader2 className="size-4 animate-spin text-[#00A2FF]" />
                  <span>Loading library...</span>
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
                        setReloadKey((k) => k + 1);
                      }}
                      className="font-semibold underline"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              )}

              {items && visible.length === 0 && (
                <div className="py-8 text-center text-xs opacity-60">
                  No parts match. Try another search, or add a custom part.
                </div>
              )}

              {visible.map((c) => {
                const added = addedIds.includes(c.id);
                return (
                  <div
                    key={c.id}
                    className={`${glassCard} flex items-center justify-between gap-3 p-3`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-sans text-xs font-semibold">
                          {c.name}
                        </span>
                        <span className="rounded-full border border-white/80 bg-white/70 px-2 py-0.5 text-[10px] capitalize opacity-75 dark:border-white/12 dark:bg-white/[0.06]">
                          {c.category}
                        </span>
                        {c.source === "approximate" && (
                          <span className="rounded-full border border-amber-500/30 bg-amber-500/12 px-2 py-0.5 text-[10px] text-amber-800 dark:text-amber-300">
                            approx.
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] opacity-65">
                        {c.size[0]} × {c.size[1]} × {c.size[2]} mm
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={added}
                      onClick={() => onAdd(c)}
                      aria-label={added ? `${c.name} added` : `Add ${c.name}`}
                      className={`h-8 shrink-0 gap-1 rounded-full px-3 text-[11px] ${added ? secondaryBtn : primaryBtn}`}
                    >
                      {added ? (
                        <Check className="size-3.5 text-emerald-600" />
                      ) : (
                        <Plus className="size-3.5" />
                      )}
                      <span>{added ? "Added" : "Add"}</span>
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* Custom part */}
            <div className="border-t border-white/75 bg-white/40 px-5 py-3.5 dark:border-white/10 dark:bg-white/[0.03]">
              {!showCustom ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCustom(true)}
                  className={`h-8 w-full gap-1.5 rounded-xl text-[11px] ${secondaryBtn}`}
                >
                  <Plus className="size-3.5 text-[#00A2FF]" />
                  <span>Add a custom part (measured with calipers)</span>
                </Button>
              ) : (
                <div className="space-y-2.5">
                  <Input
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Part name (e.g. Buck converter)"
                    aria-label="Custom part name"
                    className={`h-8 ${glassInput}`}
                  />
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["l", "Length"],
                        ["w", "Width"],
                        ["h", "Height"],
                      ] as const
                    ).map(([key, label]) => (
                      <Input
                        key={key}
                        type="number"
                        step="0.1"
                        min="0.5"
                        max="400"
                        value={customSize[key]}
                        onChange={(e) =>
                          setCustomSize((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                        }
                        placeholder={`${label} mm`}
                        aria-label={`${label} in millimetres`}
                        className={`h-8 ${glassInput}`}
                      />
                    ))}
                  </div>
                  {createError && (
                    <p role="alert" className="text-[11px] text-destructive">
                      {createError}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={creating}
                      onClick={handleCreate}
                      className={`h-8 flex-1 gap-1.5 rounded-full text-[11px] ${primaryBtn}`}
                    >
                      {creating ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Check className="size-3.5" />
                      )}
                      <span>Save and add</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={creating}
                      onClick={() => {
                        setShowCustom(false);
                        setCreateError(null);
                      }}
                      className={`h-8 rounded-full px-3 text-[11px] ${secondaryBtn}`}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
