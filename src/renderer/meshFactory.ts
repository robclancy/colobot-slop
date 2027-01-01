import * as THREE from 'three';
import type { EntityState, ResourceType } from '../types/game';

/**
 * Deterministic pseudo-random helper for seeded obstacle variation.
 */
function seededRng(seed: number): () => number {
  let s = (Math.floor(seed * 99991) ^ 0x5f3759df) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function stdMat(
  color: number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: number;
    emissiveIntensity?: number;
    flatShading?: boolean;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
  }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts?.roughness ?? 0.45,
    metalness: opts?.metalness ?? 0.55,
    emissive: opts?.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    flatShading: opts?.flatShading ?? true,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
  });
}

function addWheel(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius = 0.28,
  width = 0.22
): void {
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(x, y, z);

  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 10),
    stdMat(0x1e242b, { roughness: 0.85, metalness: 0.15 })
  );
  tire.rotation.x = Math.PI / 2;
  wheelGroup.add(tire);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width + 0.03, 6),
    stdMat(0x94a3b8, { roughness: 0.35, metalness: 0.75 })
  );
  hub.rotation.x = Math.PI / 2;
  wheelGroup.add(hub);

  parent.add(wheelGroup);
}

function addBatteryPack(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale = 1
): void {
  const packGroup = new THREE.Group();
  packGroup.position.set(x, y, z);
  packGroup.scale.setScalar(scale);

  const casing = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.38, 0.44),
    stdMat(0x334155, { roughness: 0.5, metalness: 0.6 })
  );
  packGroup.add(casing);

  const glow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.32, 8),
    stdMat(0x22c55e, {
      roughness: 0.25,
      metalness: 0.1,
      emissive: 0x22c55e,
      emissiveIntensity: 1.4,
    })
  );
  glow.position.set(-0.08, 0.02, 0);
  glow.name = 'batteryGlow';
  packGroup.add(glow);

  parent.add(packGroup);
}

function addStatusLed(parent: THREE.Group, x: number, y: number, z: number): void {
  const led = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.08, 0),
    stdMat(0x475569, {
      roughness: 0.2,
      metalness: 0.2,
      emissive: 0x475569,
      emissiveIntensity: 0.5,
    })
  );
  led.position.set(x, y, z);
  led.name = 'statusLed';
  parent.add(led);
}

// ============================================================================
// BOTS (All built facing +X in local space)
// ============================================================================

function buildWheeledGrabber(): THREE.Group {
  const g = new THREE.Group();

  // Chassis
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.42, 0.92),
    stdMat(0xcbd5e1, { roughness: 0.38, metalness: 0.65 })
  );
  chassis.position.set(0, 0.44, 0);
  g.add(chassis);

  // Orange sci-fi trim stripe
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(1.34, 0.11, 0.96),
    stdMat(0xea580c, { roughness: 0.45, metalness: 0.35 })
  );
  stripe.position.set(0, 0.5, 0);
  g.add(stripe);

  // Upper cab / sensor pod
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.34, 0.68),
    stdMat(0x64748b, { roughness: 0.4, metalness: 0.65 })
  );
  cab.position.set(0.05, 0.8, 0);
  g.add(cab);

  // Glowing front visor
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.16, 0.54),
    stdMat(0x38bdf8, {
      roughness: 0.15,
      metalness: 0.2,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.1,
    })
  );
  visor.position.set(0.38, 0.82, 0);
  g.add(visor);

  // 4 wheels
  addWheel(g, 0.46, 0.28, 0.55, 0.28, 0.22);
  addWheel(g, 0.46, 0.28, -0.55, 0.28, 0.22);
  addWheel(g, -0.46, 0.28, 0.55, 0.28, 0.22);
  addWheel(g, -0.46, 0.28, -0.55, 0.28, 0.22);

  // Articulated front cargo arm
  const armPivot = new THREE.Group();
  armPivot.name = 'cargoArm';
  armPivot.position.set(0.62, 0.55, 0);

  const upperBoom = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.12, 0.16),
    stdMat(0xf59e0b, { roughness: 0.4, metalness: 0.5 })
  );
  upperBoom.position.set(0.32, 0.08, 0);
  upperBoom.rotation.z = -0.15;
  armPivot.add(upperBoom);

  const wrist = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.16, 0.42),
    stdMat(0x475569, { roughness: 0.45, metalness: 0.7 })
  );
  wrist.position.set(0.66, 0.02, 0);
  armPivot.add(wrist);

  // Twin pincer claws
  const clawMat = stdMat(0xe2e8f0, { roughness: 0.3, metalness: 0.8 });
  const clawL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.07), clawMat);
  clawL.position.set(0.86, 0.02, -0.18);
  clawL.rotation.y = 0.18;
  armPivot.add(clawL);

  const clawR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.07), clawMat);
  clawR.position.set(0.86, 0.02, 0.18);
  clawR.rotation.y = -0.18;
  armPivot.add(clawR);

  // Mount point for carried resource mini-mesh
  const cargoMount = new THREE.Group();
  cargoMount.name = 'cargoMount';
  cargoMount.position.set(0.95, 0.08, 0);
  armPivot.add(cargoMount);

  g.add(armPivot);

  // Battery pack on back
  addBatteryPack(g, -0.72, 0.56, 0, 1.0);
  addStatusLed(g, 0.05, 1.08, 0);

  return g;
}

function buildScoutDrone(): THREE.Group {
  const g = new THREE.Group();

  // Central hexagonal hull
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.68, 0.34, 6),
    stdMat(0xe2e8f0, { roughness: 0.3, metalness: 0.7 })
  );
  body.position.set(0, 0.18, 0);
  g.add(body);

  // Nose sensor visor (+X)
  const nose = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.16, 0.34),
    stdMat(0x22d3ee, {
      roughness: 0.15,
      metalness: 0.3,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.3,
    })
  );
  nose.position.set(0.54, 0.2, 0);
  g.add(nose);

  // 4 quad-thruster arms
  const armMat = stdMat(0x475569, { roughness: 0.4, metalness: 0.7 });
  const thrusterMat = stdMat(0x38bdf8, {
    roughness: 0.2,
    metalness: 0.2,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.8,
  });

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const dx = Math.cos(a) * 0.72;
    const dz = Math.sin(a) * 0.72;

    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.09, 0.11), armMat);
    strut.position.set(dx * 0.55, 0.18, dz * 0.55);
    strut.rotation.y = -a;
    g.add(strut);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.22, 8), armMat);
    pod.position.set(dx, 0.16, dz);
    g.add(pod);

    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 0.12, 8), thrusterMat);
    jet.position.set(dx, 0.02, dz);
    g.add(jet);
  }

  // Glowing cyan hover ring underneath
  const hoverRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.045, 6, 18),
    stdMat(0x22d3ee, {
      roughness: 0.2,
      metalness: 0.1,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.0,
    })
  );
  hoverRing.rotation.x = Math.PI / 2;
  hoverRing.position.set(0, -0.05, 0);
  hoverRing.name = 'hoverRing';
  g.add(hoverRing);

  // Rotating radar dish on top
  const radarGroup = new THREE.Group();
  radarGroup.name = 'radarDish';
  radarGroup.position.set(0, 0.42, 0);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 0.22, 6),
    stdMat(0x64748b, { roughness: 0.4, metalness: 0.7 })
  );
  radarGroup.add(mast);

  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.06, 0.14, 8, 1, true),
    stdMat(0xf8fafc, { roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide })
  );
  dish.position.set(0.08, 0.18, 0);
  dish.rotation.z = -Math.PI / 3;
  radarGroup.add(dish);

  const dishTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 6, 6),
    stdMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.6 })
  );
  dishTip.position.set(0.22, 0.25, 0);
  radarGroup.add(dishTip);

  g.add(radarGroup);

  addBatteryPack(g, -0.58, 0.2, 0, 0.72);
  addStatusLed(g, 0, 0.78, 0);

  return g;
}

function buildWingedGrabber(): THREE.Group {
  const g = new THREE.Group();

  // Aerodynamic fuselage (+X forward)
  const fuselage = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.36, 0.54),
    stdMat(0xdbeafe, { roughness: 0.32, metalness: 0.65 })
  );
  fuselage.position.set(0, 0.22, 0);
  g.add(fuselage);

  const noseCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.55, 4),
    stdMat(0xf97316, { roughness: 0.4, metalness: 0.4 })
  );
  noseCone.rotation.z = -Math.PI / 2;
  noseCone.rotation.x = Math.PI / 4;
  noseCone.position.set(0.98, 0.22, 0);
  g.add(noseCone);

  // Swept wings
  const wingMat = stdMat(0x64748b, { roughness: 0.38, metalness: 0.68 });
  const tipMat = stdMat(0x38bdf8, {
    roughness: 0.2,
    metalness: 0.3,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.1,
  });

  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 1.35), wingMat);
  wingL.position.set(-0.12, 0.24, -0.82);
  wingL.rotation.y = 0.35;
  g.add(wingL);

  const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 1.35), wingMat);
  wingR.position.set(-0.12, 0.24, 0.82);
  wingR.rotation.y = -0.35;
  g.add(wingR);

  const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.14), tipMat);
  tipL.position.set(-0.34, 0.24, -1.42);
  g.add(tipL);

  const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.14), tipMat);
  tipR.position.set(-0.34, 0.24, 1.42);
  g.add(tipR);

  // Twin glowing thrusters at rear (-X)
  const thrusterMat = stdMat(0x38bdf8, {
    emissive: 0x38bdf8,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  for (const side of [-0.22, 0.22]) {
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 0.28, 8),
      stdMat(0x334155, { metalness: 0.75 })
    );
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.set(-0.78, 0.22, side);
    g.add(nozzle);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 6), thrusterMat);
    flame.rotation.z = Math.PI / 2;
    flame.position.set(-1.02, 0.22, side);
    g.add(flame);
  }

  // Underslung cargo claw
  const armPivot = new THREE.Group();
  armPivot.name = 'cargoArm';
  armPivot.position.set(0.15, 0.02, 0);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.34, 6),
    stdMat(0x94a3b8, { metalness: 0.75 })
  );
  stem.position.set(0, -0.18, 0);
  armPivot.add(stem);

  const clawMat = stdMat(0xf59e0b, { roughness: 0.4, metalness: 0.5 });
  for (const side of [-0.16, 0.16]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.07), clawMat);
    prong.position.set(0, -0.4, side);
    armPivot.add(prong);
  }

  const cargoMount = new THREE.Group();
  cargoMount.name = 'cargoMount';
  cargoMount.position.set(0, -0.48, 0);
  armPivot.add(cargoMount);

  g.add(armPivot);

  addBatteryPack(g, -0.45, 0.42, 0, 0.75);
  addStatusLed(g, 0.1, 0.54, 0);

  return g;
}

function buildBuilder(): THREE.Group {
  const g = new THREE.Group();

  // Heavy yellow-amber industrial chassis
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.52, 1.12),
    stdMat(0xeab308, { roughness: 0.42, metalness: 0.45 })
  );
  hull.position.set(0, 0.48, 0);
  g.add(hull);

  // Dark hazard bumper
  const bumper = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.28, 1.18),
    stdMat(0x1f2937, { roughness: 0.7, metalness: 0.5 })
  );
  bumper.position.set(0.76, 0.38, 0);
  g.add(bumper);

  // Armored cab
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.42, 0.84),
    stdMat(0xd97706, { roughness: 0.4, metalness: 0.45 })
  );
  cab.position.set(-0.1, 0.92, 0);
  g.add(cab);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.2, 0.66),
    stdMat(0x7dd3fc, { emissive: 0x0284c7, emissiveIntensity: 0.9 })
  );
  visor.position.set(0.25, 0.94, 0);
  g.add(visor);

  // 6 rugged wheels
  for (const wx of [-0.55, 0, 0.55]) {
    addWheel(g, wx, 0.3, 0.64, 0.3, 0.24);
    addWheel(g, wx, 0.3, -0.64, 0.3, 0.24);
  }

  // Articulated welding arm at front +X
  const weldArm = new THREE.Group();
  weldArm.name = 'cargoArm';
  weldArm.position.set(0.62, 0.72, 0.22);

  const boom = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.14, 0.14),
    stdMat(0x475569, { metalness: 0.75 })
  );
  boom.position.set(0.32, 0.1, 0);
  boom.rotation.z = -0.22;
  weldArm.add(boom);

  const emitter = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.24, 6),
    stdMat(0x94a3b8, { metalness: 0.8 })
  );
  emitter.rotation.z = -Math.PI / 2;
  emitter.position.set(0.72, 0.0, 0);
  weldArm.add(emitter);

  const weldTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 6, 6),
    stdMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.8 })
  );
  weldTip.position.set(0.86, 0.0, 0);
  weldTip.name = 'weldingTip';
  weldArm.add(weldTip);

  const cargoMount = new THREE.Group();
  cargoMount.name = 'cargoMount';
  cargoMount.position.set(0.95, 0.0, -0.22);
  weldArm.add(cargoMount);

  g.add(weldArm);

  // Rotating amber hazard beacon on roof
  const beaconGroup = new THREE.Group();
  beaconGroup.name = 'beacon';
  beaconGroup.position.set(-0.1, 1.24, 0);

  const beaconBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.15, 0.12, 8),
    stdMat(0x1f2937, { metalness: 0.6 })
  );
  beaconGroup.add(beaconBase);

  const beaconLight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.16, 6),
    stdMat(0xfbbf24, {
      emissive: 0xf59e0b,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    })
  );
  beaconLight.position.y = 0.12;
  beaconGroup.add(beaconLight);

  g.add(beaconGroup);

  addBatteryPack(g, -0.84, 0.6, 0, 1.05);
  addStatusLed(g, -0.1, 1.48, 0);

  return g;
}

function buildShooter(): THREE.Group {
  const g = new THREE.Group();

  // Armored cobalt/steel hull
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.46, 1.02),
    stdMat(0x2563eb, { roughness: 0.35, metalness: 0.65 })
  );
  hull.position.set(0, 0.46, 0);
  g.add(hull);

  // Sloped glacis armor plate at front +X
  const glacis = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.32, 0.96),
    stdMat(0x1e3a8a, { roughness: 0.35, metalness: 0.72 })
  );
  glacis.position.set(0.72, 0.42, 0);
  glacis.rotation.z = -0.45;
  g.add(glacis);

  // 4 armored wheels
  addWheel(g, 0.48, 0.3, 0.6, 0.3, 0.24);
  addWheel(g, 0.48, 0.3, -0.6, 0.3, 0.24);
  addWheel(g, -0.48, 0.3, 0.6, 0.3, 0.24);
  addWheel(g, -0.48, 0.3, -0.6, 0.3, 0.24);

  // Rotating turret (faces +X locally)
  const turret = new THREE.Group();
  turret.name = 'turret';
  turret.position.set(0, 0.84, 0);

  const turretBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.5, 0.34, 6),
    stdMat(0x334155, { roughness: 0.35, metalness: 0.75 })
  );
  turret.add(turretBody);

  const optic = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.12, 0.24),
    stdMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 1.4 })
  );
  optic.position.set(0.38, 0.08, 0);
  turret.add(optic);

  // Plasma cannon barrel
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 0.95, 8),
    stdMat(0x64748b, { roughness: 0.28, metalness: 0.85 })
  );
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.set(0.72, 0.0, 0);
  turret.add(barrel);

  const muzzleGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.18, 8),
    stdMat(0x38bdf8, {
      emissive: 0x38bdf8,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    })
  );
  muzzleGlow.rotation.z = -Math.PI / 2;
  muzzleGlow.position.set(1.14, 0.0, 0);
  turret.add(muzzleGlow);

  g.add(turret);

  addBatteryPack(g, -0.78, 0.56, 0, 1.0);
  addStatusLed(g, 0, 1.18, 0);

  return g;
}

// ============================================================================
// BUILDINGS
// ============================================================================

function buildBaseHub(): THREE.Group {
  const g = new THREE.Group();

  // Octagonal landing pad base
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(2.65, 2.95, 0.36, 8),
    stdMat(0x475569, { roughness: 0.55, metalness: 0.6 })
  );
  pad.position.y = 0.18;
  g.add(pad);

  // Glowing landing pad ring
  const padRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.45, 0.07, 6, 24),
    stdMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 1.5, roughness: 0.2 })
  );
  padRing.rotation.x = Math.PI / 2;
  padRing.position.y = 0.37;
  g.add(padRing);

  // Central octagonal lander body
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.85, 1.45, 8),
    stdMat(0xe2e8f0, { roughness: 0.38, metalness: 0.55 })
  );
  core.position.y = 1.05;
  g.add(core);

  // Accent collar
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 1.58, 0.24, 8),
    stdMat(0xea580c, { roughness: 0.45, metalness: 0.4 })
  );
  collar.position.y = 1.48;
  g.add(collar);

  // Glowing blue command dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.02, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    stdMat(0x38bdf8, {
      roughness: 0.15,
      metalness: 0.25,
      emissive: 0x0284c7,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.9,
    })
  );
  dome.position.y = 1.74;
  g.add(dome);

  // 4 Solar fins
  const panelMat = stdMat(0x1e3a8a, { roughness: 0.25, metalness: 0.7 });
  const frameMat = stdMat(0x94a3b8, { roughness: 0.4, metalness: 0.7 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const fin = new THREE.Group();
    fin.rotation.y = a;

    const strut = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.14), frameMat);
    strut.position.set(1.85, 1.1, 0);
    fin.add(strut);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.85), panelMat);
    panel.position.set(2.25, 1.28, 0);
    panel.rotation.z = 0.28;
    fin.add(panel);

    g.add(fin);
  }

  // Comms mast
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.1, 2.2, 6),
    stdMat(0xcbd5e1, { metalness: 0.75 })
  );
  mast.position.set(-0.6, 2.6, -0.5);
  g.add(mast);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    stdMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 2.2 })
  );
  beacon.position.set(-0.6, 3.75, -0.5);
  beacon.name = 'hubBeacon';
  g.add(beacon);

  return g;
}

function buildConverter(): THREE.Group {
  const g = new THREE.Group();

  // Heavy industrial base
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.4, 2.4),
    stdMat(0x334155, { roughness: 0.6, metalness: 0.6 })
  );
  base.position.y = 0.2;
  g.add(base);

  // Main smelter housing
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 1.45, 1.75),
    stdMat(0x64748b, { roughness: 0.48, metalness: 0.65 })
  );
  body.position.set(-0.2, 1.12, 0);
  g.add(body);

  // Sloped intake chute on +X side
  const chute = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.48, 1.1),
    stdMat(0x475569, { roughness: 0.5, metalness: 0.7 })
  );
  chute.position.set(0.9, 0.62, 0);
  chute.rotation.z = -0.25;
  g.add(chute);

  // Furnace core (pulses bright orange when progress > 0)
  const furnaceCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.75, 1.15),
    stdMat(0xf97316, {
      roughness: 0.25,
      metalness: 0.1,
      emissive: 0xea580c,
      emissiveIntensity: 0.4,
    })
  );
  furnaceCore.position.set(0.32, 1.08, 0);
  furnaceCore.name = 'furnaceCore';
  g.add(furnaceCore);

  // Twin exhaust chimneys
  for (const cz of [-0.5, 0.5]) {
    const stack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.25, 1.25, 8),
      stdMat(0x1e293b, { roughness: 0.6, metalness: 0.7 })
    );
    stack.position.set(-0.65, 2.35, cz);
    g.add(stack);
  }

  return g;
}

function buildPowerStation(): THREE.Group {
  const g = new THREE.Group();

  // Base charging platform
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 2.1, 0.3, 8),
    stdMat(0x334155, { roughness: 0.5, metalness: 0.65 })
  );
  base.position.y = 0.15;
  g.add(base);

  // Glowing charge pad circle
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.25, 0.06, 12),
    stdMat(0x10b981, {
      emissive: 0x059669,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  pad.position.y = 0.32;
  g.add(pad);

  // Twin energy pylons
  const pylonMat = stdMat(0xcbd5e1, { roughness: 0.35, metalness: 0.7 });
  for (const pz of [-1.25, 1.25]) {
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 2.6, 6), pylonMat);
    pylon.position.set(0, 1.55, pz);
    g.add(pylon);

    const cap = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      stdMat(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 1.8 })
    );
    cap.position.set(0, 2.95, pz);
    g.add(cap);
  }

  // Rotating glowing cyan/emerald energy rings
  const ring1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.07, 6, 18),
    stdMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 2.0, roughness: 0.2 })
  );
  ring1.position.set(0, 1.95, 0);
  ring1.name = 'energyRing1';
  g.add(ring1);

  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.06, 6, 16),
    stdMat(0x34d399, { emissive: 0x10b981, emissiveIntensity: 2.0, roughness: 0.2 })
  );
  ring2.position.set(0, 1.95, 0);
  ring2.rotation.y = Math.PI / 2;
  ring2.name = 'energyRing2';
  g.add(ring2);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    stdMat(0xa7f3d0, { emissive: 0x34d399, emissiveIntensity: 2.2 })
  );
  core.position.set(0, 1.95, 0);
  core.name = 'energyCore';
  g.add(core);

  return g;
}

function buildBotFactory(): THREE.Group {
  const g = new THREE.Group();

  // Base foundation
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.3, 3.0),
    stdMat(0x334155, { roughness: 0.55, metalness: 0.65 })
  );
  base.position.y = 0.15;
  g.add(base);

  // Glowing assembly floor (brightens when progress > 0)
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.08, 2.0),
    stdMat(0x0ea5e9, {
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    })
  );
  floor.position.y = 0.32;
  floor.name = 'assemblyFloor';
  g.add(floor);

  // 4 corner gantry pillars
  const pillarMat = stdMat(0xeab308, { roughness: 0.42, metalness: 0.55 });
  for (const px of [-1.35, 1.35]) {
    for (const pz of [-1.25, 1.25]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.4, 0.28), pillarMat);
      pillar.position.set(px, 1.45, pz);
      g.add(pillar);
    }
  }

  // Overhead gantry beams
  const beamMat = stdMat(0x64748b, { roughness: 0.4, metalness: 0.7 });
  for (const pz of [-1.25, 1.25]) {
    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.26, 0.28), beamMat);
    sideBeam.position.set(0, 2.65, pz);
    g.add(sideBeam);
  }
  const crossBridge = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 2.75), beamMat);
  crossBridge.position.set(0, 2.65, 0);
  g.add(crossBridge);

  // Overhead fabricator head
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.16, 0.45, 6),
    stdMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.2 })
  );
  head.position.set(0, 2.35, 0);
  g.add(head);

  return g;
}

function buildDefenseTower(): THREE.Group {
  const g = new THREE.Group();

  // Elevated hexagonal armored pedestal
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.45, 0.65, 6),
    stdMat(0x334155, { roughness: 0.5, metalness: 0.68 })
  );
  base.position.y = 0.325;
  g.add(base);

  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.92, 1.35, 6),
    stdMat(0x475569, { roughness: 0.45, metalness: 0.7 })
  );
  column.position.y = 1.3;
  g.add(column);

  // Rotating twin-laser turret (faces +X locally)
  const turret = new THREE.Group();
  turret.name = 'turret';
  turret.position.set(0, 2.2, 0);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.52, 0.86),
    stdMat(0x1e293b, { roughness: 0.35, metalness: 0.78 })
  );
  turret.add(head);

  const sensor = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.16, 0.38),
    stdMat(0xf43f5e, { emissive: 0xf43f5e, emissiveIntensity: 1.8 })
  );
  sensor.position.set(0.46, 0.1, 0);
  turret.add(sensor);

  // Twin laser barrels
  const barrelMat = stdMat(0x94a3b8, { roughness: 0.3, metalness: 0.85 });
  const tipMat = stdMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 2.2 });

  for (const bz of [-0.26, 0.26]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 8), barrelMat);
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.set(0.82, -0.04, bz);
    turret.add(barrel);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.16, 8), tipMat);
    tip.rotation.z = -Math.PI / 2;
    tip.position.set(1.38, -0.04, bz);
    turret.add(tip);
  }

  g.add(turret);
  return g;
}

// ============================================================================
// RESOURCES
// ============================================================================

function buildTitaniumOre(): THREE.Group {
  const g = new THREE.Group();
  const mat1 = stdMat(0x7c8ea6, { roughness: 0.42, metalness: 0.72 });
  const mat2 = stdMat(0x52657c, { roughness: 0.5, metalness: 0.68 });

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), mat1);
  c1.position.set(0, 0.34, 0);
  c1.scale.set(1.1, 0.85, 0.95);
  c1.rotation.set(0.3, 0.5, 0.2);
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), mat2);
  c2.position.set(0.32, 0.22, 0.2);
  c2.rotation.set(0.8, 0.2, 0.4);
  g.add(c2);

  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mat1);
  c3.position.set(-0.28, 0.2, -0.18);
  c3.rotation.set(0.2, 1.1, 0.6);
  g.add(c3);

  return g;
}

function buildTitaniumCube(): THREE.Group {
  const g = new THREE.Group();

  const cubeGeo = new THREE.BoxGeometry(0.76, 0.76, 0.76);
  const cube = new THREE.Mesh(
    cubeGeo,
    stdMat(0xdbe4ee, { roughness: 0.2, metalness: 0.88 })
  );
  cube.position.y = 0.38;
  g.add(cube);

  // Subtle cyan edge accent
  const edges = new THREE.EdgesGeometry(cubeGeo);
  const lineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
  const wireframe = new THREE.LineSegments(edges, lineMat);
  wireframe.position.y = 0.38;
  wireframe.scale.setScalar(1.015);
  g.add(wireframe);

  return g;
}

function buildEnergyCrystal(): THREE.Group {
  const g = new THREE.Group();
  const crystalMat = stdMat(0x10b981, {
    roughness: 0.15,
    metalness: 0.1,
    emissive: 0x059669,
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0.88,
  });

  const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.05, 5), crystalMat);
  mainSpire.position.set(0, 0.5, 0);
  mainSpire.name = 'crystalCore';
  g.add(mainSpire);

  const spire2 = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.72, 5), crystalMat);
  spire2.position.set(0.22, 0.32, 0.14);
  spire2.rotation.set(0.25, 0.4, -0.35);
  g.add(spire2);

  const spire3 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.65, 5), crystalMat);
  spire3.position.set(-0.2, 0.3, -0.15);
  spire3.rotation.set(-0.28, 0.9, 0.32);
  g.add(spire3);

  const spire4 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.52, 5), crystalMat);
  spire4.position.set(-0.12, 0.24, 0.22);
  spire4.rotation.set(0.35, 0.2, 0.22);
  g.add(spire4);

  return g;
}

function buildPowerCell(): THREE.Group {
  const g = new THREE.Group();

  const capMat = stdMat(0x475569, { roughness: 0.35, metalness: 0.75 });
  const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.18, 10), capMat);
  bottomCap.position.y = 0.09;
  g.add(bottomCap);

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.18, 10), capMat);
  topCap.position.y = 0.74;
  g.add(topCap);

  const chargeBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.23, 0.48, 10),
    stdMat(0x22c55e, {
      roughness: 0.2,
      metalness: 0.1,
      emissive: 0x22c55e,
      emissiveIntensity: 1.6,
    })
  );
  chargeBand.position.y = 0.42;
  g.add(chargeBand);

  return g;
}

// ============================================================================
// ENEMIES (Facing +X locally)
// ============================================================================

function buildAlienAnt(): THREE.Group {
  const g = new THREE.Group();

  const chitin = stdMat(0x291a24, { roughness: 0.42, metalness: 0.35 });
  const chitinAccent = stdMat(0x4a1d2e, { roughness: 0.45, metalness: 0.3 });

  // Abdomen (-X)
  const abdomen = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), chitinAccent);
  abdomen.position.set(-0.56, 0.44, 0);
  abdomen.scale.set(1.25, 0.85, 0.9);
  g.add(abdomen);

  // Thorax (center)
  const thorax = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), chitin);
  thorax.position.set(0.05, 0.42, 0);
  thorax.scale.set(1.1, 0.85, 0.85);
  g.add(thorax);

  // Head (+X)
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), chitin);
  head.position.set(0.52, 0.46, 0);
  g.add(head);

  // Glowing crimson eyes
  const eyeMat = stdMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 2.2 });
  for (const ez of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), eyeMat);
    eye.position.set(0.66, 0.54, ez);
    g.add(eye);
  }

  // Sharp mandibles (+X)
  const mandibleMat = stdMat(0x9f1239, { roughness: 0.35, metalness: 0.4 });
  for (const mz of [-0.12, 0.12]) {
    const mandible = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 4), mandibleMat);
    mandible.rotation.z = -Math.PI / 2;
    mandible.rotation.y = mz > 0 ? 0.35 : -0.35;
    mandible.position.set(0.84, 0.38, mz);
    g.add(mandible);
  }

  // 6 chitinous legs
  const legXs = [-0.2, 0.05, 0.3];
  for (const lx of legXs) {
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), chitin);
      leg.position.set(lx, 0.24, side * 0.44);
      leg.rotation.x = side * 0.55;
      g.add(leg);
    }
  }

  return g;
}

function buildAlienWasp(): THREE.Group {
  const g = new THREE.Group();

  const chitin = stdMat(0x1f1726, { roughness: 0.38, metalness: 0.4 });
  const stripeMat = stdMat(0x991b1b, { roughness: 0.4, metalness: 0.3 });

  // Thorax
  const thorax = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), chitin);
  thorax.position.set(0.1, 0.18, 0);
  thorax.scale.set(1.2, 0.9, 0.85);
  g.add(thorax);

  // Striped abdomen (-X)
  const abdomen = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 6), stripeMat);
  abdomen.rotation.z = Math.PI / 2;
  abdomen.position.set(-0.52, 0.12, 0);
  g.add(abdomen);

  // Glowing red stinger at rear (-X)
  const stinger = new THREE.Mesh(
    new THREE.ConeGeometry(0.07, 0.35, 5),
    stdMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 2.4 })
  );
  stinger.rotation.z = Math.PI / 2;
  stinger.position.set(-1.08, 0.08, 0);
  g.add(stinger);

  // Head + crimson eyes (+X)
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), chitin);
  head.position.set(0.52, 0.22, 0);
  g.add(head);

  const eyeMat = stdMat(0xf43f5e, { emissive: 0xf43f5e, emissiveIntensity: 2.2 });
  for (const ez of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), eyeMat);
    eye.position.set(0.64, 0.26, ez);
    g.add(eye);
  }

  // Translucent buzzing wings
  const wingMat = stdMat(0xe2e8f0, {
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });

  const wingL = new THREE.Group();
  wingL.name = 'wingL';
  wingL.position.set(0.05, 0.34, -0.18);
  const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.95), wingMat);
  bladeL.position.set(-0.1, 0, -0.45);
  wingL.add(bladeL);
  g.add(wingL);

  const wingR = new THREE.Group();
  wingR.name = 'wingR';
  wingR.position.set(0.05, 0.34, 0.18);
  const bladeR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.95), wingMat);
  bladeR.position.set(-0.1, 0, 0.45);
  wingR.add(bladeR);
  g.add(wingR);

  return g;
}

// ============================================================================
// OBSTACLES
// ============================================================================

function buildRock(entity: EntityState): THREE.Group {
  const g = new THREE.Group();
  const rng = seededRng(entity.seed ?? entity.x * 13 + entity.y * 7);
  const baseRadius = entity.scale ?? Math.max(0.8, entity.radius);

  const palette = [0x8c3f26, 0x7b351f, 0x9c4b2e, 0x6f2d1b];
  const color = palette[Math.floor(rng() * palette.length)];

  const geo = new THREE.DodecahedronGeometry(baseRadius, 0);
  const mesh = new THREE.Mesh(
    geo,
    stdMat(color, { roughness: 0.94, metalness: 0.04, flatShading: true })
  );
  mesh.scale.set(
    0.85 + rng() * 0.4,
    0.55 + rng() * 0.45,
    0.85 + rng() * 0.4
  );
  mesh.position.y = baseRadius * mesh.scale.y * 0.55;
  mesh.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
  g.add(mesh);

  // Secondary smaller boulder chip for silhouette interest
  if (rng() > 0.35) {
    const chip = new THREE.Mesh(
      new THREE.DodecahedronGeometry(baseRadius * 0.45, 0),
      stdMat(0x74311c, { roughness: 0.95, metalness: 0.03, flatShading: true })
    );
    const a = rng() * Math.PI * 2;
    chip.position.set(
      Math.cos(a) * baseRadius * 0.72,
      baseRadius * 0.22,
      Math.sin(a) * baseRadius * 0.72
    );
    chip.rotation.set(rng(), rng(), rng());
    g.add(chip);
  }

  return g;
}

function buildCrater(entity: EntityState): THREE.Group {
  const g = new THREE.Group();
  const r = entity.scale ?? Math.max(1.5, entity.radius);

  // Dark inner crater basin
  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.88, r * 0.72, 0.08, 14),
    stdMat(0x522114, { roughness: 0.96, metalness: 0.02 })
  );
  basin.position.y = 0.02;
  g.add(basin);

  // Raised jagged ochre crater rim
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(r * 0.92, r * 0.16, 5, 14),
    stdMat(0xa14d2c, { roughness: 0.92, metalness: 0.04, flatShading: true })
  );
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1, 0.55);
  rim.position.y = 0.08;
  g.add(rim);

  return g;
}

// ============================================================================
// PUBLIC FACTORIES & DISPOSAL
// ============================================================================

/**
 * Creates a miniature carried-item mesh to attach inside a bot's cargo claw.
 */
export function createCargoMesh(resourceType: ResourceType): THREE.Object3D {
  let mesh: THREE.Group;
  switch (resourceType) {
    case 'TitaniumOre':
      mesh = buildTitaniumOre();
      break;
    case 'TitaniumCube':
      mesh = buildTitaniumCube();
      break;
    case 'EnergyCrystal':
      mesh = buildEnergyCrystal();
      break;
    case 'PowerCell':
      mesh = buildPowerCell();
      break;
  }
  mesh.scale.setScalar(0.55);
  mesh.position.y = -0.18;
  return mesh;
}

function buildSavageMesh(entity: EntityState): THREE.Group | null {
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.55, metalness: 0.65, flatShading: true });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x2b313a, roughness: 0.65, metalness: 0.7, flatShading: true });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.88, flatShading: true });
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0xb89f74, roughness: 0.9, flatShading: true });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb47b39, roughness: 0.45, metalness: 0.7, flatShading: true });
  const redstoneMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.35,
    roughness: 0.25,
    flatShading: true,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.8,
    flatShading: true,
  });

  const group = new THREE.Group();

  switch (entity.type) {
    case 'BaseHub': {
      // Legion Stronghold: riveted steel bastion + timber command loft + smoking chimneys + Redstone core
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.75, 1.5, 8), ironMat);
      base.position.y = 0.75;
      group.add(base);

      const timberLoft = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 2.4), timberMat);
      timberLoft.position.y = 2.2;
      group.add(timberLoft);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.15, 4), darkIronMat);
      roof.position.y = 3.55;
      roof.rotation.y = Math.PI / 4;
      group.add(roof);

      for (const sx of [-1.25, 1.25]) {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.8, 7), darkIronMat);
        stack.position.set(sx, 2.4, -0.85);
        group.add(stack);
      }

      const awning = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 1.1), canvasMat);
      awning.position.set(0, 1.75, 1.65);
      awning.rotation.x = 0.28;
      group.add(awning);

      const hubBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), redstoneMat.clone());
      hubBeacon.name = 'hubBeacon';
      hubBeacon.position.y = 4.35;
      group.add(hubBeacon);
      return group;
    }

    case 'Converter': {
      // Legion Armory / Forge: timber-and-iron smithy with glowing furnace hearth
      const hall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.8, 2.8), timberMat);
      hall.position.y = 0.9;
      group.add(hall);

      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 2.5, 1.2, 4), darkIronMat);
      roof.position.y = 2.35;
      roof.rotation.y = Math.PI / 4;
      group.add(roof);

      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.4, 7), ironMat);
      chimney.position.set(-1.1, 2.2, -0.8);
      group.add(chimney);

      const furnaceCore = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.95, 0.6),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xea580c,
          emissiveIntensity: 0.9,
          roughness: 0.3,
        })
      );
      furnaceCore.name = 'furnaceCore';
      furnaceCore.position.set(0, 0.65, 1.25);
      group.add(furnaceCore);
      return group;
    }

    case 'PowerStation': {
      // Steam Generator / Redstone Condenser: bronze boiler + rotating iron flywheel
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.35, 8), darkIronMat);
      pad.position.y = 0.175;
      group.add(pad);

      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 2.1, 10), bronzeMat);
      boiler.position.y = 1.3;
      group.add(boiler);

      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.11, 6, 16), ironMat);
      ring1.name = 'energyRing1';
      ring1.position.y = 2.2;
      group.add(ring1);

      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), redstoneMat.clone());
      core.name = 'powerCore';
      core.position.y = 2.75;
      group.add(core);
      return group;
    }

    case 'BotFactory': {
      // Siege Workshop: timber gantry + iron roof + glowing assembly deck
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 4.0), darkIronMat);
      deck.position.y = 0.175;
      group.add(deck);

      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(3.1, 0.1, 2.9),
        new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xb45309, emissiveIntensity: 0.45 })
      );
      floor.name = 'assemblyFloor';
      floor.position.y = 0.36;
      group.add(floor);

      for (const px of [-1.8, 1.8]) {
        for (const pz of [-1.6, 1.6]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.9, 0.32), timberMat);
          post.position.set(px, 1.6, pz);
          group.add(post);
        }
      }
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 3.8), ironMat);
      canopy.position.y = 3.1;
      group.add(canopy);
      return group;
    }

    case 'DefenseTower': {
      // Guard Tower: timber-and-steel bastion with rotating ballista turret
      const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.35, 2.2, 6), timberMat);
      legs.position.y = 1.1;
      group.add(legs);

      const parapet = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.95, 0.65, 6), ironMat);
      parapet.position.y = 2.35;
      group.add(parapet);

      const turret = new THREE.Group();
      turret.name = 'turret';
      turret.position.y = 2.85;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.38, 0.5), bronzeMat);
      turret.add(body);
      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 1.9), timberMat);
      bow.position.x = 0.45;
      turret.add(bow);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 6), darkIronMat);
      barrel.rotation.z = -Math.PI / 2;
      barrel.position.x = 0.7;
      turret.add(barrel);
      group.add(turret);
      return group;
    }

    case 'EnergyCrystal': {
      // Iconic glowing crimson Redstone Crystal cluster!
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.55, 5), redstoneMat.clone());
      c1.name = 'crystalCore';
      c1.position.y = 0.75;
      group.add(c1);
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.05, 5), redstoneMat.clone());
      c2.position.set(0.34, 0.45, 0.18);
      c2.rotation.z = -0.35;
      group.add(c2);
      const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95, 5), redstoneMat.clone());
      c3.position.set(-0.3, 0.4, -0.2);
      c3.rotation.z = 0.32;
      group.add(c3);
      return group;
    }

    case 'TitaniumOre': {
      // Gleaming Gold Ore deposit!
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), ironMat);
      rock.position.y = 0.42;
      group.add(rock);
      const vein1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldMat);
      vein1.position.set(0.32, 0.55, 0.22);
      group.add(vein1);
      const vein2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), goldMat);
      vein2.position.set(-0.3, 0.48, -0.2);
      group.add(vein2);
      return group;
    }

    case 'TitaniumCube': {
      // Forged Steel & Gold Bar crate
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.92), ironMat);
      block.position.y = 0.31;
      group.add(block);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.96), goldMat);
      trim.position.y = 0.48;
      group.add(trim);
      return group;
    }

    case 'PowerCell': {
      // Pressurized Redstone Core canister
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.85, 8), bronzeMat);
      can.position.y = 0.425;
      group.add(can);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.28, 8), redstoneMat.clone());
      band.position.y = 0.45;
      group.add(band);
      return group;
    }

    case 'AlienAnt': {
      // Beast Horde Stalker: muscular feral olive-bronze quadruped with dorsal spines
      const beastMat = new THREE.MeshStandardMaterial({ color: 0x5c4a2e, roughness: 0.78, flatShading: true });
      const spineMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65, flatShading: true });
      const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 1.5 });

      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 0.8), beastMat);
      torso.position.y = 0.62;
      group.add(torso);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 0.55), beastMat);
      head.position.set(0.82, 0.75, 0);
      group.add(head);
      for (const ez of [-0.16, 0.16]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), eyeMat);
        eye.position.set(1.12, 0.84, ez);
        group.add(eye);
      }
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 4), spineMat);
        sp.position.set(0.35 - i * 0.4, 1.08, 0);
        sp.rotation.z = 0.35;
        group.add(sp);
      }
      return group;
    }

    case 'AlienWasp': {
      // Beast Horde Tempest: swooping winged forest predator
      const beastMat = new THREE.MeshStandardMaterial({ color: 0x452822, roughness: 0.7, flatShading: true });
      const wingMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6, side: THREE.DoubleSide });
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.45, 6), beastMat);
      body.rotation.z = -Math.PI / 2;
      group.add(body);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 1.55), wingMat);
      wingL.name = 'wingL';
      wingL.position.set(0.1, 0.15, 0.85);
      group.add(wingL);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 1.55), wingMat);
      wingR.name = 'wingR';
      wingR.position.set(0.1, 0.15, -0.85);
      group.add(wingR);
      return group;
    }

    case 'Rock': {
      // Moss-capped weathered grey highland boulder
      const r = Math.max(0.95, entity.radius * 0.85);
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5b6268, roughness: 0.92, flatShading: true });
      const mossMat = new THREE.MeshStandardMaterial({ color: 0x3b6b35, roughness: 0.88, flatShading: true });
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), stoneMat);
      boulder.scale.set(1.1, 0.78, 1.0);
      boulder.position.y = r * 0.45;
      group.add(boulder);
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.72, 0), mossMat);
      moss.scale.set(1.05, 0.35, 1.0);
      moss.position.y = r * 0.88;
      group.add(moss);
      return group;
    }

    case 'Crater': {
      // Overgrown mossy stone hollow
      const r = Math.max(1.8, entity.radius);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.78, r * 0.18, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0x4b5548, roughness: 0.95, flatShading: true })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.1;
      group.add(rim);
      return group;
    }

    default:
      // Ground/flying Legion units use the rich articulated chassis builders (with cargo arms & turrets)
      return null;
  }
}

/**
 * Creates the 3D mesh group for any game EntityState in the Savage: Newerth style.
 */
export function createEntityMesh(entity: EntityState): THREE.Group {
  let group: THREE.Group | null = buildSavageMesh(entity);

  if (!group) {
    switch (entity.type) {
      case 'WheeledGrabber':
        group = buildWheeledGrabber();
        break;
      case 'ScoutDrone':
        group = buildScoutDrone();
        break;
      case 'WingedGrabber':
        group = buildWingedGrabber();
        break;
      case 'Builder':
        group = buildBuilder();
        break;
      case 'Shooter':
        group = buildShooter();
        break;
      case 'BaseHub':
        group = buildBaseHub();
        break;
      case 'Converter':
        group = buildConverter();
        break;
      case 'PowerStation':
        group = buildPowerStation();
        break;
      case 'BotFactory':
        group = buildBotFactory();
        break;
      case 'DefenseTower':
        group = buildDefenseTower();
        break;
      case 'TitaniumOre':
        group = buildTitaniumOre();
        break;
      case 'TitaniumCube':
        group = buildTitaniumCube();
        break;
      case 'EnergyCrystal':
        group = buildEnergyCrystal();
        break;
      case 'PowerCell':
        group = buildPowerCell();
        break;
      case 'AlienAnt':
        group = buildAlienAnt();
        break;
      case 'AlienWasp':
        group = buildAlienWasp();
        break;
      case 'Rock':
        group = buildRock(entity);
        break;
      case 'Crater':
        group = buildCrater(entity);
        break;
    }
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
 * Recursively disposes geometries and materials of a Three.js Object3D tree.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) {
          m.dispose();
        }
      } else {
        obj.material.dispose();
      }
    }
  });
}
