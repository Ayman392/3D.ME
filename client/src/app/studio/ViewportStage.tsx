"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  IconX,
  IconSunHigh,
  IconCamera,
  IconGrid3x3,
  IconHelpCircle,
  IconEye,
  IconRotateClockwise,
  IconSparkles,
  IconCube3dSphere,
  type IconProps,
} from "@tabler/icons-react";
import ModelViewer from "@/components/viewer/ModelViewer";
import { Button } from "@/components/ui/button";
import type { ActiveModelState } from "./StudioDashboard";

interface ViewportStageProps {
  bannerVisible: boolean;
  onDismissBanner: () => void;
  activeModel: ActiveModelState | null;
  statusMessage: string | null;
  seeInside: boolean;
  onToggleSeeInside: () => void;
  onResetViewport: () => void;
  onFocusGenerator: () => void;
}

const activeControlBadge =
  "inline-flex shrink-0 items-center justify-center rounded-xl border border-[#00A2FF]/50 bg-[#00A2FF] p-1 text-white shadow-[0_6px_16px_-4px_rgba(0,162,255,0.55)]";

const idleControlBadge =
  "inline-flex shrink-0 items-center justify-center rounded-xl border border-white/80 bg-white/75 p-1 text-[#0077CC] shadow-xs transition-colors group-hover:border-[#00A2FF]/50 group-hover:bg-[#00A2FF]/15 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#5CC8FF]";

function StageControlBadge({
  icon: Icon,
  isActive = false,
  size = 15,
  rotateOnHover = -6,
}: {
  icon: React.ComponentType<IconProps>;
  isActive?: boolean;
  size?: number;
  rotateOnHover?: number;
}) {
  return (
    <motion.span
      whileHover={{ scale: 1.15, rotate: rotateOnHover, y: -1.5 }}
      whileTap={{ scale: 0.9, y: 1 }}
      animate={
        isActive ? { scale: 1.08, y: -0.5 } : { scale: 1, rotate: 0, y: 0 }
      }
      transition={{ type: "spring", stiffness: 420, damping: 22 }}
      className={isActive ? activeControlBadge : idleControlBadge}
    >
      <Icon size={size} stroke={2.1} className="shrink-0" />
    </motion.span>
  );
}

export function ViewportStage({
  bannerVisible,
  onDismissBanner,
  activeModel,
  statusMessage,
  seeInside,
  onToggleSeeInside,
  onResetViewport,
  onFocusGenerator,
}: ViewportStageProps) {
  return (
    <section className="relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-3xl border border-white/80 bg-[#DCEBF5]/65 text-[#0B132B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_16px_40px_-16px_rgba(0,40,90,0.2)] backdrop-blur-xl transition-colors dark:border-white/12 dark:bg-[#0A1228]/70 dark:text-[#F1F7FF] dark:shadow-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(0,162,255,0.14),transparent_70%)]"
      />

      {bannerVisible && (
        <div className="pointer-events-auto absolute top-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/85 bg-white/80 px-3.5 py-1.5 font-mono text-xs text-[#0B132B] shadow-[0_8px_24px_-10px_rgba(0,40,90,0.25)] backdrop-blur-xl dark:border-white/15 dark:bg-[#0B132B]/80 dark:text-[#F1F7FF]">
          <span className="inline-flex items-center justify-center rounded-full bg-[#00A2FF]/15 p-1 text-[#0077CC] dark:text-[#5CC8FF]">
            <IconSparkles size={13} stroke={2.2} />
          </span>
          <span className="whitespace-nowrap opacity-75">
            New{" "}
            <strong className="font-semibold opacity-100">
              CAD Fit-Test & Smart Mesh
            </strong>{" "}
            pipeline ready
          </span>
          <button
            type="button"
            onClick={onDismissBanner}
            aria-label="Dismiss announcement"
            className="ml-1 rounded-full p-0.5 opacity-60 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
          >
            <IconX size={13} stroke={2.2} />
          </button>
        </div>
      )}

      {/* Top-Right Axis Gizmo & Floating Control Strip */}
      <div className="absolute top-3.5 right-3.5 z-20 flex flex-col items-center gap-2.5">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-white/80 bg-white/75 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_20px_-10px_rgba(0,40,90,0.2)] backdrop-blur-xl dark:border-white/12 dark:bg-[#0B132B]/75 dark:shadow-none">
          <div className="relative size-7 font-mono text-[10px] font-bold">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 text-emerald-600 dark:text-emerald-400">
              Y
            </span>
            <span className="absolute right-0 bottom-0 text-[#00A2FF]">X</span>
            <span className="absolute bottom-0 left-0 text-sky-600 dark:text-sky-400">
              Z
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/80 bg-white/75 p-1.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_20px_-10px_rgba(0,40,90,0.2)] backdrop-blur-xl dark:border-white/12 dark:bg-[#0B132B]/75 dark:shadow-none">
          <button
            type="button"
            title="Lighting & Environment"
            aria-label="Lighting & Environment"
            className="group flex items-center justify-center"
          >
            <StageControlBadge
              icon={IconSunHigh}
              size={15}
              rotateOnHover={25}
            />
          </button>

          <button
            type="button"
            title="See Inside / X-Ray"
            aria-label="See Inside / X-Ray"
            aria-pressed={seeInside}
            onClick={onToggleSeeInside}
            className="group flex items-center justify-center"
          >
            <StageControlBadge
              icon={IconEye}
              isActive={seeInside}
              size={15}
              rotateOnHover={0}
            />
          </button>

          <button
            type="button"
            title="Capture Viewport"
            aria-label="Capture Viewport"
            className="group flex items-center justify-center"
          >
            <StageControlBadge icon={IconCamera} size={15} rotateOnHover={-8} />
          </button>

          <button
            type="button"
            title="Reset Viewport"
            aria-label="Reset Viewport"
            onClick={onResetViewport}
            className="group flex items-center justify-center"
          >
            <StageControlBadge
              icon={IconRotateClockwise}
              size={15}
              rotateOnHover={45}
            />
          </button>

          <div className="my-0.5 h-px w-5 bg-[#0B132B]/15 dark:bg-white/15" />

          <button
            type="button"
            title="Grid & Topology"
            aria-label="Grid & Topology"
            className="group flex items-center justify-center"
          >
            <StageControlBadge icon={IconGrid3x3} size={15} rotateOnHover={8} />
          </button>

          <button
            type="button"
            title="Studio Shortcuts"
            aria-label="Studio Shortcuts"
            className="group flex items-center justify-center"
          >
            <StageControlBadge
              icon={IconHelpCircle}
              size={15}
              rotateOnHover={-10}
            />
          </button>
        </div>
      </div>

      {activeModel?.glbUrl ? (
        <div className="relative z-10 h-full w-full">
          <ModelViewer
            glbUrl={activeModel.glbUrl}
            modelName={activeModel.name}
            generationTime={activeModel.generationTime}
            fileSize={activeModel.fileSize}
            vertexCount={activeModel.vertexCount}
            faceCount={activeModel.faceCount}
            seeInside={seeInside}
            onToggleSeeInside={onToggleSeeInside}
          />
        </div>
      ) : (
        <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-6 text-center">
          <motion.div
            animate={{ y: [0, -4, 0], rotate: [0, 3, -3, 0] }}
            transition={{ repeat: Infinity, duration: 3.2, ease: "easeInOut" }}
            className="mb-4 inline-flex items-center justify-center rounded-2xl border border-[#00A2FF]/50 bg-[#00A2FF] p-3.5 text-white shadow-[0_12px_28px_-8px_rgba(0,162,255,0.6)]"
          >
            <IconCube3dSphere size={24} stroke={2.1} />
          </motion.div>

          <h1 className="font-sans text-xl font-bold tracking-tight">
            Ready For A New 3D Model?
          </h1>
          <p className="mt-1.5 max-w-sm font-mono text-xs opacity-65">
            Instantly generate 3D from image or text, or upload a model from the
            right drawer.
          </p>
          {statusMessage && (
            <p className="mt-3 rounded-xl border border-white/80 bg-white/75 px-3 py-1.5 font-mono text-[11px] opacity-80 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]">
              {statusMessage}
            </p>
          )}
          <motion.div
            whileHover={{ y: -1.5 }}
            whileTap={{ scale: 0.96, y: 1 }}
            className="mt-4"
          >
            <Button
              type="button"
              onClick={onFocusGenerator}
              className="h-9 gap-2 rounded-full bg-[#0B132B] px-4 font-mono text-xs font-semibold text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white"
            >
              <span className="inline-flex items-center justify-center rounded-full bg-[#00A2FF] p-1 text-white">
                <IconSparkles size={13} stroke={2.2} />
              </span>
              <span>Start from Prompt or Image</span>
            </Button>
          </motion.div>
        </div>
      )}
    </section>
  );
}
