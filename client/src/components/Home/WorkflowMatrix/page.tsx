"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Reveal } from "@/components/Home/HomeMotion";

const messages = [
  "Image received → checking file type and resolution",
  "Image-to-3D pipeline → preparing the source image",
  "Text prompt parsed → preparing geometry parameters",
  "CAD dimensions checked → validating constraints",
  "3D reconstruction running → building the mesh",
  "Mesh quality check complete → ready to preview",
  "Export ready → GLB · STL · 3MF · STEP",
  "Your project stays in your 3d.me workspace",
];

const paths = {
  inputToPrepare: "M140,88 L158,88",
  prepareToBuild: "M293,88 L306,88",
  buildToPreview: "M411,88 C425,88 435,50 448,50",
  buildToQuality: "M411,88 L448,88",
  buildToExport: "M411,88 C425,88 435,126 448,126",
};

function AnimatedDot({
  path,
  duration,
  delay,
  size,
  opacity,
}: {
  path: string;
  duration: number;
  delay: number;
  size: number;
  opacity: number;
}) {
  return (
    <circle r={size} fill="#00A2FF" opacity={opacity}>
      <animateMotion
        dur={`${duration}s`}
        repeatCount="indefinite"
        begin={`${delay}s`}
        path={path}
      />
    </circle>
  );
}

function StatusDot({
  cx,
  cy,
  color,
  pulsing = false,
  delay = 0,
}: {
  cx: number;
  cy: number;
  color: string;
  pulsing?: boolean;
  delay?: number;
}) {
  if (!pulsing) {
    return <circle cx={cx} cy={cy} r={3} fill={color} opacity={0.95} />;
  }

  return (
    <motion.circle
      cx={cx}
      cy={cy}
      r={3}
      fill={color}
      animate={{ opacity: [0.3, 1, 0.3] }}
      transition={{
        duration: 1.8,
        delay,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    />
  );
}

function PipelineNode({
  x,
  y,
  width,
  height,
  label,
  title,
  detail,
  active = false,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  title: string;
  detail: string;
  active?: boolean;
}) {
  const compact = !label && !detail;
  const centerX = compact ? x + (width - 16) / 2 : x + width / 2;
  const centerY = y + height / 2;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={active ? 10 : 8}
        fill={active ? "var(--wm-active)" : "var(--wm-node)"}
        stroke={active ? "var(--wm-active-border)" : "var(--wm-border)"}
        strokeWidth={active ? 1 : 0.7}
      />

      {active && (
        <rect
          x={x + 12}
          y={y + 0.5}
          width={width - 24}
          height={1}
          rx={0.5}
          fill="#00A2FF"
          opacity={0.55}
        />
      )}

      {label && (
        <text
          x={centerX}
          y={centerY - 9}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize="8.5"
          fill={active ? "var(--wm-accent-text)" : "var(--wm-muted)"}
          fontFamily="system-ui"
          letterSpacing=".07em"
        >
          {label}
        </text>
      )}

      <text
        x={centerX}
        y={compact ? centerY : centerY + 9}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={
          compact
            ? title.length > 14
              ? 9
              : 10
            : title.length > 17
              ? 9.5
              : 11.5
        }
        fill={active ? "var(--wm-active-text)" : "var(--wm-text)"}
        fontFamily="system-ui"
        fontWeight="600"
      >
        {title}
      </text>

      {detail && (
        <text
          x={centerX}
          y={y + height + 13}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize="7.5"
          fill="var(--wm-subtle)"
          fontFamily="monospace"
        >
          {detail}
        </text>
      )}
    </g>
  );
}

export default function WorkflowMatrix() {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setMessageIndex((current) => (current + 1) % messages.length);
    }, 2700);

    return () => window.clearInterval(interval);
  }, []);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-8 md:py-12">
      <Reveal>
        <h2 className="mb-8 text-left text-3xl font-bold leading-[1.15] tracking-[-0.025em] text-[#0B132B] dark:text-[#F1F7FF] md:mb-10 md:text-[60px] md:leading-none">
          Workflow &amp; Export Matrix
        </h2>
      </Reveal>

      <div className="workflow-matrix-pipeline w-full overflow-hidden rounded-[14px] border border-[#B8D1E3]/80 bg-[#F7FBFF] font-sans text-[#0B132B] shadow-[0_18px_48px_-24px_rgba(11,19,43,0.32)] dark:border-white/10 dark:bg-[#0A1228] dark:text-[#F1F7FF] dark:shadow-[0_18px_48px_-24px_rgba(0,0,0,0.7)]">
        <div className="flex items-center justify-between border-b border-[#0B132B]/[0.08] px-[18px] py-[11px] dark:border-white/[0.08]">
          <div className="flex items-center gap-[7px]">
            <motion.span
              className="inline-block h-[6px] w-[6px] rounded-full bg-emerald-500"
              animate={{ opacity: [1, 0.25, 1] }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
            <span className="font-mono text-[10px] tracking-[0.1em] text-[#0B132B]/55 dark:text-[#F1F7FF]/55">
              3D.ME · MODEL PIPELINE · LIVE
            </span>
          </div>

          <span className="font-mono text-[10px] text-[#0B132B]/40 dark:text-[#F1F7FF]/35">
            Image · Text · CAD
          </span>
        </div>

        <div className="overflow-x-auto overscroll-x-contain">
          <svg
            width="100%"
            viewBox="0 0 580 172"
            className="block min-w-[580px] md:min-w-0"
            role="img"
            aria-label="3d.me workflow from image, text, or CAD input through model generation to preview, mesh checks, and export"
          >
            <defs>
              <marker
                id="workflow-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto"
              >
                <path
                  d="M2 1.5L7.5 5L2 8.5"
                  fill="none"
                  stroke="var(--wm-arrow)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </marker>
            </defs>

            <path
              d={paths.inputToPrepare}
              className="wm-flow"
              markerEnd="url(#workflow-arrow)"
            />
            <path
              d={paths.prepareToBuild}
              className="wm-flow"
              markerEnd="url(#workflow-arrow)"
            />
            <path d={paths.buildToPreview} className="wm-flow wm-flow-soft" />
            <path d={paths.buildToQuality} className="wm-flow wm-flow-soft" />
            <path d={paths.buildToExport} className="wm-flow wm-flow-soft" />

            <AnimatedDot
              path={paths.inputToPrepare}
              duration={1.05}
              delay={0}
              size={2.5}
              opacity={1}
            />
            <AnimatedDot
              path={paths.inputToPrepare}
              duration={1.05}
              delay={0.35}
              size={1.8}
              opacity={0.65}
            />
            <AnimatedDot
              path={paths.prepareToBuild}
              duration={0.88}
              delay={0.18}
              size={2.5}
              opacity={1}
            />
            <AnimatedDot
              path={paths.prepareToBuild}
              duration={0.88}
              delay={0.62}
              size={1.8}
              opacity={0.65}
            />
            <AnimatedDot
              path={paths.buildToPreview}
              duration={1.3}
              delay={0.08}
              size={2.2}
              opacity={0.9}
            />
            <AnimatedDot
              path={paths.buildToQuality}
              duration={1.15}
              delay={0.28}
              size={2.2}
              opacity={0.9}
            />
            <AnimatedDot
              path={paths.buildToExport}
              duration={1.4}
              delay={0.45}
              size={2.2}
              opacity={0.9}
            />

            <PipelineNode
              x={16}
              y={66}
              width={124}
              height={44}
              label="INPUT MODE"
              title="Image · Text · CAD"
              detail="choose workflow"
            />
            <PipelineNode
              x={158}
              y={66}
              width={135}
              height={44}
              label="SOURCE"
              title="Photo · Prompt · Specs"
              detail="local project input"
            />
            <PipelineNode
              x={306}
              y={53}
              width={105}
              height={70}
              label="3D.ME ENGINE"
              title="Build Model"
              detail="geometry · mesh · UV"
              active
            />

            <PipelineNode
              x={448}
              y={35}
              width={116}
              height={30}
              label=""
              title="Model Preview"
              detail=""
            />
            <StatusDot cx={550} cy={50} color="#10B981" />

            <PipelineNode
              x={448}
              y={73}
              width={116}
              height={30}
              label=""
              title="Mesh Validation"
              detail=""
            />
            <StatusDot cx={550} cy={88} color="#00A2FF" pulsing />

            <PipelineNode
              x={448}
              y={111}
              width={116}
              height={30}
              label=""
              title="Export Files"
              detail=""
            />
            <StatusDot cx={550} cy={126} color="#00A2FF" pulsing delay={0.35} />
          </svg>
        </div>

        <div className="h-[52px] border-t border-[#0B132B]/[0.08] px-[18px] py-[9px] dark:border-white/[0.08]">
          <div className="flex h-full items-start gap-2">
            <span className="shrink-0 font-mono text-[13px] leading-[1.5] text-[#0077CC] dark:text-[#00A2FF]">
              ›
            </span>

            <div className="relative h-full flex-1 overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={messageIndex}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0 font-mono text-[11px] leading-[1.55] text-[#0B132B]/60 dark:text-[#F1F7FF]/55"
                >
                  {messages[messageIndex]}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-[22px] gap-y-3 border-t border-[#0B132B]/[0.08] px-[18px] py-[10px] dark:border-white/[0.08]">
          <div>
            <div className="mb-[3px] text-[9px] tracking-[0.09em] text-[#0B132B]/45 dark:text-[#F1F7FF]/35">
              INPUT MODES
            </div>
            <motion.div
              initial={{ scale: 1.05 }}
              animate={{ scale: 1 }}
              className="font-mono text-[16px] text-[#0B132B]/80 dark:text-[#F1F7FF]/80"
            >
              03
            </motion.div>
          </div>

          <div>
            <div className="mb-[3px] text-[9px] tracking-[0.09em] text-[#0B132B]/45 dark:text-[#F1F7FF]/35">
              EXPORT FORMATS
            </div>
            <div className="font-mono text-[16px] text-[#0B132B]/80 dark:text-[#F1F7FF]/80">
              04
            </div>
          </div>

          <div>
            <div className="mb-[3px] text-[9px] tracking-[0.09em] text-[#0B132B]/45 dark:text-[#F1F7FF]/35">
              GENERATION
            </div>
            <div className="font-mono text-[16px] text-[#0B132B]/80 dark:text-[#F1F7FF]/80">
              Local
            </div>
          </div>

          <div className="ml-auto text-right">
            <div className="mb-[3px] text-[9px] tracking-[0.09em] text-[#0B132B]/40 dark:text-[#F1F7FF]/30">
              FILE TYPES
            </div>
            <div className="font-mono text-[10px] text-[#0077CC] dark:text-[#5CC8FF]">
              GLB · STL · 3MF · STEP
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        .workflow-matrix-pipeline {
          --wm-node: #ffffff;
          --wm-border: rgba(11, 19, 43, 0.13);
          --wm-text: #0b132b;
          --wm-muted: rgba(11, 19, 43, 0.52);
          --wm-subtle: rgba(11, 19, 43, 0.42);
          --wm-active: #eaf6ff;
          --wm-active-border: #00a2ff;
          --wm-active-text: #0b132b;
          --wm-accent-text: #0077cc;
          --wm-arrow: rgba(0, 119, 204, 0.65);
        }

        html.dark .workflow-matrix-pipeline {
          --wm-node: #101a35;
          --wm-border: rgba(241, 247, 255, 0.13);
          --wm-text: #f1f7ff;
          --wm-muted: rgba(241, 247, 255, 0.56);
          --wm-subtle: rgba(241, 247, 255, 0.38);
          --wm-active: #102545;
          --wm-active-border: #00a2ff;
          --wm-active-text: #f1f7ff;
          --wm-accent-text: #5cc8ff;
          --wm-arrow: rgba(0, 162, 255, 0.7);
        }

        .workflow-matrix-pipeline .wm-flow {
          fill: none;
          stroke: rgba(0, 119, 204, 0.34);
          stroke-width: 1.5;
          stroke-dasharray: 3 5;
        }

        .workflow-matrix-pipeline .wm-flow-soft {
          stroke: rgba(0, 119, 204, 0.2);
        }

        html.dark .workflow-matrix-pipeline .wm-flow {
          stroke: rgba(0, 162, 255, 0.36);
        }

        html.dark .workflow-matrix-pipeline .wm-flow-soft {
          stroke: rgba(0, 162, 255, 0.22);
        }
      `}</style>
    </section>
  );
}
