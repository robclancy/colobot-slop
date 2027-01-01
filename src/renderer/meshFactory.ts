/**
 * True 3D Savage: The Battle for Newerth / Savage XR mesh factory.
 * Modeled directly from official Savage XR RTS screenshots:
 * - Stronghold: Square cream-sandstone fortress courtyard + massive central ribbed-dome rotunda + 2 corner dome turrets
 * - Arsenal: Circular cream-and-timber domed pavilion + smaller side dome
 * - Garrison: Compact circular sandstone outpost + bright yellow-gold scalloped dome + blue trim + palisade fence
 * - Siege Workshop: Open fenced sandy yard + tall tapered cream stone/timber gantry tower
 * - Guard Tower: Tall tapered cream-sandstone pillar with iron bands, corner spikes, top turret & blue range ring
 * - Redstone Mine: Low dark-rock boulder mound studded with chunky glowing crimson crystals
 * - Gold Mine: Weathered dark-rock outcrop studded with gleaming yellow-gold ore blocks
 * - Legion Ground Units: Frontier leather-clad Workers, Nomads, Engineers & Wheeled Ballista
 * - Beast Horde: Bipedal muscular dark-furred Stalkers & Predators with glowing amber curved blades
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

function addGroundRing(parent: THREE.Group, radius: number, color: number, opacity = 0.65): void {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.86, radius * 1.0, 28),
    new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  parent.add(ring);
}

function addRibbedDome(
  parent: THREE.Group,
  m: SavageMaterialSet,
  radius: number,
  y: number,
  x = 0,
  z = 0,
  domeMat?: THREE.MeshStandardMaterial
): void {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54),
    domeMat ?? m.domeGold
  );
  dome.position.set(x, y, z);
  parent.add(dome);

  // Scalloped eaves ring
  const eave = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.06, radius * 1.12, 0.16, 12), m.darkTimber);
  eave.position.set(x, y + 0.04, z);
  parent.add(eave);

  // Finial cap on top
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.16, radius * 0.24, 0.35, 8), m.bronze);
  finial.position.set(x, y + radius * 0.96, z);
  parent.add(finial);
}

function addSpokedWheel(
  parent: THREE.Group,
  m: SavageMaterialSet,
  x: number,
  y: number,
  z: number,
  radius = 0.42,
  width = 0.16
): void {
  const w = new THREE.Group();
  w.position.set(x, y, z);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, width * 0.4, 7, 14), m.darkIron);
  w.add(rim);

  const wood = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.82, width * 0.32, 6, 12), m.timber);
  w.add(wood);

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.72, 0.06, 0.06), m.darkTimber);
    spoke.rotation.z = (i * Math.PI) / 4;
    w.add(spoke);
  }

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, width * 1.4, 8), m.bronze);
  hub.rotation.x = Math.PI / 2;
  w.add(hub);
  parent.add(w);
}

// ============================================================================
// HUMAN LEGION STRUCTURES (Authentic Savage: Newerth Cream Sandstone + Gold Domes)
// ============================================================================

function buildStronghold(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();

  // Square sandstone courtyard plinth & perimeter fortress walls (matches savage_02.jpg)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.38, 6.2), m.sandstoneDark);
  floor.position.y = 0.19;
  g.add(floor);

  const wallHeight = 1.55;
  for (const [wx, wz, ww, wd] of [
    [-2.85, 0, 0.55, 6.0],
    [2.85, -1.9, 0.55, 2.2],
    [2.85, 1.9, 0.55, 2.2],
    [0, -2.85, 6.0, 0.55],
    [0, 2.85, 6.0, 0.55],
  ] as [number, number, number, number][]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, wallHeight, wd), m.sandstone);
    wall.position.set(wx, 0.38 + wallHeight / 2, wz);
    g.add(wall);

    const coping = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.08, 0.16, wd + 0.08), m.darkTimber);
    coping.position.set(wx, 0.38 + wallHeight + 0.06, wz);
    g.add(coping);
  }

  // Front gatehouse arch (+X) with royal-blue Legion banner trim
  const gateLintel = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 2.1), m.sandstone);
  gateLintel.position.set(2.85, 1.85, 0);
  g.add(gateLintel);

  const gateBanner = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.24, 1.8), m.legionBlue);
  gateBanner.position.set(2.88, 2.12, 0);
  g.add(gateBanner);

  // Massive central circular cream-sandstone rotunda with ribbed olive-gold dome
  const rotunda = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.25, 2.35, 12), m.sandstone);
  rotunda.position.set(-0.2, 1.55, 0);
  g.add(rotunda);

  // Vertical dark-timber structural ribs around the central rotunda
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.22), m.darkTimber);
    rib.position.set(-0.2 + Math.cos(a) * 2.14, 1.55, Math.sin(a) * 2.14);
    rib.rotation.y = -a;
    g.add(rib);
  }

  addRibbedDome(g, m, 2.18, 2.7, -0.2, 0, m.domeOlive);

  // Two smaller domed turret rotundas on corners (matching savage_02.jpg!)
  for (const [tx, tz] of [
    [2.15, -2.15],
    [-2.15, 2.15],
  ] as [number, number][]) {
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 2.1, 10), m.sandstone);
    turret.position.set(tx, 1.42, tz);
    g.add(turret);
    addRibbedDome(g, m, 1.04, 2.45, tx, tz, m.domeGold);
  }

  // Commander beacon crystal at peak (animated via hubBeacon)
  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38, 0),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x2563eb,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  beacon.position.set(-0.2, 5.25, 0);
  beacon.name = 'hubBeacon';
  g.add(beacon);

  return g;
}

function buildArsenal(m: SavageMaterialSet): THREE.Group {
  // Matches the circular ribbed-timber domed Arsenal next to Stronghold in savage_02.jpg
  const g = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.28, 0.32, 12), m.sandstoneDark);
  plinth.position.y = 0.16;
  g.add(plinth);

  const mainDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.98, 1.85, 12), m.sandstone);
  mainDrum.position.set(-0.2, 1.24, 0);
  g.add(mainDrum);

  // Exterior timber framework ribs around the circular wall
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.18), m.darkTimber);
    post.position.set(-0.2 + Math.cos(a) * 1.92, 1.24, Math.sin(a) * 1.92);
    post.rotation.y = -a;
    g.add(post);
  }

  addRibbedDome(g, m, 1.96, 2.15, -0.2, 0, m.domeOlive);

  // Smaller attached domed forge annex (+X side, matching savage_02.jpg)
  const annex = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.35, 10), m.sandstone);
  annex.position.set(1.75, 0.96, 0.65);
  g.add(annex);
  addRibbedDome(g, m, 1.02, 1.62, 1.75, 0.65, m.domeGold);

  // Glowing smelting furnace mouth (animated via furnaceCore)
  const furnaceFrame = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.15, 1.25), m.sandstoneDark);
  furnaceFrame.position.set(1.65, 0.85, -0.35);
  g.add(furnaceFrame);

  const furnaceCore = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.85), m.forgeGlow.clone());
  furnaceCore.position.set(1.86, 0.75, -0.35);
  furnaceCore.name = 'furnaceCore';
  g.add(furnaceCore);

  return g;
}

function buildGarrison(m: SavageMaterialSet): THREE.Group {
  // Matches the iconic round cream-sandstone Garrison with bright yellow-gold dome & blue trim in human_rts.jpg!
  const g = new THREE.Group();

  // Sandstone foundation pad
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.35, 0.28, 12), m.sandstoneDark);
  pad.position.y = 0.14;
  g.add(pad);

  // Main round cream-sandstone Garrison rotunda
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.65, 1.65, 12), m.sandstone);
  body.position.set(-0.25, 1.1, 0);
  g.add(body);

  // Royal-blue Legion trim collar under the dome (signature detail in human_rts.jpg!)
  const blueBand = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.58, 0.26, 12), m.legionBlue);
  blueBand.position.set(-0.25, 1.82, 0);
  g.add(blueBand);

  // Bright yellow-gold scalloped dome
  addRibbedDome(g, m, 1.62, 1.92, -0.25, 0, m.domeGold);

  // Attached front turret tower with gold cap (human_rts.jpg)
  const sideTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 2.15, 10), m.sandstone);
  sideTurret.position.set(1.25, 1.35, 0.65);
  g.add(sideTurret);
  addRibbedDome(g, m, 0.85, 2.42, 1.25, 0.65, m.domeGold);

  // Wooden palisade fence arc around rear/side
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * 0.45 + (i / 9) * Math.PI * 1.1;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6), m.timber);
    post.position.set(Math.cos(a) * 2.15, 0.68, Math.sin(a) * 2.15);
    g.add(post);
  }

  // Spinning bronze power flywheel (animated via energyRing1) & glowing recharge crystal (powerCore)
  const wheel = new THREE.Group();
  wheel.name = 'energyRing1';
  wheel.position.set(1.25, 1.15, -0.95);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 6, 12), m.bronze);
  wheel.add(rim);
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.07), m.darkTimber);
    sp.rotation.z = (i * Math.PI) / 4;
    wheel.add(sp);
  }
  g.add(wheel);

  const powerCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 0),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  powerCore.position.set(-0.25, 3.85, 0);
  powerCore.name = 'powerCore';
  g.add(powerCore);

  return g;
}

function buildSiegeWorkshop(m: SavageMaterialSet): THREE.Group {
  // Matches the open fenced courtyard + tall tapered cream stone/timber tower in human_rts.jpg!
  const g = new THREE.Group();

  // Sandy courtyard slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.25, 4.4), m.sandstoneDark);
  slab.position.y = 0.125;
  g.add(slab);

  // Wooden assembly deck (animated via assemblyFloor)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 2.2), m.timber.clone());
  deck.position.set(0.65, 0.3, 0.25);
  deck.name = 'assemblyFloor';
  g.add(deck);

  // Low timber & cream-stone perimeter courtyard fence (open on +X for ballista rollout)
  for (const [fx, fz, fw, fd] of [
    [-2.25, 0, 0.22, 4.2],
    [0, -2.05, 4.5, 0.22],
    [0, 2.05, 4.5, 0.22],
  ] as [number, number, number, number][]) {
    const fence = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.85, fd), m.sandstone);
    fence.position.set(fx, 0.65, fz);
    g.add(fence);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.06, 0.14, fd + 0.06), m.darkTimber);
    rail.position.set(fx, 1.12, fz);
    g.add(rail);
  }

  // Tall tapered cream-sandstone gantry tower on one side (distinctive silhouette in human_rts.jpg!)
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.15, 4.2, 8), m.sandstone);
  tower.position.set(-1.15, 2.32, -0.85);
  g.add(tower);

  // Horizontal iron/timber collar rings on the tower
  for (const ry of [1.8, 3.1, 4.2]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.95 - ry * 0.06, 0.95 - ry * 0.06, 0.2, 8), m.darkTimber);
    band.position.set(-1.15, ry, -0.85);
    g.add(band);
  }

  addRibbedDome(g, m, 0.78, 4.45, -1.15, -0.85, m.domeGold);

  // Timber crane arm extending over the assembly yard
  const boom = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 0.24), m.darkTimber);
  boom.position.set(0.2, 3.85, -0.25);
  boom.rotation.z = 0.2;
  g.add(boom);

  return g;
}

function buildGuardTower(m: SavageMaterialSet): THREE.Group {
  // Matches the iconic tall tapered cream-sandstone Guard Towers with iron bands, corner spikes & blue range ring in human_rts.jpg & savage_02.jpg!
  const g = new THREE.Group();

  // Subtle translucent blue range ring on the ground (classic Savage commander view!)
  addGroundRing(g, 3.6, 0x3b82f6, 0.28);

  // Square sandstone pedestal base
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.55, 2.15), m.sandstoneDark);
  base.position.y = 0.275;
  g.add(base);

  // Tall tapered cream-sandstone octagonal pillar
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 1.08, 4.35, 8), m.sandstone);
  shaft.position.y = 2.72;
  g.add(shaft);

  // Horizontal dark-iron reinforcement bands + protruding corner spikes (signature Savage tower look!)
  for (const by of [1.75, 3.05, 4.25]) {
    const r = 1.05 - (by / 4.5) * 0.26;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.18, 8), m.darkIron);
    band.position.y = by;
    g.add(band);

    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2 + Math.PI / 4;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 4), m.sandstoneDark);
      spike.position.set(Math.cos(a) * (r + 0.16), by, Math.sin(a) * (r + 0.16));
      spike.rotation.z = -Math.PI / 2;
      spike.rotation.y = -a;
      g.add(spike);
    }
  }

  // Rotating turret crown on top (animated via turret)
  const turret = new THREE.Group();
  turret.name = 'turret';
  turret.position.y = 4.95;

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.78, 0.55, 8), m.sandstone);
  turret.add(crown);

  addRibbedDome(turret, m, 0.9, 0.28, 0, 0, m.domeGold);

  // Mounted siege ballista / arrow launcher barrel (+X)
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.18, 0.24), m.darkIron);
  barrel.position.set(0.75, 0.15, 0);
  turret.add(barrel);

  const bow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.35), m.darkTimber);
  bow.position.set(1.15, 0.15, 0);
  turret.add(bow);

  g.add(turret);
  return g;
}

// ============================================================================
// HUMAN LEGION GROUND UNITS (Frontier Warriors, Workers & Ballista — ZERO PLANES)
// ============================================================================

function buildLegionHumanoid(
  m: SavageMaterialSet,
  variant: 'worker' | 'engineer' | 'nomad',
  ringColor: number
): THREE.Group {
  const g = new THREE.Group();
  const s = variant === 'engineer' ? 1.12 : 1.0;

  // Classic bright Savage selection/unit ring on the ground
  addGroundRing(g, 0.82 * s, ringColor, 0.7);

  // Boots & legs
  for (const lz of [-0.2 * s, 0.2 * s]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.3 * s, 0.22 * s, 0.2 * s), m.leather);
    boot.position.set(0.04 * s, 0.11 * s, lz);
    g.add(boot);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.1 * s, 0.54 * s, 7), m.tunic);
    leg.position.set(0, 0.46 * s, lz);
    g.add(leg);
  }

  // Frontier leather tunic & chest strap (matching savage_01.jpg!)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44 * s, 0.72 * s, 0.62 * s), variant === 'nomad' ? m.leather : m.tunic);
  torso.position.set(0, 1.08 * s, 0);
  g.add(torso);

  // Royal-blue Legion shoulder cloth / sash
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.47 * s, 0.16 * s, 0.65 * s), m.legionBlue);
  sash.position.set(0, 1.24 * s, 0);
  g.add(sash);

  // Head & hair/headband
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 8, 7), m.skin);
  head.position.set(0.04 * s, 1.64 * s, 0);
  g.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.24 * s, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
    variant === 'engineer' ? m.bronze : m.darkTimber
  );
  hair.position.set(0.02 * s, 1.68 * s, 0);
  g.add(hair);

  // Leather pack + stamina vial (animated via batteryGlow)
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.46 * s, 0.42 * s), m.leather);
  pack.position.set(-0.3 * s, 1.1 * s, 0);
  g.add(pack);

  const staminaVial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075 * s, 0.075 * s, 0.32 * s, 7),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    })
  );
  staminaVial.position.set(-0.44 * s, 1.12 * s, 0);
  staminaVial.name = 'batteryGlow';
  g.add(staminaVial);

  // Arms + classic Savage hatchet / bow + cargoMount
  const cargoArm = new THREE.Group();
  cargoArm.name = 'cargoArm';
  cargoArm.position.set(0.24 * s, 1.16 * s, 0);

  for (const az of [-0.35 * s, 0.35 * s]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.44 * s, 0.14 * s, 0.14 * s), m.skin);
    arm.position.set(0.18 * s, -0.04 * s, az);
    cargoArm.add(arm);
  }

  if (variant === 'nomad') {
    // Frontier hunting bow / crossbow
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.38 * s, 0.04 * s, 5, 10, Math.PI), m.timber);
    bowArc.position.set(0.55 * s, 0.02 * s, 0.24 * s);
    bowArc.rotation.z = -Math.PI / 2;
    cargoArm.add(bowArc);
  } else {
    // Classic Savage mining hatchet / engineer hammer
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.038 * s, 0.038 * s, 0.8 * s, 6), m.timber);
    handle.position.set(0.46 * s, 0.06 * s, 0.32 * s);
    handle.rotation.z = -0.35;
    cargoArm.add(handle);

    const blade = new THREE.Mesh(
      variant === 'engineer'
        ? new THREE.BoxGeometry(0.3 * s, 0.2 * s, 0.2 * s)
        : new THREE.BoxGeometry(0.34 * s, 0.18 * s, 0.08 * s),
      m.darkIron
    );
    blade.position.set(0.6 * s, 0.42 * s, 0.32 * s);
    blade.rotation.z = -0.35;
    cargoArm.add(blade);
  }

  const cargoMount = new THREE.Group();
  cargoMount.name = 'cargoMount';
  cargoMount.position.set(0.66 * s, 0.02 * s, 0);
  cargoArm.add(cargoMount);
  g.add(cargoArm);

  return g;
}

function buildWheeledBallista(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  addGroundRing(g, 1.25, 0x3b82f6, 0.65);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.36, 1.1), m.timber);
  chassis.position.set(0, 0.56, 0);
  g.add(chassis);

  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 1.2), m.sandstone);
  shield.position.set(0.92, 0.72, 0);
  shield.rotation.z = -0.22;
  g.add(shield);

  addSpokedWheel(g, m, 0.62, 0.42, 0.68);
  addSpokedWheel(g, m, 0.62, 0.42, -0.68);
  addSpokedWheel(g, m, -0.62, 0.42, 0.68);
  addSpokedWheel(g, m, -0.62, 0.42, -0.68);

  const batteryGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.36, 8),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    })
  );
  batteryGlow.position.set(-0.92, 0.88, 0);
  batteryGlow.name = 'batteryGlow';
  g.add(batteryGlow);

  const turret = new THREE.Group();
  turret.name = 'turret';
  turret.position.set(0.12, 0.86, 0);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.2, 0.3), m.darkTimber);
  rail.position.set(0.22, 0.2, 0);
  turret.add(rail);

  const prodL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 1.18), m.darkIron);
  prodL.position.set(0.84, 0.24, -0.64);
  prodL.rotation.y = 0.28;
  turret.add(prodL);

  const prodR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 1.18), m.darkIron);
  prodR.position.set(0.84, 0.24, 0.64);
  prodR.rotation.y = -0.28;
  turret.add(prodR);

  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.85, 6), m.bronze);
  bolt.rotation.z = Math.PI / 2;
  bolt.position.set(0.45, 0.36, 0);
  turret.add(bolt);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 5), m.redstone);
  tip.rotation.z = -Math.PI / 2;
  tip.position.set(1.48, 0.36, 0);
  turret.add(tip);

  g.add(turret);
  return g;
}

// ============================================================================
// BEAST HORDE (Bipedal Muscular Stalkers & Predators with Curved Amber Blades)
// ============================================================================

function buildBeast(m: SavageMaterialSet, isPredator: boolean): THREE.Group {
  // Matches the bipedal dark-furred Beasts with glowing curved amber blades in savage_03.jpg!
  const g = new THREE.Group();
  const s = isPredator ? 1.35 : 1.0;
  const fur = isPredator ? m.predatorFur : m.beastFur;

  addGroundRing(g, 0.92 * s, 0xef4444, 0.65);

  // Muscular digitigrade legs
  for (const lz of [-0.24 * s, 0.24 * s]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.72 * s, 0.24 * s), fur);
    leg.position.set(-0.04 * s, 0.36 * s, lz);
    leg.rotation.z = 0.16;
    g.add(leg);
  }

  // Hunched muscular torso + loincloth
  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48 * s, 0), fur);
  torso.scale.set(1.05, 1.25, 1.15);
  torso.position.set(0.12 * s, 1.18 * s, 0);
  torso.rotation.z = -0.25;
  g.add(torso);

  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.32 * s, 0.56 * s), m.sandstoneDark);
  cloth.position.set(0, 0.78 * s, 0);
  g.add(cloth);

  // Feral horned head + yellow eyes (+X)
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 * s, 0), fur);
  head.position.set(0.46 * s, 1.54 * s, 0);
  g.add(head);

  for (const ez of [-0.12 * s, 0.12 * s]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06 * s, 6, 6), m.yellowEye);
    eye.position.set(0.68 * s, 1.58 * s, ez);
    g.add(eye);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07 * s, 0.34 * s, 5), m.amberBlade);
    horn.position.set(0.38 * s, 1.82 * s, ez * 1.4);
    horn.rotation.z = 0.4;
    g.add(horn);
  }

  // Muscular arms + glowing curved amber blades (exact signature of savage_03.jpg!)
  for (const az of [-0.52 * s, 0.52 * s]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55 * s, 0.18 * s, 0.18 * s), fur);
    arm.position.set(0.36 * s, 1.22 * s, az);
    g.add(arm);

    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.38 * s, 0.055 * s, 5, 10, Math.PI * 0.8), m.amberBlade);
    blade.position.set(0.72 * s, 1.32 * s, az);
    blade.rotation.z = -0.6;
    g.add(blade);
  }

  return g;
}

// ============================================================================
// AUTHENTIC SAVAGE MINES & RESOURCES (Matching savage_02.jpg & human_rts.jpg)
// ============================================================================

function buildRedstoneMine(m: SavageMaterialSet): THREE.Group {
  // Low wide dark-rock boulder mound studded with chunky glowing crimson Redstone crystals!
  const g = new THREE.Group();

  const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(1.08, 0), m.darkRock);
  mound.scale.set(1.25, 0.52, 1.2);
  mound.position.y = 0.34;
  g.add(mound);

  const subRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), m.darkRock);
  subRock.scale.set(1.1, 0.48, 1.0);
  subRock.position.set(0.58, 0.25, -0.42);
  g.add(subRock);

  const shards: [number, number, number, number, number, number][] = [
    [0, 0.82, 0, 0.38, 1.25, 0],
    [0.48, 0.65, 0.35, 0.28, 0.95, -0.35],
    [-0.52, 0.62, 0.28, 0.26, 0.92, 0.32],
    [0.18, 0.6, -0.52, 0.25, 0.88, -0.22],
    [-0.35, 0.55, -0.42, 0.24, 0.82, 0.28],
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
  // Chunky dark rock outcrop studded with thick gleaming golden-yellow ore blocks (savage_02.jpg!)
  const g = new THREE.Group();

  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.98, 0), m.darkRock);
  rock.scale.set(1.25, 0.65, 1.15);
  rock.position.y = 0.42;
  g.add(rock);

  const veins: [number, number, number, number][] = [
    [0.42, 0.68, 0.28, 0.42],
    [-0.44, 0.62, 0.22, 0.38],
    [0.08, 0.86, -0.18, 0.36],
    [-0.18, 0.52, -0.48, 0.34],
    [0.48, 0.46, -0.36, 0.3],
  ];
  for (const [x, y, z, s] of veins) {
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), m.gold);
    chunk.position.set(x, y, z);
    chunk.rotation.set(x, y, z);
    g.add(chunk);
  }
  return g;
}

function buildSteelBar(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.58, 0.9), m.timber);
  crate.position.y = 0.29;
  g.add(crate);

  const ingot = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.18, 0.96), m.gold);
  ingot.position.y = 0.44;
  g.add(ingot);
  return g;
}

function buildRedstoneCore(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.86, 8), m.bronze);
  can.position.y = 0.43;
  g.add(can);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.32, 8), m.redstone.clone());
  band.position.y = 0.46;
  g.add(band);
  return g;
}

function buildHighlandRock(entity: EntityState, m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const rng = seededRng(entity.seed ?? entity.x * 13 + entity.y * 7);
  const r = entity.scale ?? Math.max(0.95, entity.radius * 0.85);

  const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), m.mossyStone);
  boulder.scale.set(0.95 + rng() * 0.35, 0.62 + rng() * 0.38, 0.95 + rng() * 0.35);
  boulder.position.y = r * boulder.scale.y * 0.5;
  boulder.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
  g.add(boulder);
  return g;
}

function buildRuinedHollow(entity: EntityState, m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const r = entity.scale ?? Math.max(1.8, entity.radius);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, r * 0.16, 6, 14), m.sandstoneDark);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1, 0.5);
  rim.position.y = 0.08;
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
  mesh.scale.setScalar(0.45);
  mesh.position.y = -0.12;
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
      group = buildLegionHumanoid(m, 'engineer', 0xf59e0b);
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
