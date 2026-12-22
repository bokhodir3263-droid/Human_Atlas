import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  LocateFixed,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  ALL_LAYERS,
  CARTILAGE_HOST_LAYERS,
  getForwardRelations,
  getMatchingAttachmentBases,
  getStructureById,
  getStructureForMesh,
  HighlightResolution,
  isMeshInScope,
  MANIFEST,
  resolveLayer,
  stripSide,
} from '../lib/anatomyGraph';
import type { CameraSnapshot, LayerId, ViewScope } from '../types/anatomy';
import { getLimbView } from '../lib/limbViews';

function resolveAssetUrl(path: string): string {
  const relative = path === 'draco/' ? '../three/draco/' : path.replace(/^\/models\//, '../../../data/body/z-anatomy/');
  return new URL(relative, document.baseURI).href;
}

const DRACO_PATH = resolveAssetUrl('draco/');

/** A layer's file is also needed when it is hidden but carries visible cartilage. */
function isLayerFileNeeded(layer: LayerId, visibleLayers: Record<LayerId, boolean>): boolean {
  return visibleLayers[layer] || (visibleLayers.cartilage && CARTILAGE_HOST_LAYERS.includes(layer));
}

export type CameraPreset = 'front' | 'back' | 'left' | 'right' | ViewScope;

export interface QuizVisualState {
  active: boolean;
  answered: boolean;
  markedIds: Set<string>;
  correctIds: Set<string>;
  wrongMeshBase: string | null;
  highlightIds: Set<string>;
}

interface AnatomySceneProps {
  scope: ViewScope;
  visibleLayers: Record<LayerId, boolean>;
  layerOpacity: Record<LayerId, number>;
  showAttachments: boolean;
  isolated: boolean;
  hiddenMeshes: Set<string>;
  highlight: HighlightResolution;
  selectedStructureId: string | null;
  selectedRawMeshName: string | null;
  hoveredMeshName: string | null;
  quizVisual: QuizVisualState;
  cameraPreset: { preset: CameraPreset; seq: number } | null;
  focusRequest: { structureId: string | null; rawMeshName: string | null; seq: number } | null;
  initialCamera: CameraSnapshot | null;
  cameraSnapshotRef: React.MutableRefObject<CameraSnapshot | null>;
  showCalloutLabel: boolean;
  /** Phone-friendly group mode: taps add or remove, and a stray tap on empty space clears nothing */
  selectSeveral: boolean;
  onSelectMesh: (originalName: string, baseName: string, additive: boolean) => void;
  onHoverMesh: (originalName: string | null) => void;
  onUnhoverMesh: (originalName: string) => void;
  onHoverAttachment: (label: string | null) => void;
  onClearSelection: () => void;
  onManualCameraMove?: () => void;
  onBodyTierStatus?: (loaded: number, total: number) => void;
  onFpsUpdate?: (fps: number) => void;
}

interface MeshEntry {
  key: string;
  mesh: THREE.Mesh;
  originalName: string;
  baseName: string;
  layer: LayerId;
  tier: 'upper-limb-left' | 'body-rest';
  geometry: THREE.BufferGeometry;
  matrixWorld: THREE.Matrix4;
  center: THREE.Vector3;
}

interface OverlaySpec {
  key: string;
  geometry: THREE.BufferGeometry;
  matrixWorld: THREE.Matrix4;
  kind: 'rim' | 'xray';
  renderOrder: number;
}

const LAYER_BASE_COLORS: Record<LayerId, string> = {
  bones: '#DDD2BC',
  ligaments: '#C6BBA5',
  cartilage: '#B9CDD6',
  muscles: '#B05B5C',
  arteries: '#C53644',
  veins: '#2F65AA',
  nerves: '#C98508',
  lymphatics: '#5C8D5A',
  organs: '#A77266',
};

const LAYER_HIGHLIGHT_COLORS: Record<LayerId, string> = {
  bones: '#E8DEC8',
  ligaments: '#D9CEB8',
  cartilage: '#A9CBDA',
  muscles: '#C8474B',
  arteries: '#D82E3E',
  veins: '#2962B8',
  nerves: '#E09200',
  lymphatics: '#439640',
  organs: '#BD6B5C',
};

function useOpacityMaterial(layer: LayerId, opacity: number): THREE.MeshStandardMaterial | null {
  const material = useMemo(() => {
    if (opacity >= 0.99) return null;
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(LAYER_BASE_COLORS[layer]),
      roughness: 0.62,
      metalness: 0.03,
      transparent: true,
      opacity: Math.max(0.06, opacity),
      depthWrite: opacity > 0.75,
    });
  }, [layer, opacity]);

  useEffect(() => {
    return () => {
      material?.dispose();
    };
  }, [material]);

  return material;
}

function createAtlasMaterials() {
  const mkStd = (color: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.56,
      metalness: 0.03,
      side: THREE.FrontSide,
      ...opts,
    });

  const xrayOccludedNerve = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    uniforms: {
      uColorA: { value: new THREE.Color('#D48904') },
      uColorB: { value: new THREE.Color('#6E4300') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mvPos = viewMatrix * wp;
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vWorldPos;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float stripe = sin((vWorldPos.y * 520.0) + (vWorldPos.x * 160.0));
        float isDash = step(-0.15, stripe);
        float rim = 1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir)));
        vec3 col = mix(uColorB, uColorA, 0.55 + 0.45 * rim);
        float alpha = mix(0.28, 0.88, isDash);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const primaryRimOverlay = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color('#8A5000') },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(1.0 - clamp(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0, 1.0), 2.2);
        gl_FragColor = vec4(uColor, fresnel * 0.65);
      }
    `,
  });

  const base = {} as Record<LayerId, THREE.MeshStandardMaterial>;
  const primary = {} as Record<LayerId, THREE.MeshStandardMaterial>;
  const related = {} as Record<LayerId, THREE.MeshStandardMaterial>;
  const hoverDimmed = {} as Record<LayerId, THREE.MeshStandardMaterial>;

  for (const l of ALL_LAYERS) {
    base[l] = mkStd(LAYER_BASE_COLORS[l], {
      roughness: l === 'bones' || l === 'ligaments' || l === 'cartilage' ? 0.65 : l === 'nerves' ? 0.36 : 0.52,
      emissive: l === 'nerves' ? '#3D2500' : '#000000',
      emissiveIntensity: l === 'nerves' ? 0.14 : 0,
    });
    primary[l] = mkStd(LAYER_HIGHLIGHT_COLORS[l], {
      roughness: l === 'nerves' ? 0.3 : 0.46,
      emissive:
        l === 'nerves'
          ? '#7A4800'
          : l === 'muscles'
          ? '#5C1418'
          : l === 'lymphatics'
          ? '#1A4D18'
          : '#4A3818',
      emissiveIntensity: l === 'nerves' ? 0.42 : 0.22,
    });
    related[l] = mkStd(LAYER_HIGHLIGHT_COLORS[l], {
      roughness: l === 'nerves' ? 0.28 : 0.52,
      emissive: l === 'nerves' ? '#875000' : l === 'muscles' ? '#521B1D' : '#263826',
      emissiveIntensity: l === 'nerves' ? 0.48 : 0.16,
    });
    hoverDimmed[l] = mkStd(LAYER_BASE_COLORS[l], {
      roughness: 0.72,
      transparent: true,
      opacity: l === 'nerves' ? 0.38 : 0.32,
      depthWrite: false,
    });
  }

  return {
    base,
    primary,
    related,
    hoverDimmed,
    // Distinct plum-violet hover highlight — unused by any anatomical system
    hovered: mkStd('#8B3FA8', { roughness: 0.42, emissive: '#4C1666', emissiveIntensity: 0.28 }),
    fadedGhost: mkStd('#C9C2B5', {
      roughness: 0.82,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
    }),
    quizNeutralBone: mkStd('#D7D1C6', { roughness: 0.72 }),
    quizNeutralMuscle: mkStd('#B6B0A4', { roughness: 0.68 }),
    quizNeutralVessel: mkStd('#9FA09B', { roughness: 0.62 }),
    quizNeutralNerve: mkStd('#B8A57E', { roughness: 0.55 }),
    quizHoverDimmed: mkStd('#BFB9AE', {
      roughness: 0.78,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
    quizCorrectMuscle: mkStd('#0F766E', { roughness: 0.46, emissive: '#073B37', emissiveIntensity: 0.28 }),
    quizCorrectNerve: mkStd('#E09200', { roughness: 0.28, emissive: '#804B00', emissiveIntensity: 0.45 }),
    quizWrong: mkStd('#C53644', { roughness: 0.46, emissive: '#5E1119', emissiveIntensity: 0.25 }),
    // Muscle attachment patch materials (Origins = red, Insertions = cobalt) with polygon offset
    attachOrigin: mkStd('#C53644', {
      roughness: 0.45,
      emissive: '#6E131B',
      emissiveIntensity: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
    attachInsertion: mkStd('#2563EB', {
      roughness: 0.45,
      emissive: '#0F2E75',
      emissiveIntensity: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
    attachDimmed: mkStd('#9E9587', {
      roughness: 0.8,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    xrayOccludedNerve,
    primaryRimOverlay,
  };
}

/** Width in pixels taken by the on-screen Move / Rotate pad, including its margin. */
const NAV_PAD_WIDTH = 108;

/** Entries of the given structures to label or zoom to: in the current view, left arm first. */
function findEntriesToFrame(entries: MeshEntry[], bases: Set<string>, scope: ViewScope): MeshEntry[] {
  const all = entries.filter((e) => bases.has(e.baseName));
  const inView = all.filter((e) => isMeshInScope(e.originalName, scope));
  const pool = inView.length > 0 ? inView : all;
  const leftArm = pool.filter((e) => e.tier === 'upper-limb-left');
  return leftArm.length > 0 ? leftArm : pool;
}

function findNearestSurfacePoint(entries: MeshEntry[]): THREE.Vector3 {
  const mean = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let sampleCount = 0;

  for (const entry of entries) {
    const posAttr = entry.geometry.getAttribute('position');
    if (!posAttr || posAttr.count === 0) continue;
    const stride = Math.max(1, Math.floor(posAttr.count / 250));
    for (let i = 0; i < posAttr.count; i += stride) {
      tmp.fromBufferAttribute(posAttr, i).applyMatrix4(entry.matrixWorld);
      mean.add(tmp);
      sampleCount++;
    }
  }

  if (sampleCount === 0) {
    const fallback = new THREE.Vector3();
    for (const e of entries) fallback.add(e.center);
    return entries.length > 0 ? fallback.divideScalar(entries.length) : fallback;
  }
  mean.divideScalar(sampleCount);

  let bestDistSq = Infinity;
  const bestPoint = new THREE.Vector3();

  for (const entry of entries) {
    const posAttr = entry.geometry.getAttribute('position');
    if (!posAttr || posAttr.count === 0) continue;
    const stride = Math.max(1, Math.floor(posAttr.count / 1200));
    for (let i = 0; i < posAttr.count; i += stride) {
      tmp.fromBufferAttribute(posAttr, i).applyMatrix4(entry.matrixWorld);
      const dSq = tmp.distanceToSquared(mean);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestPoint.copy(tmp);
      }
    }
  }

  return bestPoint;
}

/**
 * High-performance imperative layer batch renderer:
 * Mounts an entire GLB scene via a single `<primitive>` node instead of hundreds of
 * React `<mesh>` fibers, updating material & visibility imperatively in <0.4ms.
 */
const LayerMeshBatch: React.FC<{
  tier: 'upper-limb-left' | 'body-rest';
  layer: LayerId;
  url: string;
  scope: ViewScope;
  visible: boolean;
  opacity: number;
  cartilageVisible: boolean;
  cartilageOpacity: number;
  isolated: boolean;
  hiddenMeshes: Set<string>;
  highlight: HighlightResolution;
  hoveredBases: Set<string>;
  quizVisual: QuizVisualState;
  materials: ReturnType<typeof createAtlasMaterials>;
  onEntriesLoaded: (batchKey: string, entries: MeshEntry[]) => void;
  onSelectMesh: (originalName: string, baseName: string, additive: boolean) => void;
  onHoverMesh: (originalName: string | null) => void;
  onUnhoverMesh: (originalName: string) => void;
}> = ({
  tier,
  layer,
  url,
  scope,
  visible,
  opacity,
  cartilageVisible,
  cartilageOpacity,
  isolated,
  hiddenMeshes,
  highlight,
  hoveredBases,
  quizVisual,
  materials,
  onEntriesLoaded,
  onSelectMesh,
  onHoverMesh,
  onUnhoverMesh,
}) => {
  const gltf = useGLTF(url, DRACO_PATH);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const lastHoveredObj = useRef<string | null>(null);
  const [overlays, setOverlays] = useState<OverlaySpec[]>([]);

  const batchKey = `${tier}:${layer}`;

  // Prepare an isolated clone of the GLB scene graph once and extract metadata entries
  const { rootGroup, entries } = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    cloned.updateMatrixWorld(true);
    const list: MeshEntry[] = [];
    let idx = 0;

    cloned.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
      const orig = (obj.userData?.originalName as string | undefined) || obj.name;
      const base = (obj.userData?.baseName as string | undefined) || stripSide(orig);
      obj.userData.originalName = orig;
      obj.userData.baseName = base;
      const meshLayer = resolveLayer(base, layer);
      obj.userData.layer = meshLayer;
      obj.userData.tier = tier;

      const geom = obj.geometry;
      if (!geom.boundingBox) geom.computeBoundingBox();
      const center = new THREE.Vector3();
      if (geom.boundingBox) {
        geom.boundingBox.getCenter(center);
        center.applyMatrix4(obj.matrixWorld);
      }

      list.push({
        key: `${batchKey}-${idx++}-${orig}`,
        mesh: obj,
        originalName: orig,
        baseName: base,
        layer: meshLayer,
        tier,
        geometry: geom,
        matrixWorld: obj.matrixWorld.clone(),
        center,
      });
    });

    return { rootGroup: cloned, entries: list };
  }, [gltf.scene, layer, tier, batchKey]);

  useEffect(() => {
    onEntriesLoaded(batchKey, entries);
  }, [batchKey, entries, onEntriesLoaded]);

  const customOpacityMat = useOpacityMaterial(layer, opacity);
  const cartilageOpacityMat = useOpacityMaterial('cartilage', cartilageOpacity);

  // Imperatively sync visibility, material, renderOrder, and minimal rim/x-ray overlays
  useEffect(() => {
    window.dispatchEvent(new Event('regional-render'));
    const nextOverlays: OverlaySpec[] = [];
    const hasAnyHover = hoveredBases.size > 0;

    for (const entry of entries) {
      const mesh = entry.mesh;
      const layer = entry.layer;
      const isCartilage = layer === 'cartilage';
      if (!(isCartilage ? cartilageVisible : visible)) {
        mesh.visible = false;
        continue;
      }
      if (hiddenMeshes.has(entry.originalName)) {
        mesh.visible = false;
        continue;
      }

      // Region isolation: when viewing a specific anatomical region, hide meshes outside that region
      if (scope !== 'whole-body' && !isMeshInScope(entry.originalName, scope)) {
        mesh.visible = false;
        continue;
      }

      const isPrimary = highlight.hasFocus && (highlight.primaryMeshBases.has(entry.baseName) || highlight.exactNames?.has(entry.originalName));
      const isRelated = highlight.hasFocus && highlight.relatedMeshBases.has(entry.baseName);

      // Isolate mode hides everything outside the active structure + its direct relationships
      if (isolated && highlight.hasFocus && !quizVisual.active && !isPrimary && !isRelated) {
        mesh.visible = false;
        continue;
      }

      mesh.visible = true;

      const isHovered = hasAnyHover && hoveredBases.has(entry.baseName);
      const rec = getStructureForMesh(entry.originalName, entry.baseName);
      const recId = rec?.id ?? null;

      let material: THREE.Material = (isCartilage ? cartilageOpacityMat : customOpacityMat) ?? materials.base[layer];
      let renderOrder = 0;

      if (quizVisual.active) {
        if (!quizVisual.answered) {
          // Spot-test ("Name it") & "Link it" mark a specific target structure on the ghosted body
          if (quizVisual.markedIds.size > 0) {
            const isMarked = recId !== null && quizVisual.markedIds.has(recId);
            if (isMarked) {
              if (layer === 'nerves') {
                material = materials.quizCorrectNerve;
                renderOrder = 10;
                nextOverlays.push({
                  key: `xray-${entry.key}`,
                  geometry: entry.geometry,
                  matrixWorld: entry.matrixWorld,
                  kind: 'xray',
                  renderOrder: 25,
                });
              } else {
                material = materials.quizCorrectMuscle;
                renderOrder = 6;
                nextOverlays.push({
                  key: `rim-${entry.key}`,
                  geometry: entry.geometry,
                  matrixWorld: entry.matrixWorld,
                  kind: 'rim',
                  renderOrder: 7,
                });
              }
            } else {
              material = materials.fadedGhost;
              renderOrder = 1;
            }
          } else if (isHovered) {
            material = materials.hovered;
            renderOrder = 6;
          } else if (hasAnyHover) {
            material = materials.quizHoverDimmed;
            renderOrder = 1;
          } else if (layer === 'bones' || layer === 'ligaments' || isCartilage) {
            material = materials.quizNeutralBone;
          } else if (layer === 'muscles') {
            material = materials.quizNeutralMuscle;
          } else if (layer === 'nerves') {
            material = materials.quizNeutralNerve;
          } else {
            material = materials.quizNeutralVessel;
          }
        } else {
          const isQuizHighlight = recId !== null && quizVisual.highlightIds.has(recId);
          const isWrongClicked =
            quizVisual.wrongMeshBase !== null && entry.baseName === quizVisual.wrongMeshBase;
          if (isQuizHighlight) {
            if (layer === 'nerves') {
              material = materials.quizCorrectNerve;
              renderOrder = 10;
              nextOverlays.push({
                key: `xray-${entry.key}`,
                geometry: entry.geometry,
                matrixWorld: entry.matrixWorld,
                kind: 'xray',
                renderOrder: 25,
              });
            } else {
              material = materials.quizCorrectMuscle;
              renderOrder = 5;
              nextOverlays.push({
                key: `rim-${entry.key}`,
                geometry: entry.geometry,
                matrixWorld: entry.matrixWorld,
                kind: 'rim',
                renderOrder: 6,
              });
            }
          } else if (isWrongClicked) {
            material = materials.quizWrong;
            renderOrder = 6;
          } else {
            material = materials.fadedGhost;
            renderOrder = 1;
          }
        }
      } else if (highlight.hasFocus) {
        if (isPrimary) {
          material = materials.primary[layer];
          renderOrder = 8;
          if (layer !== 'nerves') {
            nextOverlays.push({
              key: `rim-${entry.key}`,
              geometry: entry.geometry,
              matrixWorld: entry.matrixWorld,
              kind: 'rim',
              renderOrder: 9,
            });
          }
        } else if (isRelated) {
          material = materials.related[layer];
          renderOrder = 7;
        } else if (isHovered) {
          material = materials.hovered;
          renderOrder = 9;
        } else {
          material = materials.fadedGhost;
          renderOrder = 1;
        }

        if ((isPrimary || isRelated) && layer === 'nerves' && highlight.xrayNerveMeshBases.has(entry.baseName)) {
          renderOrder = 12;
          nextOverlays.push({
            key: `xray-${entry.key}`,
            geometry: entry.geometry,
            matrixWorld: entry.matrixWorld,
            kind: 'xray',
            renderOrder: 25,
          });
        }
      } else if (hasAnyHover) {
        if (isHovered) {
          material = materials.hovered;
          renderOrder = 6;
        } else {
          material = materials.hoverDimmed[layer];
          renderOrder = 1;
        }
      }

      mesh.material = material;
      mesh.renderOrder = renderOrder;
    }

    setOverlays((prev) => (prev.length === 0 && nextOverlays.length === 0 ? prev : nextOverlays));
  }, [
    rootGroup,
    entries,
    scope,
    visible,
    cartilageVisible,
    customOpacityMat,
    cartilageOpacityMat,
    isolated,
    hiddenMeshes,
    highlight,
    hoveredBases,
    quizVisual,
    materials,
  ]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!(e.object instanceof THREE.Mesh) || !e.object.visible) return;
    e.stopPropagation();
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!(e.object instanceof THREE.Mesh) || !e.object.visible) return;
    e.stopPropagation();
    if (!pointerDownPos.current) return;
    const dx = e.clientX - pointerDownPos.current.x;
    const dy = e.clientY - pointerDownPos.current.y;
    pointerDownPos.current = null;
    if (Math.hypot(dx, dy) > 7) return;
    const orig = e.object.userData.originalName as string | undefined;
    const base = e.object.userData.baseName as string | undefined;
    if (orig && base) onSelectMesh(orig, base, e.nativeEvent.shiftKey);
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!(e.object instanceof THREE.Mesh) || !e.object.visible) return;
    e.stopPropagation();
    const orig = e.object.userData.originalName as string | undefined;
    if (orig && orig !== lastHoveredObj.current) {
      lastHoveredObj.current = orig;
      onHoverMesh(orig);
      document.body.style.cursor = 'pointer';
    }
  };

  const handlePointerOut = () => {
    if (lastHoveredObj.current) {
      const prev = lastHoveredObj.current;
      lastHoveredObj.current = null;
      onUnhoverMesh(prev);
      document.body.style.cursor = 'auto';
    }
  };

  return (
    <group name={`batch-${batchKey}`}>
      <primitive
        object={rootGroup}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      />

      {overlays.map((ov) => {
        const pos = new THREE.Vector3();
        const quat = new THREE.Quaternion();
        const scl = new THREE.Vector3();
        ov.matrixWorld.decompose(pos, quat, scl);
        return (
          <mesh
            key={ov.key}
            geometry={ov.geometry}
            material={ov.kind === 'xray' ? materials.xrayOccludedNerve : materials.primaryRimOverlay}
            position={pos}
            quaternion={quat}
            scale={scl}
            renderOrder={ov.renderOrder}
          />
        );
      })}
    </group>
  );
};

/**
 * Muscle attachment patches (`.ol` origins in crimson, `.el` insertions in cobalt)
 * rendered cleanly on the left upper-limb bones when the Attachments toggle is enabled.
 */
const AttachmentsOverlay: React.FC<{
  selectedStructureId: string | null;
  materials: ReturnType<typeof createAtlasMaterials>;
  onHoverAttachment: (label: string | null) => void;
}> = ({ selectedStructureId, materials, onHoverAttachment }) => {
  const gltf = useGLTF(resolveAssetUrl(MANIFEST.attachments.file), DRACO_PATH);
  const matchingNames = useMemo(
    () => getMatchingAttachmentBases(selectedStructureId),
    [selectedStructureId]
  );

  const rootGroup = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    cloned.updateMatrixWorld(true);
    return cloned;
  }, [gltf.scene]);

  useEffect(() => {
    const filterToMuscle = matchingNames.size > 0;
    rootGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const orig = obj.userData?.originalName as string | undefined;
      const kind = obj.userData?.attachmentKind as 'origin' | 'insertion' | undefined;
      const isMatch = !filterToMuscle || (orig ? matchingNames.has(orig) : false);
      if (isMatch) {
        obj.material = kind === 'insertion' ? materials.attachInsertion : materials.attachOrigin;
        obj.renderOrder = 14;
      } else {
        obj.material = materials.attachDimmed;
        obj.renderOrder = 3;
      }
    });
  }, [rootGroup, matchingNames, materials]);

  return (
    <primitive
      object={rootGroup}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        if (!(e.object instanceof THREE.Mesh)) return;
        e.stopPropagation();
        const muscle = e.object.userData?.muscleBase as string | undefined;
        const kind = e.object.userData?.attachmentKind as string | undefined;
        const bone = (e.object.userData?.boneParent as string | undefined)?.replace(/\.[lr]$/, '');
        if (muscle && kind) {
          const prefix = kind === 'origin' ? 'Origin' : 'Insertion';
          onHoverAttachment(`${prefix}: ${muscle}${bone ? ` (on ${bone})` : ''}`);
        }
      }}
      onPointerOut={() => onHoverAttachment(null)}
    />
  );
};

interface CalloutAnchorData {
  position: THREE.Vector3;
  box: THREE.Box3;
  label: string;
  sublabel?: string;
}

interface CalloutDomRefs {
  overlay: React.RefObject<HTMLDivElement | null>;
  haloPath: React.RefObject<SVGPathElement | null>;
  linePath: React.RefObject<SVGPathElement | null>;
  dot: React.RefObject<SVGCircleElement | null>;
  labelBox: React.RefObject<HTMLDivElement | null>;
}

const CalloutProjector: React.FC<{
  anchor: CalloutAnchorData | null;
  limbBox: THREE.Box3 | null;
  refs: CalloutDomRefs;
}> = ({ anchor, limbBox, refs }) => {
  const { camera, size } = useThree();
  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const corners = useMemo(() => Array.from({ length: 8 }, () => new THREE.Vector3()), []);

  useFrame(() => {
    const overlay = refs.overlay.current;
    const halo = refs.haloPath.current;
    const line = refs.linePath.current;
    const dot = refs.dot.current;
    const labelBox = refs.labelBox.current;

    if (!overlay || !halo || !line || !dot || !labelBox) return;
    if (!anchor || size.width < 10 || size.height < 10) {
      overlay.style.opacity = '0';
      return;
    }

    tmpVec.copy(anchor.position).project(camera);
    if (tmpVec.z < -1 || tmpVec.z > 1) {
      overlay.style.opacity = '0';
      return;
    }

    const ax = (tmpVec.x * 0.5 + 0.5) * size.width;
    const ay = (-tmpVec.y * 0.5 + 0.5) * size.height;

    const projectBoxX = (box: THREE.Box3) => {
      const { min, max } = box;
      corners[0].set(min.x, min.y, min.z);
      corners[1].set(min.x, min.y, max.z);
      corners[2].set(min.x, max.y, min.z);
      corners[3].set(min.x, max.y, max.z);
      corners[4].set(max.x, min.y, min.z);
      corners[5].set(max.x, min.y, max.z);
      corners[6].set(max.x, max.y, min.z);
      corners[7].set(max.x, max.y, max.z);
      let minX = Infinity;
      let maxX = -Infinity;
      for (const c of corners) {
        c.project(camera);
        const px = (c.x * 0.5 + 0.5) * size.width;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
      }
      return { minX, maxX };
    };

    const selSpan = projectBoxX(anchor.box);
    const limbSpan = limbBox ? projectBoxX(limbBox) : selSpan;

    const labelW = labelBox.offsetWidth || 150;
    const labelH = labelBox.offsetHeight || 28;
    const padLeft = 12;
    // Reserve breathing room on the right edge for the on-screen navigation pad
    const padRight = size.width >= 480 ? 104 : 12;
    const padTop = 48;
    const padBot = 56;

    const clearRight =
      size.width - padRight - Math.max(selSpan.maxX, Math.min(limbSpan.maxX, size.width - padRight));
    const clearLeft = Math.min(selSpan.minX, Math.max(limbSpan.minX, padLeft));

    let placeRight = true;
    if (clearRight >= labelW + 24) placeRight = true;
    else if (clearLeft >= labelW + 24) placeRight = false;
    else placeRight = size.width - padRight - ax >= ax - padLeft;

    let labelX: number;
    if (placeRight) {
      const maxX = Math.max(padLeft, size.width - labelW - padRight);
      const idealX = Math.max(selSpan.maxX + 26, Math.min(limbSpan.maxX + 18, maxX), ax + 56);
      labelX = Math.min(maxX, Math.max(padLeft, idealX));
    } else {
      const maxX = Math.max(padLeft, size.width - labelW - padRight);
      const idealRightEdge = Math.min(selSpan.minX - 26, Math.max(limbSpan.minX - 18, padLeft + labelW), ax - 56);
      labelX = Math.max(padLeft, Math.min(maxX, idealRightEdge - labelW));
    }

    const labelY = Math.max(padTop, Math.min(size.height - labelH - padBot, ay - labelH * 0.5 - 10));
    const labelCenterY = labelY + labelH * 0.5;

    const edgeX = placeRight ? labelX : labelX + labelW;
    const elbowX = placeRight ? Math.max(ax + 12, edgeX - 18) : Math.min(ax - 12, edgeX + 18);

    const dx = ax - elbowX;
    const dy = ay - labelCenterY;
    const segLen = Math.hypot(dx, dy);
    const tipX = segLen > 10 ? ax - (dx / segLen) * 4.8 : ax;
    const tipY = segLen > 10 ? ay - (dy / segLen) * 4.8 : ay;

    const d = `M ${edgeX.toFixed(1)} ${labelCenterY.toFixed(1)} L ${elbowX.toFixed(1)} ${labelCenterY.toFixed(1)} L ${tipX.toFixed(1)} ${tipY.toFixed(1)}`;
    halo.setAttribute('d', d);
    line.setAttribute('d', d);
    dot.setAttribute('cx', ax.toFixed(1));
    dot.setAttribute('cy', ay.toFixed(1));
    labelBox.style.transform = `translate3d(${labelX.toFixed(1)}px, ${labelY.toFixed(1)}px, 0)`;
    overlay.style.opacity = '1';
  });

  return null;
};

interface RegionBound {
  center: THREE.Vector3;
  fitDistance: number;
  box: THREE.Box3;
}

const CameraRigAndPerf: React.FC<{
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  scope: ViewScope;
  regionBounds: Partial<Record<ViewScope, RegionBound>>;
  preset: { preset: CameraPreset; seq: number } | null;
  focusTarget: { center: THREE.Vector3; distance: number; seq: number } | null;
  initialCamera: CameraSnapshot | null;
  cameraSnapshotRef: React.MutableRefObject<CameraSnapshot | null>;
  virtualKeysRef: React.MutableRefObject<Set<string>>;
  onManualCameraMove?: () => void;
  onFpsUpdate?: (fps: number) => void;
}> = ({
  controlsRef,
  scope,
  regionBounds,
  preset,
  focusTarget,
  initialCamera,
  cameraSnapshotRef,
  virtualKeysRef,
  onManualCameraMove,
  onFpsUpdate,
}) => {
  const { camera, size, invalidate } = useThree();
  useEffect(()=>{
    const redraw=()=>invalidate();
    window.addEventListener('regional-render',redraw);
    return ()=>window.removeEventListener('regional-render',redraw);
  },[invalidate]);
  useEffect(()=>{invalidate()});
  const desiredPos = useRef<THREE.Vector3 | null>(null);
  const desiredTarget = useRef<THREE.Vector3 | null>(null);
  const initialized = useRef(false);
  const initialScopeFitted = useRef(false);
  const appliedPresetSeq = useRef(-1);
  const pressedKeys = useRef<Set<string>>(new Set());

  const offsetVec = useMemo(() => new THREE.Vector3(), []);
  const spherical = useMemo(() => new THREE.Spherical(), []);
  const rightVec = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(), []);
  const panDelta = useMemo(() => new THREE.Vector3(), []);

  const frameCount = useRef(0);
  const lastReport = useRef(performance.now());

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  /**
   * Distance and sideways shift that frame a region. Both arms, hands or feet are wide, so they are
   * fitted to the width left of the on-screen Move / Rotate pad.
   */
  const getFraming = (bounds: RegionBound, framedScope: ViewScope | null) => {
    const isPair =
      framedScope === 'both-upper-limbs' ||
      framedScope === 'both-hands' ||
      framedScope === 'both-feet';
    if (!isPair || !(camera instanceof THREE.PerspectiveCamera)) {
      return { distance: bounds.fitDistance, shift: 0 };
    }
    const padWidth = window.matchMedia('(min-width: 640px)').matches ? NAV_PAD_WIDTH : 0;
    const width = bounds.box.max.x - bounds.box.min.x;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const usableAspect = Math.max(size.width - padWidth, 1) / size.height;
    const distance = Math.max(
      bounds.fitDistance,
      ((width * 0.5) / (tanHalfFov * usableAspect)) * 1.14
    );
    const worldPerPixel = (2 * distance * tanHalfFov) / size.height;
    return { distance, shift: padWidth * 0.5 * worldPerPixel };
  };

  const activeBounds =
    regionBounds[scope] ?? regionBounds['whole-body'] ?? regionBounds['upper-limb'] ?? null;

  // Keyboard listeners: Arrows orbit 3D perspective; WASD pans across anatomy; Q/E/+/- zooms (always enabled)
  useEffect(() => {
    const handledCodes = new Set([
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyQ',
      'KeyE',
      'Equal',
      'Minus',
    ]);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!handledCodes.has(e.code)) return;
      if (e.code.startsWith('Arrow')) e.preventDefault();
      pressedKeys.current.add(e.code);
      invalidate();
    };
    const onKeyUp = (e: KeyboardEvent) => pressedKeys.current.delete(e.code);
    const onBlur = () => pressedKeys.current.clear();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      pressedKeys.current.clear();
    };
  }, []);

  // Initial framing: restore shareable URL camera, or fit the selected initial region once ready
  useEffect(() => {
    if (initialCamera) {
      if (initialized.current) return;
      initialized.current = true;
      initialScopeFitted.current = true;
      camera.position.set(...initialCamera.pos);
      if (controlsRef.current) {
        controlsRef.current.target.set(...initialCamera.target);
        controlsRef.current.update();
      }
      return;
    }

    const exactBounds = regionBounds[scope];
    if (exactBounds && !initialScopeFitted.current && !focusTarget) {
      initialScopeFitted.current = true;
      initialized.current = true;
      const target = exactBounds.center.clone();
      const { distance: d, shift } = getFraming(exactBounds, scope);
      target.x += shift;
      const pos = target.clone().add(new THREE.Vector3(d * 0.04, d * 0.02, d));
      camera.position.copy(pos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(target);
        controlsRef.current.update();
      }
      desiredPos.current = null;
      desiredTarget.current = null;
      return;
    }

    if (initialized.current || !activeBounds) return;
    initialized.current = true;
    const target = activeBounds.center.clone();
    const d = activeBounds.fitDistance;
    const pos = target.clone().add(new THREE.Vector3(d * 0.06, d * 0.04, d));
    camera.position.copy(pos);
    if (controlsRef.current) {
      controlsRef.current.target.copy(target);
      controlsRef.current.update();
    }
  }, [activeBounds, regionBounds, scope, initialCamera, focusTarget, camera, controlsRef]);

  // Camera presets (Front/Back/Lateral/Medial or jumping to any anatomical region)
  useEffect(() => {
    if (!preset || preset.seq === appliedPresetSeq.current) return;
    const isCardinal =
      preset.preset === 'front' ||
      preset.preset === 'back' ||
      preset.preset === 'left' ||
      preset.preset === 'right';
    const isSideOn = preset.preset === 'left' || preset.preset === 'right';
    // The outer side of a right limb faces the other way, so Lateral and Medial swap
    const lateral = getLimbView(scope)?.side === 'right' ? -1 : 1;
    const bounds = isCardinal ? activeBounds : regionBounds[preset.preset as ViewScope] ?? null;
    // If switching to a region whose meshes are still streaming in, wait until its exact bounds arrive
    if (!bounds) return;

    appliedPresetSeq.current = preset.seq;
    const t = bounds.center.clone();
    const { distance: d, shift } = getFraming(bounds, isSideOn ? null : scope);
    t.x += preset.preset === 'back' ? -shift : shift;
    let offset = new THREE.Vector3(d * 0.05, d * 0.03, d);
    if (preset.preset === 'back') offset = new THREE.Vector3(d * 0.04, d * 0.03, -d);
    else if (preset.preset === 'left') offset = new THREE.Vector3(d * lateral, d * 0.03, d * 0.08);
    else if (preset.preset === 'right') offset = new THREE.Vector3(-d * lateral, d * 0.03, d * 0.08);
    else if (preset.preset === 'back-spine') offset = new THREE.Vector3(d * 0.14, d * 0.04, -d);
    else if (preset.preset === 'brain') offset = new THREE.Vector3(d * 0.55, d * 0.15, d * 0.82);
    else if (preset.preset === 'left-foot') offset = new THREE.Vector3(d * 0.5, d * 0.38, d * 0.82);
    else if (preset.preset === 'right-foot') offset = new THREE.Vector3(-d * 0.5, d * 0.38, d * 0.82);
    else if (preset.preset === 'both-feet') offset = new THREE.Vector3(0, d * 0.45, d * 0.9);

    const nextPos = t.clone().add(offset);
    if (prefersReducedMotion()) {
      camera.position.copy(nextPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(t);
        controlsRef.current.update();
      }
      desiredPos.current = null;
      desiredTarget.current = null;
    } else {
      desiredTarget.current = t;
      desiredPos.current = nextPos;
    }
  }, [preset, scope, activeBounds, regionBounds, camera, controlsRef]);

  // Focus on selected structure smoothly
  useEffect(() => {
    if (!focusTarget) return;
    const ctrl = controlsRef.current;
    const dir = new THREE.Vector3();
    if (ctrl) dir.subVectors(camera.position, ctrl.target);
    if (dir.lengthSq() < 0.0001) dir.set(0.08, 0.05, 1);
    dir.normalize();
    const nextPos = focusTarget.center.clone().addScaledVector(dir, focusTarget.distance);

    if (prefersReducedMotion()) {
      camera.position.copy(nextPos);
      if (ctrl) {
        ctrl.target.copy(focusTarget.center);
        ctrl.update();
      }
      desiredPos.current = null;
      desiredTarget.current = null;
    } else {
      desiredTarget.current = focusTarget.center.clone();
      desiredPos.current = nextPos;
    }
  }, [focusTarget, camera, controlsRef]);

  useFrame((_, delta) => {
    if(desiredPos.current || pressedKeys.current.size || virtualKeysRef.current.size) invalidate();
    const dt = Math.min(delta, 0.05);

    frameCount.current += 1;
    const now = performance.now();
    if (now - lastReport.current >= 1000) {
      const fps = Math.round((frameCount.current * 1000) / (now - lastReport.current));
      onFpsUpdate?.(fps);
      (window as unknown as { __ATLAS_FPS__?: number }).__ATLAS_FPS__ = fps;
      frameCount.current = 0;
      lastReport.current = now;
    }

    const ctrl = controlsRef.current;
    if (ctrl) {
      cameraSnapshotRef.current = {
        pos: [camera.position.x, camera.position.y, camera.position.z],
        target: [ctrl.target.x, ctrl.target.y, ctrl.target.z],
      };
    }

    const keys = pressedKeys.current;
    const vKeys = virtualKeysRef.current;
    const hasKey = (code: string) => keys.has(code) || vKeys.has(code);

    if (ctrl && (keys.size > 0 || vKeys.size > 0)) {
      const orbitYaw = (hasKey('ArrowRight') ? 1 : 0) - (hasKey('ArrowLeft') ? 1 : 0);
      const orbitPitch = (hasKey('ArrowDown') ? 1 : 0) - (hasKey('ArrowUp') ? 1 : 0);
      const panX = (hasKey('KeyD') ? 1 : 0) - (hasKey('KeyA') ? 1 : 0);
      const panY = (hasKey('KeyW') ? 1 : 0) - (hasKey('KeyS') ? 1 : 0);
      const zoomDir =
        (hasKey('KeyQ') || hasKey('Minus') ? 1 : 0) -
        (hasKey('KeyE') || hasKey('Equal') ? 1 : 0);

      if (orbitYaw !== 0 || orbitPitch !== 0 || panX !== 0 || panY !== 0 || zoomDir !== 0) {
        desiredPos.current = null;
        desiredTarget.current = null;
        if (orbitYaw !== 0 || orbitPitch !== 0) {
          onManualCameraMove?.();
        }

        if (orbitYaw !== 0 || orbitPitch !== 0 || zoomDir !== 0) {
          offsetVec.subVectors(camera.position, ctrl.target);
          spherical.setFromVector3(offsetVec);

          const orbitSpeed = 1.65;
          spherical.theta += orbitYaw * orbitSpeed * dt;
          spherical.phi = THREE.MathUtils.clamp(
            spherical.phi + orbitPitch * orbitSpeed * dt,
            0.14,
            Math.PI - 0.14
          );

          if (zoomDir !== 0) {
            spherical.radius = THREE.MathUtils.clamp(
              spherical.radius * Math.exp(zoomDir * 1.15 * dt),
              0.2,
              4.2
            );
          }

          offsetVec.setFromSpherical(spherical);
          camera.position.copy(ctrl.target).add(offsetVec);
        }

        if (panX !== 0 || panY !== 0) {
          const dist = camera.position.distanceTo(ctrl.target);
          const panSpeed = Math.max(0.12, dist * 0.45) * dt;
          camera.updateMatrixWorld();
          rightVec.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
          upVec.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
          panDelta
            .set(0, 0, 0)
            .addScaledVector(rightVec, panX * panSpeed)
            .addScaledVector(upVec, panY * panSpeed);
          camera.position.add(panDelta);
          ctrl.target.add(panDelta);
        }

        ctrl.update();
      }
    }

    if (desiredPos.current && desiredTarget.current && ctrl) {
      const t = 1 - Math.exp(-7 * dt);
      camera.position.lerp(desiredPos.current, t);
      ctrl.target.lerp(desiredTarget.current, t);
      ctrl.update();

      if (
        camera.position.distanceTo(desiredPos.current) < 0.004 &&
        ctrl.target.distanceTo(desiredTarget.current) < 0.004
      ) {
        desiredPos.current = null;
        desiredTarget.current = null;
      }
    }
  });

  return null;
};

export const AnatomyScene: React.FC<AnatomySceneProps> = ({
  scope,
  visibleLayers,
  layerOpacity,
  showAttachments,
  isolated,
  hiddenMeshes,
  highlight,
  selectedStructureId,
  selectedRawMeshName,
  hoveredMeshName,
  quizVisual,
  cameraPreset,
  focusRequest,
  initialCamera,
  cameraSnapshotRef,
  showCalloutLabel,
  selectSeveral,
  onSelectMesh,
  onHoverMesh,
  onUnhoverMesh,
  onHoverAttachment,
  onClearSelection,
  onManualCameraMove,
  onBodyTierStatus,
  onFpsUpdate,
}) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const virtualKeysRef = useRef<Set<string>>(new Set());
  const pressTimestampsRef = useRef<Map<string, number>>(new Map());
  const [localPreset, setLocalPreset] = useState<{ preset: CameraPreset; seq: number } | null>(null);
  const calloutOverlayRef = useRef<HTMLDivElement | null>(null);
  const calloutHaloRef = useRef<SVGPathElement | null>(null);
  const calloutLineRef = useRef<SVGPathElement | null>(null);
  const calloutDotRef = useRef<SVGCircleElement | null>(null);
  const calloutLabelRef = useRef<HTMLDivElement | null>(null);

  const calloutRefs = useMemo<CalloutDomRefs>(
    () => ({
      overlay: calloutOverlayRef,
      haloPath: calloutHaloRef,
      linePath: calloutLineRef,
      dot: calloutDotRef,
      labelBox: calloutLabelRef,
    }),
    []
  );

  const materials = useMemo(() => createAtlasMaterials(), []);
  const [entriesByBatch, setEntriesByBatch] = useState<Record<string, MeshEntry[]>>({});

  useEffect(() => {
    return () => {
      Object.values(materials.base).forEach((m) => m.dispose());
      Object.values(materials.primary).forEach((m) => m.dispose());
      Object.values(materials.related).forEach((m) => m.dispose());
      Object.values(materials.hoverDimmed).forEach((m) => m.dispose());
      materials.hovered.dispose();
      materials.fadedGhost.dispose();
      materials.quizNeutralBone.dispose();
      materials.quizNeutralMuscle.dispose();
      materials.quizNeutralVessel.dispose();
      materials.quizNeutralNerve.dispose();
      materials.quizHoverDimmed.dispose();
      materials.quizCorrectMuscle.dispose();
      materials.quizCorrectNerve.dispose();
      materials.quizWrong.dispose();
      materials.attachOrigin.dispose();
      materials.attachInsertion.dispose();
      materials.attachDimmed.dispose();
      materials.xrayOccludedNerve.dispose();
      materials.primaryRimOverlay.dispose();
    };
  }, [materials]);

  const handleEntriesLoaded = useMemo(
    () => (batchKey: string, entries: MeshEntry[]) => {
      setEntriesByBatch((prev) => (prev[batchKey] === entries ? prev : { ...prev, [batchKey]: entries }));
    },
    []
  );

  // Track progressive whole-body streaming status (whenever not in isolated left upper-limb scope)
  const needsWholeBody = scope !== 'upper-limb';
  const activeBodyRestLayers = useMemo(() => {
    if (!needsWholeBody) return [];
    return ALL_LAYERS.filter((l) => isLayerFileNeeded(l, visibleLayers) && MANIFEST.tiers['body-rest'].layers[l]);
  }, [needsWholeBody, visibleLayers]);

  useEffect(() => {
    if (!needsWholeBody) {
      onBodyTierStatus?.(0, 0);
      return;
    }
    const loaded = activeBodyRestLayers.filter((l) => Boolean(entriesByBatch[`body-rest:${l}`])).length;
    onBodyTierStatus?.(loaded, activeBodyRestLayers.length);
  }, [needsWholeBody, activeBodyRestLayers, entriesByBatch, onBodyTierStatus]);

  const allEntries = useMemo(() => {
    const out: MeshEntry[] = [];
    for (const [key, arr] of Object.entries(entriesByBatch)) {
      if (scope === 'upper-limb' && key.startsWith('body-rest:')) continue;
      out.push(...arr);
    }
    return out;
  }, [entriesByBatch, scope]);

  const computeBoundsFromBox = (box: THREE.Box3, padding = 1.18): RegionBound => {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const fovRad = THREE.MathUtils.degToRad(36);
    const heightDist = (size.y * 0.5) / Math.tan(fovRad * 0.5);
    const widthDist = (size.x * 0.5) / Math.tan(fovRad * 0.5);
    const fitDistance = Math.max(heightDist, widthDist, 0.25) * padding;
    return { center, fitDistance, box };
  };

  const computeBounds = (list: MeshEntry[], padding = 1.2): RegionBound | null => {
    if (list.length === 0) return null;
    const box = new THREE.Box3();
    const tmpSize = new THREE.Vector3();
    for (const e of list) {
      if (!e.geometry.boundingBox) e.geometry.computeBoundingBox();
      if (e.geometry.boundingBox) {
        const b = e.geometry.boundingBox.clone().applyMatrix4(e.matrixWorld);
        b.getSize(tmpSize);
        // Guard against stray Z-Anatomy curve outliers (e.g. Ciliary body-curve.l spanning >3m)
        if (tmpSize.x > 1.5 || tmpSize.y > 1.85 || tmpSize.z > 1.5) continue;
        if (b.min.y < -0.2 || b.max.y > 2.0) continue;
        box.union(b);
      }
    }
    if (box.isEmpty()) return null;
    return computeBoundsFromBox(box, padding);
  };

  const regionBounds = useMemo<Partial<Record<ViewScope, RegionBound>>>(() => {
    const out: Partial<Record<ViewScope, RegionBound>> = {};
    const lulBones = entriesByBatch['upper-limb-left:bones'] ?? [];
    const restBones = entriesByBatch['body-rest:bones'] ?? [];
    const allBones = [...lulBones, ...restBones];
    const allStructural = [
      ...allBones,
      ...(entriesByBatch['upper-limb-left:muscles'] ?? []),
      ...(entriesByBatch['body-rest:muscles'] ?? []),
      ...(entriesByBatch['body-rest:organs'] ?? []),
      ...(entriesByBatch['body-rest:nerves'] ?? []),
    ];

    const lul = computeBounds(lulBones, 1.22);
    if (lul) out['upper-limb'] = lul;

    const handBones = lulBones.filter((e) => isMeshInScope(e.originalName, 'left-hand'));
    const handB = computeBounds(handBones, 1.42);
    if (handB) out['left-hand'] = handB;

    if (restBones.length > 0) {
      const full = computeBounds(allBones, 1.16);
      if (full) out['whole-body'] = full;

      const scopes: ViewScope[] = [
        'right-upper-limb',
        'both-upper-limbs',
        'right-hand',
        'both-hands',
        'head-neck',
        'brain',
        'thorax',
        'abdomen-pelvis',
        'pelvis-perineum',
        'back-spine',
        'lower-limbs',
        'left-lower-limb',
        'right-lower-limb',
        'left-foot',
        'right-foot',
        'both-feet',
      ];
      for (const s of scopes) {
        let bonesInScope = allBones.filter((e) => isMeshInScope(e.originalName, s));
        // Keep Head & neck framing tightly centred on skull + cervical spine (ignore long thoracic-descending strands)
        if (s === 'head-neck') {
          const headBones = bonesInScope.filter((e) => e.center.y >= 1.38);
          if (headBones.length >= 3) bonesInScope = headBones;
        }
        const pool =
          s === 'brain'
            ? (entriesByBatch['body-rest:nerves'] ?? []).filter((e) =>
                isMeshInScope(e.originalName, 'brain')
              )
            : bonesInScope.length >= 3
            ? bonesInScope
            : allStructural.filter((e) => isMeshInScope(e.originalName, s));
        const pad =
          s === 'thorax'
            ? 1.48
            : s === 'abdomen-pelvis' || s === 'pelvis-perineum'
            ? 1.42
            : s === 'brain'
            ? 1.48
            : s === 'right-hand' || s === 'both-hands'
            ? 1.42
            : s === 'left-foot' || s === 'right-foot' || s === 'both-feet'
            ? 1.46
            : s === 'back-spine'
            ? 1.26
            : s === 'lower-limbs' ||
              s === 'left-lower-limb' ||
              s === 'right-lower-limb' ||
              s === 'head-neck'
            ? 1.32
            : 1.24;
        const b = computeBounds(pool, pad);
        if (b) out[s] = b;
      }
    }

    return out;
  }, [entriesByBatch]);

  const selectedAnchor = useMemo<CalloutAnchorData | null>(() => {
    if (!showCalloutLabel || quizVisual.active) return null;
    if (!selectedStructureId && !selectedRawMeshName) return null;

    const targetBases = new Set<string>();
    let label = '';
    let sublabel: string | undefined;
    if (selectedStructureId) {
      const rec = getStructureById(selectedStructureId);
      if (!rec) return null;
      label = rec.name;
      rec.meshes.forEach((m) => targetBases.add(m));
      if (rec.type === 'muscle') {
        const nerves = getForwardRelations(rec.id, 'innervated_by');
        if (nerves.length > 0) {
          const roots = nerves[0].fact.roots?.join('–');
          sublabel = roots ? `${nerves[0].targetRecord.name} (${roots})` : nerves[0].targetRecord.name;
        }
      } else {
        sublabel = rec.type.charAt(0).toUpperCase() + rec.type.slice(1);
      }
    } else if (selectedRawMeshName) {
      label = stripSide(selectedRawMeshName);
      targetBases.add(label);
    }

    const matching = selectedRawMeshName ? allEntries.filter(e=>e.originalName===selectedRawMeshName) : findEntriesToFrame(allEntries, targetBases, scope);
    if (matching.length === 0) return null;

    const box = new THREE.Box3();
    for (const m of matching) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      if (m.geometry.boundingBox) {
        box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
      }
    }
    const surfacePoint = findNearestSurfacePoint(matching);
    return { position: surfacePoint, box, label, sublabel };
  }, [allEntries, scope, selectedStructureId, selectedRawMeshName, showCalloutLabel, quizVisual.active]);

  const hoveredBases = useMemo(() => {
    const set = new Set<string>();
    if (!hoveredMeshName) return set;
    const rec = getStructureForMesh(hoveredMeshName);
    if (rec) rec.meshes.forEach((m) => set.add(m));
    else set.add(stripSide(hoveredMeshName));
    return set;
  }, [hoveredMeshName]);

  const focusTarget = useMemo(() => {
    if (!focusRequest || allEntries.length === 0) return null;
    const bases = new Set<string>();
    if (focusRequest.structureId) {
      const rec = getStructureById(focusRequest.structureId);
      rec?.meshes.forEach((m) => bases.add(m));
    } else if (focusRequest.rawMeshName) {
      bases.add(stripSide(focusRequest.rawMeshName));
    }
    const matching = focusRequest.rawMeshName ? allEntries.filter(e=>e.originalName===focusRequest.rawMeshName) : findEntriesToFrame(allEntries, bases, scope);
    if (matching.length === 0) return null;

    const box = new THREE.Box3();
    for (const m of matching) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      if (m.geometry.boundingBox) {
        box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
      }
    }
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);
    const distance = Math.max(focusRequest.rawMeshName ? 0.065 : 0.18, maxDim * 2.5);
    return { center, distance, seq: focusRequest.seq };
  }, [focusRequest, allEntries, scope]);

  const startVirtualKey = (code: string) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    virtualKeysRef.current.add(code);
    window.dispatchEvent(new Event('regional-render'));
    pressTimestampsRef.current.set(code, performance.now());
  };

  const stopVirtualKey = (code: string) => () => {
    const started = pressTimestampsRef.current.get(code);
    if (started === undefined) {
      virtualKeysRef.current.delete(code);
      return;
    }
    pressTimestampsRef.current.delete(code);
    const elapsed = performance.now() - started;
    const minPulse = 140;
    if (elapsed < minPulse) {
      window.setTimeout(() => {
        if (!pressTimestampsRef.current.has(code)) {
          virtualKeysRef.current.delete(code);
        }
      }, minPulse - elapsed);
    } else {
      virtualKeysRef.current.delete(code);
    }
  };

  const effectivePreset = useMemo(() => {
    if (!cameraPreset) return localPreset;
    if (!localPreset) return cameraPreset;
    return cameraPreset.seq >= localPreset.seq ? cameraPreset : localPreset;
  }, [cameraPreset, localPreset]);

  const lulLayers = ALL_LAYERS.filter((l) => Boolean(MANIFEST.tiers['upper-limb-left'].layers[l]));
  const restLayers = ALL_LAYERS.filter((l) => Boolean(MANIFEST.tiers['body-rest'].layers[l]));

  return (
    <div className="w-full h-full relative atlas-canvas-bg touch-none select-none overflow-hidden">
      <Canvas frameloop="demand"
        dpr={[1, window.innerWidth < 900 ? 1.25 : 1.6]}
        camera={{ fov: 36, near: 0.002, far: 30, position: [0.1, 1.15, 2.7] }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
        onPointerMissed={(e) => {
          if (!quizVisual.active && !selectSeveral && !e.shiftKey) onClearSelection();
        }}
      >
        <hemisphereLight args={['#FFFDF8', '#D8CDBE', 1.15]} />
        <directionalLight position={[2.2, 3.0, 2.6]} intensity={1.35} color="#FFF9EE" />
        <directionalLight position={[-1.8, 1.6, -1.8]} intensity={0.65} color="#E6EEF8" />
        <directionalLight position={[0.4, -1.2, 1.5]} intensity={0.3} color="#F2E4CC" />

        {/* Tier 1: Left Upper Limb — loads immediately first */}
        <React.Suspense fallback={null}>
          {lulLayers.map((layer) => (
            <LayerMeshBatch
              key={`lul-${layer}`}
              tier="upper-limb-left"
              layer={layer}
              url={resolveAssetUrl(MANIFEST.tiers['upper-limb-left'].layers[layer]!.file)}
              scope={scope}
              visible={visibleLayers[layer]}
              opacity={layerOpacity[layer]}
              cartilageVisible={visibleLayers.cartilage}
              cartilageOpacity={layerOpacity.cartilage}
              isolated={isolated}
              hiddenMeshes={hiddenMeshes}
              highlight={highlight}
              hoveredBases={hoveredBases}
              quizVisual={quizVisual}
              materials={materials}
              onEntriesLoaded={handleEntriesLoaded}
              onSelectMesh={onSelectMesh}
              onHoverMesh={onHoverMesh}
              onUnhoverMesh={onUnhoverMesh}
            />
          ))}
        </React.Suspense>

        {/* Muscle Attachment Sites (.ol / .el) — lazy-loaded when toggled on (left upper limb) */}
        {showAttachments && !quizVisual.active && (scope === 'whole-body' || scope === 'upper-limb' || scope === 'both-upper-limbs') && (
          <React.Suspense fallback={null}>
            <AttachmentsOverlay
              selectedStructureId={selectedStructureId}
              materials={materials}
              onHoverAttachment={onHoverAttachment}
            />
          </React.Suspense>
        )}

        {/* Tier 2: Whole Body Rest — streams progressively per visible layer so upper limb renders first */}
        {needsWholeBody &&
          restLayers.map((layer) =>
            isLayerFileNeeded(layer, visibleLayers) ? (
              <React.Suspense key={`rest-${layer}`} fallback={null}>
                <LayerMeshBatch
                  tier="body-rest"
                  layer={layer}
                  url={resolveAssetUrl(MANIFEST.tiers['body-rest'].layers[layer]!.file)}
                  scope={scope}
                  visible={visibleLayers[layer]}
                  opacity={layerOpacity[layer]}
                  cartilageVisible={visibleLayers.cartilage}
                  cartilageOpacity={layerOpacity.cartilage}
                  isolated={isolated}
                  hiddenMeshes={hiddenMeshes}
                  highlight={highlight}
                  hoveredBases={hoveredBases}
                  quizVisual={quizVisual}
                  materials={materials}
                  onEntriesLoaded={handleEntriesLoaded}
                  onSelectMesh={onSelectMesh}
                  onHoverMesh={onHoverMesh}
                  onUnhoverMesh={onUnhoverMesh}
                />
              </React.Suspense>
            ) : null
          )}

        <CalloutProjector
          anchor={selectedAnchor}
          limbBox={(regionBounds[scope]?.box ?? regionBounds['upper-limb']?.box ?? regionBounds['whole-body']?.box) ?? null}
          refs={calloutRefs}
        />

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.85}
          zoomSpeed={0.9}
          panSpeed={0.8}
          minDistance={0.035}
          maxDistance={4.4}
          onStart={() => onManualCameraMove?.()}
        />

        <CameraRigAndPerf
          controlsRef={controlsRef}
          scope={scope}
          regionBounds={regionBounds}
          preset={effectivePreset}
          focusTarget={focusTarget}
          initialCamera={initialCamera}
          cameraSnapshotRef={cameraSnapshotRef}
          virtualKeysRef={virtualKeysRef}
          onManualCameraMove={onManualCameraMove}
          onFpsUpdate={onFpsUpdate}
        />
      </Canvas>

      {/* On-screen clickable/holdable mouse navigation pad on the right side of the 3D viewport (desktop/tablet) */}
      <div
        className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-10 flex-col items-center gap-2 select-none"
        aria-label="On-screen navigation controls"
      >
        {/* Move (WASD equivalent) D-Pad */}
        <div className="rounded-lg border border-atlas-border bg-atlas-panel/95 p-1.5 shadow-sm">
          <div className="text-xs font-semibold text-atlas-muted text-center mb-1">
            Move
          </div>
          <div className="grid grid-cols-3 gap-0.5 w-[78px]">
            <div />
            <button
              type="button"
              onPointerDown={startVirtualKey('KeyW')}
              onPointerUp={stopVirtualKey('KeyW')}
              onPointerLeave={stopVirtualKey('KeyW')}
              onPointerCancel={stopVirtualKey('KeyW')}
              title="Move up (W)"
              aria-label="Move up"
              className="h-6 w-6 flex items-center justify-center rounded border border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink active:bg-atlas-ink active:text-atlas-panel transition-colors"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <div />

            <button
              type="button"
              onPointerDown={startVirtualKey('KeyA')}
              onPointerUp={stopVirtualKey('KeyA')}
              onPointerLeave={stopVirtualKey('KeyA')}
              onPointerCancel={stopVirtualKey('KeyA')}
              title="Move left (A)"
              aria-label="Move left"
              className="h-6 w-6 flex items-center justify-center rounded border border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink active:bg-atlas-ink active:text-atlas-panel transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setLocalPreset((prev) => ({
                  preset: scope,
                  seq: Math.max(prev?.seq ?? 0, cameraPreset?.seq ?? 0) + 1,
                }))
              }
              title="Re-centre active region"
              aria-label="Re-centre view"
              className="h-6 w-6 flex items-center justify-center rounded border border-atlas-border bg-atlas-panel text-atlas-muted hover:border-atlas-ochre hover:text-atlas-ink transition-colors"
            >
              <LocateFixed className="w-3 h-3" />
            </button>
            <button
              type="button"
              onPointerDown={startVirtualKey('KeyD')}
              onPointerUp={stopVirtualKey('KeyD')}
              onPointerLeave={stopVirtualKey('KeyD')}
              onPointerCancel={stopVirtualKey('KeyD')}
              title="Move right (D)"
              aria-label="Move right"
              className="h-6 w-6 flex items-center justify-center rounded border border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink active:bg-atlas-ink active:text-atlas-panel transition-colors"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div />
            <button
              type="button"
              onPointerDown={startVirtualKey('KeyS')}
              onPointerUp={stopVirtualKey('KeyS')}
              onPointerLeave={stopVirtualKey('KeyS')}
              onPointerCancel={stopVirtualKey('KeyS')}
              title="Move down (S)"
              aria-label="Move down"
              className="h-6 w-6 flex items-center justify-center rounded border border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink active:bg-atlas-ink active:text-atlas-panel transition-colors"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <div />
          </div>
        </div>

        {/* Zoom (+ / -) */}
        <div className="rounded-lg border border-atlas-border bg-atlas-panel/95 p-1 shadow-sm flex items-center gap-1">
          <button
            type="button"
            onPointerDown={startVirtualKey('KeyE')}
            onPointerUp={stopVirtualKey('KeyE')}
            onPointerLeave={stopVirtualKey('KeyE')}
            onPointerCancel={stopVirtualKey('KeyE')}
            title="Zoom in (E)"
            aria-label="Zoom in"
            className="h-7 w-7 flex items-center justify-center rounded border border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink active:bg-atlas-ink active:text-atlas-panel transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onPointerDown={startVirtualKey('KeyQ')}
            onPointerUp={stopVirtualKey('KeyQ')}
            onPointerLeave={stopVirtualKey('KeyQ')}
            onPointerCancel={stopVirtualKey('KeyQ')}
            title="Zoom out (Q)"
            aria-label="Zoom out"
            className="h-7 w-7 flex items-center justify-center rounded border border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink active:bg-atlas-ink active:text-atlas-panel transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Rotate 3D (Arrow keys equivalent) */}
        <div className="rounded-lg border border-atlas-border bg-atlas-panel/95 p-1.5 shadow-sm">
          <div className="text-xs font-semibold text-atlas-muted text-center mb-1">
            Rotate
          </div>
          <div className="grid grid-cols-3 gap-0.5 w-[78px]">
            <div />
            <button
              type="button"
              onPointerDown={startVirtualKey('ArrowUp')}
              onPointerUp={stopVirtualKey('ArrowUp')}
              onPointerLeave={stopVirtualKey('ArrowUp')}
              onPointerCancel={stopVirtualKey('ArrowUp')}
              title="Tilt camera up (↑)"
              aria-label="Rotate up"
              className="h-6 w-6 flex items-center justify-center rounded border border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink active:bg-atlas-ink active:text-atlas-panel transition-colors"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <div />

            <button
              type="button"
              onPointerDown={startVirtualKey('ArrowLeft')}
              onPointerUp={stopVirtualKey('ArrowLeft')}
              onPointerLeave={stopVirtualKey('ArrowLeft')}
              onPointerCancel={stopVirtualKey('ArrowLeft')}
              title="Rotate left (←)"
              aria-label="Rotate left"
              className="h-6 w-6 flex items-center justify-center rounded border border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink active:bg-atlas-ink active:text-atlas-panel transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <div />
            <button
              type="button"
              onPointerDown={startVirtualKey('ArrowRight')}
              onPointerUp={stopVirtualKey('ArrowRight')}
              onPointerLeave={stopVirtualKey('ArrowRight')}
              onPointerCancel={stopVirtualKey('ArrowRight')}
              title="Rotate right (→)"
              aria-label="Rotate right"
              className="h-6 w-6 flex items-center justify-center rounded border border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink active:bg-atlas-ink active:text-atlas-panel transition-colors"
            >
              <RotateCw className="w-3 h-3" />
            </button>

            <div />
            <button
              type="button"
              onPointerDown={startVirtualKey('ArrowDown')}
              onPointerUp={stopVirtualKey('ArrowDown')}
              onPointerLeave={stopVirtualKey('ArrowDown')}
              onPointerCancel={stopVirtualKey('ArrowDown')}
              title="Tilt camera down (↓)"
              aria-label="Rotate down"
              className="h-6 w-6 flex items-center justify-center rounded border border-atlas-border bg-atlas-panelSoft text-atlas-ink hover:border-atlas-ochre hover:text-atlas-ochreLink active:bg-atlas-ink active:text-atlas-panel transition-colors"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
            <div />
          </div>
        </div>
      </div>

      {/* Surgical Atlas lateral leader-line + arrowhead overlay */}
      <div
        ref={calloutOverlayRef}
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden transition-opacity duration-150"
        style={{ opacity: 0 }}
        aria-hidden="true"
      >
        <svg className="w-full h-full">
          <defs>
            <marker
              id="atlas-leader-arrow"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#9C5E05" />
            </marker>
          </defs>
          <path
            ref={calloutHaloRef}
            fill="none"
            stroke="#FBF9F4"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.82"
          />
          <path
            ref={calloutLineRef}
            fill="none"
            stroke="#9C5E05"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            markerEnd="url(#atlas-leader-arrow)"
          />
          <circle
            ref={calloutDotRef}
            r="2.8"
            fill="#FBF9F4"
            stroke="#9C5E05"
            strokeWidth="1.6"
          />
        </svg>

        <div
          ref={calloutLabelRef}
          className="absolute top-0 left-0 max-w-[240px] rounded-md border border-atlas-ochre/65 bg-atlas-panel/95 px-2.5 py-1.5 shadow-sm"
        >
          {selectedAnchor && (
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-serif font-semibold text-atlas-ink leading-tight">
                <span className="h-1.5 w-1.5 rounded-full bg-atlas-ochre shrink-0" />
                <span className="truncate">{selectedAnchor.label}</span>
              </div>
              {selectedAnchor.sublabel && (
                <div className="text-xs leading-tight text-atlas-muted truncate pl-3">
                  {selectedAnchor.sublabel}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Preload Tier 1 (Left Upper Limb core layers) immediately so upper limb renders first
(['bones', 'muscles', 'arteries', 'veins', 'nerves'] as LayerId[]).forEach((layer) => {
  const entry = MANIFEST.tiers['upper-limb-left'].layers[layer];
  if (entry) useGLTF.preload(resolveAssetUrl(entry.file), DRACO_PATH);
});
