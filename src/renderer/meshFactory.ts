/**
 * True 3D multi-part PBR-textured Savage: The Battle for Newerth mesh factory.
 * Zero 2D billboards / sprites — every Stronghold, Armory, Garrison, Siege Workshop,
 * Guard Tower, Legion ground unit, Beast Horde creature, and resource node is built
 * from genuine 3D geometry using procedural timber, riveted-iron, stone, and bronze PBR materials.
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

function addGroundRing(parent: THREE.Group, radius: number, color: number): void {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.84, radius * 1.0, 24),
    new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  parent.add(ring);
}

function addTorch(parent: THREE.Group, m: SavageMaterialSet, x: number, y: number, z: number): void {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.6, 6), m.darkTimber);
  post.position.set(x, y, z);
  parent.add(post);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.14, 6), m.darkIron);
  cup.position.set(x, y + 0.34, z);
  parent.add(cup);

  const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), m.forgeGlow);
  flame.scale.set(0.85, 1.45, 0.85);
  flame.position.set(x, y + 0.5, z);
  parent.add(flame);
}

function addSpokedWheel(
  parent: THREE.Group,
  m: SavageMaterialSet,
  x: number,
  y: number,
  z: number,
  radius = 0.42,
  width = 0.18
): void {
  const w = new THREE.Group();
  w.position.set(x, y, z);

  // Iron-rimmed wooden wheel
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, width * 0.42, 7, 14), m.darkIron);
  w.add(rim);

  const woodInner = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.82, width * 0.34, 6, 12), m.darkTimber);
  w.add(woodInner);

  // Cross spokes
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.75, 0.06, 0.06), m.timber);
    spoke.rotation.z = (i * Math.PI) / 4;
    w.add(spoke);
  }

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, width * 1.4, 8), m.bronze);
  hub.rotation.x = Math.PI / 2;
  w.add(hub);

  parent.add(w);
}

// ============================================================================
// LEGION OF MAN BUILDINGS (True 3D Riveted-Iron & Heavy Timber)
// ============================================================================

function buildStronghold(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();

  // Heavy mossy stone & iron foundation plinth
  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.65, 5.8), m.mossyStone);
  basePlinth.position.y = 0.325;
  g.add(basePlinth);

  const ironTrimBase = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.22, 6.0), m.darkIron);
  ironTrimBase.position.y = 0.62;
  g.add(ironTrimBase);

  // Main fortified riveted-steel bastion hall
  const mainKeep = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.3, 4.4), m.rivetedIron);
  mainKeep.position.y = 1.8;
  g.add(mainKeep);

  // Sloped timber armor buttresses on all 4 sides
  for (const [bx, bz, ry] of [
    [2.35, 0, 0],
    [-2.35, 0, Math.PI],
    [0, 2.35, Math.PI / 2],
    [0, -2.35, -Math.PI / 2],
  ] as [number, number, number][]) {
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 1.1), m.darkTimber);
    buttress.position.set(bx, 1.4, bz);
    buttress.rotation.y = ry;
    g.add(buttress);
  }

  // 4 Corner riveted-iron & timber guard bastions
  for (const cx of [-2.25, 2.25]) {
    for (const cz of [-2.25, 2.25]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 3.3, 6), m.darkIron);
      tower.position.set(cx, 2.15, cz);
      g.add(tower);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.78, 0.35, 6), m.timber);
      cap.position.set(cx, 3.85, cz);
      g.add(cap);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.85, 6), m.rivetedIron);
      spire.position.set(cx, 4.45, cz);
      g.add(spire);
    }
  }

  // Timber parapet decking & crenelated iron shields
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.25, 4.8), m.timber);
  deck.position.y = 3.05;
  g.add(deck);

  // Upper wooden-and-steel command deckhouse
  const commandHall = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.55, 2.7), m.timber);
  commandHall.position.y = 3.92;
  g.add(commandHall);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.45, 1.25, 4), m.darkIron);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 5.3;
  g.add(roof);

  // Twin industrial iron smokestacks at rear (-X)
  for (const sz of [-0.9, 0.9]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.8, 8), m.darkIron);
    stack.position.set(-1.65, 4.1, sz);
    g.add(stack);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 8), m.bronze);
    collar.position.set(-1.65, 5.4, sz);
    g.add(collar);
  }

  // Front timber gatehouse & tan canvas awning (+X)
  const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.7, 1.9), m.darkTimber);
  gateFrame.position.set(2.35, 1.48, 0);
  g.add(gateFrame);

  const gateDoor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.42, 1.42), m.darkIron);
  gateDoor.position.set(2.62, 1.38, 0);
  g.add(gateDoor);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.1, 2.2), m.canvas);
  awning.position.set(2.65, 2.45, 0);
  awning.rotation.z = -0.28;
  g.add(awning);

  // Flanking torches at the gate
  addTorch(g, m, 2.85, 1.4, 1.15);
  addTorch(g, m, 2.85, 1.4, -1.15);

  // Iconic pulsing crimson Redstone Power Spire on top (animated via hubBeacon)
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.4, 6), m.bronze);
  spireBase.position.y = 6.0;
  g.add(spireBase);

  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), m.redstone.clone());
  beacon.scale.set(0.75, 1.55, 0.75);
  beacon.position.y = 6.75;
  beacon.name = 'hubBeacon';
  g.add(beacon);

  const forgeLight = new THREE.PointLight(0xef4444, 1.4, 11);
  forgeLight.position.set(0, 6.8, 0);
  g.add(forgeLight);

  return g;
}

function buildArmoryForge(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();

  // Stone foundation slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 3.8), m.stone);
  slab.position.y = 0.21;
  g.add(slab);

  // Heavy timber smithy hall
  const hall = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.9, 3.0), m.timber);
  hall.position.set(-0.2, 1.35, 0);
  g.add(hall);

  // Riveted iron armor plating along lower walls
  const plating = new THREE.Mesh(new THREE.BoxGeometry(3.72, 0.85, 3.12), m.rivetedIron);
  plating.position.set(-0.2, 0.85, 0);
  g.add(plating);

  // Gabled corrugated riveted-iron roof (two sloped panels)
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.16, 2.05), m.darkIron);
  roofL.position.set(-0.15, 2.68, -0.82);
  roofL.rotation.x = 0.42;
  g.add(roofL);

  const roofR = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.16, 2.05), m.darkIron);
  roofR.position.set(-0.15, 2.68, 0.82);
  roofR.rotation.x = -0.42;
  g.add(roofR);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 0.24), m.bronze);
  ridge.position.set(-0.15, 3.06, 0);
  g.add(ridge);

  // Tall brick/iron forge chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.8, 0.95), m.stone);
  chimney.position.set(-1.45, 2.1, -1.05);
  g.add(chimney);

  const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.15, 6), m.darkIron);
  flue.position.set(-1.45, 4.45, -1.05);
  g.add(flue);

  // Open front smelting furnace (+X) with glowing hearth (animated via furnaceCore)
  const hearthArch = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.45, 1.6), m.stone);
  hearthArch.position.set(1.55, 1.12, 0);
  g.add(hearthArch);

  const furnaceCore = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.92, 1.05), m.forgeGlow.clone());
  furnaceCore.position.set(1.78, 0.95, 0);
  furnaceCore.name = 'furnaceCore';
  g.add(furnaceCore);

  const hearthLight = new THREE.PointLight(0xf97316, 1.5, 9);
  hearthLight.position.set(2.3, 1.2, 0);
  g.add(hearthLight);

  // Anvil + stump on the side
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.55, 8), m.darkTimber);
  stump.position.set(1.65, 0.65, 1.35);
  g.add(stump);

  const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.32), m.darkIron);
  anvil.position.set(1.65, 1.02, 1.35);
  g.add(anvil);

  // Canvas lean-to over anvil
  const tarp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 1.2), m.canvas);
  tarp.position.set(1.65, 2.05, 1.25);
  tarp.rotation.x = 0.25;
  g.add(tarp);

  return g;
}

function buildGarrisonGenerator(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();

  // Stone & timber deck foundation
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.4, 4.2), m.mossyStone);
  deck.position.y = 0.2;
  g.add(deck);

  // Palisade timber barracks wing (-Z)
  const barracks = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.85, 1.7), m.timber);
  barracks.position.set(-0.2, 1.32, -0.95);
  g.add(barracks);

  const barracksRoof = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.22, 2.1), m.rivetedIron);
  barracksRoof.position.set(-0.2, 2.38, -0.95);
  barracksRoof.rotation.x = -0.18;
  g.add(barracksRoof);

  // Twin horizontal bronze steam boilers (+Z)
  for (const bx of [-0.85, 0.85]) {
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.85, 10), m.bronze);
    boiler.rotation.z = Math.PI / 2;
    boiler.position.set(bx, 1.15, 0.95);
    g.add(boiler);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.59, 0.59, 0.22, 10), m.darkIron);
    band.rotation.z = Math.PI / 2;
    band.position.set(bx, 1.15, 0.95);
    g.add(band);
  }

  // Rotating spoked iron steam flywheel (animated via energyRing1)
  const flywheel = new THREE.Group();
  flywheel.name = 'energyRing1';
  flywheel.position.set(1.95, 1.55, 0.95);

  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.11, 7, 16), m.darkIron);
  wheelRim.rotation.y = Math.PI / 2;
  flywheel.add(wheelRim);

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.75, 0.1), m.bronze);
    spoke.rotation.x = (i * Math.PI) / 4;
    flywheel.add(spoke);
  }
  g.add(flywheel);

  // Glowing crimson Redstone Condenser Spire (animated via powerCore)
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.45, 8), m.darkIron);
  cage.position.set(0, 2.7, -0.15);
  g.add(cage);

  const powerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), m.redstone.clone());
  powerCore.scale.set(0.8, 1.45, 0.8);
  powerCore.position.set(0, 3.55, -0.15);
  powerCore.name = 'powerCore';
  g.add(powerCore);

  // Wooden palisade stakes at corners
  for (const px of [-2.05, 2.05]) {
    for (const pz of [-1.9, 1.9]) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.55, 6), m.darkTimber);
      stake.position.set(px, 0.95, pz);
      g.add(stake);
    }
  }

  return g;
}

function buildSiegeWorkshop(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();

  // Heavy iron-bound timber platform
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 4.6), m.stone);
  base.position.y = 0.225;
  g.add(base);

  // Glowing amber assembly deck (animated via assemblyFloor)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 3.2), m.forgeGlow.clone());
  deck.position.y = 0.48;
  deck.name = 'assemblyFloor';
  g.add(deck);

  // 4 Heavy timber corner columns
  for (const px of [-2.0, 2.0]) {
    for (const pz of [-1.9, 1.9]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.2, 0.38), m.darkTimber);
      col.position.set(px, 2.0, pz);
      g.add(col);
    }
  }

  // Rear riveted-iron wall (-X) leaving front open for siege rollout
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.0, 4.0), m.rivetedIron);
  backWall.position.set(-2.05, 1.9, 0);
  g.add(backWall);

  // Sloped corrugated iron hangar roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.22, 4.5), m.darkIron);
  roof.position.set(0, 3.65, 0);
  roof.rotation.z = -0.14;
  g.add(roof);

  // Overhead wooden gantry crane boom sticking out +X
  const boom = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.26, 0.32), m.timber);
  boom.position.set(1.2, 3.95, 0);
  boom.rotation.z = 0.24;
  g.add(boom);

  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.75, 5), m.darkIron);
  cable.position.set(2.75, 3.55, 0);
  g.add(cable);

  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 5, 10, Math.PI * 1.4), m.bronze);
  hook.position.set(2.75, 2.6, 0);
  g.add(hook);

  // Side bronze cogwheel
  const cog = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.22, 10), m.bronze);
  cog.rotation.x = Math.PI / 2;
  cog.position.set(-0.4, 2.1, 2.1);
  g.add(cog);

  return g;
}

function buildGuardTower(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();

  // Stone base plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 2.6), m.mossyStone);
  base.position.y = 0.275;
  g.add(base);

  // 4 Angled heavy timber legs
  for (const lx of [-0.92, 0.92]) {
    for (const lz of [-0.92, 0.92]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.28), m.darkTimber);
      leg.position.set(lx * 0.85, 2.25, lz * 0.85);
      leg.rotation.z = lx > 0 ? 0.08 : -0.08;
      leg.rotation.x = lz > 0 ? -0.08 : 0.08;
      g.add(leg);
    }
  }

  // Cross-bracing timber beams
  for (const by of [1.4, 2.7]) {
    const braceX = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.16), m.timber);
    braceX.position.set(0, by, 0.8);
    g.add(braceX);
    const braceX2 = braceX.clone();
    braceX2.position.z = -0.8;
    g.add(braceX2);
  }

  // Elevated fighting platform
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.28, 2.55), m.timber);
  platform.position.y = 4.15;
  g.add(platform);

  // Riveted iron parapet walls around the top
  for (const [px, pz, w, d] of [
    [1.22, 0, 0.16, 2.55],
    [-1.22, 0, 0.16, 2.55],
    [0, 1.22, 2.55, 0.16],
    [0, -1.22, 2.55, 0.16],
  ] as [number, number, number, number][]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 0.72, d), m.rivetedIron);
    wall.position.set(px, 4.62, pz);
    g.add(wall);
  }

  addTorch(g, m, 1.2, 4.9, 1.2);
  addTorch(g, m, -1.2, 4.9, -1.2);

  // Rotating 3D mechanical Ballista turret on top (animated via turret)
  const turret = new THREE.Group();
  turret.name = 'turret';
  turret.position.set(0, 4.65, 0);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.24, 0.34), m.darkTimber);
  stock.position.set(0.25, 0.22, 0);
  turret.add(stock);

  // Twin curved steel bow prod arms
  const prodL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1.15), m.darkIron);
  prodL.position.set(0.85, 0.26, -0.62);
  prodL.rotation.y = 0.28;
  turret.add(prodL);

  const prodR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1.15), m.darkIron);
  prodR.position.set(0.85, 0.26, 0.62);
  prodR.rotation.y = -0.28;
  turret.add(prodR);

  // Loaded bronze-tipped siege bolt
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.85, 6), m.bronze);
  bolt.rotation.z = Math.PI / 2;
  bolt.position.set(0.45, 0.38, 0);
  turret.add(bolt);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 5), m.redstone);
  tip.rotation.z = -Math.PI / 2;
  tip.position.set(1.48, 0.38, 0);
  turret.add(tip);

  g.add(turret);
  return g;
}

// ============================================================================
// LEGION OF MAN GROUND UNITS (True 3D Humanoids & Wheeled Ballista, ZERO PLANES)
// ============================================================================

function buildLegionHumanoid(
  m: SavageMaterialSet,
  variant: 'worker' | 'engineer' | 'nomad',
  ringColor: number
): THREE.Group {
  const g = new THREE.Group();
  const s = variant === 'engineer' ? 1.12 : 1.0;

  addGroundRing(g, 0.85 * s, ringColor);

  // Boots & legs
  for (const lz of [-0.22 * s, 0.22 * s]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.22 * s, 0.22 * s), m.darkIron);
    boot.position.set(0.04 * s, 0.11 * s, lz);
    g.add(boot);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.1 * s, 0.56 * s, 7), m.leather);
    leg.position.set(0, 0.48 * s, lz);
    g.add(leg);
  }

  // Torso (leather tunic / iron breastplate)
  const torsoMat = variant === 'nomad' ? m.rivetedIron : m.leather;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.72 * s, 0.64 * s), torsoMat);
  torso.position.set(0, 1.1 * s, 0);
  g.add(torso);

  // Riveted iron shoulder pauldrons
  for (const pz of [-0.38 * s, 0.38 * s]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.19 * s, 7, 6), m.rivetedIron);
    pauldron.scale.set(1.0, 0.75, 1.1);
    pauldron.position.set(0, 1.38 * s, pz);
    g.add(pauldron);
  }

  // Draped cloak for Nomad
  if (variant === 'nomad') {
    const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.92 * s, 0.68 * s), m.cloak);
    cloak.position.set(-0.28 * s, 0.96 * s, 0);
    cloak.rotation.z = 0.18;
    g.add(cloak);
  }

  // Head + helmet/hood/goggles
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 8, 7), m.skin);
  head.position.set(0.04 * s, 1.66 * s, 0);
  g.add(head);

  const helmMat = variant === 'nomad' ? m.cloak : variant === 'engineer' ? m.bronze : m.darkIron;
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.25 * s, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), helmMat);
  helm.position.set(0.02 * s, 1.7 * s, 0);
  g.add(helm);

  // Brass frontier goggles facing +X
  for (const gz of [-0.09 * s, 0.09 * s]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.06 * s, 0.08 * s, 6), m.bronze);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(0.24 * s, 1.69 * s, gz);
    g.add(lens);
  }

  // Backpack + Redstone stamina vial (animated via batteryGlow)
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.26 * s, 0.5 * s, 0.44 * s), m.darkTimber);
  pack.position.set(-0.32 * s, 1.12 * s, 0);
  g.add(pack);

  const staminaVial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08 * s, 0.08 * s, 0.34 * s, 7),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    })
  );
  staminaVial.position.set(-0.46 * s, 1.14 * s, 0);
  staminaVial.name = 'batteryGlow';
  g.add(staminaVial);

  // Front arms + tool/weapon + cargoMount (animated via cargoArm)
  const cargoArm = new THREE.Group();
  cargoArm.name = 'cargoArm';
  cargoArm.position.set(0.25 * s, 1.18 * s, 0);

  for (const az of [-0.36 * s, 0.36 * s]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.14 * s, 0.14 * s), m.leather);
    arm.position.set(0.2 * s, -0.05 * s, az);
    cargoArm.add(arm);
  }

  if (variant === 'nomad') {
    // 3D Mechanical Crossbow
    const xbowStock = new THREE.Mesh(new THREE.BoxGeometry(0.68 * s, 0.1 * s, 0.12 * s), m.darkTimber);
    xbowStock.position.set(0.55 * s, -0.04 * s, 0.18 * s);
    cargoArm.add(xbowStock);
    const xbowBow = new THREE.Mesh(new THREE.BoxGeometry(0.09 * s, 0.08 * s, 0.72 * s), m.darkIron);
    xbowBow.position.set(0.82 * s, -0.04 * s, 0.18 * s);
    cargoArm.add(xbowBow);
  } else {
    // 3D Iron Pickaxe / Forge Hammer
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * s, 0.04 * s, 0.85 * s, 6), m.timber);
    handle.position.set(0.48 * s, 0.08 * s, 0.34 * s);
    handle.rotation.z = -0.35;
    cargoArm.add(handle);

    const headGeo =
      variant === 'engineer'
        ? new THREE.BoxGeometry(0.32 * s, 0.22 * s, 0.22 * s)
        : new THREE.BoxGeometry(0.46 * s, 0.1 * s, 0.1 * s);
    const toolHead = new THREE.Mesh(headGeo, variant === 'engineer' ? m.bronze : m.darkIron);
    toolHead.position.set(0.64 * s, 0.46 * s, 0.34 * s);
    toolHead.rotation.z = -0.35;
    cargoArm.add(toolHead);
  }

  const cargoMount = new THREE.Group();
  cargoMount.name = 'cargoMount';
  cargoMount.position.set(0.68 * s, 0.02 * s, 0);
  cargoArm.add(cargoMount);
  g.add(cargoArm);

  return g;
}

function buildWheeledBallista(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();

  addGroundRing(g, 1.25, 0xef4444);

  // Heavy iron-bound timber siege carriage
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.36, 1.12), m.darkTimber);
  chassis.position.set(0, 0.56, 0);
  g.add(chassis);

  const armorFront = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 1.22), m.rivetedIron);
  armorFront.position.set(0.92, 0.72, 0);
  armorFront.rotation.z = -0.25;
  g.add(armorFront);

  // 4 Spoked iron-rimmed siege wheels
  addSpokedWheel(g, m, 0.62, 0.42, 0.68, 0.42, 0.16);
  addSpokedWheel(g, m, 0.62, 0.42, -0.68, 0.42, 0.16);
  addSpokedWheel(g, m, -0.62, 0.42, 0.68, 0.42, 0.16);
  addSpokedWheel(g, m, -0.62, 0.42, -0.68, 0.42, 0.16);

  // Rear bronze steam cylinder + stamina indicator
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.72, 8), m.bronze);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(-0.62, 0.92, 0);
  g.add(boiler);

  const batteryGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.36, 8),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    })
  );
  batteryGlow.position.set(-0.96, 0.92, 0);
  batteryGlow.name = 'batteryGlow';
  g.add(batteryGlow);

  // Rotating 3D Ballista Turret (animated via turret)
  const turret = new THREE.Group();
  turret.name = 'turret';
  turret.position.set(0.15, 0.85, 0);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.2, 0.32), m.timber);
  rail.position.set(0.22, 0.22, 0);
  turret.add(rail);

  // Twin steel prod bow arms
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.15), m.darkIron);
  armL.position.set(0.82, 0.24, -0.64);
  armL.rotation.y = 0.26;
  turret.add(armL);

  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.15), m.darkIron);
  armR.position.set(0.82, 0.24, 0.64);
  armR.rotation.y = -0.26;
  turret.add(armR);

  // Loaded bronze bolt with glowing Redstone tip
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.85, 6), m.bronze);
  bolt.rotation.z = Math.PI / 2;
  bolt.position.set(0.45, 0.38, 0);
  turret.add(bolt);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 5), m.redstone);
  tip.rotation.z = -Math.PI / 2;
  tip.position.set(1.48, 0.38, 0);
  turret.add(tip);

  g.add(turret);
  return g;
}

// ============================================================================
// BEAST HORDE ENEMIES (Ground-Only Feral Predators)
// ============================================================================

function buildBeast(m: SavageMaterialSet, isPredator: boolean): THREE.Group {
  const g = new THREE.Group();
  const s = isPredator ? 1.38 : 1.0;
  const hide = isPredator ? m.predatorHide : m.beastHide;

  addGroundRing(g, 0.95 * s, 0xdc2626);

  // Muscular hunched torso
  const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58 * s, 0), hide);
  chest.scale.set(1.35, 0.9, 0.95);
  chest.position.set(0.18 * s, 0.78 * s, 0);
  g.add(chest);

  const haunch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46 * s, 0), hide);
  haunch.scale.set(1.25, 0.82, 0.85);
  haunch.position.set(-0.55 * s, 0.68 * s, 0);
  g.add(haunch);

  // 4 Articulated muscular legs
  for (const [lx, lz] of [
    [0.45, 0.44],
    [0.45, -0.44],
    [-0.55, 0.4],
    [-0.55, -0.4],
  ] as [number, number][]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.72 * s, 0.22 * s), hide);
    leg.position.set(lx * s, 0.36 * s, lz * s);
    leg.rotation.z = lx > 0 ? -0.18 : 0.2;
    g.add(leg);
  }

  // Feral horned head + glowing yellow eyes (+X)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62 * s, 0.46 * s, 0.52 * s), hide);
  head.position.set(0.95 * s, 0.86 * s, 0);
  g.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.26 * s, 0.34 * s), hide);
  snout.position.set(1.32 * s, 0.78 * s, 0);
  g.add(snout);

  for (const ez of [-0.16 * s, 0.16 * s]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 6, 6), m.yellowEye);
    eye.position.set(1.22 * s, 0.96 * s, ez);
    g.add(eye);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.42 * s, 5), m.beastSpine);
    horn.position.set(0.82 * s, 1.2 * s, ez * 1.3);
    horn.rotation.z = 0.45;
    g.add(horn);
  }

  // Jagged crimson dorsal spines
  for (let i = 0; i < 4; i++) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.14 * s, (0.52 - i * 0.06) * s, 4), m.beastSpine);
    spine.position.set((0.42 - i * 0.38) * s, (1.28 - i * 0.08) * s, 0);
    spine.rotation.z = 0.38;
    g.add(spine);
  }

  // Whip tail (-X)
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12 * s, 0.95 * s, 5), hide);
  tail.rotation.z = Math.PI / 2 + 0.35;
  tail.position.set(-1.25 * s, 0.75 * s, 0);
  g.add(tail);

  return g;
}

// ============================================================================
// NEWERTH RESOURCES & NATURAL OBSTACLES
// ============================================================================

function buildGoldOre(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), m.stone);
  rock.scale.set(1.1, 0.78, 1.0);
  rock.position.y = 0.42;
  g.add(rock);

  const vein1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), m.gold);
  vein1.position.set(0.34, 0.62, 0.22);
  g.add(vein1);

  const vein2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), m.gold);
  vein2.position.set(-0.32, 0.54, -0.2);
  g.add(vein2);

  const vein3 = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), m.gold);
  vein3.position.set(0.05, 0.8, -0.1);
  g.add(vein3);
  return g;
}

function buildSteelBar(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.92), m.rivetedIron);
  crate.position.y = 0.31;
  g.add(crate);

  const goldStrap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 0.98), m.gold);
  goldStrap.position.y = 0.46;
  g.add(goldStrap);
  return g;
}

function buildRedstoneVein(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), m.mossyStone);
  base.scale.set(1.2, 0.45, 1.2);
  base.position.y = 0.22;
  g.add(base);

  const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.85, 5), m.redstone.clone());
  c1.name = 'crystalCore';
  c1.position.y = 0.9;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.25, 5), m.redstone.clone());
  c2.position.set(0.38, 0.62, 0.22);
  c2.rotation.z = -0.35;
  g.add(c2);

  const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.1, 5), m.redstone.clone());
  c3.position.set(-0.34, 0.56, -0.22);
  c3.rotation.z = 0.32;
  g.add(c3);
  return g;
}

function buildRedstoneCore(m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.88, 8), m.bronze);
  can.position.y = 0.44;
  g.add(can);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.32, 8), m.redstone.clone());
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

  if (rng() > 0.35) {
    const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.48, 0), m.stone);
    const a = rng() * Math.PI * 2;
    chip.position.set(Math.cos(a) * r * 0.72, r * 0.24, Math.sin(a) * r * 0.72);
    chip.rotation.set(rng(), rng(), rng());
    g.add(chip);
  }
  return g;
}

function buildRuinedHollow(entity: EntityState, m: SavageMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const r = entity.scale ?? Math.max(1.8, entity.radius);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, r * 0.16, 6, 14), m.mossyStone);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1, 0.55);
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
      mesh = buildGoldOre(m);
      break;
    case 'TitaniumCube':
      mesh = buildSteelBar(m);
      break;
    case 'EnergyCrystal':
      mesh = buildRedstoneVein(m);
      break;
    case 'PowerCell':
      mesh = buildRedstoneCore(m);
      break;
  }
  mesh.scale.setScalar(0.5);
  mesh.position.y = -0.15;
  return mesh;
}

export function createEntityMesh(entity: EntityState): THREE.Group {
  const m = getSavageMaterials();
  let group: THREE.Group;

  switch (entity.type) {
    // Legion Buildings
    case 'BaseHub':
      group = buildStronghold(m);
      break;
    case 'Converter':
      group = buildArmoryForge(m);
      break;
    case 'PowerStation':
      group = buildGarrisonGenerator(m);
      break;
    case 'BotFactory':
      group = buildSiegeWorkshop(m);
      break;
    case 'DefenseTower':
      group = buildGuardTower(m);
      break;

    // Legion Ground Units (zero planes / flying drones)
    case 'WheeledGrabber':
      group = buildLegionHumanoid(m, 'worker', 0xf59e0b);
      break;
    case 'Builder':
      group = buildLegionHumanoid(m, 'engineer', 0xf97316);
      break;
    case 'WingedGrabber':
      group = buildLegionHumanoid(m, 'nomad', 0x10b981);
      break;
    case 'ScoutDrone':
      group = buildLegionHumanoid(m, 'nomad', 0x38bdf8);
      break;
    case 'Shooter':
      group = buildWheeledBallista(m);
      break;

    // Newerth Resources
    case 'TitaniumOre':
      group = buildGoldOre(m);
      break;
    case 'TitaniumCube':
      group = buildSteelBar(m);
      break;
    case 'EnergyCrystal':
      group = buildRedstoneVein(m);
      break;
    case 'PowerCell':
      group = buildRedstoneCore(m);
      break;

    // Beast Horde Enemies
    case 'AlienAnt':
      group = buildBeast(m, false);
      break;
    case 'AlienWasp':
      group = buildBeast(m, true);
      break;

    // Natural Obstacles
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

/**
 * Recursively disposes geometries and non-shared materials of a Three.js Object3D tree.
 */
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
