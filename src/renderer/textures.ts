/**
 * Gritty, weathered, bump-mapped Canvas2D PBR textures matching real
 * Savage: The Battle for Newerth (2003) & Savage XR screenshots:
 * - Dusty weathered concrete/sandstone with grime & mortar cracks (+ bumpMap)
 * - Shaggy layered straw-thatch domes (+ bumpMap)
 * - Patched rust-streaked corrugated/riveted iron plating (+ bumpMap)
 * - Rough aged timber planks & bark (+ bumpMap)
 * - Weathered canvas tarps, earthy leather, dark volcanic mine rock, crimson Redstone & Gold
 */

import * as THREE from 'three';

export interface SavageMaterialSet {
  sandstone: THREE.MeshStandardMaterial;
  sandstoneDark: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
  thatchDark: THREE.MeshStandardMaterial;
  corrugatedIron: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  legionBlue: THREE.MeshStandardMaterial;
  canvas: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  darkRock: THREE.MeshStandardMaterial;
  mossyStone: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  tunic: THREE.MeshStandardMaterial;
  cloak: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  redstone: THREE.MeshStandardMaterial;
  redstoneGlowCave: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  forgeGlow: THREE.MeshStandardMaterial;
  beastFur: THREE.MeshStandardMaterial;
  predatorFur: THREE.MeshStandardMaterial;
  amberBlade: THREE.MeshStandardMaterial;
  yellowEye: THREE.MeshStandardMaterial;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function makeTexPair(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, bctx: CanvasRenderingContext2D, s: number) => void,
  repeat = 1
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  draw(ctx, bctx, size);

  // Subtle gritty pixel grain on both albedo & bump so nothing ever looks like plastic
  for (let i = 0; i < 2400; i++) {
    const gx = Math.floor(hash2d(i, 1.3) * size);
    const gy = Math.floor(hash2d(i, 7.9) * size);
    const dark = hash2d(i, 3.7) > 0.5;
    ctx.fillStyle = dark ? 'rgba(18,14,10,0.09)' : 'rgba(240,228,200,0.06)';
    ctx.fillRect(gx, gy, 2, 2);
    bctx.fillStyle = dark ? 'rgba(40,40,40,0.22)' : 'rgba(220,220,220,0.18)';
    bctx.fillRect(gx, gy, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeat, repeat);

  return { map, bumpMap };
}

function createWeatheredStone(baseHex: string, darkHex: string) {
  return makeTexPair(256, (ctx, bctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);

    // Rough stone blocks & mortar seams
    const rows = 7;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const x = col * 64 + off;
        const y = r * rh;
        const shade = hash2d(col + 10, r + 20);
        ctx.fillStyle = shade > 0.5 ? 'rgba(255,244,220,0.08)' : 'rgba(45,35,22,0.12)';
        ctx.fillRect(x + 2, y + 2, 60, rh - 4);

        ctx.strokeStyle = darkHex;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 1, y + 1, 62, rh - 2);

        bctx.fillStyle = '#a0a0a0';
        bctx.fillRect(x + 3, y + 3, 58, rh - 6);
        bctx.strokeStyle = '#303030';
        bctx.lineWidth = 3;
        bctx.strokeRect(x + 1, y + 1, 62, rh - 2);
      }
    }

    // Rain weathering streaks & mossy grime at bottom
    for (let i = 0; i < 24; i++) {
      const sx = hash2d(i, 9.1) * s;
      const sw = 4 + hash2d(i, 2.3) * 14;
      const grad = ctx.createLinearGradient(sx, 0, sx, s);
      grad.addColorStop(0, 'rgba(38,32,22,0.22)');
      grad.addColorStop(0.5, 'rgba(38,32,22,0.03)');
      grad.addColorStop(1, 'rgba(48,54,32,0.28)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx, 0, sw, s);
    }
  });
}

function createThatch(baseHex: string, darkHex: string) {
  return makeTexPair(256, (ctx, bctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);

    // Shaggy vertical layered straw fibers (matches Stronghold & Arsenal roofs in g35.jpg)
    for (let i = 0; i < 900; i++) {
      const x = hash2d(i, 1.1) * s;
      const y = hash2d(i, 4.4) * s;
      const len = 14 + hash2d(i, 8.2) * 28;
      const light = hash2d(i, 5.5);
      ctx.strokeStyle =
        light > 0.65 ? 'rgba(182,162,110,0.42)' : light > 0.3 ? darkHex : 'rgba(42,34,18,0.48)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (hash2d(i, 6.6) - 0.5) * 4, y + len);
      ctx.stroke();

      bctx.strokeStyle = light > 0.5 ? '#c8c8c8' : '#3a3a3a';
      bctx.lineWidth = 1.6;
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x, y + len);
      bctx.stroke();
    }

    // Horizontal thatch bundle tiers
    for (let t = 1; t <= 4; t++) {
      const ty = (t / 4.2) * s;
      ctx.fillStyle = 'rgba(32,24,12,0.34)';
      ctx.fillRect(0, ty, s, 4);
      bctx.fillStyle = '#252525';
      bctx.fillRect(0, ty, s, 5);
    }
  });
}

function createCorrugatedIron() {
  return makeTexPair(256, (ctx, bctx, s) => {
    ctx.fillStyle = '#6c6e69';
    ctx.fillRect(0, 0, s, s);

    // Patched bolted steel plates with rust drips (matches g35.jpg foreground vaulted roof!)
    const cells = 2;
    const cs = s / cells;
    for (let gx = 0; gx < cells; gx++) {
      for (let gy = 0; gy < cells; gy++) {
        const x = gx * cs;
        const y = gy * cs;
        ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(255,250,240,0.06)' : 'rgba(20,18,15,0.1)';
        ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4);

        // Rust & scorch patches
        ctx.fillStyle = 'rgba(118, 66, 30, 0.34)';
        ctx.fillRect(x + 12, y + cs - 34, cs - 24, 24);
        ctx.fillRect(x + 4, y + 6, 22, 18);

        ctx.strokeStyle = 'rgba(20, 18, 16, 0.72)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1.5, y + 1.5, cs - 3, cs - 3);

        bctx.strokeStyle = '#202020';
        bctx.lineWidth = 4;
        bctx.strokeRect(x + 1.5, y + 1.5, cs - 3, cs - 3);

        // Rivets
        for (const rx of [x + 12, x + cs - 12]) {
          for (const ry of [y + 12, y + cs - 12]) {
            ctx.fillStyle = '#9b9d96';
            ctx.beginPath();
            ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
            ctx.fill();
            bctx.fillStyle = '#e8e8e8';
            bctx.beginPath();
            bctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
            bctx.fill();
          }
        }
      }
    }
  });
}

function createTimber(baseHex: string, darkHex: string) {
  return makeTexPair(256, (ctx, bctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    const planks = 6;
    const ph = s / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      ctx.fillStyle = i % 2 === 0 ? baseHex : darkHex;
      ctx.fillRect(0, y, s, ph - 2);
      for (let g = 0; g < 8; g++) {
        ctx.strokeStyle = 'rgba(20, 12, 5, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        const gy = y + 3 + ((g * 5 + i * 7) % (ph - 6));
        ctx.moveTo(0, gy);
        ctx.lineTo(s, gy + (g % 2 === 0 ? 1 : -1));
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(15, 8, 3, 0.65)';
      ctx.fillRect(0, y + ph - 2, s, 2);
      bctx.fillStyle = '#282828';
      bctx.fillRect(0, y + ph - 2, s, 3);
    }
  });
}

let cachedMats: SavageMaterialSet | null = null;

export function getSavageMaterials(): SavageMaterialSet {
  if (cachedMats) return cachedMats;

  const stone = createWeatheredStone('#a99b80', 'rgba(62, 52, 36, 0.58)');
  const stoneDark = createWeatheredStone('#857862', 'rgba(42, 35, 24, 0.65)');
  const thatch = createThatch('#877750', 'rgba(84, 70, 42, 0.55)');
  const thatchDark = createThatch('#695c3c', 'rgba(54, 44, 24, 0.62)');
  const iron = createCorrugatedIron();
  const timber = createTimber('#654a2e', '#523b24');
  const darkTimber = createTimber('#45301c', '#362414');

  cachedMats = {
    sandstone: new THREE.MeshStandardMaterial({
      map: stone.map,
      bumpMap: stone.bumpMap,
      bumpScale: 0.08,
      roughness: 0.9,
      metalness: 0.04,
    }),
    sandstoneDark: new THREE.MeshStandardMaterial({
      map: stoneDark.map,
      bumpMap: stoneDark.bumpMap,
      bumpScale: 0.1,
      roughness: 0.92,
      metalness: 0.05,
    }),
    thatch: new THREE.MeshStandardMaterial({
      map: thatch.map,
      bumpMap: thatch.bumpMap,
      bumpScale: 0.14,
      roughness: 0.95,
      metalness: 0.02,
    }),
    thatchDark: new THREE.MeshStandardMaterial({
      map: thatchDark.map,
      bumpMap: thatchDark.bumpMap,
      bumpScale: 0.14,
      roughness: 0.96,
      metalness: 0.02,
    }),
    corrugatedIron: new THREE.MeshStandardMaterial({
      map: iron.map,
      bumpMap: iron.bumpMap,
      bumpScale: 0.1,
      roughness: 0.62,
      metalness: 0.58,
    }),
    darkIron: new THREE.MeshStandardMaterial({ color: 0x35373a, roughness: 0.55, metalness: 0.68 }),
    legionBlue: new THREE.MeshStandardMaterial({ color: 0x2a4a7f, roughness: 0.78, metalness: 0.08 }),
    canvas: new THREE.MeshStandardMaterial({ color: 0xb29f7e, roughness: 0.94, metalness: 0.02 }),
    timber: new THREE.MeshStandardMaterial({
      map: timber.map,
      bumpMap: timber.bumpMap,
      bumpScale: 0.08,
      roughness: 0.9,
      metalness: 0.04,
    }),
    darkTimber: new THREE.MeshStandardMaterial({
      map: darkTimber.map,
      bumpMap: darkTimber.bumpMap,
      bumpScale: 0.08,
      roughness: 0.92,
      metalness: 0.04,
    }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x9b713c, roughness: 0.52, metalness: 0.62 }),
    darkRock: new THREE.MeshStandardMaterial({ color: 0x3a3733, roughness: 0.96, metalness: 0.04, flatShading: true }),
    mossyStone: new THREE.MeshStandardMaterial({ color: 0x625f52, roughness: 0.95, metalness: 0.03, flatShading: true }),
    leather: new THREE.MeshStandardMaterial({ color: 0x593720, roughness: 0.86, metalness: 0.04 }),
    tunic: new THREE.MeshStandardMaterial({ color: 0x734d2c, roughness: 0.88, metalness: 0.03 }),
    cloak: new THREE.MeshStandardMaterial({ color: 0x3d352a, roughness: 0.92, metalness: 0.02 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xc9966e, roughness: 0.76, metalness: 0.02 }),
    redstone: new THREE.MeshStandardMaterial({
      color: 0xe6202e,
      emissive: 0xc81422,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.12,
      flatShading: true,
    }),
    redstoneGlowCave: new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0x991b1b,
      emissiveIntensity: 0.85,
      roughness: 0.9,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xdfa928,
      emissive: 0x9a6b08,
      emissiveIntensity: 0.28,
      roughness: 0.34,
      metalness: 0.84,
      flatShading: true,
    }),
    forgeGlow: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xd94e0c,
      emissiveIntensity: 1.3,
      roughness: 0.35,
    }),
    beastFur: new THREE.MeshStandardMaterial({ color: 0x3e3228, roughness: 0.9, flatShading: true }),
    predatorFur: new THREE.MeshStandardMaterial({ color: 0x2b211c, roughness: 0.88, flatShading: true }),
    amberBlade: new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      emissive: 0xb45309,
      emissiveIntensity: 0.75,
      roughness: 0.28,
      metalness: 0.58,
    }),
    yellowEye: new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xeab308,
      emissiveIntensity: 1.6,
    }),
  };

  for (const mat of Object.values(cachedMats)) {
    mat.userData.shared = true;
  }

  return cachedMats;
}
