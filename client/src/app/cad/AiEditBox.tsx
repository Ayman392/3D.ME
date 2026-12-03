"use client";

import React, { useState } from "react";
import { AlertCircle, Loader2, Pencil, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const EXAMPLE_EDITS = [
  "Make the walls thicker",
  "Add ventilation slots on the sides",
  "Round all the outer corners",
  "Add mounting holes in the corners",
];

interface AiEditBoxProps {
  /** Resolves true when the edit was applied, so the box can clear itself. */
  onSubmit: (instruction: string) => Promise<boolean>;
  onCancel: () => void;
  busy: boolean;
  progressText: string;
  error: string | null;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const secondaryBtn =
  "border-white/80 bg-white/75 font-mono text-[#0B132B] shadow-xs hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:hover:bg-white/[0.12] dark:hover:text-[#F1F7FF]";

const primaryBtn =
  "bg-[#0B132B] font-mono text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white";

export default function AiEditBox({
  onSubmit,
  onCancel,
  busy,
  progressText,
  error,
}: AiEditBoxProps) {
  const [text, setText] = useState("");

  const submit = async () => {
    const instruction = text.trim();
    if (!instruction || busy) return;
    const applied = await onSubmit(instruction);
    if (applied) setText("");
  };

  return (
    <div
      className={`${glassCard} m-3.5 mb-0 space-y-2.5 p-3 font-sans text-xs text-[#0B132B] dark:text-[#F1F7FF]`}
    >
      <div className="flex items-center gap-2 font-medium">
        <Pencil className="size-3.5 text-[#00A2FF]" />
        <span>Edit this design</span>
      </div>

      <textarea
        rows={3}
        value={text}
        disabled={busy}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            void submit();
          }
        }}
        aria-label="Describe the change you want"
        placeholder="Describe a change, e.g. make the walls 3 mm thick..."
        className="w-full resize-none rounded-2xl border border-white/80 bg-white/75 p-2.5 font-mono text-xs leading-relaxed text-[#0B132B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] placeholder:text-[#0B132B]/40 focus:border-[#00A2FF]/60 focus:ring-2 focus:ring-[#00A2FF]/20 focus:outline-none disabled:opacity-60 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:shadow-none dark:placeholder:text-white/35"
      />

      <div className="flex flex-wrap gap-1.5">
        {EXAMPLE_EDITS.map((example) => (
          <button
            key={example}
            type="button"
            disabled={busy}
            onClick={() => setText(example)}
            className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors disabled:opacity-50 ${secondaryBtn}`}
          >
            {example}
          </button>
        ))}
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-[11px] text-destructive"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {busy ? (
        <div className="flex items-center gap-2">
          <div
            role="status"
            className="flex min-w-0 flex-1 items-center gap-1.5 font-mono text-[11px] opacity-80"
          >
            <Loader2 className="size-3.5 shrink-0 animate-spin text-[#00A2FF]" />
            <span className="truncate">
              {progressText || "Applying edit..."}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            className={`h-8 shrink-0 gap-1 rounded-full px-3 text-[11px] ${secondaryBtn}`}
          >
            <X className="size-3.5" />
            <span>Cancel</span>
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          size="sm"
          disabled={!text.trim()}
          onClick={() => void submit()}
          className={`h-8 w-full gap-1.5 rounded-full text-xs ${primaryBtn}`}
        >
          <Sparkles className="size-3.5 text-[#00A2FF]" />
          <span>Apply edit</span>
        </Button>
      )}
    </div>
  );
}
