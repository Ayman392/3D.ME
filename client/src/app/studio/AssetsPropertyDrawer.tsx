"use client";

import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  IconCloudUpload,
  IconStar,
  IconFilter,
  IconLayoutGrid,
  IconCube3dSphere,
  IconSparkles,
  IconInfoCircle,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type DrawerTab = "assets" | "property";

export interface StudioAsset {
  id: string;
  name: string;
  status: string;
  glbUrl?: string;
  vertexCount?: number;
  faceCount?: number;
  createdAt?: string;
}

export interface ActiveModelState {
  id?: string;
  name: string;
  glbUrl?: string;
  vertexCount?: number;
  faceCount?: number;
}

interface AssetsPropertyDrawerProps {
  drawerTab: DrawerTab;
  onChangeDrawerTab: (tab: DrawerTab) => void;
  assets: StudioAsset[];
  loadingAssets: boolean;
  selectedAssetId?: string;
  onSelectAsset: (asset: StudioAsset) => void;
  onUploadModelFile: (file: File) => void;
  activeModel: ActiveModelState | null;
  scaleAxis: "x" | "y" | "z";
  onChangeScaleAxis: (axis: "x" | "y" | "z") => void;
  targetLength: string;
  onChangeTargetLength: (val: string) => void;
}

const glassCard =
  "rounded-2xl border border-white/80 bg-white/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_-12px_rgba(0,40,90,0.14)] backdrop-blur-md dark:border-white/12 dark:bg-white/[0.05] dark:shadow-none";

const activeIconBadge =
  "inline-flex items-center justify-center rounded-xl border border-[#00A2FF]/50 bg-[#00A2FF] p-1.5 text-white shadow-[0_6px_16px_-4px_rgba(0,162,255,0.55)]";

const idleIconBadge =
  "inline-flex items-center justify-center rounded-xl border border-white/80 bg-white/75 p-1.5 text-[#0077CC] shadow-xs transition-colors group-hover:border-[#00A2FF]/50 group-hover:bg-[#00A2FF]/15 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#5CC8FF]";

export function AssetsPropertyDrawer({
  drawerTab,
  onChangeDrawerTab,
  assets,
  loadingAssets,
  selectedAssetId,
  onSelectAsset,
  onUploadModelFile,
  activeModel,
  scaleAxis,
  onChangeScaleAxis,
  targetLength,
  onChangeTargetLength,
}: AssetsPropertyDrawerProps) {
  const modelInputRef = useRef<HTMLInputElement | null>(null);
  const [manageMode, setManageMode] = useState(false);

  return (
    <aside className="flex w-[300px] shrink-0 flex-col overflow-hidden rounded-3xl border border-white/80 bg-[#DCEBF5]/75 text-[#0B132B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_16px_40px_-16px_rgba(0,40,90,0.2)] backdrop-blur-xl dark:border-white/12 dark:bg-[#0A1228]/75 dark:text-[#F1F7FF] dark:shadow-none">
      {/* Top Tabs */}
      <div className="grid grid-cols-2 border-b border-white/75 bg-white/40 font-mono text-xs font-semibold dark:border-white/10 dark:bg-white/[0.02]">
        <button
          type="button"
          onClick={() => onChangeDrawerTab("assets")}
          className={`border-b-2 py-2.5 text-center transition ${
            drawerTab === "assets"
              ? "border-[#00A2FF] text-[#0B132B] dark:text-[#F1F7FF]"
              : "border-transparent text-[#0B132B]/55 hover:text-[#0B132B] dark:text-white/55 dark:hover:text-white"
          }`}
        >
          Assets
        </button>
        <button
          type="button"
          onClick={() => onChangeDrawerTab("property")}
          className={`border-b-2 py-2.5 text-center transition ${
            drawerTab === "property"
              ? "border-[#00A2FF] text-[#0B132B] dark:text-[#F1F7FF]"
              : "border-transparent text-[#0B132B]/55 hover:text-[#0B132B] dark:text-white/55 dark:hover:text-white"
          }`}
        >
          Property
        </button>
      </div>

      {drawerTab === "assets" ? (
        <div className="flex-1 space-y-3 overflow-y-auto p-3">
          {/* Brand Studio Promo Card */}
          <div
            className={`${glassCard} flex items-center justify-between p-2.5`}
          >
            <div>
              <p className="font-mono text-[11px] font-bold tracking-wide">
                3D.ME STUDIO PACK
              </p>
              <p className="mt-0.5 font-mono text-[10px] opacity-65">
                Export clean GLB, STL & CAD meshes
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              className="h-6 rounded-full bg-[#00A2FF] px-2.5 font-mono text-[10px] font-semibold text-white shadow-[0_4px_12px_-2px_rgba(0,162,255,0.5)] hover:bg-[#008BE0]"
            >
              Pro
            </Button>
          </div>

          {/* Filter & Manage Toolbar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <motion.button
                type="button"
                title="Grid View"
                whileHover={{ scale: 1.12, y: -1 }}
                whileTap={{ scale: 0.9 }}
                className={activeIconBadge}
              >
                <IconLayoutGrid size={13} stroke={2.1} />
              </motion.button>
              <motion.button
                type="button"
                title="Favorites"
                whileHover={{ scale: 1.12, rotate: -8, y: -1 }}
                whileTap={{ scale: 0.9 }}
                className={`group ${idleIconBadge}`}
              >
                <IconStar size={13} stroke={2.1} />
              </motion.button>
              <motion.button
                type="button"
                title="Filter Assets"
                whileHover={{ scale: 1.12, y: -1 }}
                whileTap={{ scale: 0.9 }}
                className={`group ${idleIconBadge}`}
              >
                <IconFilter size={13} stroke={2.1} />
              </motion.button>
            </div>

            <button
              type="button"
              onClick={() => setManageMode((prev) => !prev)}
              className="rounded-full border border-white/80 bg-white/70 px-2.5 py-0.5 font-mono text-[10px] font-semibold transition hover:border-[#00A2FF]/50 dark:border-white/12 dark:bg-white/[0.06] dark:hover:border-[#00A2FF]/40"
            >
              {manageMode ? "Done" : "Manage"}
            </button>
          </div>

          {/* 2-Column Asset Grid */}
          <div className="grid grid-cols-2 gap-2">
            {/* Upload 3D Model Tile */}
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => modelInputRef.current?.click()}
              className="group flex aspect-square flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#00A2FF]/55 bg-[#00A2FF]/[0.07] p-2 text-center transition hover:border-[#00A2FF] hover:bg-[#00A2FF]/14"
            >
              <input
                ref={modelInputRef}
                type="file"
                accept=".glb,.gltf,.obj,.stl,.fbx"
                className="hidden"
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadModelFile(file);
                }}
              />
              <motion.span
                whileHover={{ scale: 1.14, y: -2 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className={`mb-1.5 ${idleIconBadge} group-hover:bg-[#00A2FF] group-hover:text-white`}
              >
                <IconCloudUpload size={17} stroke={2.1} />
              </motion.span>
              <span className="font-mono text-[11px] font-semibold">
                Upload 3D Model
              </span>
              <span className="mt-0.5 font-mono text-[9px] leading-tight opacity-60">
                OBJ, FBX, STL, GLB
              </span>
            </motion.button>

            {loadingAssets ? (
              <div
                className={`${glassCard} flex aspect-square items-center justify-center font-mono text-[11px] opacity-60`}
              >
                Loading...
              </div>
            ) : (
              assets.map((asset) => {
                const isSelected = selectedAssetId === asset.id;
                return (
                  <motion.button
                    key={asset.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => onSelectAsset(asset)}
                    className={`group relative flex aspect-square flex-col justify-between rounded-2xl border p-2 text-left transition backdrop-blur-md ${
                      isSelected
                        ? "border-[#00A2FF] bg-[#00A2FF]/12 shadow-[0_8px_20px_-8px_rgba(0,162,255,0.35)]"
                        : "border-white/80 bg-white/60 hover:border-[#00A2FF]/45 hover:bg-white/75 dark:border-white/12 dark:bg-white/[0.05] dark:hover:bg-white/[0.08]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full border border-white/70 bg-white/70 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase opacity-75 dark:border-white/10 dark:bg-white/[0.06]">
                        {asset.status}
                      </span>
                      {manageMode && (
                        <IconInfoCircle
                          size={13}
                          stroke={2.1}
                          className="text-[#00A2FF]"
                        />
                      )}
                    </div>

                    <div className="flex flex-1 items-center justify-center">
                      <motion.span
                        whileHover={{ scale: 1.15, rotate: 10 }}
                        animate={isSelected ? { scale: 1.08 } : { scale: 1 }}
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 22,
                        }}
                        className={`p-2 ${
                          isSelected ? activeIconBadge : idleIconBadge
                        }`}
                      >
                        <IconCube3dSphere size={18} stroke={2.1} />
                      </motion.span>
                    </div>

                    <p className="truncate font-mono text-[11px] font-semibold">
                      {asset.name}
                    </p>
                  </motion.button>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 space-y-3 overflow-y-auto p-3 font-mono text-xs">
          <div className={`${glassCard} space-y-2 p-3`}>
            <div className="flex items-center gap-2 font-semibold">
              <motion.span
                animate={{ scale: [1, 1.08, 1] }}
                transition={{
                  repeat: Infinity,
                  duration: 2.4,
                  ease: "easeInOut",
                }}
                className={activeIconBadge}
              >
                <IconSparkles size={14} stroke={2.1} />
              </motion.span>
              <span>Active Mesh Inspector</span>
            </div>
            <p className="truncate text-[11px] opacity-65">
              {activeModel ? activeModel.name : "No model loaded in viewport"}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
              <div className="rounded-xl border border-white/75 bg-white/65 p-2 dark:border-white/10 dark:bg-[#0B132B]/55">
                <span className="block text-[10px] opacity-55">Vertices</span>
                <span className="font-semibold">
                  {activeModel?.vertexCount?.toLocaleString() ?? "—"}
                </span>
              </div>
              <div className="rounded-xl border border-white/75 bg-white/65 p-2 dark:border-white/10 dark:bg-[#0B132B]/55">
                <span className="block text-[10px] opacity-55">Faces</span>
                <span className="font-semibold">
                  {activeModel?.faceCount?.toLocaleString() ?? "—"}
                </span>
              </div>
            </div>
          </div>

          <div className={`${glassCard} space-y-2.5 p-3`}>
            <p className="font-semibold">Dimension & Scale</p>
            <div className="grid grid-cols-3 gap-1 rounded-full border border-white/80 bg-[#DCEBF5]/75 p-1 dark:border-white/10 dark:bg-white/[0.06]">
              {(["x", "y", "z"] as const).map((axis) => (
                <button
                  key={axis}
                  type="button"
                  onClick={() => onChangeScaleAxis(axis)}
                  className={`rounded-full py-1 text-[11px] font-semibold uppercase transition ${
                    scaleAxis === axis
                      ? "bg-[#00A2FF] text-white shadow-xs"
                      : "opacity-65 hover:opacity-100"
                  }`}
                >
                  {axis}
                </button>
              ))}
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-65">
                Target Length (mm)
              </label>
              <Input
                type="number"
                step="0.5"
                value={targetLength}
                onChange={(e) => onChangeTargetLength(e.target.value)}
                className="h-8 rounded-xl border-white/80 bg-white/75 px-2.5 font-mono text-xs focus-visible:border-[#00A2FF]/60 focus-visible:ring-2 focus-visible:ring-[#00A2FF]/20 dark:border-white/12 dark:bg-white/[0.06]"
              />
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
