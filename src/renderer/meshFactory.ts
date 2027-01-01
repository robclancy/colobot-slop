/**
 * Gritty, weathered 3D Savage: The Battle for Newerth (2003) / Savage XR mesh factory.
 * Built directly from official reference screenshots (savage2003_04/05, g35, g30, g08, g02, human_rts):
 * - NO bright yellow Roblox primitives or blocky box-torso minifigs
 * - Battered weathered-stone walls, shaggy layered straw-thatch domes, patched corrugated iron roofs, canvas awnings
 * - Organic displaced rocky Redstone & Gold Mines (cavern-style Redstone Mine matching savage2003_04.jpg)
 * - Sculpted CapsuleGeometry frontier humanoids & bipedal dark-furred Beasts with curved amber blades
 * - Heavy twin-beam wooden Wheeled Ballista matching g30.jpg
 */

import * as THREE from 'three';
import type { EntityState, ResourceType } from '../types/game';
import { getSavageMaterials, type SavageMaterialSet } from './textures';

function seededRng(seed: number): () => number {
  let s = (Math.floor(seed * 99991) ^ 0x5f3759df) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Perturbs vertices organically so rocks, mines, and thatch never look like clean Lego/Roblox primitives.
 */
function displaceGeo(geo: THREE.BufferGeometry, amount: number, seed = 1): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n =
      Math.sin(vx * 5.1 + seed * 3.7) * Math.cos(vy * 4.7 - seed * 2.1) * Math.sin(vz * 5.3 + seed);
    const scale = 1 + n * amount;
    pos.setXYZ(i, vx * scale, vy * (1 + n * amount * 0.65), vz * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

function addSubtleGroundRing(parent: THREE.Group, radius: number, color: number, opacity = 0.42): void {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.9, radius * 1.0, 28),
    new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  parent.add(ring);
}

/**
 * Shaggy layered straw-thatch dome roof matching Stronghold / Arsenal / Garrison in g35.jpg & savage2003_05.jpg.
 */
function addThatchDome(
  parent: THREE.Group,
  m: SavageMaterialSet,
  radius: number,
  y: number,
  x = 0,
  z = 0,
  useDark = false
): void {
  const mat = useDark ? m.thatchDark : m.thatch;

  // Lower overhanging shaggy eave skirt
  const skirt = new THREE.Mesh(
    displaceGeo(new THREE.CylinderGeometry(radius * 0.88, radius * 1.16, radius * 0.34, 14, 2), 0.06, x + z + 3),
    mat
  );
  skirt.position.set(x, y + radius * 0.14, z);
  parent.add(skirt);

  // Upper rounded thatched cap
  const cap = new THREE.Mesh(
    displaceGeo(new THREE.SphereGeometry(radius * 0.94, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), 0.05, x * 2 + 5),
    mat
  );
  cap.position.set(x, y + radius * 0.22, z);
  parent.add(cap);

  // Curved dark-timber structural ribs over the dome
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.96, 0.055, 5, 10, Math.PI * 0.5), m.darkTimber);
    rib.position.set(x, y + radius * 0.22, z);
    rib.rotation.y = a;
    parent.add(rib);
  }

  // Iron smoke-vent ring at peak
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.18, radius * 0.25, 0.24, 8), m.darkIron);
  vent.position.set(x, y + radius * 1.12, z);
  parent.add(vent);
}

function addHeavySiegeWheel(
  parent: THREE.Group,
  m: SavageMaterialSet,
  x: number,
  y: number,
  z: number,
  radius = 0.48,
  width = 0.26
): void {
  const w = new THREE.Group();
  w.position.set(x, y, z);

  // Thick timber drum wheel with iron tread (matches g30.jpg!)
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 12), m.darkTimber);
  wheel.rotation.x = Math.PI / 2;
  w.add(wheel);

  const tread = new THREE.Mesh(new THREE.TorusGeometry(radius, width * 0.22, 6, 14), m.darkIron);
  w.add(tread);

  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, width + 0.14, 8), m.darkIron);
  axle.rotation.x = Math.PI / 2;
  w.add(axle);

  parent.add(w);
}

// ============================================================================
// HUMAN LEGION STRUCTURES (Weathered Stone, Shaggy Thatch, Patched Iron)
// ============================================================================

function buildStronghold(m: SavageMaterialSet): THREE.Group {
  // Matches savage2003_05.jpg & g35.jpg: heavy battered beige concrete/stone fortress walls,
  // recessed dark arched bays, pitched canvas awnings, patched curved iron vault, and shaggy straw-thatch domes!
  const g = new THREE.Group();

  // Heavy foundation terrace
  const base = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.42, 6.5), m.sandstoneDark);
  base.position.y = 0.21;
  g.add(base);

  // Battered perimeter fortress walls (tapered slightly inward like savage2003_05.jpg)
  const wallSpecs: [number, number, number, number][] = [
    [-2.95, 0, 0.72, 6.1],
    [2.95, -2.0, 0.72, 2.2],
    [2.95, 2.0, 0.72, 2.2],
    [0, -2.95, 6.1, 0.72],
    [0, 2.95, 6.1, 0.72],
  ];
  for (const [wx, wz, ww, wd] of wallSpecs) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 1.75, wd), m.sandstone);
    wall.position.set(wx, 1.25, wz);
    g.add(wall);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.1, 0.16, wd + 0.1), m.sandstoneDark);
    cap.position.set(wx, 2.18, wz);
    g.add(cap);
  }

  // Front fortress gatehouse + canvas awning + weathered Legion banner (+X)
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 2.25), m.sandstone);
  lintel.position.set(2.95, 2.15, 0);
  g.add(lintel);

  const gateShadow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.45, 1.65), m.darkRock);
  gateShadow.position.set(2.8, 1.15, 0);
  g.add(gateShadow);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 2.1), m.canvas);
  awning.position.set(3.45, 2.0, 0);
  awning.rotation.z = -0.32;
  g.add(awning);

  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.55), m.legionBlue);
  banner.position.set(3.4, 1.55, 1.45);
  g.add(banner);
  const banner2 = banner.clone();
  banner2.position.z = -1.45;
  g.add(banner2);

  // Patched curved corrugated-iron vaulted hall behind the front wall (seen in g35.jpg foreground!)
  const vault = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.25, 3.6, 10, 1, false, 0, Math.PI),
    m.corrugatedIron
  );
  vault.rotation.z = Math.PI / 2;
  vault.rotation.y = Math.PI / 2;
  vault.position.set(0.95, 1.75, 0);
  g.add(vault);

  // Massive central weathered-stone rotunda + shaggy straw-thatch dome
  const rotunda = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.22, 2.55, 12), m.sandstone);
  rotunda.position.set(-0.55, 1.68, 0);
  g.add(rotunda);

  addThatchDome(g, m, 2.1, 2.85, -0.55, 0, false);

  // Two smaller corner domed bastions (matches savage2003_05.jpg & g02.jpg)
  for (const [tx, tz] of [
    [2.1, -2.1],
    [-2.15, 2.15],
  ] as [number, number][]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.04, 2.2, 10), m.sandstone);
    t.position.set(tx, 1.48, tz);
    g.add(t);
    addThatchDome(g, m, 0.96, 2.5, tx, tz, true);
  }

  // Subtle iron commander mast at peak (animated via hubBeacon)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.1, 6), m.darkIron);
  mast.position.set(-0.55, 5.5, 0);
  mast.name = 'hubBeacon';
  g.add(mast);

  return g;
}

function buildArsenal(m: SavageMaterialSet): THREE.Group {
  // Circular weathered-stone & dark-timber ribbed pavilion with shaggy thatch dome + side annex (g02.jpg)
  const g = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 0.32, 12), m.sandstoneDark);
  plinth.position.y = 0.16;
  g.add(plinth);

  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 2.0, 1.9, 12), m.sandstone);
  drum.position.set(-0.22, 1.26, 0);
  g.add(drum);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.92, 0.2), m.darkTimber);
    post.position.set(-0.22 + Math.cos(a) * 1.9, 1.26, Math.sin(a) * 1.9);
    post.rotation.y = -a;
    g.add(post);
  }

  addThatchDome(g, m, 1.95, 2.15, -0.22, 0, true);

  // Side forge annex with corrugated-iron chimney & glowing furnace (furnaceCore)
  const annex = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.05, 1.38, 10), m.sandstone);
  annex.position.set(1.7, 0.98, 0.65);
  g.add(annex);
  addThatchDome(g, m, 0.98, 1.62, 1.7, 0.65, false);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.6, 7), m.corrugatedIron);
  chimney.position.set(1.45, 2.1, -0.85);
  g.add(chimney);

  const hearthFrame = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.15, 1.2), m.sandstoneDark);
  hearthFrame.position.set(1.62, 0.85, -0.35);
  g.add(hearthFrame);

  const furnaceCore = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.78), m.forgeGlow.clone());
  furnaceCore.position.set(1.86, 0.75, -0.35);
  furnaceCore.name = 'furnaceCore';
  g.add(furnaceCore);

  return g;
}

function buildGarrison(m: SavageMaterialSet): THREE.Group {
  // Compact weathered-stone Garrison rotunda with thatch dome, palisade timber fence, bronze flywheel (human_rts.jpg)
  const g = new THREE.Group();

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.38, 0.28, 12), m.sandstoneDark);
  pad.position.y = 0.14;
  g.add(pad);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.66, 1.68, 12), m.sandstone);
  body.position.set(-0.25, 1.1, 0);
  g.add(body);

  const trim = new THREE.Mesh(new THREE.CylinderGeometry(1.54, 1.54, 0.22, 12), m.legionBlue);
  trim.position.set(-0.25, 1.82, 0);
  g.add(trim);

  addThatchDome(g, m, 1.58, 1.9, -0.25, 0, false);

  const sideTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 2.1, 10), m.sandstone);
  sideTurret.position.set(1.22, 1.32, 0.65);
  g.add(sideTurret);
  addThatchDome(g, m, 0.8, 2.32, 1.22, 0.65, true);

  // Wooden palisade stakes
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * 0.42 + (i / 10) * Math.PI * 1.15;
    const h = 1.05 + (i % 3) * 0.12;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, h, 6), m.darkTimber);
    post.position.set(Math.cos(a) * 2.18, h / 2 + 0.15, Math.sin(a) * 2.18);
    g.add(post);
  }

  // Spinning bronze power flywheel (animated via energyRing1)
  const wheel = new THREE.Group();
  wheel.name = 'energyRing1';
  wheel.position.set(1.22, 1.15, -0.95);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 6, 12), m.bronze);
  wheel.add(rim);
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.07, 0.07), m.darkTimber);
    sp.rotation.z = (i * Math.PI) / 4;
    wheel.add(sp);
  }
  g.add(wheel);

  const powerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.55, 8), m.bronze);
  powerCore.position.set(-0.25, 3.72, 0);
  powerCore.name = 'powerCore';
  g.add(powerCore);

  return g;
}

function buildSiegeWorkshop(m: SavageMaterialSet): THREE.Group {
  // Open fenced timber-and-stone yard + tall tapered stone crane tower (human_rts.jpg)
  const g = new THREE.Group();

  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.24, 4.5), m.sandstoneDark);
  slab.position.y = 0.12;
  g.add(slab);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 2.3), m.timber.clone());
  deck.position.set(0.65, 0.28, 0.25);
  deck.name = 'assemblyFloor';
  g.add(deck);

  for (const [fx, fz, fw, fd] of [
    [-2.3, 0, 0.24, 4.3],
    [0, -2.1, 4.6, 0.24],
    [0, 2.1, 4.6, 0.24],
  ] as [number, number, number, number][]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.85, fd), m.sandstone);
    wall.position.set(fx, 0.62, fz);
    g.add(wall);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.06, 0.14, fd + 0.06), m.darkTimber);
    rail.position.set(fx, 1.1, fz);
    g.add(rail);
  }

  // Tall tapered weathered-stone tower with corrugated-iron bands
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 1.18, 4.35, 8), m.sandstone);
  tower.position.set(-1.15, 2.35, -0.85);
  g.add(tower);

  for (const ry of [1.7, 3.0, 4.1]) {
    const r = 1.06 - ry * 0.085;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.22, 8), m.corrugatedIron);
    band.position.set(-1.15, ry, -0.85);
    g.add(band);
  }

  addThatchDome(g, m, 0.78, 4.45, -1.15, -0.85, true);

  const boom = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.22, 0.24), m.darkTimber);
  boom.position.set(0.25, 3.85, -0.25);
  boom.rotation.z = 0.22;
  g.add(boom);

  return g;
}

function buildGuardTower(m: SavageMaterialSet): THREE.Group {
  // Tall slender tapered weathered-stone pillar with iron bands & protruding spikes (g35.jpg!)
  const g = new THREE.Group();

  addSubtleGroundRing(g, 3.6, 0x3b82f6, 0.22);

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.52, 2.2), m.sandstoneDark);
  base.position.y = 0.26;
  g.add(base);

  // Corner buttress fins at bottom (seen clearly in g35.jpg!)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.4, 0.65), m.sandstoneDark);
    fin.position.set(Math.cos(a) * 1.02, 1.5, Math.sin(a) * 1.02);
    fin.rotation.y = -a;
    g.add(fin);
  }

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.06, 4.5, 8), m.sandstone);
  shaft.position.y = 2.75;
  g.add(shaft);

  for (const by of [1.9, 3.2, 4.35]) {
    const r = 1.02 - (by / 4.6) * 0.26;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.2, 8), m.darkIron);
    band.position.y = by;
    g.add(band);

    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2 + Math.PI / 4;
      const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.52, 5), m.sandstoneDark);
      spike.position.set(Math.cos(a) * (r + 0.2), by, Math.sin(a) * (r + 0.2));
      spike.rotation.z = -Math.PI / 2;
      spike.rotation.y = -a;
      g.add(spike);
    }
  }

  // Rotating top gallery turret (animated via turret)
  const turret = new THREE.Group();
  turret.name = 'turret';
  turret.position.y = 5.05;

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.76, 0.72, 8), m.sandstone);
  turret.add(crown);

  const roofCap = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.65, 8), m.corrugatedIron);
  roofCap.position.y = 0.68;
  turret.add(roofCap);

  const barrel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.22), m.darkIron);
  barrel.position.set(0.75, 0.1, 0);
  turret.add(barrel);

  const bow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.45), m.darkTimber);
  bow.position.set(1.15, 0.1, 0);
  turret.add(bow);

  g.add(turret);
  return g;
}

// ============================================================================
// SCULPTED ORGANIC HUMAN UNITS & HEAVY BALLISTA (NO ROBLOX BOX-TORSO MINIFIGS!)
// ============================================================================

function buildLegionHumanoid(
  m: SavageMaterialSet,
  variant: 'worker' | 'engineer' | 'nomad',
  ringColor: number
): THREE.Group {
  const g = new THREE.Group();
  const s = variant === 'engineer' ? 1.1 : 1.0;

  addSubtleGroundRing(g, 0.8 * s, ringColor, 0.45);

  // Sculpted organic legs (CapsuleGeometry — NOT square blocks)
  for (const lz of [-0.16 * s, 0.16 * s]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.095 * s, 0.48 * s, 4, 8), m.leather);
    leg.position.set(0, 0.36 * s, lz);
    g.add(leg);
  }

  // Tapered athletic torso & leather tunic skirt (matches savage_01.jpg!)
  const tunicSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.29 * s, 0.42 * s, 9), m.tunic);
  tunicSkirt.position.set(0, 0.78 * s, 0);
  g.add(tunicSkirt);

  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * s, 0.21 * s, 0.56 * s, 9),
    variant === 'nomad' ? m.leather : m.tunic
  );
  chest.scale.set(0.82, 1, 1.12);
  chest.position.set(0.02 * s, 1.18 * s, 0);
  g.add(chest);

  // Weathered bronze/iron pauldron on left shoulder
  const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.16 * s, 8, 6), m.corrugatedIron);
  pauldron.scale.set(1.0, 0.72, 1.05);
  pauldron.position.set(0, 1.42 * s, -0.32 * s);
  g.add(pauldron);

  // Draped frontier cloak for Nomad
  if (variant === 'nomad') {
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.36 * s, 0.95 * s, 8, 1, true, Math.PI * 0.55, Math.PI * 0.9), m.cloak);
    cloak.position.set(-0.12 * s, 1.02 * s, 0);
    g.add(cloak);
  }

  // Sculpted head + hair/leather cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19 * s, 10, 8), m.skin);
  head.scale.set(0.95, 1.1, 0.92);
  head.position.set(0.04 * s, 1.66 * s, 0);
  g.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.205 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58),
    variant === 'engineer' ? m.corrugatedIron : m.darkTimber
  );
  hair.position.set(0.02 * s, 1.69 * s, 0);
  g.add(hair);

  // Subtle leather pack (no neon glowing Roblox battery!)
  const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.14 * s, 0.24 * s, 4, 7), m.leather);
  pack.position.set(-0.24 * s, 1.16 * s, 0);
  g.add(pack);

  // Arms + hatchet / bow + cargoMount
  const cargoArm = new THREE.Group();
  cargoArm.name = 'cargoArm';
  cargoArm.position.set(0.16 * s, 1.24 * s, 0);

  for (const az of [-0.3 * s, 0.3 * s]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075 * s, 0.36 * s, 4, 7), m.skin);
    arm.rotation.z = Math.PI / 2 - 0.25;
    arm.position.set(0.18 * s, -0.08 * s, az);
    cargoArm.add(arm);
  }

  if (variant === 'nomad') {
    // Curved hunting bow
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.42 * s, 0.032 * s, 5, 12, Math.PI), m.darkTimber);
    bowArc.position.set(0.5 * s, 0.0, 0.24 * s);
    bowArc.rotation.z = -Math.PI / 2;
    cargoArm.add(bowArc);
  } else {
    // Frontier mining hatchet / engineer hammer
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.034 * s, 0.78 * s, 6), m.timber);
    handle.position.set(0.44 * s, 0.04 * s, 0.28 * s);
    handle.rotation.z = -0.35;
    cargoArm.add(handle);

    const blade = new THREE.Mesh(
      variant === 'engineer'
        ? new THREE.BoxGeometry(0.28 * s, 0.18 * s, 0.18 * s)
        : new THREE.BoxGeometry(0.32 * s, 0.18 * s, 0.06 * s),
      m.corrugatedIron
    );
    blade.position.set(0.58 * s, 0.38 * s, 0.28 * s);
    blade.rotation.z = -0.35;
    cargoArm.add(blade);
  }

  const cargoMount = new THREE.Group();
  cargoMount.name = 'cargoMount';
  cargoMount.position.set(0.62 * s, 0.0, 0);
  cargoArm.add(cargoMount);
  g.add(cargoArm);

  return g;
}

function buildWheeledBallista(m: SavageMaterialSet): THREE.Group {
  // Matches g30.jpg: long heavy twin-beam weathered timber frame, wide iron-bound siege wheels, double-bow prods!
  const g = new THREE.Group();
  addSubtleGroundRing(g, 1.35, 0x3b82f6, 0.42);

  // Twin longitudinal heavy timber chassis rails
  for (const rz of [-0.46, 0.46]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.22, 0.2), m.darkTimber);
    beam.position.set(0, 0.56, rz);
    g.add(beam);
  }
  const crossDeck = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 1.0), m.timber);
  crossDeck.position.set(-0.1, 0.54, 0);
  g.add(crossDeck);

  // Heavy wide timber siege wheels (g30.jpg)
  addHeavySiegeWheel(g, m, 0.55, 0.48, 0.72, 0.48, 0.28);
  addHeavySiegeWheel(g, m, 0.55, 0.48, -0.72, 0.48, 0.28);
  addHeavySiegeWheel(g, m, -0.78, 0.36, 0.64, 0.36, 0.2);
  addHeavySiegeWheel(g, m, -0.78, 0.36, -0.64, 0.36, 0.2);

  // Rotating Ballista upper stock & double-curved bow arms (animated via turret)
  const turret = new THREE.Group();
  turret.name = 'turret';
  turret.position.set(0.1, 0.78, 0);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 0.32), m.timber);
  stock.position.set(0.25, 0.18, 0);
  turret.add(stock);

  // Curved steel-reinforced timber bow arms + taut bowstring
  const prodL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.45), m.darkTimber);
  prodL.position.set(1.05, 0.22, -0.74);
  prodL.rotation.y = 0.32;
  turret.add(prodL);

  const prodR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.45), m.darkTimber);
  prodR.position.set(1.05, 0.22, 0.74);
  prodR.rotation.y = -0.32;
  turret.add(prodR);

  // Iron-tipped siege bolt
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.25, 6), m.darkTimber);
  bolt.rotation.z = Math.PI / 2;
  bolt.position.set(0.55, 0.34, 0);
  turret.add(bolt);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 5), m.corrugatedIron);
  tip.rotation.z = -Math.PI / 2;
  tip.position.set(1.75, 0.34, 0);
  turret.add(tip);

  g.add(turret);
  return g;
}

// ============================================================================
// BEAST HORDE (Organic Sculpted Bipedal Stalkers & Predators)
// ============================================================================

function buildBeast(m: SavageMaterialSet, isPredator: boolean): THREE.Group {
  const g = new THREE.Group();
  const s = isPredator ? 1.38 : 1.0;
  const fur = isPredator ? m.predatorFur : m.beastFur;

  addSubtleGroundRing(g, 0.9 * s, 0xdc2626, 0.48);

  for (const lz of [-0.22 * s, 0.22 * s]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12 * s, 0.52 * s, 4, 7), fur);
    leg.position.set(-0.06 * s, 0.38 * s, lz);
    leg.rotation.z = 0.2;
    g.add(leg);
  }

  const torso = new THREE.Mesh(displaceGeo(new THREE.SphereGeometry(0.46 * s, 9, 7), 0.12, 9), fur);
  torso.scale.set(1.05, 1.28, 1.12);
  torso.position.set(0.12 * s, 1.16 * s, 0);
  torso.rotation.z = -0.26;
  g.add(torso);

  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.36 * s, 0.36 * s, 8), m.canvas);
  cloth.position.set(0, 0.76 * s, 0);
  g.add(cloth);

  const head = new THREE.Mesh(displaceGeo(new THREE.SphereGeometry(0.25 * s, 8, 6), 0.14, 15), fur);
  head.position.set(0.48 * s, 1.52 * s, 0);
  g.add(head);

  for (const ez of [-0.11 * s, 0.11 * s]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05 * s, 6, 6), m.yellowEye);
    eye.position.set(0.68 * s, 1.56 * s, ez);
    g.add(eye);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065 * s, 0.36 * s, 5), m.canvas);
    horn.position.set(0.38 * s, 1.8 * s, ez * 1.4);
    horn.rotation.z = 0.4;
    g.add(horn);
  }

  for (const az of [-0.48 * s, 0.48 * s]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1 * s, 0.44 * s, 4, 7), fur);
    arm.rotation.z = Math.PI / 2 - 0.15;
    arm.position.set(0.34 * s, 1.2 * s, az);
    g.add(arm);

    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.38 * s, 0.05 * s, 5, 10, Math.PI * 0.8), m.amberBlade);
    blade.position.set(0.7 * s, 1.3 * s, az);
    blade.rotation.z = -0.6;
    g.add(blade);
  }

  return g;
}

// ============================================================================
// AUTHENTIC SAVAGE MINES & ORGANIC ROCKS (savage2003_04.jpg & g02.jpg)
// ============================================================================

function buildRedstoneMine(m: SavageMaterialSet): THREE.Group {
  // Matches savage2003_04.jpg: jagged weathered rocky cavern mound with glowing deep-red interior & crimson crystal clusters!
  const g = new THREE.Group();

  const mound = new THREE.Mesh(displaceGeo(new THREE.DodecahedronGeometry(1.25, 1), 0.22, 11), m.sandstoneDark);
  mound.scale.set(1.28, 0.62, 1.15);
  mound.position.y = 0.42;
  g.add(mound);

  // Dark glowing cavern mouth carved into the side (+X)
  const cave = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.95, 5), m.redstoneGlowCave);
  cave.rotation.z = -Math.PI / 2;
  cave.position.set(0.75, 0.36, 0);
  g.add(cave);

  const shards: [number, number, number, number, number, number][] = [
    [0.1, 0.95, 0.05, 0.34, 1.15, 0.1],
    [0.62, 0.72, 0.42, 0.26, 0.92, -0.45],
    [-0.58, 0.65, 0.32, 0.25, 0.88, 0.38],
    [0.24, 0.62, -0.58, 0.24, 0.84, -0.28],
    [-0.4, 0.56, -0.46, 0.22, 0.78, 0.32],
  ];
  shards.forEach(([x, y, z, r, h, rz], idx) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), m.redstone.clone());
    if (idx === 0) c.name = 'crystalCore';
    c.position.set(x, y, z);
    c.rotation.z = rz;
    g.add(c);
  });

  return g;
}

function buildGoldMine(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();

  const rock = new THREE.Mesh(displaceGeo(new THREE.DodecahedronGeometry(1.1, 1), 0.24, 23), m.darkRock);
  rock.scale.set(1.25, 0.64, 1.15);
  rock.position.y = 0.42;
  g.add(rock);

  const veins: [number, number, number, number][] = [
    [0.45, 0.66, 0.28, 0.38],
    [-0.46, 0.6, 0.24, 0.34],
    [0.08, 0.84, -0.18, 0.34],
    [-0.2, 0.5, -0.48, 0.3],
    [0.5, 0.44, -0.34, 0.28],
  ];
  for (const [x, y, z, s] of veins) {
    const chunk = new THREE.Mesh(displaceGeo(new THREE.DodecahedronGeometry(s, 0), 0.18, x * 10), m.gold);
    chunk.position.set(x, y, z);
    g.add(chunk);
  }
  return g;
}

function buildSteelBar(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.52, 0.86), m.timber);
  crate.position.y = 0.26;
  g.add(crate);

  const band = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.92), m.corrugatedIron);
  band.position.y = 0.38;
  g.add(band);
  return g;
}

function buildRedstoneCore(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.82, 8), m.bronze);
  can.position.y = 0.41;
  g.add(can);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.28, 8), m.redstone.clone());
  band.position.y = 0.44;
  g.add(band);
  return g;
}

function buildHighlandRock(entity: EntityState, m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const seed = entity.seed ?? entity.x * 13 + entity.y * 7;
  const rng = seededRng(seed);
  const r = entity.scale ?? Math.max(1.0, entity.radius * 0.9);

  // Displaced organic cliff boulder (NOT a low-poly soccer ball!)
  const boulder = new THREE.Mesh(displaceGeo(new THREE.DodecahedronGeometry(r, 1), 0.28, seed), m.mossyStone);
  boulder.scale.set(1.05 + rng() * 0.4, 0.58 + rng() * 0.38, 0.95 + rng() * 0.4);
  boulder.position.y = r * boulder.scale.y * 0.46;
  boulder.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
  g.add(boulder);
  return g;
}

function buildRuinedHollow(entity: EntityState, m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const r = entity.scale ?? Math.max(1.8, entity.radius);

  const rim = new THREE.Mesh(
    displaceGeo(new THREE.TorusGeometry(r * 0.78, r * 0.16, 6, 16), 0.16, r),
    m.sandstoneDark
  );
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1, 0.45);
  rim.position.y = 0.06;
  g.add(rim);
  return g;
}

// ============================================================================
// PUBLIC FACTORIES & SAFE DISPOSAL
// ============================================================================

export function createCargoMesh(resourceType: ResourceType): THREE.Object3D {
  const m = getSavageMaterials();
  let mesh: THREE.Group;
  switch (resourceType) {
    case 'TitaniumOre':
      mesh = buildGoldMine(m);
      break;
    case 'TitaniumCube':
      mesh = buildSteelBar(m);
      break;
    case 'EnergyCrystal':
      mesh = buildRedstoneMine(m);
      break;
    case 'PowerCell':
      mesh = buildRedstoneCore(m);
      break;
  }
  mesh.scale.setScalar(0.42);
  mesh.position.y = -0.1;
  return mesh;
}

export function createEntityMesh(entity: EntityState): THREE.Group {
  const m = getSavageMaterials();
  let group: THREE.Group;

  switch (entity.type) {
    case 'BaseHub':
      group = buildStronghold(m);
      break;
    case 'Converter':
      group = buildArsenal(m);
      break;
    case 'PowerStation':
      group = buildGarrison(m);
      break;
    case 'BotFactory':
      group = buildSiegeWorkshop(m);
      break;
    case 'DefenseTower':
      group = buildGuardTower(m);
      break;

    case 'WheeledGrabber':
      group = buildLegionHumanoid(m, 'worker', 0x22c55e);
      break;
    case 'Builder':
      group = buildLegionHumanoid(m, 'engineer', 0xd97706);
      break;
    case 'WingedGrabber':
      group = buildLegionHumanoid(m, 'nomad', 0x38bdf8);
      break;
    case 'ScoutDrone':
      group = buildLegionHumanoid(m, 'nomad', 0x06b6d4);
      break;
    case 'Shooter':
      group = buildWheeledBallista(m);
      break;

    case 'TitaniumOre':
      group = buildGoldMine(m);
      break;
    case 'TitaniumCube':
      group = buildSteelBar(m);
      break;
    case 'EnergyCrystal':
      group = buildRedstoneMine(m);
      break;
    case 'PowerCell':
      group = buildRedstoneCore(m);
      break;

    case 'AlienAnt':
      group = buildBeast(m, false);
      break;
    case 'AlienWasp':
      group = buildBeast(m, true);
      break;

    case 'Rock':
      group = buildHighlandRock(entity, m);
      break;
    case 'Crater':
      group = buildRuinedHollow(entity, m);
      break;
  }

  group.name = `Entity_${entity.id}`;
  const isFlatObstacle = entity.type === 'Crater';

  group.traverse((obj) => {
    obj.userData.entityId = entity.id;
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = !isFlatObstacle;
      obj.receiveShadow = true;
    }
  });

  return group;
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        for (const mat of obj.material) {
          if (!mat.userData?.shared) {
            mat.dispose();
          }
        }
      } else if (!obj.material.userData?.shared) {
        obj.material.dispose();
      }
    }
  });
}
