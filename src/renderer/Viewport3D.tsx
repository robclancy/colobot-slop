import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  EntityState,
  EntityType,
  ISimulationEngine,
  LaserBeam,
  ParticleBurst,
  ResourceType,
} from '../types/game';
import { createMartianTerrain } from './terrain';
import { createCargoMesh, createEntityMesh, disposeObject3D } from './meshFactory';
import { onKenneyAssetsReady, preloadKenneyAssets } from './assetLoader';
import { visualStore } from './visualStore';

export interface Viewport3DProps {
  engine: ISimulationEngine;
  selectedEntityId: string | null;
  onSelectEntity: (entityId: string | null) => void;
  showPaths?: boolean;
}

interface EntityRecord {
  group: THREE.Group;
  type: EntityType;
  cargo: ResourceType | null;
  phase: number;
  hpBarGroup: THREE.Group | null;
  hpFillMesh: THREE.Mesh | null;
}

interface BeamRecord {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

interface BurstRecord {
  points: THREE.Points;
  material: THREE.PointsMaterial;
  origin: THREE.Vector3;
  velocities: Float32Array;
  count: number;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

function isFlyingEntity(entity: EntityState): boolean {
  return (
    Boolean(entity.isFlying) ||
    entity.type === 'ScoutDrone' ||
    entity.type === 'WingedGrabber' ||
    entity.type === 'AlienWasp'
  );
}

function createHpBar(): { group: THREE.Group; fill: THREE.Mesh } {
  const group = new THREE.Group();
  const width = 1.4;
  const height = 0.14;

  const bgGeo = new THREE.PlaneGeometry(width + 0.06, height + 0.06);
  const bgMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthTest: false,
  });
  const bg = new THREE.Mesh(bgGeo, bgMat);
  bg.renderOrder = 10;
  group.add(bg);

  const fillGeo = new THREE.PlaneGeometry(width, height);
  fillGeo.translate(width / 2, 0, 0);
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    side: THREE.DoubleSide,
    depthTest: false,
  });
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.position.set(-width / 2, 0, 0.01);
  fill.renderOrder = 11;
  group.add(fill);

  return { group, fill };
}

export const Viewport3D: React.FC<Viewport3DProps> = ({
  engine,
  selectedEntityId,
  onSelectEntity,
  showPaths = true,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectedIdRef = useRef<string | null>(selectedEntityId);
  const onSelectRef = useRef<(entityId: string | null) => void>(onSelectEntity);
  const showPathsRef = useRef<boolean>(showPaths);

  selectedIdRef.current = selectedEntityId;
  onSelectRef.current = onSelectEntity;
  showPathsRef.current = showPaths;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // ------------------------------------------------------------------
    // Scene, Atmosphere & Lighting
    // ------------------------------------------------------------------
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x3a1c15);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0x3a1c15, 0.0072);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 450);
    camera.position.set(0, 32, 36);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 6;
    controls.maxDistance = 140;
    controls.target.set(0, 0, 0);
    controls.update();

    // Warm Martian hemisphere light + directional sun + subtle cool rim light
    const hemiLight = new THREE.HemisphereLight(0xffd2b3, 0x4d2318, 0.9);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffe6cc, 1.85);
    sunLight.position.set(38, 56, 28);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 180;
    const shadowBound = 68;
    sunLight.shadow.camera.left = -shadowBound;
    sunLight.shadow.camera.right = shadowBound;
    sunLight.shadow.camera.top = shadowBound;
    sunLight.shadow.camera.bottom = -shadowBound;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x7dd3fc, 0.35);
    fillLight.position.set(-34, 22, -32);
    scene.add(fillLight);

    // ------------------------------------------------------------------
    // Dynamic Scene Groups & Helpers
    // ------------------------------------------------------------------
    let currentWorldSize = -1;
    let terrainGroup: THREE.Group | null = null;

    const entityRoot = new THREE.Group();
    entityRoot.name = 'Entities';
    scene.add(entityRoot);

    const fxRoot = new THREE.Group();
    fxRoot.name = 'Effects';
    scene.add(fxRoot);

    // Selection ring (pulsing cyan tactical reticle)
    const selectionGroup = new THREE.Group();
    selectionGroup.visible = false;
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 28), innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    selectionGroup.add(innerRing);

    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.2, 28), outerRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    selectionGroup.add(outerRing);
    scene.add(selectionGroup);

    // Selected bot A* path line
    const pathGeo = new THREE.BufferGeometry();
    const pathMat = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const pathLine = new THREE.Line(pathGeo, pathMat);
    pathLine.visible = false;
    pathLine.frustumCulled = false;
    scene.add(pathLine);

    // Tracked maps
    const entityMap = new Map<string, EntityRecord>();
    const beamMap = new Map<string, BeamRecord>();
    const burstMap = new Map<string, BurstRecord>();

    // Shared reusable math objects
    const colorGreen = new THREE.Color(0x22c55e);
    const colorAmber = new THREE.Color(0xf59e0b);
    const colorRed = new THREE.Color(0xef4444);
    const colorCyan = new THREE.Color(0x22d3ee);
    const colorEmerald = new THREE.Color(0x34d399);
    const colorSlate = new THREE.Color(0x475569);
    const tmpColor = new THREE.Color();
    const tmpFrom = new THREE.Vector3();
    const tmpTo = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const tmpMid = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);
    const tmpQuat = new THREE.Quaternion();

    // Shared unit cylinder for laser beams
    const sharedBeamGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 6, 1, true);

    // ------------------------------------------------------------------
    // Click-to-select Raycasting (ignores drags > 5px)
    // ------------------------------------------------------------------
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number; button: number } | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button === 0) {
        pointerDownPos = { x: e.clientX, y: e.clientY, button: e.button };
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDownPos || e.button !== 0) {
        pointerDownPos = null;
        return;
      }

      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (dist > 5) return; // Dragged to orbit/pan

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const targets = Array.from(entityMap.values(), (rec) => rec.group);
      const hits = raycaster.intersectObjects(targets, true);

      let foundId: string | null = null;
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (typeof obj.userData.entityId === 'string') {
            foundId = obj.userData.entityId;
            break;
          }
          obj = obj.parent;
        }
        if (foundId) break;
      }

      onSelectRef.current(foundId);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ------------------------------------------------------------------
    // ResizeObserver
    // ------------------------------------------------------------------
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 1);
        const h = Math.max(Math.floor(entry.contentRect.height), 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // ------------------------------------------------------------------
    // Sync Helpers
    // ------------------------------------------------------------------
    const syncBeams = (beams: LaserBeam[]) => {
      const activeIds = new Set<string>();

      for (const beam of beams) {
        activeIds.add(beam.id);
        let rec = beamMap.get(beam.id);
        if (!rec) {
          const mat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(beam.color),
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const mesh = new THREE.Mesh(sharedBeamGeo, mat);
          fxRoot.add(mesh);
          rec = { mesh, material: mat };
          beamMap.set(beam.id, rec);
        }

        // Map logical (x, y, z) -> Three.js (x, z, -y)
        tmpFrom.set(beam.from.x, beam.from.z, -beam.from.y);
        tmpTo.set(beam.to.x, beam.to.z, -beam.to.y);
        tmpDir.subVectors(tmpTo, tmpFrom);
        const len = Math.max(tmpDir.length(), 0.01);

        tmpMid.addVectors(tmpFrom, tmpTo).multiplyScalar(0.5);
        rec.mesh.position.copy(tmpMid);
        tmpQuat.setFromUnitVectors(upAxis, tmpDir.normalize());
        rec.mesh.quaternion.copy(tmpQuat);

        const lifeRatio = beam.maxTtl > 0 ? Math.max(0, Math.min(1, beam.ttl / beam.maxTtl)) : 1;
        const thickness = 0.65 + lifeRatio * 0.85;
        rec.mesh.scale.set(thickness, len, thickness);
        rec.material.opacity = lifeRatio * 0.95;
      }

      for (const [id, rec] of beamMap.entries()) {
        if (!activeIds.has(id)) {
          fxRoot.remove(rec.mesh);
          rec.material.dispose();
          beamMap.delete(id);
        }
      }
    };

    const syncBursts = (bursts: ParticleBurst[]) => {
      const activeIds = new Set<string>();

      for (const burst of bursts) {
        activeIds.add(burst.id);
        let rec = burstMap.get(burst.id);
        if (!rec) {
          const count = Math.max(4, Math.min(burst.count, 80));
          const positions = new Float32Array(count * 3);
          const velocities = new Float32Array(count * 3);

          const origin = new THREE.Vector3(burst.pos.x, burst.pos.z, -burst.pos.y);

          for (let i = 0; i < count; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const speed = 1.6 + Math.random() * 4.2;
            velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
            velocities[i * 3 + 1] = Math.abs(Math.cos(phi)) * speed * 1.1 + 0.8;
            velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

            positions[i * 3] = origin.x;
            positions[i * 3 + 1] = origin.y;
            positions[i * 3 + 2] = origin.z;
          }

          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

          const mat = new THREE.PointsMaterial({
            color: new THREE.Color(burst.color),
            size: 0.36,
            transparent: true,
            opacity: 1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            sizeAttenuation: true,
          });

          const points = new THREE.Points(geo, mat);
          fxRoot.add(points);

          rec = { points, material: mat, origin, velocities, count };
          burstMap.set(burst.id, rec);
        }

        const lifeRatio = burst.maxTtl > 0 ? Math.max(0, Math.min(1, burst.ttl / burst.maxTtl)) : 0;
        const progress = 1 - lifeRatio;
        const t = progress * 0.75;

        const posAttr = rec.points.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rec.count; i++) {
          const vx = rec.velocities[i * 3];
          const vy = rec.velocities[i * 3 + 1];
          const vz = rec.velocities[i * 3 + 2];

          const px = rec.origin.x + vx * t;
          const py = Math.max(0.05, rec.origin.y + vy * t - 3.6 * t * t);
          const pz = rec.origin.z + vz * t;

          posAttr.setXYZ(i, px, py, pz);
        }
        posAttr.needsUpdate = true;
        rec.material.opacity = lifeRatio;
        rec.material.size = 0.22 + lifeRatio * 0.28;
      }

      for (const [id, rec] of burstMap.entries()) {
        if (!activeIds.has(id)) {
          fxRoot.remove(rec.points);
          rec.points.geometry.dispose();
          rec.material.dispose();
          burstMap.delete(id);
        }
      }
    };

    const updateEntityAnimations = (
      entity: EntityState,
      rec: EntityRecord,
      elapsed: number,
      dt: number
    ) => {
      const { group, phase } = rec;

      // 1. Battery pack glow on bots
      if (entity.category === 'bot') {
        const batteryMesh = group.getObjectByName('batteryGlow');
        if (batteryMesh instanceof THREE.Mesh && batteryMesh.material instanceof THREE.MeshStandardMaterial) {
          const ratio = entity.maxEnergy > 0 ? Math.max(0, Math.min(1, entity.energy / entity.maxEnergy)) : 1;
          if (ratio > 0.5) {
            tmpColor.lerpColors(colorAmber, colorGreen, (ratio - 0.5) * 2);
          } else {
            tmpColor.lerpColors(colorRed, colorAmber, ratio * 2);
          }
          batteryMesh.material.color.copy(tmpColor);
          batteryMesh.material.emissive.copy(tmpColor);
          batteryMesh.material.emissiveIntensity =
            ratio < 0.2 ? 0.9 + Math.sin(elapsed * 10) * 0.7 : 1.45;
        }

        // Script status LED
        const ledMesh = group.getObjectByName('statusLed');
        if (ledMesh instanceof THREE.Mesh && ledMesh.material instanceof THREE.MeshStandardMaterial) {
          switch (entity.scriptStatus) {
            case 'running':
              ledMesh.material.color.copy(colorCyan);
              ledMesh.material.emissive.copy(colorCyan);
              ledMesh.material.emissiveIntensity = 1.3 + Math.sin(elapsed * 6) * 0.6;
              break;
            case 'error':
              ledMesh.material.color.copy(colorRed);
              ledMesh.material.emissive.copy(colorRed);
              ledMesh.material.emissiveIntensity = 1.2 + Math.sin(elapsed * 12) * 0.9;
              break;
            case 'completed':
              ledMesh.material.color.copy(colorEmerald);
              ledMesh.material.emissive.copy(colorEmerald);
              ledMesh.material.emissiveIntensity = 1.4;
              break;
            case 'paused':
              ledMesh.material.color.copy(colorAmber);
              ledMesh.material.emissive.copy(colorAmber);
              ledMesh.material.emissiveIntensity = 1.1;
              break;
            default:
              ledMesh.material.color.copy(colorSlate);
              ledMesh.material.emissive.copy(colorSlate);
              ledMesh.material.emissiveIntensity = 0.25;
              break;
          }
        }
      }

      // 2. Cargo arm extension + carried mini-mesh
      const armProgress = entity.armProgress ?? 0;
      const cargoArm = group.getObjectByName('cargoArm');
      if (cargoArm) {
        if (entity.type === 'WheeledGrabber') {
          cargoArm.rotation.z = -armProgress * 0.35;
          cargoArm.position.x = 0.62 + armProgress * 0.16;
        } else if (entity.type === 'WingedGrabber') {
          cargoArm.position.y = 0.02 - armProgress * 0.22;
        } else if (entity.type === 'Builder') {
          cargoArm.rotation.z = -armProgress * 0.25;
        }
      }

      const nextCargo = entity.cargo ?? null;
      if (rec.cargo !== nextCargo) {
        const cargoMount = group.getObjectByName('cargoMount');
        if (cargoMount) {
          while (cargoMount.children.length > 0) {
            const old = cargoMount.children[0];
            cargoMount.remove(old);
            disposeObject3D(old);
          }
          if (nextCargo) {
            const mini = createCargoMesh(nextCargo);
            mini.traverse((obj) => {
              obj.userData.entityId = entity.id;
            });
            cargoMount.add(mini);
          }
        }
        rec.cargo = nextCargo;
      }

      // 3. Entity-specific animations
      switch (entity.type) {
        case 'ScoutDrone': {
          const dish = group.getObjectByName('radarDish');
          if (dish) dish.rotation.y += dt * 2.5;
          const hoverRing = group.getObjectByName('hoverRing');
          if (hoverRing instanceof THREE.Mesh && hoverRing.material instanceof THREE.MeshStandardMaterial) {
            hoverRing.material.emissiveIntensity = 1.6 + Math.sin(elapsed * 5 + phase * 6) * 0.5;
          }
          break;
        }
        case 'Builder': {
          const beacon = group.getObjectByName('beacon');
          if (beacon) beacon.rotation.y += dt * 5.0;
          const tip = group.getObjectByName('weldingTip');
          if (tip instanceof THREE.Mesh && tip.material instanceof THREE.MeshStandardMaterial) {
            const isWorking = Boolean(entity.currentAction && entity.currentAction.toLowerCase().includes('build'));
            tip.material.emissiveIntensity = isWorking ? 2.5 + Math.sin(elapsed * 24) * 1.2 : 1.0;
          }
          break;
        }
        case 'Shooter':
        case 'DefenseTower': {
          const turret = group.getObjectByName('turret');
          if (turret) {
            const desiredLocalAngle = (entity.aimAngle ?? entity.angle) - entity.angle;
            turret.rotation.y = desiredLocalAngle;
          }
          break;
        }
        case 'PowerStation': {
          const ring1 = group.getObjectByName('energyRing1');
          const ring2 = group.getObjectByName('energyRing2');
          const core = group.getObjectByName('energyCore');
          if (ring1) {
            ring1.rotation.y += dt * 1.4;
            ring1.rotation.x = Math.sin(elapsed * 1.1) * 0.25;
          }
          if (ring2) {
            ring2.rotation.y -= dt * 2.0;
            ring2.rotation.z = Math.cos(elapsed * 1.3) * 0.25;
          }
          if (core) {
            core.rotation.y += dt * 1.8;
            core.position.y = 1.95 + Math.sin(elapsed * 2.8) * 0.1;
          }
          break;
        }
        case 'Converter': {
          const furnace = group.getObjectByName('furnaceCore');
          if (furnace instanceof THREE.Mesh && furnace.material instanceof THREE.MeshStandardMaterial) {
            const active = (entity.progress ?? 0) > 0;
            furnace.material.emissiveIntensity = active
              ? 2.1 + Math.sin(elapsed * 9) * 0.9
              : 0.35;
          }
          break;
        }
        case 'BotFactory': {
          const floor = group.getObjectByName('assemblyFloor');
          if (floor instanceof THREE.Mesh && floor.material instanceof THREE.MeshStandardMaterial) {
            const active = (entity.progress ?? 0) > 0;
            floor.material.emissiveIntensity = active
              ? 1.7 + Math.sin(elapsed * 7) * 0.65
              : 0.3;
          }
          break;
        }
        case 'BaseHub': {
          const hubBeacon = group.getObjectByName('hubBeacon');
          if (hubBeacon instanceof THREE.Mesh && hubBeacon.material instanceof THREE.MeshStandardMaterial) {
            hubBeacon.material.emissiveIntensity = 1.4 + Math.sin(elapsed * 3.5) * 1.0;
          }
          break;
        }
        case 'AlienWasp': {
          const wingL = group.getObjectByName('wingL');
          const wingR = group.getObjectByName('wingR');
          const flap = Math.sin(elapsed * 44 + phase * 10) * 0.48;
          if (wingL) wingL.rotation.x = flap;
          if (wingR) wingR.rotation.x = -flap;
          break;
        }
        case 'EnergyCrystal': {
          const crystal = group.getObjectByName('crystalCore');
          if (crystal instanceof THREE.Mesh && crystal.material instanceof THREE.MeshStandardMaterial) {
            crystal.material.emissiveIntensity = 1.3 + Math.sin(elapsed * 3.0 + phase * 6) * 0.35;
          }
          break;
        }
        default:
          break;
      }

      // 4. Floating HP bar when damaged
      const isDamaged =
        entity.category !== 'obstacle' &&
        entity.category !== 'resource' &&
        entity.maxHp > 0 &&
        entity.hp < entity.maxHp;

      if (isDamaged) {
        if (!rec.hpBarGroup) {
          const { group: barGroup, fill } = createHpBar();
          const barY = entity.category === 'building' ? 3.2 : 1.75;
          barGroup.position.set(0, barY, 0);
          group.add(barGroup);
          rec.hpBarGroup = barGroup;
          rec.hpFillMesh = fill;
        }
        const hpRatio = Math.max(0, Math.min(1, entity.hp / entity.maxHp));
        if (rec.hpFillMesh) {
          rec.hpFillMesh.scale.x = Math.max(0.001, hpRatio);
          const mat = rec.hpFillMesh.material as THREE.MeshBasicMaterial;
          if (hpRatio > 0.5) mat.color.copy(colorGreen);
          else if (hpRatio > 0.25) mat.color.copy(colorAmber);
          else mat.color.copy(colorRed);
        }
        rec.hpBarGroup.visible = true;
        rec.hpBarGroup.quaternion.copy(group.quaternion).invert().multiply(camera.quaternion);
      } else if (rec.hpBarGroup) {
        rec.hpBarGroup.visible = false;
      }
    };

    // ------------------------------------------------------------------
    // Open-Source CC0 Kenney Asset Preload & Screeps Visual Debug Group
    // ------------------------------------------------------------------
    const visualOverlayGroup = new THREE.Group();
    visualOverlayGroup.name = 'VisualOverlayGroup';
    scene.add(visualOverlayGroup);

    const unsubKenney = onKenneyAssetsReady(() => {
      // Upgrade all active meshes to loaded CC0 Kenney models
      for (const rec of entityMap.values()) {
        entityRoot.remove(rec.group);
        disposeObject3D(rec.group);
      }
      entityMap.clear();
    });
    void preloadKenneyAssets();

    // ------------------------------------------------------------------
    // Animation Loop
    // ------------------------------------------------------------------
    let animFrameId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const animate = (now: number) => {
      animFrameId = requestAnimationFrame(animate);

      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      const snapshot = engine.getSnapshot();

      // Build or rebuild terrain if worldSize changed
      if (snapshot.worldSize !== currentWorldSize) {
        if (terrainGroup) {
          scene.remove(terrainGroup);
          disposeObject3D(terrainGroup);
        }
        currentWorldSize = snapshot.worldSize;
        terrainGroup = createMartianTerrain(currentWorldSize);
        scene.add(terrainGroup);
      }

      // Render Screeps-style 3D visual debug shapes (lines & circles)
      while (visualOverlayGroup.children.length > 0) {
        const child = visualOverlayGroup.children[0];
        visualOverlayGroup.remove(child);
        disposeObject3D(child);
      }
      const activeVisuals = visualStore.getActive();
      for (const v of activeVisuals) {
        if (v.kind === 'line') {
          const pts = [
            new THREE.Vector3(v.x1, 0.28, -v.y1),
            new THREE.Vector3(v.x2, 0.28, -v.y2),
          ];
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          const mat = new THREE.LineBasicMaterial({ color: v.color, transparent: true, opacity: 0.9 });
          visualOverlayGroup.add(new THREE.Line(geo, mat));
        } else {
          const geo = new THREE.RingGeometry(Math.max(0.1, v.radius - 0.12), v.radius, 36);
          const mat = new THREE.MeshBasicMaterial({
            color: v.color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85,
          });
          const ring = new THREE.Mesh(geo, mat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(v.x, 0.12, -v.y);
          visualOverlayGroup.add(ring);
        }
      }

      // Sync entities
      const activeIds = new Set<string>();
      let selectedEntity: EntityState | null = null;
      const currentSelectedId = selectedIdRef.current;

      for (const entity of snapshot.entities) {
        activeIds.add(entity.id);
        if (entity.id === currentSelectedId) {
          selectedEntity = entity;
        }

        let rec = entityMap.get(entity.id);
        if (rec && rec.type !== entity.type) {
          entityRoot.remove(rec.group);
          disposeObject3D(rec.group);
          entityMap.delete(entity.id);
          rec = undefined;
        }

        if (!rec) {
          const group = createEntityMesh(entity);
          entityRoot.add(group);
          rec = {
            group,
            type: entity.type,
            cargo: null,
            phase: hashString(entity.id) * Math.PI * 2,
            hpBarGroup: null,
            hpFillMesh: null,
          };
          entityMap.set(entity.id, rec);
        }

        // Coordinate mapping: logical (x, y, z) -> Three.js (x, z, -y)
        const hoverOffset = isFlyingEntity(entity)
          ? Math.sin(elapsed * 3.4 + rec.phase) * 0.22
          : 0;
        rec.group.position.set(entity.x, entity.z + hoverOffset, -entity.y);
        // Logical angle -> Three.js rotation.y = angle
        rec.group.rotation.y = entity.angle;

        updateEntityAnimations(entity, rec, elapsed, dt);
      }

      // Dispose removed entities
      for (const [id, rec] of entityMap.entries()) {
        if (!activeIds.has(id)) {
          entityRoot.remove(rec.group);
          disposeObject3D(rec.group);
          entityMap.delete(id);
        }
      }

      // Selection ring pulse
      if (selectedEntity) {
        selectionGroup.visible = true;
        selectionGroup.position.set(selectedEntity.x, 0.08, -selectedEntity.y);
        const pulse = 1 + Math.sin(elapsed * 5.2) * 0.07;
        const ringScale = Math.max(0.9, selectedEntity.radius * 1.45) * pulse;
        selectionGroup.scale.setScalar(ringScale);
        innerRingMat.opacity = 0.72 + Math.sin(elapsed * 5.2) * 0.2;
        outerRingMat.opacity = 0.25 + Math.cos(elapsed * 5.2) * 0.14;
      } else {
        selectionGroup.visible = false;
      }

      // Optional A* path line for selected bot
      if (
        showPathsRef.current &&
        selectedEntity &&
        selectedEntity.path &&
        selectedEntity.path.length > 0
      ) {
        const pathY = isFlyingEntity(selectedEntity) ? Math.max(0.3, selectedEntity.z) : 0.26;
        const pts: number[] = [selectedEntity.x, pathY, -selectedEntity.y];
        for (const wp of selectedEntity.path) {
          pts.push(wp.x, pathY, -wp.y);
        }
        pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        pathGeo.computeBoundingSphere();
        pathLine.visible = true;
      } else {
        pathLine.visible = false;
      }

      // Sync combat beams & particle bursts
      syncBeams(snapshot.beams);
      syncBursts(snapshot.bursts);

      controls.update();
      renderer.render(scene, camera);
    };

    animFrameId = requestAnimationFrame(animate);

    // ------------------------------------------------------------------
    // Cleanup
    // ------------------------------------------------------------------
    return () => {
      unsubKenney();
      cancelAnimationFrame(animFrameId);
      disposeObject3D(visualOverlayGroup);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();

      if (terrainGroup) {
        disposeObject3D(terrainGroup);
      }
      for (const rec of entityMap.values()) {
        disposeObject3D(rec.group);
      }
      entityMap.clear();

      for (const rec of beamMap.values()) {
        rec.material.dispose();
      }
      beamMap.clear();
      sharedBeamGeo.dispose();

      for (const rec of burstMap.values()) {
        rec.points.geometry.dispose();
        rec.material.dispose();
      }
      burstMap.clear();

      disposeObject3D(selectionGroup);
      pathGeo.dispose();
      pathMat.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [engine]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: '#3a1c15',
        userSelect: 'none',
      }}
    />
  );
};
