"use client";

import React, { Suspense, useRef, useEffect, useState, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  Grid,
  GizmoHelper,
  GizmoViewport,
  Html,
} from "@react-three/drei";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  RotateCw,
  Eye,
  Grid3X3,
  RefreshCw,
  Box,
  Layers,
  Download,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface ModelViewerProps {
  glbUrl: string;
  modelName?: string;
  generationTime?: number;
  fileSize?: number;
  vertexCount?: number;
  faceCount?: number;
  onDownload?: () => void;
  seeInside?: boolean;
  onToggleSeeInside?: () => void;
  clippingPlane?: { axis: "x" | "y" | "z"; offset: number; enabled: boolean };
  explodedOffset?: number;
  rotationEuler?: [number, number, number];
  ghostComponents?: Array<{
    name: string;
    size: [number, number, number];
    position?: [number, number, number];
  }>;
  dimensionLabels?: Array<{ text: string; position: [number, number, number] }>;
}

function LoadedMesh({
  url,
  wireframe,
  seeInside,
  clippingPlane,
  explodedOffset,
  rotationEuler,
  onLoaded,
}: {
  url: string;
  wireframe: boolean;
  seeInside: boolean;
  clippingPlane?: { axis: "x" | "y" | "z"; offset: number; enabled: boolean };
  explodedOffset?: number;
  rotationEuler?: [number, number, number];
  onLoaded: (stats: { vertices: number; faces: number }) => void;
}) {
  const [scene, setScene] = useState<THREE.Group | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { gl } = useThree();

  useEffect(() => {
    gl.localClippingEnabled = !!clippingPlane?.enabled;
  }, [gl, clippingPlane?.enabled]);

  const clipPlane = useMemo(() => {
    if (!clippingPlane?.enabled) return null;
    const normal =
      clippingPlane.axis === "x"
        ? new THREE.Vector3(1, 0, 0)
        : clippingPlane.axis === "y"
          ? new THREE.Vector3(0, 1, 0)
          : new THREE.Vector3(0, 0, 1);
    return new THREE.Plane(normal, -clippingPlane.offset * 0.02);
  }, [clippingPlane]);

  useEffect(() => {
    let isCancelled = false;
    const loader = new GLTFLoader();

    loader.load(
      url,
      (gltf) => {
        if (isCancelled) return;
        const root = gltf.scene;

        let totalVerts = 0;
        let totalFaces = 0;

        root.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;

            if (mesh.geometry) {
              const geom = mesh.geometry;
              const pos = geom.getAttribute("position");
              if (pos) totalVerts += pos.count;
              if (geom.index) {
                totalFaces += geom.index.count / 3;
              } else if (pos) {
                totalFaces += pos.count / 3;
              }
            }

            if (mesh.material) {
              const materials = Array.isArray(mesh.material)
                ? mesh.material
                : [mesh.material];

              materials.forEach((mat) => {
                mat.side = THREE.DoubleSide;
                if (mat instanceof THREE.MeshStandardMaterial) {
                  mat.roughness = 0.6;
                  mat.metalness = 0.1;
                }
              });
            }
          }
        });

        const box = new THREE.Box3().setFromObject(root);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = maxDim > 0 ? 2.2 / maxDim : 1;

        root.position.x = -center.x * scale;
        root.position.y = -center.y * scale + (size.y * scale) / 2;
        root.position.z = -center.z * scale;
        root.scale.setScalar(scale);

        setScene(root);
        onLoaded({ vertices: totalVerts, faces: totalFaces });
      },
      undefined,
      (err) => {
        if (!isCancelled) {
          console.error("GLTF Load Error:", err);
          setError("Failed to load 3D GLB mesh.");
        }
      },
    );

    return () => {
      isCancelled = true;
    };
  }, [url, onLoaded]);

  // Dynamic seeInside / X-Ray updates
  useEffect(() => {
    if (!scene) return;
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (mesh.material) {
          const materials = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          materials.forEach((mat) => {
            mat.transparent = seeInside;
            mat.opacity = seeInside ? 0.35 : 1.0;
            mat.depthWrite = !seeInside;
            mat.needsUpdate = true;
          });
        }
      }
    });
  }, [scene, seeInside]);

  // Dynamic clipping plane updates
  useEffect(() => {
    if (!scene) return;
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (mesh.material) {
          const materials = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          materials.forEach((mat) => {
            mat.clippingPlanes = clipPlane ? [clipPlane] : [];
            mat.clipShadows = !!clipPlane;
            mat.needsUpdate = true;
          });
        }
      }
    });
  }, [scene, clipPlane]);

  // Dynamic rotationEuler updates
  useEffect(() => {
    if (!scene) return;
    if (rotationEuler) {
      scene.rotation.set(
        (rotationEuler[0] * Math.PI) / 180,
        (rotationEuler[1] * Math.PI) / 180,
        (rotationEuler[2] * Math.PI) / 180,
      );
    } else {
      scene.rotation.set(0, 0, 0);
    }
  }, [scene, rotationEuler]);

  // Exploded view offset
  useEffect(() => {
    if (!scene) return;
    const off = (explodedOffset || 0) * 0.008;
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const name = (child.name || "").toLowerCase();
        if (name.includes("front")) {
          child.position.z = off;
        } else if (name.includes("back")) {
          child.position.z = -off;
        } else if (name.includes("left")) {
          child.position.x = -off;
        } else if (name.includes("right")) {
          child.position.x = off;
        } else if (name.includes("top")) {
          child.position.y = off;
        } else if (name.includes("bottom")) {
          child.position.y = -off;
        }
      }
    });
  }, [scene, explodedOffset]);

  // Dynamic wireframe updates
  useEffect(() => {
    if (!scene) return;
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (mesh.material) {
          const materials = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          materials.forEach((mat) => {
            if ("wireframe" in mat) {
              (mat as THREE.MeshStandardMaterial).wireframe = wireframe;
            }
          });
        }
      }
    });
  }, [wireframe, scene]);

  if (error) {
    return (
      <Html center>
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/15 px-3.5 py-2 font-mono text-xs text-red-700 backdrop-blur-md dark:text-red-200">
          <AlertCircle className="size-4 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      </Html>
    );
  }

  if (!scene) {
    return (
      <Html center>
        <div className="flex items-center gap-2 rounded-xl border border-white/80 bg-white/75 px-4 py-2.5 font-mono text-xs text-[#0B132B] shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-[#0A1228]/85 dark:text-[#F1F7FF]">
          <Loader2 className="size-4 animate-spin text-[#00A2FF]" />
          <span>Rendering 3D mesh...</span>
        </div>
      </Html>
    );
  }

  return <primitive object={scene} />;
}

export default function ModelViewer({
  glbUrl,
  modelName = "3dme_model.glb",
  generationTime,
  fileSize,
  vertexCount,
  faceCount,
  onDownload,
  seeInside,
  onToggleSeeInside,
  clippingPlane,
  explodedOffset,
  rotationEuler,
  ghostComponents,
  dimensionLabels,
}: ModelViewerProps) {
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [internalSeeInside, setInternalSeeInside] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const activeSeeInside =
    seeInside !== undefined ? seeInside : internalSeeInside;
  const [stats, setStats] = useState({
    vertices: vertexCount || 0,
    faces: faceCount || 0,
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null);

  // Sync Three.js canvas background & grid with light/dark mode
  useEffect(() => {
    const syncTheme = () =>
      setIsDark(document.documentElement.classList.contains("dark"));
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  const resetCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.reset();
    }
  };

  const formattedSize = useMemo(() => {
    if (!fileSize) return null;
    return fileSize > 1024 * 1024
      ? `${(fileSize / (1024 * 1024)).toFixed(2)} MB`
      : `${(fileSize / 1024).toFixed(1)} KB`;
  }, [fileSize]);

  const toolBtn = (active: boolean) =>
    `h-7 gap-1 rounded-full px-2.5 font-mono text-[11px] transition-all ${
      active
        ? "border-[#00A2FF]/50 bg-[#00A2FF]/15 font-semibold text-[#0077CC] hover:bg-[#00A2FF]/20 dark:text-[#5CC8FF]"
        : "border-white/75 bg-white/60 text-[#0B132B]/70 hover:bg-white hover:text-[#0B132B] dark:border-white/12 dark:bg-white/[0.05] dark:text-[#F1F7FF]/65 dark:hover:bg-white/[0.1] dark:hover:text-[#F1F7FF]"
    }`;

  return (
    <div className="relative flex h-full w-full select-none flex-col overflow-hidden bg-background">
      {/* Top Frosted-Glass Viewport Bar */}
      <div className="absolute top-0 right-0 left-0 z-10 flex items-center justify-between border-b border-white/75 bg-white/55 px-3 py-2 font-mono text-xs backdrop-blur-xl dark:border-white/10 dark:bg-[#0A1228]/65">
        <div className="flex items-center gap-2.5 text-[#0B132B]/75 dark:text-[#F1F7FF]/75">
          <div className="flex items-center gap-1.5 font-semibold text-[#0B132B] dark:text-[#F1F7FF]">
            <Box className="size-3.5 text-[#00A2FF]" />
            <span className="max-w-[200px] truncate">{modelName}</span>
          </div>
          <span className="opacity-30">|</span>
          <span>
            {stats.vertices ? `${stats.vertices.toLocaleString()} verts` : "--"}
          </span>
          <span className="opacity-30">·</span>
          <span>
            {stats.faces ? `${stats.faces.toLocaleString()} tris` : "--"}
          </span>
          {formattedSize && (
            <>
              <span className="opacity-30">·</span>
              <span>{formattedSize}</span>
            </>
          )}
          {generationTime && (
            <>
              <span className="opacity-30">·</span>
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                {generationTime}s
              </span>
            </>
          )}
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (onToggleSeeInside) {
                onToggleSeeInside();
              } else {
                setInternalSeeInside(!internalSeeInside);
              }
            }}
            title="Toggle See Inside / X-Ray"
            className={toolBtn(activeSeeInside)}
          >
            <Eye className="size-3" />
            <span>See Inside</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setWireframe(!wireframe)}
            title="Toggle Wireframe (W)"
            className={toolBtn(wireframe)}
          >
            <Layers className="size-3" />
            <span>Wire</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAutoRotate(!autoRotate)}
            title="Toggle Turntable Rotation (R)"
            className={toolBtn(autoRotate)}
          >
            <RotateCw className="size-3" />
            <span>Turntable</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowGrid(!showGrid)}
            title="Toggle Ground Plane (G)"
            className={toolBtn(showGrid)}
          >
            <Grid3X3 className="size-3" />
            <span>Grid</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={resetCamera}
            title="Reset Camera Framing"
            className={toolBtn(false)}
          >
            <RefreshCw className="size-3" />
            <span>Reset</span>
          </Button>

          {onDownload && (
            <Button
              type="button"
              size="sm"
              onClick={onDownload}
              title="Download Binary GLB"
              className="ml-1 h-7 gap-1 rounded-full bg-[#0B132B] px-3 font-mono text-[11px] font-medium text-[#F1F7FF] shadow-sm hover:bg-[#162244] dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:hover:bg-white"
            >
              <Download className="size-3" />
              <span>Export GLB</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main 3D Canvas Area */}
      <div className="h-full w-full flex-1 pt-10">
        <Canvas
          shadows
          camera={{ position: [0, 1.8, 3.2], fov: 45 }}
          gl={{ antialias: true, alpha: false, preserveDrawingBuffer: true }}
          className="h-full w-full cursor-grab active:cursor-grabbing"
        >
          <color attach="background" args={[isDark ? "#0B132B" : "#DCEBF5"]} />

          {/* Lighting Rig */}
          <ambientLight intensity={isDark ? 0.7 : 0.9} />
          <directionalLight
            position={[4, 8, 5]}
            intensity={1.2}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0001}
          />
          <directionalLight position={[-4, 3, -3]} intensity={0.45} />
          <pointLight position={[0, -2, 2]} intensity={0.3} />

          {/* Ground Grid */}
          {showGrid && (
            <Grid
              position={[0, 0, 0]}
              args={[12, 12]}
              cellSize={0.4}
              cellThickness={0.7}
              cellColor={isDark ? "#1a2744" : "#b8d0e3"}
              sectionSize={2}
              sectionThickness={1.2}
              sectionColor={isDark ? "#283c66" : "#8fb3cf"}
              fadeDistance={10}
              fadeStrength={1.5}
            />
          )}

          {/* 3D Model Instance */}
          <Suspense fallback={null}>
            <LoadedMesh
              url={glbUrl}
              wireframe={wireframe}
              seeInside={activeSeeInside}
              clippingPlane={clippingPlane}
              explodedOffset={explodedOffset}
              rotationEuler={rotationEuler}
              onLoaded={(loadedStats) => {
                setStats({
                  vertices: loadedStats.vertices || vertexCount || 0,
                  faces: loadedStats.faces || faceCount || 0,
                });
              }}
            />

            {/* Ghost Component Bounding Boxes */}
            {ghostComponents && ghostComponents.length > 0 && (
              <group>
                {ghostComponents.map((item, idx) => {
                  const s = [
                    Math.max(0.1, item.size[0] * 0.015),
                    Math.max(0.1, item.size[2] * 0.015),
                    Math.max(0.1, item.size[1] * 0.015),
                  ] as [number, number, number];
                  const p = item.position
                    ? ([
                        item.position[0] * 0.015,
                        item.position[2] * 0.015,
                        item.position[1] * 0.015,
                      ] as [number, number, number])
                    : ([0, 0.5, 0] as [number, number, number]);
                  return (
                    <group key={idx} position={p}>
                      <mesh>
                        <boxGeometry args={s} />
                        <meshBasicMaterial
                          color="#00A2FF"
                          wireframe
                          transparent
                          opacity={0.7}
                        />
                      </mesh>
                      <Html center position={[0, s[1] / 2 + 0.1, 0]}>
                        <div className="pointer-events-none rounded-md border border-[#00A2FF]/50 bg-[#0B132B]/90 px-1.5 py-0.5 font-mono text-[9px] whitespace-nowrap text-[#5CC8FF] shadow">
                          {item.name}
                        </div>
                      </Html>
                    </group>
                  );
                })}
              </group>
            )}

            {/* Dimension Labels */}
            {dimensionLabels && dimensionLabels.length > 0 && (
              <group>
                {dimensionLabels.map((lbl, idx) => (
                  <Html
                    key={idx}
                    center
                    position={[
                      lbl.position[0] * 0.015,
                      lbl.position[2] * 0.015,
                      lbl.position[1] * 0.015,
                    ]}
                  >
                    <div className="pointer-events-none rounded-md border border-white/70 bg-white/85 px-1.5 py-0.5 font-mono text-[9px] whitespace-nowrap text-[#0B132B] shadow-sm backdrop-blur-sm dark:border-white/15 dark:bg-[#0A1228]/90 dark:text-[#F1F7FF]">
                      {lbl.text}
                    </div>
                  </Html>
                ))}
              </group>
            )}
          </Suspense>

          {/* Camera Controls */}
          <OrbitControls
            ref={controlsRef}
            makeDefault
            autoRotate={autoRotate}
            autoRotateSpeed={1.5}
            enableDamping
            dampingFactor={0.08}
            minDistance={0.5}
            maxDistance={12}
            target={[0, 0.7, 0]}
          />

          {/* Interactive Orientation Gizmo */}
          <GizmoHelper alignment="bottom-right" margin={[60, 60]}>
            <GizmoViewport
              axisColors={["#ef4444", "#10b981", "#00A2FF"]}
              labelColor="#ffffff"
            />
          </GizmoHelper>
        </Canvas>
      </div>

      {/* Bottom Viewport Status Line */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 z-10 flex items-center gap-2.5 rounded-full border border-white/70 bg-white/60 px-3 py-1 font-mono text-[10px] text-[#0B132B]/65 backdrop-blur-md dark:border-white/10 dark:bg-[#0A1228]/70 dark:text-[#F1F7FF]/60">
        <span>LMB: Orbit</span>
        <span>·</span>
        <span>RMB / Shift+LMB: Pan</span>
        <span>·</span>
        <span>Wheel: Zoom</span>
      </div>
    </div>
  );
}
