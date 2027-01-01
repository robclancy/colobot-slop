import * as THREE from 'three';

/**
 * Simple deterministic pseudo-random generator (mulberry32)
 * so the Martian terrain and canyon perimeter are consistent across reloads.
 */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Smooth multi-octave trigonometric heightfield for Martian undulations.
 */
function sampleNoise(x: number, z: number): number {
  const n1 = Math.sin(x * 0.055 + 0.4) * Math.cos(z * 0.055 - 0.7);
  const n2 = Math.sin((x * 0.13 - z * 0.09) + 1.2) * 0.45;
  const n3 = Math.cos((x * 0.24 + z * 0.21) - 0.5) * 0.22;
  return n1 + n2 + n3;
}

/**
 * Builds the red/ochre Martian alien planet terrain:
 * - Low-poly undulating ochre/terracotta ground plane with vertex color variation and flat shading
 * - Subtle sci-fi tactical coordinate grid overlay for spatial orientation
 * - Distant low-poly canyon/mesa perimeter ring outside the playable area
 */
export function createMartianTerrain(worldSize: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MartianTerrain';

  const halfPlayable = worldSize / 2;
  const totalExtent = worldSize * 2.6;
  const segments = 96;

  // 1. Low-poly undulating ground plane
  const groundGeo = new THREE.PlaneGeometry(totalExtent, totalExtent, segments, segments);
  groundGeo.rotateX(-Math.PI / 2);

  const posAttr = groundGeo.attributes.position as THREE.BufferAttribute;
  const vertexCount = posAttr.count;
  const colors = new Float32Array(vertexCount * 3);

  const colorRust = new THREE.Color(0x9a4427);
  const colorOchre = new THREE.Color(0xc86d3b);
  const colorTerracotta = new THREE.Color(0xb15330);
  const colorDust = new THREE.Color(0xd98f58);
  const colorDarkOxide = new THREE.Color(0x6e2e1c);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < vertexCount; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);

    const maxAxis = Math.max(Math.abs(x), Math.abs(z));
    const radialDist = Math.hypot(x, z);
    const n = sampleNoise(x, z);
    const detail = sampleNoise(x * 2.1 + 17, z * 2.1 - 11);

    // Keep the playable interior very gently undulating near y = 0
    // so ground entities sit cleanly on the surface without clipping.
    let y = n * 0.045 - 0.03;

    if (maxAxis > halfPlayable) {
      const outside = maxAxis - halfPlayable;
      const ramp = Math.min(1, outside / (worldSize * 0.35));
      const smoothRamp = ramp * ramp * (3 - 2 * ramp);
      // Rise into dunes and outer canyon floor
      const ridge = Math.abs(Math.sin(radialDist * 0.08 + n * 1.4));
      y += smoothRamp * (1.8 + ridge * 5.2 + detail * 1.3);
    }

    posAttr.setY(i, y);

    // Vertex color variation: rust, ochre, terracotta, dusty sand, dark oxide
    const colorMix = (n + 1.7) / 3.4; // ~0..1
    const patchMix = (detail + 1.7) / 3.4;

    if (colorMix < 0.35) {
      tmpColor.lerpColors(colorRust, colorTerracotta, colorMix / 0.35);
    } else if (colorMix < 0.72) {
      tmpColor.lerpColors(colorTerracotta, colorOchre, (colorMix - 0.35) / 0.37);
    } else {
      tmpColor.lerpColors(colorOchre, colorDust, Math.min(1, (colorMix - 0.72) / 0.28));
    }

    if (patchMix < 0.25) {
      tmpColor.lerp(colorDarkOxide, (0.25 - patchMix) * 1.4);
    }

    // Darken slightly in the distant outer ring for depth
    if (maxAxis > halfPlayable + 6) {
      const distFactor = Math.min(0.4, (maxAxis - halfPlayable - 6) / (worldSize * 1.2));
      tmpColor.lerp(colorDarkOxide, distFactor);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Convert to non-indexed for crisp low-poly flat shading facets
  const flatGroundGeo = groundGeo.toNonIndexed();
  groundGeo.dispose();
  flatGroundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.93,
    metalness: 0.04,
  });

  const groundMesh = new THREE.Mesh(flatGroundGeo, groundMat);
  groundMesh.receiveShadow = true;
  groundMesh.name = 'MartianGround';
  group.add(groundMesh);

  // 2. Subtle sci-fi tactical coordinate grid overlay
  const gridGroup = createTacticalGrid(worldSize);
  group.add(gridGroup);

  // 3. Distant low-poly canyon/mesa perimeter ring
  const perimeterGroup = createMesaPerimeter(worldSize);
  group.add(perimeterGroup);

  return group;
}

function createTacticalGrid(worldSize: number): THREE.Group {
  const gridGroup = new THREE.Group();
  gridGroup.name = 'TacticalGrid';

  const half = worldSize / 2;
  const gridY = 0.045;
  const minorStep = 5;
  const majorStep = 10;

  const minorPoints: number[] = [];
  const majorPoints: number[] = [];

  for (let coord = -half; coord <= half + 0.001; coord += minorStep) {
    const c = Math.round(coord);
    const isMajor = c % majorStep === 0;
    const target = isMajor ? majorPoints : minorPoints;

    // Line parallel to X
    target.push(-half, gridY, c, half, gridY, c);
    // Line parallel to Z
    target.push(c, gridY, -half, c, gridY, half);
  }

  const minorGeo = new THREE.BufferGeometry();
  minorGeo.setAttribute('position', new THREE.Float32BufferAttribute(minorPoints, 3));
  const minorMat = new THREE.LineBasicMaterial({
    color: 0xffc899,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
  });
  gridGroup.add(new THREE.LineSegments(minorGeo, minorMat));

  const majorGeo = new THREE.BufferGeometry();
  majorGeo.setAttribute('position', new THREE.Float32BufferAttribute(majorPoints, 3));
  const majorMat = new THREE.LineBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  gridGroup.add(new THREE.LineSegments(majorGeo, majorMat));

  // Perimeter border highlight
  const borderPoints = [
    -half, gridY + 0.02, -half, half, gridY + 0.02, -half,
    half, gridY + 0.02, -half, half, gridY + 0.02, half,
    half, gridY + 0.02, half, -half, gridY + 0.02, half,
    -half, gridY + 0.02, half, -half, gridY + 0.02, -half,
  ];
  const borderGeo = new THREE.BufferGeometry();
  borderGeo.setAttribute('position', new THREE.Float32BufferAttribute(borderPoints, 3));
  const borderMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  gridGroup.add(new THREE.LineSegments(borderGeo, borderMat));

  // Subtle origin crosshair marker at (0, 0)
  const crossSize = 1.6;
  const crossPoints = [
    -crossSize, gridY + 0.03, 0, crossSize, gridY + 0.03, 0,
    0, gridY + 0.03, -crossSize, 0, gridY + 0.03, crossSize,
  ];
  const crossGeo = new THREE.BufferGeometry();
  crossGeo.setAttribute('position', new THREE.Float32BufferAttribute(crossPoints, 3));
  const crossMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  gridGroup.add(new THREE.LineSegments(crossGeo, crossMat));

  return gridGroup;
}

function createMesaPerimeter(worldSize: number): THREE.Group {
  const perimeter = new THREE.Group();
  perimeter.name = 'MesaPerimeter';

  const rng = createRng(42079);
  const half = worldSize / 2;

  const mesaPalette = [0x8b3a22, 0x7c321d, 0x9c4829, 0x6b2a19, 0xa85532];
  const mesaCount = 44;

  for (let i = 0; i < mesaCount; i++) {
    const angle = (i / mesaCount) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    // Push outside the square playable boundary
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const boxEdgeDist = half / Math.max(Math.abs(cos), Math.abs(sin));
    const dist = boxEdgeDist + 12 + rng() * (worldSize * 0.42);

    const x = cos * dist;
    const z = sin * dist;

    const isSpire = rng() < 0.28;
    const color = mesaPalette[Math.floor(rng() * mesaPalette.length)];
    const mat = new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
      roughness: 0.94,
      metalness: 0.03,
    });

    if (isSpire) {
      // Jagged Martian rock spire
      const radius = 3.5 + rng() * 5.5;
      const height = 9 + rng() * 14;
      const geo = new THREE.ConeGeometry(radius, height, 5 + Math.floor(rng() * 3));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, height * 0.45, z);
      mesh.rotation.y = rng() * Math.PI * 2;
      mesh.scale.set(1 + rng() * 0.6, 1, 0.7 + rng() * 0.7);
      mesh.receiveShadow = true;
      perimeter.add(mesh);
    } else {
      // Flat-topped stepped mesa
      const topRadius = 4 + rng() * 7;
      const bottomRadius = topRadius * (1.35 + rng() * 0.45);
      const height = 6 + rng() * 13;
      const sides = 6 + Math.floor(rng() * 3);
      const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, height, sides);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, height * 0.42, z);
      mesh.rotation.y = rng() * Math.PI * 2;
      mesh.scale.set(1 + rng() * 0.8, 1, 0.75 + rng() * 0.7);
      mesh.receiveShadow = true;
      perimeter.add(mesh);

      // Optional upper mesa step
      if (rng() < 0.55) {
        const capHeight = 2.5 + rng() * 4.5;
        const capGeo = new THREE.CylinderGeometry(
          topRadius * 0.55,
          topRadius * 0.85,
          capHeight,
          sides
        );
        const capMat = new THREE.MeshStandardMaterial({
          color: 0xb05734,
          flatShading: true,
          roughness: 0.92,
          metalness: 0.03,
        });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(
          x + (rng() - 0.5) * 2.5,
          height * 0.82 + capHeight * 0.4,
          z + (rng() - 0.5) * 2.5
        );
        cap.rotation.y = mesh.rotation.y + 0.3;
        cap.scale.copy(mesh.scale);
        perimeter.add(cap);
      }
    }
  }

  return perimeter;
}
