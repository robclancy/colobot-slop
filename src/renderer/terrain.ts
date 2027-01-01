/**
 * Organic Newerth Highland Terrain Builder matching Savage: The Battle for Newerth (g01, g08, g35):
 * - Sunlit dusty olive-green grass blending smoothly into sandy ochre dirt trails & base clearing
 * - Multi-tiered jagged pine conifers & multi-clustered organic autumn broadleaf trees (no single-sphere/block trees!)
 * - Surrounding rolling highland mountain ridges
 */

import * as THREE from 'three';

function seeded(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function displaceTreeGeo(geo: THREE.BufferGeometry, amt: number, seed: number): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = Math.sin(vx * 3.9 + seed) * Math.cos(vy * 3.1 + seed) * Math.sin(vz * 4.3);
    pos.setXYZ(i, vx * (1 + n * amt), vy * (1 + n * amt * 0.5), vz * (1 + n * amt));
  }
  geo.computeVertexNormals();
  return geo;
}

function createPineTree(scale: number, seed: number): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * scale, 0.3 * scale, 2.2 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x4b3320, roughness: 0.94 })
  );
  trunk.position.y = 1.1 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // 5 layered irregular conifer tiers (matches tall pines in g01.jpg & g35.jpg)
  const tones = [0x263f1e, 0x2d4a22, 0x345526, 0x3c5f2a, 0x456b2e];
  for (let i = 0; i < 5; i++) {
    const r = (1.45 - i * 0.24) * scale;
    const h = (1.55 - i * 0.16) * scale;
    const cone = new THREE.Mesh(
      displaceTreeGeo(new THREE.ConeGeometry(r, h, 8, 2), 0.14, seed + i * 3),
      new THREE.MeshStandardMaterial({ color: tones[i], roughness: 0.9, flatShading: true })
    );
    cone.position.y = (1.85 + i * 0.85) * scale;
    cone.rotation.y = i * 0.7;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);
  }
  return tree;
}

function createBroadleafTree(scale: number, isGolden: boolean, seed: number): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16 * scale, 0.32 * scale, 2.1 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x4c3522, roughness: 0.94 })
  );
  trunk.position.y = 1.05 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // Multi-clustered organic autumn canopy (rust-red / golden-ochre like g35.jpg & g26.jpg)
  const palette = isGolden ? [0xb5862e, 0x9f7324, 0xc49539] : [0x9c3f1e, 0x853218, 0xb34b24];
  const clusters: [number, number, number, number][] = [
    [0, 2.8, 0, 1.3],
    [0.7, 2.45, 0.45, 0.95],
    [-0.65, 2.55, -0.35, 1.02],
    [0.15, 3.35, -0.3, 0.88],
  ];
  clusters.forEach(([cx, cy, cz, cr], idx) => {
    const puff = new THREE.Mesh(
      displaceTreeGeo(new THREE.DodecahedronGeometry(cr * scale, 1), 0.22, seed + idx * 5),
      new THREE.MeshStandardMaterial({
        color: palette[idx % palette.length],
        roughness: 0.9,
        flatShading: true,
      })
    );
    puff.position.set(cx * scale, cy * scale, cz * scale);
    puff.castShadow = true;
    puff.receiveShadow = true;
    tree.add(puff);
  });
  return tree;
}

export function createMartianTerrain(worldSize: number): THREE.Group {
  const root = new THREE.Group();
  root.name = 'NewerthTerrain';

  const outerSize = worldSize * 2.5;
  const segs = 64;
  const groundGeo = new THREE.PlaneGeometry(outerSize, outerSize, segs, segs);
  groundGeo.rotateX(-Math.PI / 2);

  const halfPlayable = worldSize / 2;
  const posAttr = groundGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const grassColor = new THREE.Color(0x7c8d45);
  const dirtColor = new THREE.Color(0xb89d72);
  const ridgeColor = new THREE.Color(0x746b47);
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
        Math.sin(vx * 0.085) * Math.cos(vz * 0.09) * 4.2 +
        Math.sin((vx + vz) * 0.05) * 2.6 +
        seeded(i + 17) * 1.1;
      y = edgeFactor * edgeFactor * (9.5 + hillNoise);
      tmpColor.copy(grassColor).lerp(ridgeColor, Math.min(1, edgeFactor * 1.15));
    } else {
      y = Math.sin(vx * 0.14) * Math.cos(vz * 0.14) * 0.04;
      const clearingFactor = Math.max(0, 1 - radial / 13.0);
      const roadX = Math.max(0, 1 - Math.abs(vz) / 3.2) * 0.45;
      const roadZ = Math.max(0, 1 - Math.abs(vx) / 3.2) * 0.45;
      const patchNoise = Math.max(0, Math.sin(vx * 0.16) * Math.cos(vz * 0.15) - 0.2) * 0.55;
      const dirtMix = Math.min(0.76, clearingFactor * 0.62 + Math.max(roadX, roadZ) + patchNoise);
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
  groundTex.repeat.set(Math.max(8, Math.round(outerSize / 14)), Math.max(8, Math.round(outerSize / 14)));

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });

  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  // Mixed tall conifers & autumn broadleaf trees ringing the valley
  const treeCount = Math.min(72, Math.round(worldSize * 1.1));
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + seeded(i * 3.1) * 0.12;
    const radius = halfPlayable + 3.2 + seeded(i * 7.3) * 14.0;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const scale = 0.95 + seeded(i * 11.7) * 0.95;
    const kind = seeded(i * 19.3);
    const tree =
      kind < 0.62 ? createPineTree(scale, i * 13) : createBroadleafTree(scale, kind < 0.84, i * 17);
    tree.position.set(tx, 0.2, tz);
    tree.rotation.y = seeded(i * 5.9) * Math.PI * 2;
    root.add(tree);
  }

  return root;
}
