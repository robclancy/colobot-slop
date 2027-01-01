/**
 * Procedural Canvas2D PBR textures for gritty Savage: The Battle for Newerth 3D models:
 * weathered timber planks, riveted scrap iron, mossy stone, bronze, canvas tarp,
 * and cracked crimson Redstone. Cached as singletons for zero per-entity overhead.
 */

import * as THREE from 'three';

export interface SavageMaterialSet {
  timber: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  rivetedIron: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  mossyStone: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  canvas: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  cloak: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  redstone: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  forgeGlow: THREE.MeshStandardMaterial;
  beastHide: THREE.MeshStandardMaterial;
  predatorHide: THREE.MeshStandardMaterial;
  beastSpine: THREE.MeshStandardMaterial;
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
      // Wood grain streaks
      ctx.strokeStyle = 'rgba(20, 10, 4, 0.28)';
      ctx.lineWidth = 1.5;
      for (let g = 0; g < 6; g++) {
        ctx.beginPath();
        const gy = y + 4 + ((g * 7 + i * 11) % (ph - 8));
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(s * 0.3, gy + 2, s * 0.7, gy - 2, s, gy);
        ctx.stroke();
      }
      // Plank seam
      ctx.fillStyle = 'rgba(15, 8, 3, 0.65)';
      ctx.fillRect(0, y + ph - 2, s, 2);
      // Iron nails
      ctx.fillStyle = '#27272a';
      ctx.fillRect(10, y + ph * 0.45, 4, 4);
      ctx.fillRect(s - 14, y + ph * 0.45, 4, 4);
    }
  });
}

function createRivetedIronTexture(baseHex: string): THREE.CanvasTexture {
  return makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    // Welded plate grid
    const cells = 2;
    const cs = s / cells;
    for (let gx = 0; gx < cells; gx++) {
      for (let gy = 0; gy < cells; gy++) {
        const x = gx * cs;
        const y = gy * cs;
        ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4);
        // Rust smudges
        ctx.fillStyle = 'rgba(146, 64, 14, 0.26)';
        ctx.fillRect(x + 8, y + cs - 26, cs - 16, 18);
        // Plate border
        ctx.strokeStyle = 'rgba(10, 12, 16, 0.75)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1.5, y + 1.5, cs - 3, cs - 3);
        // Corner rivets
        ctx.fillStyle = '#9ca3af';
        for (const rx of [x + 10, x + cs - 10]) {
          for (const ry of [y + 10, y + cs - 10]) {
            ctx.beginPath();
            ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  });
}

function createStoneTexture(mossy: boolean): THREE.CanvasTexture {
  return makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#5a6065';
    ctx.fillRect(0, 0, s, s);
    const rows = 5;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        const x = c * 64 + offset;
        const y = r * rh;
        const shade = 78 + ((r * 17 + c * 29) % 28);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 6})`;
        ctx.fillRect(x + 2, y + 2, 60, rh - 4);
      }
    }
    if (mossy) {
      ctx.fillStyle = 'rgba(54, 102, 46, 0.48)';
      ctx.fillRect(0, 0, s, s * 0.42);
    }
  });
}

let cachedMats: SavageMaterialSet | null = null;

export function getSavageMaterials(): SavageMaterialSet {
  if (cachedMats) return cachedMats;

  const timberTex = createTimberTexture('#6f4725', '#5c391c');
  const darkTimberTex = createTimberTexture('#4c2f18', '#3c2412');
  const ironTex = createRivetedIronTexture('#525b66');
  const darkIronTex = createRivetedIronTexture('#333942');
  const stoneTex = createStoneTexture(false);
  const mossyStoneTex = createStoneTexture(true);

  cachedMats = {
    timber: new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.86, metalness: 0.08 }),
    darkTimber: new THREE.MeshStandardMaterial({ map: darkTimberTex, roughness: 0.9, metalness: 0.06 }),
    rivetedIron: new THREE.MeshStandardMaterial({ map: ironTex, roughness: 0.52, metalness: 0.68 }),
    darkIron: new THREE.MeshStandardMaterial({ map: darkIronTex, roughness: 0.58, metalness: 0.72 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92, metalness: 0.05 }),
    mossyStone: new THREE.MeshStandardMaterial({ map: mossyStoneTex, roughness: 0.92, metalness: 0.04 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0xb87d3b, roughness: 0.42, metalness: 0.75 }),
    canvas: new THREE.MeshStandardMaterial({ color: 0xc2ab82, roughness: 0.94, metalness: 0.02 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.85, metalness: 0.08 }),
    cloak: new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.92, metalness: 0.04 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.75, metalness: 0.02 }),
    redstone: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.45,
      roughness: 0.22,
      metalness: 0.15,
      flatShading: true,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.85,
      flatShading: true,
    }),
    forgeGlow: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    }),
    beastHide: new THREE.MeshStandardMaterial({ color: 0x5c4a2e, roughness: 0.8, flatShading: true }),
    predatorHide: new THREE.MeshStandardMaterial({ color: 0x452822, roughness: 0.76, flatShading: true }),
    beastSpine: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55, flatShading: true }),
    yellowEye: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 1.8,
    }),
  };

  for (const mat of Object.values(cachedMats)) {
    mat.userData.shared = true;
  }

  return cachedMats;
}
