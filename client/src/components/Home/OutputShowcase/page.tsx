"use client";

import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Image as ImageIcon,
  Type,
  Compass,
  Upload,
  Check,
  Rotate3d,
  Grid3x3,
  Download,
  Cpu,
} from "lucide-react";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Image from "next/image";

type ModeId = "image" | "text" | "cad";

interface ShowcaseItem {
  id: ModeId;
  label: string;
  badge: string;
  inputTitle: string;
  inputDescription: string;
  inputMeta: string;
  engine: string;
  latency: string;
  topology: string;
  formats: string[];
  accentGradient: string;
  partLabel: string;
  dimensions?: string;
}

const SHOWCASE_MODES: ShowcaseItem[] = [
  {
    id: "image",
    label: "Image-to-3D",
    badge: "Single-View Reconstruction",
    inputTitle: "Image-to-3D",
    inputDescription:
      "Upload an image of your choice to start local 3D model generation.",
    inputMeta: "drone_quarter_view.png · 1.4 MB",
    engine: "TripoSR + 256³ Marching Cubes & xatlas UV",
    latency: "~30.4s Full (~3.8s Preview)",
    topology: "40k–85k Tris · Watertight",
    formats: [".GLB", ".STL", ".3MF"],
    accentGradient: "from-sky-400 via-blue-500 to-indigo-600",
    partLabel: "3D Mesh Preview",
  },
  {
    id: "text",
    label: "Text-to-3D",
    badge: "Multi-View Scored Synthesis",
    inputTitle: "Text-to-3D",
    inputDescription: "Prompt natural description of objects directly locally.",
    inputMeta: "4 SD-Turbo views scored by Qwen2.5-VL",
    engine: "Multi-View Synthesis + Print Prep",
    latency: "~28–34s on Apple M1",
    topology: "54.0k Tris · Manifold",
    formats: [".GLB", ".STL", ".3MF"],
    accentGradient: "from-blue-500 via-indigo-500 to-violet-600",
    partLabel: "3D Mesh Preview",
  },
  {
    id: "cad",
    label: "Parametric CAD",
    badge: "Exact Engineering Geometry",
    inputTitle: "Parametric CAD",
    inputDescription:
      "Engineered specs on exact calibrations, dimensions and constraints.",
    inputMeta: "Calibrated B-Rep · ±0.1 mm Check",
    engine: "Build123d / CadQuery B-Rep Kernel",
    latency: "~1.4s Local Solve",
    topology: "Exact NURBS / B-Rep",
    formats: [".STEP", ".STL", ".3MF"],
    accentGradient: "from-cyan-500 via-blue-600 to-slate-800",
    partLabel: "3D Mesh Preview",
    dimensions: "42.3 × 42.3 × 38.0 mm",
  },
];

export default function OutputShowcase() {
  const [activeId, setActiveId] = useState<ModeId>("image");
  const [wireframe, setWireframe] = useState(false);
  const [rotation, setRotation] = useState({ x: -16, y: 26 });
  const draggingRef = useRef(false);
  const lastPosRef = useRef({ x: 0, y: 0 });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastPosRef.current.x;
    const dy = e.clientY - lastPosRef.current.y;
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    setRotation((prev) => ({
      x: Math.max(-55, Math.min(55, prev.x - dy * 0.45)),
      y: prev.y + dx * 0.55,
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const getTabIcon = (id: ModeId) => {
    switch (id) {
      case "image":
        return <ImageIcon className="h-4 w-4" />;
      case "text":
        return <Type className="h-4 w-4" />;
      case "cad":
        return <Compass className="h-4 w-4" />;
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-7xl px-4 py-8 md:py-12">
      <section className="space-y-8 md:space-y-10">
        <h2 className="mb-8 text-left text-3xl font-bold leading-[1.15] tracking-[-0.025em] text-slate-900 dark:text-[#F1F7FF] md:mb-10 md:text-[60px] md:leading-none">
          Interactive 3D Output Showcase
        </h2>

        <Tabs
          value={activeId}
          onValueChange={(val) => {
            setActiveId(val as ModeId);
            setRotation({ x: -16, y: 26 });
          }}
          className="w-full space-y-6"
        >
          <div className="flex justify-start overflow-x-auto overflow-y-hidden pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <TabsList className="h-11 items-center gap-1.5 rounded-full border border-white/80 bg-white/40 p-1 shadow-[0_8px_30px_rgba(15,23,42,0.04)] backdrop-blur-2xl">
              {SHOWCASE_MODES.map((mode) => (
                <TabsTrigger
                  key={mode.id}
                  value={mode.id}
                  className="h-8 gap-2 rounded-full px-4 text-xs font-medium text-slate-600 transition-all data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm md:h-9 md:px-5 md:text-sm"
                >
                  {getTabIcon(mode.id)}
                  <span>{mode.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <Card className="rounded-[32px] border-white/70 bg-white/50 p-4 shadow-[0_20px_50px_rgba(15,23,42,0.04)] backdrop-blur-xl md:p-6">
            <CardContent className="p-0">
              <AnimatePresence mode="wait">
                {SHOWCASE_MODES.filter((m) => m.id === activeId).map(
                  (current) => (
                    <TabsContent
                      key={current.id}
                      value={current.id}
                      className="mt-0 focus-visible:outline-none"
                    >
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-12"
                      >
                        {/* Left Side: Input Pane */}
                        <Card className="flex flex-col rounded-2xl border-white/80 bg-white/75 p-5 shadow-none md:col-span-4">
                          <CardContent className="flex h-full flex-col justify-between gap-5 p-0">
                            <div className="space-y-4">
                              <div>
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                  {current.badge}
                                </span>
                                <h3 className="mt-1 text-lg font-bold text-slate-900">
                                  {current.inputTitle}
                                </h3>
                              </div>

                              {current.id === "image" && (
                                <div className="flex items-center gap-3 rounded-xl border border-slate-200/50 bg-slate-100/30 p-3.5">
                                  <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                                    <Image
                                      width={56}
                                      height={56}
                                      src="/images/step-1.png"
                                      alt="Drone preview"
                                      className="h-full w-full rounded-sm object-contain"
                                      onError={(e) => {
                                        e.currentTarget.style.display = "none";
                                        e.currentTarget.parentElement!.innerHTML =
                                          "🛸";
                                      }}
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-[11px] font-semibold uppercase tracking-tight text-slate-400">
                                      Active Asset
                                    </p>
                                    <p className="truncate text-xs font-semibold text-slate-800">
                                      drone_quarter.png
                                    </p>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="mt-1 h-6 gap-1 rounded-md px-2 text-[10px] font-semibold"
                                    >
                                      <Upload className="h-3 w-3" /> Upload
                                    </Button>
                                  </div>
                                </div>
                              )}

                              {current.id !== "image" && (
                                <div className="space-y-3">
                                  <p className="text-xs font-semibold uppercase tracking-tight text-slate-500">
                                    Prompt Source
                                  </p>
                                  <div className="rounded-xl border border-slate-200/50 bg-slate-100/30 p-3.5">
                                    <p className="text-xs font-medium italic text-slate-700">
                                      &ldquo;{current.inputDescription}&rdquo;
                                    </p>
                                  </div>
                                </div>
                              )}

                              <div className="space-y-1">
                                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                                  Configuration
                                </p>
                                <p className="text-xs font-medium leading-relaxed text-slate-600">
                                  {current.inputDescription}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2.5 border-t border-slate-100 pt-4">
                              <div className="flex items-center justify-between text-xs font-medium">
                                <span className="text-slate-400">
                                  Local Latency:
                                </span>
                                <span className="flex items-center gap-1 font-bold text-slate-900">
                                  <Cpu className="h-3 w-3 text-slate-400" />{" "}
                                  {current.latency}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-xs font-medium">
                                <span className="text-slate-400">
                                  Format Matrix:
                                </span>
                                <span className="font-bold text-slate-900">
                                  {current.formats.join(" / ")}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-xs font-medium">
                                <span className="text-slate-400">
                                  Quality Index:
                                </span>
                                <span className="flex items-center gap-1 font-bold text-emerald-600">
                                  <Check className="h-3.5 w-3.5" /> Ready
                                  (Local)
                                </span>
                              </div>
                            </div>
                          </CardContent>
                        </Card>

                        {/* Right Side: Interactive 3D Viewport */}
                        <div
                          onPointerDown={handlePointerDown}
                          onPointerMove={handlePointerMove}
                          onPointerUp={handlePointerUp}
                          className="relative flex min-h-[350px] cursor-grab flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-[radial-gradient(circle_at_50%_40%,#1e293b_0%,#0f172a_100%)] p-5 text-white select-none active:cursor-grabbing md:col-span-8"
                        >
                          <div className="z-10 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-200 backdrop-blur-md">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
                              {current.partLabel}
                            </span>
                            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                              <Rotate3d className="h-3 w-3" /> Click &amp; orbit
                              viewport
                            </span>
                          </div>

                          <div
                            className="pointer-events-none absolute inset-0 z-0 opacity-20"
                            style={{
                              backgroundImage:
                                "radial-gradient(ellipse at center, rgba(56,189,248,0.2), transparent 70%), linear-gradient(0deg, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
                              backgroundSize: "100% 100%, 20px 20px, 20px 20px",
                            }}
                          />

                          <div
                            className="relative my-6 flex flex-1 items-center justify-center"
                            style={{ perspective: "800px" }}
                          >
                            <div className="absolute bottom-1 left-2 hidden font-mono text-[10px] tracking-widest text-slate-500 md:block">
                              X: 0.12 · Y: -0.44 · Z: 3.12
                            </div>

                            <div
                              style={{
                                transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
                                transformStyle: "preserve-3d",
                              }}
                              className="relative h-44 w-44 transition-transform duration-75 ease-out"
                            >
                              <div
                                style={{ transform: "translateZ(-15px)" }}
                                className={`absolute inset-3 rounded-2xl bg-gradient-to-br opacity-40 blur-md ${current.accentGradient}`}
                              />

                              <div
                                style={{ transform: "translateZ(15px)" }}
                                className={`flex h-full w-full flex-col items-center justify-center rounded-2xl border transition-all ${
                                  wireframe
                                    ? "border-cyan-400 bg-cyan-500/10 shadow-[0_0_24px_rgba(34,211,238,0.3)]"
                                    : `border-white/20 bg-gradient-to-br ${current.accentGradient} shadow-[0_16px_36px_rgba(37,99,235,0.35)]`
                                }`}
                              >
                                {wireframe && (
                                  <div
                                    className="pointer-events-none absolute inset-0 rounded-2xl opacity-40"
                                    style={{
                                      backgroundImage:
                                        "linear-gradient(45deg, rgba(34,211,238,0.3) 1px, transparent 1px), linear-gradient(-45deg, rgba(34,211,238,0.3) 1px, transparent 1px)",
                                      backgroundSize: "12px 12px",
                                    }}
                                  />
                                )}
                                <div className="rounded-xl border border-white/20 bg-white/10 p-3 backdrop-blur-md">
                                  {getTabIcon(current.id)}
                                </div>
                                <span className="mt-2 text-xs font-bold tracking-wide text-white/90">
                                  {current.label}
                                </span>
                                <span className="mt-0.5 text-[9px] tracking-tight text-white/70">
                                  {wireframe
                                    ? "Structural Wireframe"
                                    : "High-Density Solid"}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="z-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                                <Download className="h-3 w-3" /> Output File:
                              </span>
                              {current.formats.map((fmt) => (
                                <Badge
                                  key={fmt}
                                  variant="outline"
                                  className="h-5 rounded-md border-white/10 bg-white/5 px-2 text-[10px] font-semibold text-slate-300"
                                >
                                  {fmt}
                                </Badge>
                              ))}
                            </div>

                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setWireframe((w) => !w);
                              }}
                              className={`h-7 gap-1.5 rounded-full px-3.5 text-xs font-semibold ${
                                wireframe
                                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 hover:text-cyan-200"
                                  : "border-white/20 bg-white/5 text-white hover:bg-white/15 hover:text-white"
                              }`}
                            >
                              <Grid3x3 className="h-3 w-3" />
                              <span>
                                {wireframe ? "Shaded PBR" : "Wireframe"}
                              </span>
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    </TabsContent>
                  ),
                )}
              </AnimatePresence>
            </CardContent>
          </Card>
        </Tabs>
      </section>
    </div>
  );
}
