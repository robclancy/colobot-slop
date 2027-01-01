/**
 * Procedural Canvas2D PBR textures matching the real Savage: The Battle for Newerth
 * (and Savage XR) visual palette from official RTS screenshots:
 * - Warm cream/sandstone plastered masonry (Stronghold, Arsenal, Garrison, Guard Towers)
 * - Ribbed golden-ochre scalloped domes
 * - Royal Legion blue trim & banners
 * - Weathered timber beams & palisade fences
 * - Dark volcanic mine rock for Gold Mines & Redstone Mines
 * - Frontier leather tunics & dark Beast fur + glowing amber blades
 */

import * as THREE from 'three';

export interface SavageMaterialSet {
  sandstone: THREE.MeshStandardMaterial;
  sandstoneDark: THREE.MeshStandardMaterial;
  domeGold: THREE.MeshStandardMaterial;
  domeOlive: THREE.MeshStandardMaterial;
  legionBlue: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  darkRock: THREE.MeshStandardMaterial;
  mossyStone: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  tunic: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  redstone: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  forgeGlow: THREE.MeshStandardMaterial;
  beastFur: THREE.MeshStandardMaterial;
  predatorFur: THREE.MeshStandardMaterial;
  amberBlade: THREE.MeshStandardMaterial;
  yellowEye: THREE.MeshStandardMaterial;
}

function makeCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeat = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSandstoneTexture(baseHex: string, seamHex: string): THREE.CanvasTexture {
  return makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    const rows = 6;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        const x = c * 64 + offset;
        const y = r * rh;
        const vary = ((r * 19 + c * 31) % 16) - 8;
        ctx.fillStyle = vary > 0 ? 'rgba(255,248,225,0.09)' : 'rgba(92,70,42,0.08)';
        ctx.fillRect(x + 2, y + 2, 60, rh - 4);
        ctx.strokeStyle = seamHex;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, 62, rh - 2);
      }
    }
    // Subtle weathering streaks near bottom
    const grad = ctx.createLinearGradient(0, s * 0.6, 0, s);
    grad.addColorStop(0, 'rgba(72,56,34,0)');
    grad.addColorStop(1, 'rgba(72,56,34,0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, s * 0.6, s, s * 0.4);
  });
}

function createRibbedDomeTexture(baseHex: string, ribHex: string): THREE.CanvasTexture {
  return makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    // Vertical scalloped panels & ribs
    const ribs = 8;
    const rw = s / ribs;
    for (let i = 0; i < ribs; i++) {
      const x = i * rw;
      const g = ctx.createLinearGradient(x, 0, x + rw, 0);
      g.addColorStop(0, ribHex);
      g.addColorStop(0.2, 'rgba(255,240,180,0.16)');
      g.addColorStop(0.8, 'rgba(0,0,0,0.05)');
      g.addColorStop(1, ribHex);
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, rw, s);
    }
    // Horizontal bands
    ctx.fillStyle = 'rgba(55, 38, 18, 0.35)';
    ctx.fillRect(0, s * 0.48, s, 4);
    ctx.fillRect(0, s * 0.88, s, 6);
  });
}

function createTimberTexture(baseHex: string, darkHex: string): THREE.CanvasTexture {
  return makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    const planks = 6;
    const ph = s / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      ctx.fillStyle = i % 2 === 0 ? baseHex : darkHex;
      ctx.fillRect(0, y, s, ph - 2);
      ctx.fillStyle = 'rgba(20, 10, 4, 0.55)';
      ctx.fillRect(0, y + ph - 2, s, 2);
    }
  });
}

let cachedMats: SavageMaterialSet | null = null;

export function getSavageMaterials(): SavageMaterialSet {
  if (cachedMats) return cachedMats;

  const sandstoneTex = createSandstoneTexture('#d8c7a2', 'rgba(110, 90, 62, 0.45)');
  const sandstoneDarkTex = createSandstoneTexture('#b7a37e', 'rgba(78, 62, 42, 0.55)');
  const domeGoldTex = createRibbedDomeTexture('#d9aa38', 'rgba(92, 62, 22, 0.55)');
  const domeOliveTex = createRibbedDomeTexture('#9e8f48', 'rgba(58, 46, 20, 0.6)');
  const timberTex = createTimberTexture('#805832', '#694524');
  const darkTimberTex = createTimberTexture('#54381e', '#402914');

  cachedMats = {
    sandstone: new THREE.MeshStandardMaterial({ map: sandstoneTex, roughness: 0.82, metalness: 0.06 }),
    sandstoneDark: new THREE.MeshStandardMaterial({ map: sandstoneDarkTex, roughness: 0.86, metalness: 0.08 }),
    domeGold: new THREE.MeshStandardMaterial({ map: domeGoldTex, roughness: 0.58, metalness: 0.28 }),
    domeOlive: new THREE.MeshStandardMaterial({ map: domeOliveTex, roughness: 0.64, metalness: 0.22 }),
    legionBlue: new THREE.MeshStandardMaterial({ color: 0x2558b8, roughness: 0.55, metalness: 0.2 }),
    timber: new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.88, metalness: 0.06 }),
    darkTimber: new THREE.MeshStandardMaterial({ map: darkTimberTex, roughness: 0.9, metalness: 0.05 }),
    darkIron: new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.5, metalness: 0.72 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0xc28a3c, roughness: 0.42, metalness: 0.72 }),
    darkRock: new THREE.MeshStandardMaterial({ color: 0x2d3035, roughness: 0.94, metalness: 0.06, flatShading: true }),
    mossyStone: new THREE.MeshStandardMaterial({ color: 0x6b6f63, roughness: 0.92, metalness: 0.04, flatShading: true }),
    leather: new THREE.MeshStandardMaterial({ color: 0x6b3e22, roughness: 0.84, metalness: 0.05 }),
    tunic: new THREE.MeshStandardMaterial({ color: 0x8c5a32, roughness: 0.86, metalness: 0.04 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xdca77a, roughness: 0.74, metalness: 0.02 }),
    redstone: new THREE.MeshStandardMaterial({
      color: 0xff2a3c,
      emissive: 0xe11d2e,
      emissiveIntensity: 1.55,
      roughness: 0.2,
      metalness: 0.15,
      flatShading: true,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xffcc29,
      emissive: 0xd98a00,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.88,
      flatShading: true,
    }),
    forgeGlow: new THREE.MeshStandardMaterial({
      color: 0xff8c24,
      emissive: 0xea580c,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    }),
    beastFur: new THREE.MeshStandardMaterial({ color: 0x42352c, roughness: 0.85, flatShading: true }),
    predatorFur: new THREE.MeshStandardMaterial({ color: 0x2e221d, roughness: 0.82, flatShading: true }),
    amberBlade: new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.6,
    }),
    yellowEye: new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xeab308,
      emissiveIntensity: 1.8,
    }),
  };

  for (const mat of Object.values(cachedMats)) {
    mat.userData.shared = true;
  }

  return cachedMats;
}
