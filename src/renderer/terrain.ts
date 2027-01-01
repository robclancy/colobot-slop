/**
 * Newerth Highland Terrain Builder (Savage: The Battle for Newerth aesthetic).
 *
 * Features:
 * - Lush mossy emerald-green highland terrain textured with our seamless
 *   AI-generated Newerth ground texture (/assets/newerth/terrain.jpg).
 * - Subtle tactical commander grid overlay.
 * - Sunlit perimeter mountain ridges and clustered pine forests ringing the valley.
 */

import * as THREE from 'three';

function seeded(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function createPineTree(scale: number): THREE.Group {
  const tree = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4a3222,
    roughness: 0.92,
    flatShading: true,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.24 * scale, 1.3 * scale, 6), trunkMat);
  trunk.position.y = 0.65 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const foliageColors = [0x1f4d2e, 0x265c36, 0x2f6d3f];
  for (let i = 0; i < 3; i++) {
    const r = (1.15 - i * 0.28) * scale;
    const h = (1.6 - i * 0.22) * scale;
    const coneMat = new THREE.MeshStandardMaterial({
      color: foliageColors[i],
      roughness: 0.85,
      flatShading: true,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), coneMat);
    cone.position.y = (1.5 + i * 0.95) * scale;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);
  }

  return tree;
}

export function createMartianTerrain(worldSize: number): THREE.Group {
  const root = new THREE.Group();
  root.name = 'NewerthTerrain';

  const outerSize = worldSize * 2.5;
  const segs = 56;
  const groundGeo = new THREE.PlaneGeometry(outerSize, outerSize, segs, segs);
  groundGeo.rotateX(-Math.PI / 2);

  const halfPlayable = worldSize / 2;
  const posAttr = groundGeo.attributes.position;

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const dist = Math.max(Math.abs(vx), Math.abs(vz));

    let y = 0;
    if (dist > halfPlayable + 2.5) {
      const edgeFactor = Math.min(1, (dist - (halfPlayable + 2.5)) / (worldSize * 0.48));
      const hillNoise =
        Math.sin(vx * 0.085) * Math.cos(vz * 0.09) * 3.8 +
        Math.sin((vx + vz) * 0.05) * 2.4 +
        seeded(i + 17) * 1.1;
      y = edgeFactor * edgeFactor * (8.5 + hillNoise);
    } else {
      // Very subtle micro-undulation inside playable basin so units stay grounded cleanly
      y = (Math.sin(vx * 0.14) * Math.cos(vz * 0.14)) * 0.05;
    }
    posAttr.setY(i, y);
  }
  groundGeo.computeVertexNormals();

  const texLoader = new THREE.TextureLoader();
  const groundTex = texLoader.load('/assets/newerth/terrain.jpg');
  groundTex.wrapS = THREE.RepeatWrapping;
  groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.repeat.set(Math.max(6, Math.round(outerSize / 16)), Math.max(6, Math.round(outerSize / 16)));

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    color: 0xdbe8d0,
    roughness: 0.92,
    metalness: 0.04,
  });

  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  // Subtle Commander tactical grid inside playable valley
  const gridDivisions = Math.max(8, Math.round(worldSize / 4));
  const grid = new THREE.GridHelper(worldSize, gridDivisions, 0x84cc16, 0x365314);
  grid.position.y = 0.04;
  if (Array.isArray(grid.material)) {
    grid.material.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.16;
    });
  } else {
    grid.material.transparent = true;
    grid.material.opacity = 0.16;
  }
  root.add(grid);

  // Perimeter forest of pine trees surrounding the playable basin
  const treeCount = Math.min(72, Math.round(worldSize * 1.1));
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + seeded(i * 3.1) * 0.12;
    const radius = halfPlayable + 3.2 + seeded(i * 7.3) * 14.0;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const scale = 0.95 + seeded(i * 11.7) * 0.95;
    const tree = createPineTree(scale);
    tree.position.set(tx, 0.2, tz);
    tree.rotation.y = seeded(i * 5.9) * Math.PI * 2;
    root.add(tree);
  }

  return root;
}
