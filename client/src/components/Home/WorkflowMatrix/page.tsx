"use client";

import React from "react";
import {
  Image as ImageIcon,
  Type,
  Compass,
  Box,
  Layers,
  Share2,
  Sparkles,
  FileCode2,
  Cpu,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface FormatRow {
  label: string;
  icon: React.ReactNode;
}

interface WorkflowColumn {
  id: string;
  title: string;
  description: string;
  headerIcon: React.ReactNode;
  formats: FormatRow[];
}

const WORKFLOW_COLUMNS: WorkflowColumn[] = [
  {
    id: "image-to-3d",
    title: "Image-to-3D",
    description:
      "Convert single photos or scans into watertight, print-ready 3D meshes locally.",
    headerIcon: <ImageIcon className="h-4 w-4 text-slate-700" />,
    formats: [
      { label: ".GLB", icon: <Box className="h-3.5 w-3.5 text-slate-500" /> },
      {
        label: ".STL",
        icon: <Layers className="h-3.5 w-3.5 text-slate-500" />,
      },
      {
        label: ".3MF",
        icon: <Share2 className="h-3.5 w-3.5 text-slate-500" />,
      },
    ],
  },
  {
    id: "text-to-3d",
    title: "Text-to-3D",
    description:
      "Generate multi-view scored 3D assets from natural language prompts on Apple Silicon.",
    headerIcon: <Type className="h-4 w-4 text-slate-700" />,
    formats: [
      { label: ".GLB", icon: <Box className="h-3.5 w-3.5 text-slate-500" /> },
      {
        label: ".STL",
        icon: <Sparkles className="h-3.5 w-3.5 text-slate-500" />,
      },
      {
        label: ".3MF",
        icon: <Layers className="h-3.5 w-3.5 text-slate-500" />,
      },
    ],
  },
  {
    id: "parametric-cad",
    title: "Parametric CAD",
    description:
      "Turn exact dimensions, tolerances, and bracket specs into verified B-rep parts.",
    headerIcon: <Compass className="h-4 w-4 text-slate-700" />,
    formats: [
      {
        label: ".STEP",
        icon: <FileCode2 className="h-3.5 w-3.5 text-slate-500" />,
      },
      { label: ".STL", icon: <Cpu className="h-3.5 w-3.5 text-slate-500" /> },
      {
        label: ".3MF",
        icon: <Layers className="h-3.5 w-3.5 text-slate-500" />,
      },
    ],
  },
];

export default function WorkflowMatrix() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 md:py-12">
      <h2 className="mb-8 text-left text-3xl font-bold leading-[1.15] tracking-[-0.025em] text-slate-900 md:mb-10 md:text-[60px] md:leading-none">
        Workflow &amp; Export Matrix
      </h2>

      <Card className="rounded-[32px] border-white/80 bg-white/50 p-3 shadow-[0_18px_44px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:p-4">
        <CardContent className="p-0">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {WORKFLOW_COLUMNS.map((col) => (
              <div
                key={col.id}
                className="flex flex-col rounded-2xl border border-white/85 bg-white/75 p-4 shadow-[0_4px_16px_rgba(15,23,42,0.02)]"
              >
                <div className="space-y-2 pb-4">
                  <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white shadow-2xs">
                    {col.headerIcon}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 sm:text-[15px]">
                    {col.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-500">
                    {col.description}
                  </p>
                </div>

                <div className="mt-auto flex flex-col gap-2 border-t border-slate-200/70 pt-3.5">
                  {col.formats.map((fmt) => (
                    <div
                      key={fmt.label}
                      className="flex items-center gap-2 text-xs font-semibold text-slate-800"
                    >
                      {fmt.icon}
                      <span>{fmt.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
