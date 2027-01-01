/**
 * Loads and normalizes open-source CC0 Kenney Space Kit (.obj + .mtl) models
 * from /assets/kenney-space-kit/.
 *
 * Each loaded model is centered on X/Z, snapped flush to Y=0, and cached so
 * entity instances can clone it cleanly at any desired footprint diameter.
 */

import * as THREE from 'three';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';

export type KenneyModelName =
  | 'stationLarge'
  | 'buildingOpen'
  | 'satelliteDishLarge'
  | 'portal'
  | 'satelliteDish'
  | 'robot'
  | 'spaceCraft1'
  | 'spaceCraft4'
  | 'alien'
  | 'rocksOre'
  | 'rocksTallOre'
  | 'barrel'
  | 'rocks'
  | 'craterLarge';

const ALL_MODELS: KenneyModelName[] = [
  'stationLarge',
  'buildingOpen',
  'satelliteDishLarge',
  'portal',
  'satelliteDish',
  'robot',
  'spaceCraft1',
  'spaceCraft4',
  'alien',
  'rocksOre',
  'rocksTallOre',
  'barrel',
  'rocks',
  'craterLarge',
];

const BASE_PATH = '/assets/kenney-space-kit/';

interface NormalizedTemplate {
  group: THREE.Group;
  footprint: number;
}

const templateCache = new Map<KenneyModelName, NormalizedTemplate>();
let preloadPromise: Promise<void> | null = null;
const readyListeners = new Set<() => void>();

async function loadSingleModel(name: KenneyModelName): Promise<void> {
  try {
    const mtlLoader = new MTLLoader();
    mtlLoader.setPath(BASE_PATH);
    const materials = await mtlLoader.loadAsync(`${name}.mtl`);
    materials.preload();

    const objLoader = new OBJLoader();
    objLoader.setMaterials(materials);
    objLoader.setPath(BASE_PATH);
    const obj = await objLoader.loadAsync(`${name}.obj`);

    // Normalize pivot: center X/Z and snap bottom to Y=0
    const box = new THREE.Box3().setFromObject(obj);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    obj.position.set(-center.x, -box.min.y, -center.z);

    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    const wrapper = new THREE.Group();
    wrapper.add(obj);
    const footprint = Math.max(size.x, size.z, 0.01);
    templateCache.set(name, { group: wrapper, footprint });
  } catch {
    // Graceful fallback to procedural geometry if asset fetch fails
  }
}

export function preloadKenneyAssets(): Promise<void> {
  if (!preloadPromise) {
    preloadPromise = Promise.all(ALL_MODELS.map((m) => loadSingleModel(m))).then(() => {
      for (const cb of readyListeners) {
        cb();
      }
    });
  }
  return preloadPromise;
}

export function isKenneyLoaded(): boolean {
  return templateCache.size > 0;
}

export function onKenneyAssetsReady(cb: () => void): () => void {
  readyListeners.add(cb);
  if (templateCache.size >= ALL_MODELS.length) {
    cb();
  }
  return () => {
    readyListeners.delete(cb);
  };
}

export function cloneKenneyModel(
  name: KenneyModelName,
  targetDiameter: number,
  options?: {
    rotY?: number;
    emissiveHex?: number;
    emissiveIntensity?: number;
    tintHex?: number;
  }
): THREE.Group | null {
  const tpl = templateCache.get(name);
  if (!tpl) return null;

  const clone = tpl.group.clone(true);
  const scale = targetDiameter / tpl.footprint;
  clone.scale.setScalar(scale);

  if (options?.rotY) {
    clone.rotation.y = options.rotY;
  }

  if (options?.emissiveHex !== undefined || options?.tintHex !== undefined) {
    clone.traverse((child) => {
      if (!(child as THREE.Mesh).isMesh) return;
      const mesh = child as THREE.Mesh;
      const applyMat = (mat: THREE.Material): THREE.Material => {
        const cloned = mat.clone();
        if (cloned instanceof THREE.MeshPhongMaterial || cloned instanceof THREE.MeshStandardMaterial) {
          if (options.tintHex !== undefined) {
            cloned.color.lerp(new THREE.Color(options.tintHex), 0.45);
          }
          if (options.emissiveHex !== undefined) {
            cloned.emissive = new THREE.Color(options.emissiveHex);
            cloned.emissiveIntensity = options.emissiveIntensity ?? 0.35;
          }
        }
        return cloned;
      };
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(applyMat);
      } else if (mesh.material) {
        mesh.material = applyMat(mesh.material);
      }
    });
  }

  return clone;
}
