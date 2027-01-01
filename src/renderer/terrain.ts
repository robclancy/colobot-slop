/**
 * Newerth Highland Terrain Builder matching Savage: The Battle for Newerth / Savage XR:
 * - Warm sunlit olive-green grass blending into sandy ochre dirt clearings around the base
 * - Tall dark pines AND golden/autumn-orange broadleaf trees ringing the valley
 * - Rolling sunlit highland ridges surrounding the playable battlefield
 */

import * as THREE from 'three';

function seeded(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function createPineTree(scale: number): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15 * scale, 0.26 * scale, 1.5 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0x543822, roughness: 0.92, flatShading: true })
  );
  trunk.position.y = 0.75 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const foliageColors = [0x2a4e26, 0x355e2c, 0x416e32];
  for (let i = 0; i < 3; i++) {
    const r = (1.2 - i * 0.28) * scale;
    const h = (1.75 - i * 0.24) * scale;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 7),
      new THREE.MeshStandardMaterial({ color: foliageColors[i], roughness: 0.85, flatShading: true })
    );
    cone.position.y = (1.65 + i * 1.0) * scale;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);
  }
  return tree;
}

function createAutumnTree(scale: number, isGolden: boolean): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.3 * scale, 1.8 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0x4f3520, roughness: 0.92, flatShading: true })
  );
  trunk.position.y = 0.9 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const color = isGolden ? 0xc8952e : 0xb34c26;
  const canopy = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.35 * scale, 0),
    new THREE.MeshStandardMaterial({ color, roughness: 0.86, flatShading: true })
  );
  canopy.scale.set(1.15, 0.88, 1.1);
  canopy.position.y = 2.55 * scale;
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  tree.add(canopy);
  return tree;
}

export function createMartianTerrain(worldSize: number): THREE.Group {
  const root = new THREE.Group();
  root.name = 'NewerthTerrain';

  const outerSize = worldSize * 2.5;
  const segs = 60;
  const groundGeo = new THREE.PlaneGeometry(outerSize, outerSize, segs, segs);
  groundGeo.rotateX(-Math.PI / 2);

  const halfPlayable = worldSize / 2;
  const posAttr = groundGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const grassColor = new THREE.Color(0x8ea352);
  const dirtColor = new THREE.Color(0xc9b082);
  const ridgeColor = new THREE.Color(0x7c7b48);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const dist = Math.max(Math.abs(vx), Math.abs(vz));
    const radial = Math.hypot(vx, vz);

    let y = 0;
    if (dist > halfPlayable + 2.5) {
      const edgeFactor = Math.min(1, (dist - (halfPlayable + 2.5)) / (worldSize * 0.48));
      const hillNoise =
        Math.sin(vx * 0.085) * Math.cos(vz * 0.09) * 3.8 +
        Math.sin((vx + vz) * 0.05) * 2.4 +
        seeded(i + 17) * 1.1;
      y = edgeFactor * edgeFactor * (9.0 + hillNoise);
      tmpColor.copy(grassColor).lerp(ridgeColor, Math.min(1, edgeFactor * 1.1));
    } else {
      y = Math.sin(vx * 0.14) * Math.cos(vz * 0.14) * 0.04;
      // Warm sandy ochre base clearing + worn dirt patches (classic Savage RTS ground!)
      const clearingFactor = Math.max(0, 1 - radial / 12.5);
      const patchNoise = Math.max(0, Math.sin(vx * 0.18) * Math.cos(vz * 0.16) - 0.18) * 0.65;
      const dirtMix = Math.min(0.72, clearingFactor * 0.58 + patchNoise);
      tmpColor.copy(grassColor).lerp(dirtColor, dirtMix);
    }

    posAttr.setY(i, y);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();

  const texLoader = new THREE.TextureLoader();
  const groundTex = texLoader.load('/assets/newerth/terrain.jpg');
  groundTex.wrapS = THREE.RepeatWrapping;
  groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.repeat.set(Math.max(7, Math.round(outerSize / 15)), Math.max(7, Math.round(outerSize / 15)));

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.03,
  });

  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  // Mixed pine & golden/autumn-orange Newerth forest surrounding the valley (matching savage_01.jpg & human_rts.jpg)
  const treeCount = Math.min(76, Math.round(worldSize * 1.15));
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + seeded(i * 3.1) * 0.12;
    const radius = halfPlayable + 3.2 + seeded(i * 7.3) * 14.0;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const scale = 0.95 + seeded(i * 11.7) * 0.95;
    const kind = seeded(i * 19.3);
    const tree =
      kind < 0.62 ? createPineTree(scale) : createAutumnTree(scale, kind < 0.84);
    tree.position.set(tx, 0.2, tz);
    tree.rotation.y = seeded(i * 5.9) * Math.PI * 2;
    root.add(tree);
  }

  return root;
}
