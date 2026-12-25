import React, { useEffect, useRef, useState } from 'react';
import { BUNDLED_THREE_REVISION, RoomEnvironment, THREE } from '../core/threeRuntime';
import { ChevronDown, ChevronUp, Cpu, Expand, Minimize2, Sparkles, Waves } from 'lucide-react';
import type { AudioMeterFrame } from '../core/audioEngine';
import { getProceduralPbrSet } from '../core/pbrTextures';
import type { PowerProfile, WorldPhysicsSettings } from '../core/types';
import {
  AAA_3D_WORLDS,
  getPerformanceBudget,
  getWorld3DById,
  type World3DDefinition,
} from '../core/worlds3d';

interface World3DViewportProps {
  worldId: string;
  physics: WorldPhysicsSettings;
  powerProfile: PowerProfile;
  quietMode: boolean;
  getFrame: () => AudioMeterFrame;
  onSelectWorld: (worldId: string) => void;
  onUpdatePhysics: (next: WorldPhysicsSettings) => void;
  onUseAsBackdrop?: () => void;
  isBackdrop?: boolean;
}

// Reusable zero-GC scratch math objects outside render loop
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _color = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function groundHeightAt(x: number, z: number, world: World3DDefinition): number {
  const dist = Math.hypot(x, z);
  const seed = world.index * 1.37;
  if (
    world.archetype === 'neon-megacity' ||
    world.archetype === 'mirror-saltflat' ||
    world.archetype === 'marble-cathedral' ||
    world.archetype === 'cyber-datavault'
  ) {
    return dist > 16 ? (dist - 16) * 0.14 : 0;
  }
  if (world.archetype === 'orbital-station' || world.archetype === 'nebula-ringworld' || world.archetype === 'blackhole-horizon') {
    return -20; // Deep space void
  }
  const ridge = Math.sin(x * 0.14 + seed) * Math.cos(z * 0.14 - seed) * 1.25;
  const bowl = Math.min(6.0, Math.max(0, (dist - 10) * 0.14));
  return ridge * Math.min(1, dist / 9) + bowl - 0.15;
}

interface DynamicInstanceState {
  mesh: THREE.InstancedMesh;
  basePos: Float32Array;
  velY: Float32Array;
  phase: Float32Array;
  baseScale: Float32Array;
  count: number;
  kind: 'ember' | 'pillar' | 'tree' | 'orbit' | 'buoy' | 'crystal' | 'rain' | 'ring';
}

interface WorldRuntime {
  group: THREE.Group;
  heroGroup: THREE.Group;
  waterMesh: THREE.Mesh | null;
  waterBaseY: Float32Array | null;
  terrainMesh: THREE.Mesh | null;
  instances: DynamicInstanceState[];
  accentLights: THREE.PointLight[];
  emissiveMats: THREE.MeshStandardMaterial[];
  skyMat: THREE.ShaderMaterial;
}

function buildSkyDome(topHex: string, horizonHex: string): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uPulse: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform float uPulse;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = clamp(pow(max(0.0, h + 0.12), 0.72), 0.0, 1.0);
        vec3 col = mix(uHorizon * (1.0 + uPulse * 0.25), uTop, t);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), mat);
  return { mesh, mat };
}

/**
 * Builds a composite 3-12 part hero landmark + natural outdoor terrain + instanced physical actors
 * tailored to each of the 20 AAA generative environments.
 */
function buildWorldScene(
  world: World3DDefinition,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  instanceScale: number
): WorldRuntime {
  const group = new THREE.Group();
  const heroGroup = new THREE.Group();
  const instances: DynamicInstanceState[] = [];
  const accentLights: THREE.PointLight[] = [];
  const emissiveMats: THREE.MeshStandardMaterial[] = [];

  const groundPbr = getProceduralPbrSet(world.groundTexture, maxAnisotropy);
  const accentPbr = getProceduralPbrSet(world.accentTexture, maxAnisotropy);

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: groundPbr.map,
    bumpMap: groundPbr.bumpMap,
    bumpScale: 0.22,
    roughnessMap: groundPbr.roughnessMap,
    roughness: groundPbr.roughness,
    metalness: groundPbr.metalness,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: accentPbr.map,
    bumpMap: accentPbr.bumpMap,
    bumpScale: 0.18,
    roughnessMap: accentPbr.roughnessMap,
    roughness: Math.max(0.15, accentPbr.roughness - 0.25), // >=0.25 roughness contrast vs adjacent surfaces
    metalness: Math.min(0.95, accentPbr.metalness + 0.25),
  });

  const emissiveMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(world.emissiveColor),
    emissive: new THREE.Color(world.emissiveColor),
    emissiveIntensity: 1.8,
    roughness: 0.2,
    metalness: 0.3,
  });
  emissiveMats.push(emissiveMat);

  // 1. Sky Dome (horizon-matched)
  const sky = buildSkyDome(world.skyTop, world.skyHorizon);
  group.add(sky.mesh);

  // 2. Sculpted Continuous Terrain (no floating indoor box walls!)
  const isSpace =
    world.archetype === 'orbital-station' ||
    world.archetype === 'nebula-ringworld' ||
    world.archetype === 'blackhole-horizon';

  let terrainMesh: THREE.Mesh | null = null;
  if (!isSpace) {
    const seg = isSoftwareGl ? 36 : 56;
    const tGeo = new THREE.PlaneGeometry(140, 140, seg, seg);
    tGeo.rotateX(-Math.PI / 2);
    const pos = tGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z, world));
    }
    tGeo.computeVertexNormals();
    terrainMesh = new THREE.Mesh(tGeo, groundMat);
    terrainMesh.receiveShadow = !isSoftwareGl;
    group.add(terrainMesh);
  }

  // 3. Reactive Fluid / Lava / Mirror Surface (disjoint Y offset >= 0.04)
  let waterMesh: THREE.Mesh | null = null;
  let waterBaseY: Float32Array | null = null;
  if (world.waterColor) {
    const wSeg = isSoftwareGl ? 24 : 38;
    const wGeo = new THREE.PlaneGeometry(130, 130, wSeg, wSeg);
    wGeo.rotateX(-Math.PI / 2);
    const wPos = wGeo.attributes.position as THREE.BufferAttribute;
    waterBaseY = new Float32Array(wPos.count);
    for (let i = 0; i < wPos.count; i++) waterBaseY[i] = wPos.getY(i);

    const isLava = world.archetype === 'volcanic-caldera';
    const wMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(world.waterColor),
      emissive: isLava ? new THREE.Color('#f97316') : new THREE.Color(world.waterColor),
      emissiveIntensity: isLava ? 1.55 : 0.18,
      roughness: isLava ? 0.32 : 0.08,
      metalness: isLava ? 0.1 : 0.65,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: !isLava,
      opacity: isLava ? 1 : 0.86,
    });
    waterMesh = new THREE.Mesh(wGeo, wMat);
    waterMesh.position.y = world.archetype === 'mirror-saltflat' ? 0.05 : 0.36;
    group.add(waterMesh);
  }

  // 4. Composite 3–12 Part Procedural Hero Landmark (unique architecture per biome family!)
  const addContactShadow = (radius: number, y = 0.03) => {
    const cGeo = new THREE.CircleGeometry(radius, 32);
    cGeo.rotateX(-Math.PI / 2);
    const cMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const disc = new THREE.Mesh(cGeo, cMat);
    disc.position.y = y;
    heroGroup.add(disc);
  };

  if (world.archetype === 'bamboo-shrine') {
    // Kyoto Vermilion Torii Gate (8 composite parts: twin pillars, stone bases, kasagi roof, nuki tie-beam, plaque, lantern)
    const vermilion = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.38, metalness: 0.15 });
    const darkRoof = new THREE.MeshStandardMaterial({ color: '#1e1b18', roughness: 0.65, metalness: 0.2 });
    const pillarGeo = new THREE.CylinderGeometry(0.32, 0.4, 6.2, 16);
    const baseGeo = new THREE.CylinderGeometry(0.54, 0.64, 0.8, 12);
    [-2.4, 2.4].forEach((x) => {
      const p = new THREE.Mesh(pillarGeo, vermilion);
      p.position.set(x, 3.1, 0);
      p.castShadow = !isSoftwareGl;
      heroGroup.add(p);
      const b = new THREE.Mesh(baseGeo, accentMat);
      b.position.set(x, 0.4, 0);
      heroGroup.add(b);
    });
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 0.34), vermilion);
    nuki.position.set(0, 4.9, 0);
    heroGroup.add(nuki);
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.48, 0.62), darkRoof);
    kasagi.position.set(0, 6.2, 0);
    heroGroup.add(kasagi);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, 0.22), accentMat);
    plaque.position.set(0, 5.55, 0);
    heroGroup.add(plaque);
    const lanternCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), emissiveMat);
    lanternCore.position.set(0, 3.6, 0);
    heroGroup.add(lanternCore);
    addContactShadow(4.5, 0.35);
  } else if (world.archetype === 'clockwork-orrery' || world.archetype === 'orbital-station') {
    // Composite 7-part Brass Orrery / Orbital Centrifuge
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 2), emissiveMat);
    core.position.y = 3.2;
    heroGroup.add(core);
    [2.6, 3.8, 5.2].forEach((rad, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.14 + i * 0.03, 14, 48), accentMat);
      ring.position.y = 3.2;
      ring.rotation.set(i * 0.55, i * 0.8, 0.25);
      ring.name = `orbit-ring-${i}`;
      heroGroup.add(ring);
    });
    if (!isSpace) {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 0.9, 24), groundMat);
      plinth.position.y = 0.45;
      heroGroup.add(plinth);
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 3.2, 16), accentMat);
      axle.position.y = 1.6;
      heroGroup.add(axle);
      addContactShadow(3.8, 0.05);
    }
  } else if (world.archetype === 'blackhole-horizon' || world.archetype === 'nebula-ringworld') {
    // Gargantua Singularity or Saturnine Ringworld (6 composite parts)
    const sphereMat =
      world.archetype === 'blackhole-horizon'
        ? new THREE.MeshBasicMaterial({ color: 0x000000 })
        : new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: accentPbr.map,
            roughness: 0.48,
            metalness: 0.18,
          });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(2.3, 32, 24), sphereMat);
    sphere.position.y = 2.6;
    heroGroup.add(sphere);

    const disk = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.55, 16, 64), emissiveMat);
    disk.position.y = 2.6;
    disk.rotation.x = Math.PI * 0.46;
    disk.scale.set(1.25, 1.25, 0.18);
    disk.name = 'accretion-disk';
    heroGroup.add(disk);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.12, 14, 56), emissiveMat);
    halo.position.y = 2.6;
    halo.name = 'photon-halo';
    heroGroup.add(halo);

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.08, 10, 64), accentMat);
    outerRing.position.y = 2.6;
    outerRing.rotation.x = Math.PI * 0.48;
    heroGroup.add(outerRing);
  } else if (world.archetype === 'neon-megacity' || world.archetype === 'cyber-datavault') {
    // Composite Brutalist Arcology Spire + Skybridge + Beacon Crown (8 parts)
    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 3.4), groundMat);
    towerBase.position.y = 1.1;
    heroGroup.add(towerBase);
    const towerMid = new THREE.Mesh(new THREE.BoxGeometry(2.5, 6.2, 2.5), accentMat);
    towerMid.position.y = 5.2;
    towerMid.castShadow = !isSoftwareGl;
    heroGroup.add(towerMid);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.9, 2.6, 8), accentMat);
    crown.position.y = 9.5;
    heroGroup.add(crown);
    [2.6, 4.4, 6.2, 7.6].forEach((y) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.14, 2.62), emissiveMat);
      strip.position.y = y;
      heroGroup.add(strip);
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.16, 10, 32, Math.PI), emissiveMat);
    arch.position.set(0, 0.4, 3.5);
    heroGroup.add(arch);
    addContactShadow(4.2, 0.04);
  } else if (world.archetype === 'storm-ocean') {
    // Iron Atlantic Lighthouse on Basalt Islet (7 composite parts)
    const rock = new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.6, 9), groundMat);
    rock.position.y = 1.1;
    heroGroup.add(rock);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.15, 5.8, 18), accentMat);
    shaft.position.y = 4.5;
    shaft.castShadow = !isSoftwareGl;
    heroGroup.add(shaft);
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.05, 0.35, 18), groundMat);
    gallery.position.y = 7.4;
    heroGroup.add(gallery);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.0, 16), emissiveMat);
    beacon.position.y = 8.0;
    beacon.name = 'lighthouse-beacon';
    heroGroup.add(beacon);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.9, 16), groundMat);
    cap.position.y = 8.95;
    heroGroup.add(cap);
  } else if (world.archetype === 'floating-sanctuary') {
    // Tapered Levitating Island with Ruined Temple Arch (7 parts)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.8, 0.85, 10), groundMat);
    cap.position.y = 3.2;
    heroGroup.add(cap);
    const underside = new THREE.Mesh(new THREE.ConeGeometry(3.8, 4.4, 9), accentMat);
    underside.rotation.x = Math.PI;
    underside.position.y = 0.6;
    heroGroup.add(underside);
    [-1.8, 1.8].forEach((x) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3.4, 12), accentMat);
      col.position.set(x, 5.3, 0);
      heroGroup.add(col);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 0.9), accentMat);
    lintel.position.set(0, 7.1, 0);
    heroGroup.add(lintel);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), emissiveMat);
    crystal.position.set(0, 5.2, 0);
    crystal.name = 'floating-core';
    heroGroup.add(crystal);
  } else {
    // Sculpted Architectural Monolith / Caldera Spire / Marble Shrine / Ferrofluid Reactor (6-8 composite parts)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.8, 1.0, 8), groundMat);
    base.position.y = 0.5;
    heroGroup.add(base);
    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 6.4, 6), accentMat);
    obelisk.position.y = 4.0;
    obelisk.castShadow = !isSoftwareGl;
    heroGroup.add(obelisk);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.11, 12, 40), emissiveMat);
    ringA.position.y = 4.2;
    ringA.rotation.x = Math.PI * 0.38;
    ringA.name = 'harmonic-ring-a';
    heroGroup.add(ringA);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.08, 10, 44), accentMat);
    ringB.position.y = 4.2;
    ringB.rotation.y = Math.PI * 0.25;
    ringB.name = 'harmonic-ring-b';
    heroGroup.add(ringB);
    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.78, 1), emissiveMat);
    crownGem.position.y = 7.9;
    crownGem.name = 'crown-gem';
    heroGroup.add(crownGem);
    addContactShadow(4.2, 0.04);
  }

  group.add(heroGroup);

  // 5. Instanced Environment Actors (1 draw call for 70-130 dynamic physical objects!)
  const count = Math.max(48, Math.round(96 * instanceScale));
  let instGeo: THREE.BufferGeometry;
  let instKind: DynamicInstanceState['kind'] = 'pillar';

  if (world.archetype === 'redwood-sanctuary' || world.archetype === 'bamboo-shrine' || world.archetype === 'aurora-fjord') {
    instGeo = new THREE.CylinderGeometry(0.14, 0.34, 6.2, 8);
    instGeo.translate(0, 3.1, 0); // pivot bottom-center so it sits flush on terrain!
    instKind = 'tree';
  } else if (world.archetype === 'neon-megacity' || world.archetype === 'cyber-datavault' || world.archetype === 'marble-cathedral') {
    instGeo = new THREE.BoxGeometry(1.15, 5.5, 1.15);
    instGeo.translate(0, 2.75, 0);
    instKind = 'pillar';
  } else if (world.archetype === 'crystal-cavern' || world.archetype === 'alpine-glacier' || world.archetype === 'magnetic-forge') {
    instGeo = new THREE.ConeGeometry(0.45, 2.8, 6);
    instGeo.translate(0, 1.4, 0);
    instKind = 'crystal';
  } else if (world.physicsLaw === 'orbital-kepler') {
    instGeo = new THREE.DodecahedronGeometry(0.42, 0);
    instKind = 'orbit';
  } else if (world.physicsLaw === 'fluid-buoyancy') {
    instGeo = new THREE.OctahedronGeometry(0.36, 1);
    instKind = 'buoy';
  } else {
    instGeo = new THREE.DodecahedronGeometry(0.48, 0);
    instKind = 'ember';
  }

  const instMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: accentPbr.map,
    bumpMap: accentPbr.bumpMap,
    bumpScale: 0.14,
    roughness: Math.min(0.9, accentPbr.roughness + 0.08),
    metalness: accentPbr.metalness,
  });

  const instMesh = new THREE.InstancedMesh(instGeo, instMat, count);
  instMesh.frustumCulled = false; // dynamic motion safety per threejs skill
  const basePos = new Float32Array(count * 3);
  const velY = new Float32Array(count);
  const phase = new Float32Array(count);
  const baseScale = new Float32Array(count);
  const baseHueCol = new THREE.Color(world.emissiveColor);
  const neutralCol = new THREE.Color('#cbd5e1');

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 * 3.1 + (i % 7) * 0.35;
    const radius = 5.8 + ((i * 7.31) % 24);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = isSpace
      ? (Math.sin(i * 1.9) * 3.2) + 2.4
      : groundHeightAt(x, z, world);

    basePos[i * 3] = x;
    basePos[i * 3 + 1] = y;
    basePos[i * 3 + 2] = z;
    velY[i] = 0;
    phase[i] = (i * 0.618) % (Math.PI * 2);
    const sc = 0.85 + ((i * 19) % 30) / 100; // ±15% natural variation
    baseScale[i] = sc;

    _dummy.position.set(x, y, z);
    _dummy.scale.setScalar(sc);
    _dummy.rotation.set(0, angle, 0);
    _dummy.updateMatrix();
    instMesh.setMatrixAt(i, _dummy.matrix);

    _color.copy(neutralCol).lerp(baseHueCol, 0.18 + (i % 5) * 0.14);
    instMesh.setColorAt(i, _color);
  }
  instMesh.instanceMatrix.needsUpdate = true;
  if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
  group.add(instMesh);

  instances.push({
    mesh: instMesh,
    basePos,
    velY,
    phase,
    baseScale,
    count,
    kind: instKind,
  });

  // 6. Emissive Atmospheric Particles (ballistic embers / rain streaks / bioluminescent spores)
  const pCount = Math.max(40, Math.round(72 * instanceScale));
  const pGeo =
    world.archetype === 'neon-megacity'
      ? new THREE.BoxGeometry(0.04, 0.9, 0.04)
      : new THREE.SphereGeometry(0.11, 6, 6);
  const pMesh = new THREE.InstancedMesh(pGeo, emissiveMat, pCount);
  pMesh.frustumCulled = false;
  const pBase = new Float32Array(pCount * 3);
  const pVel = new Float32Array(pCount);
  const pPhase = new Float32Array(pCount);
  const pScale = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    pBase[i * 3] = (Math.sin(i * 12.9) * 18);
    pBase[i * 3 + 1] = 0.6 + ((i * 3.7) % 12);
    pBase[i * 3 + 2] = (Math.cos(i * 9.3) * 18);
    pVel[i] = 0.6 + (i % 5) * 0.35;
    pPhase[i] = i * 0.43;
    pScale[i] = 0.7 + (i % 4) * 0.25;
  }
  group.add(pMesh);
  instances.push({
    mesh: pMesh,
    basePos: pBase,
    velY: pVel,
    phase: pPhase,
    baseScale: pScale,
    count: pCount,
    kind: world.archetype === 'neon-megacity' ? 'rain' : 'ember',
  });

  // 7. Focused Audio-Reactive Point Light (capped <= 2 for performance!)
  const coreLight = new THREE.PointLight(new THREE.Color(world.emissiveColor), 4.5, 28, 1.6);
  coreLight.position.set(0, 5.2, 0);
  group.add(coreLight);
  accentLights.push(coreLight);

  return {
    group,
    heroGroup,
    waterMesh,
    waterBaseY,
    terrainMesh,
    instances,
    accentLights,
    emissiveMats,
    skyMat: sky.mat,
  };
}

function disposeGroupResources(group: THREE.Group) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        // Keep cached PBR textures alive in pbrCache; only dispose material objects
        m.dispose();
      });
    }
  });
}

export const World3DViewport: React.FC<World3DViewportProps> = ({
  worldId,
  physics,
  powerProfile,
  quietMode,
  getFrame,
  onSelectWorld,
  onUpdatePhysics,
  onUseAsBackdrop,
  isBackdrop = false,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [gpuCaps, setGpuCaps] = useState<{ software: boolean; webgpu: boolean }>({
    software: false,
    webgpu: false,
  });
  const [contextLost, setContextLost] = useState(false);

  // Mutable refs so React state updates NEVER tear down WebGLRenderer
  const worldRef = useRef<World3DDefinition>(getWorld3DById(worldId));
  const physicsRef = useRef(physics);
  const powerRef = useRef(powerProfile);
  const quietRef = useRef(quietMode);
  const getFrameRef = useRef(getFrame);
  const rippleRef = useRef<{ x: number; z: number; time: number; strength: number }>({
    x: 0,
    z: 0,
    time: -10,
    strength: 0,
  });

  // Orbit camera target & spherical state (exponentially damped!)
  const camSphericalRef = useRef({ theta: 0.25, phi: 1.18, radius: 19, targetTheta: 0.25, targetPhi: 1.18, targetRadius: 19 });
  const dragRef = useRef<{ active: boolean; x: number; y: number; moved: boolean }>({
    active: false,
    x: 0,
    y: 0,
    moved: false,
  });
  const rebuildWorldFnRef = useRef<((def: World3DDefinition) => void) | null>(null);

  useEffect(() => {
    physicsRef.current = physics;
  }, [physics]);
  useEffect(() => {
    powerRef.current = powerProfile;
  }, [powerProfile]);
  useEffect(() => {
    quietRef.current = quietMode;
  }, [quietMode]);
  useEffect(() => {
    getFrameRef.current = getFrame;
  }, [getFrame]);

  useEffect(() => {
    const def = getWorld3DById(worldId);
    worldRef.current = def;
    const dist = Math.hypot(def.cameraPos[0], def.cameraPos[2]);
    camSphericalRef.current.targetRadius = Math.max(12, Math.min(24, dist));
    camSphericalRef.current.targetTheta = Math.atan2(def.cameraPos[0], def.cameraPos[2]);
    camSphericalRef.current.targetPhi = Math.max(0.65, Math.min(1.42, Math.atan2(dist, def.cameraPos[1])));
    rebuildWorldFnRef.current?.(def);
  }, [worldId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
    setGpuCaps({ software: isSoftwareGl, webgpu: hasWebGpu });

    const budget = getPerformanceBudget(powerRef.current, isSoftwareGl, quietRef.current);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        preserveDrawingBuffer: true,
        powerPreference: powerRef.current === 'eco' ? 'low-power' : 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, budget.maxDpr));
    renderer.shadowMap.enabled = budget.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(Math.max(300, container.clientWidth), Math.max(220, container.clientHeight));

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      48,
      Math.max(300, container.clientWidth) / Math.max(220, container.clientHeight),
      0.2,
      240
    );

    // Warm/cool 3-point rig (max 1 shadow caster!)
    const keyLight = new THREE.DirectionalLight(0xffe6c2, 2.2);
    keyLight.position.set(14, 22, 12);
    keyLight.castShadow = budget.enableShadows;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -18;
    keyLight.shadow.camera.right = 18;
    keyLight.shadow.camera.top = 18;
    keyLight.shadow.camera.bottom = -18;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.7);
    rimLight.position.set(-16, 12, -14);
    scene.add(rimLight);

    let activeRuntime: WorldRuntime | null = null;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const mountWorld = (def: World3DDefinition) => {
      if (activeRuntime) {
        scene.remove(activeRuntime.group);
        disposeGroupResources(activeRuntime.group);
        activeRuntime = null;
      }
      scene.background = new THREE.Color(def.fogColor);
      scene.fog = new THREE.FogExp2(def.fogColor, def.fogDensity);
      keyLight.color.set(def.keyLightColor);
      keyLight.intensity = def.keyLightIntensity;
      hemiLight.color.set(def.hemiSky);
      hemiLight.groundColor.set(def.hemiGround);

      const curBudget = getPerformanceBudget(powerRef.current, isSoftwareGl, quietRef.current);
      activeRuntime = buildWorldScene(def, maxAniso, isSoftwareGl, curBudget.instanceScale);
      scene.add(activeRuntime.group);

      // Snap camera to hero establishing shot immediately so frame 1 is never at (0,0,0)
      const dist = Math.hypot(def.cameraPos[0], def.cameraPos[2]);
      const initR = Math.max(12, Math.min(24, dist));
      const initTheta = Math.atan2(def.cameraPos[0], def.cameraPos[2]);
      const initPhi = Math.max(0.65, Math.min(1.25, Math.atan2(dist, Math.max(4, def.cameraPos[1]))));
      camSphericalRef.current = {
        theta: initTheta,
        phi: initPhi,
        radius: initR,
        targetTheta: initTheta,
        targetPhi: initPhi,
        targetRadius: initR,
      };
      const targetY = def.cameraTarget[1];
      camera.position.set(
        Math.sin(initPhi) * Math.sin(initTheta) * initR,
        Math.max(4.5, Math.cos(initPhi) * initR + targetY),
        Math.sin(initPhi) * Math.cos(initTheta) * initR
      );
      camera.lookAt(def.cameraTarget[0], targetY, def.cameraTarget[2]);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
    };

    rebuildWorldFnRef.current = mountWorld;
    mountWorld(worldRef.current);

    // ResizeObserver for crisp responsive viewport
    const resizeObs = new ResizeObserver(() => {
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(180, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const curBudget = getPerformanceBudget(powerRef.current, isSoftwareGl, quietRef.current);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, curBudget.maxDpr));
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    // Pause automatically when scrolled out of viewport or tab is hidden (huge CPU/GPU savings!)
    let isVisible = true;
    const interObs = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    interObs.observe(container);

    // Pointer & Touch Orbit + Tactile Raycast Ripple Physics
    const onPointerDown = (e: PointerEvent) => {
      if (isBackdrop) return;
      canvas.setPointerCapture(e.pointerId);
      dragRef.current = { active: true, x: e.clientX, y: e.clientY, moved: false };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active || isBackdrop) return;
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      if (Math.hypot(dx, dy) > 3) dragRef.current.moved = true;
      dragRef.current.x = e.clientX;
      dragRef.current.y = e.clientY;
      camSphericalRef.current.targetTheta -= dx * 0.0075;
      camSphericalRef.current.targetPhi = Math.max(
        0.55,
        Math.min(1.45, camSphericalRef.current.targetPhi - dy * 0.006)
      );
    };
    const onPointerUp = (e: PointerEvent) => {
      if (isBackdrop) return;
      const wasClick = !dragRef.current.moved;
      dragRef.current.active = false;
      if (wasClick && physicsRef.current.tactileRipple) {
        const rect = canvas.getBoundingClientRect();
        _ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        _raycaster.setFromCamera(_ndc, camera);
        if (_raycaster.ray.intersectPlane(_groundPlane, _vecA)) {
          rippleRef.current = { x: _vecA.x, z: _vecA.z, time: elapsedSec, strength: 1.0 };
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (isBackdrop) return;
      e.preventDefault();
      camSphericalRef.current.targetRadius = Math.max(
        9,
        Math.min(30, camSphericalRef.current.targetRadius + e.deltaY * 0.015)
      );
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // Software-WebGL safe render loop using afterDraw(tick) fenceSync per threejs skill!
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsedSec = 0;
    let smoothBass = 0;
    let smoothMid = 0;
    let smoothHigh = 0;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const curBudget = getPerformanceBudget(powerRef.current, isSoftwareGl, quietRef.current);
      const minInterval = 1000 / curBudget.targetFps;

      if (document.hidden || !isVisible) {
        frameId = window.setTimeout(tick, 220);
        return;
      }

      if (!isSoftwareGl && now - lastTime < minInterval) {
        frameId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.08, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      elapsedSec += dt;

      const frame = getFrameRef.current();
      const phys = physicsRef.current;
      const impulse = phys.audioImpulse / 100;
      const turb = phys.turbulence / 100;
      const grav = phys.gravity;

      // Exponentially smooth audio bands
      const kAudio = 1 - Math.exp(-10 * dt);
      smoothBass += (frame.energyBass - smoothBass) * kAudio;
      smoothMid += (frame.energyMid - smoothMid) * kAudio;
      smoothHigh += (frame.energyHigh - smoothHigh) * kAudio;

      // Camera exponential damping + gentle auto-orbit
      const cam = camSphericalRef.current;
      if (phys.autoOrbit && !dragRef.current.active) {
        cam.targetTheta += dt * (0.14 + smoothMid * 0.25 * impulse);
      }
      const damp = 1 - Math.exp(-6.5 * dt);
      cam.theta += (cam.targetTheta - cam.theta) * damp;
      cam.phi += (cam.targetPhi - cam.phi) * damp;
      cam.radius += (cam.targetRadius - cam.radius) * damp;

      const def = worldRef.current;
      const targetY = def.cameraTarget[1];
      camera.position.set(
        Math.sin(cam.phi) * Math.sin(cam.theta) * cam.radius,
        Math.max(4.2, Math.cos(cam.phi) * cam.radius + targetY),
        Math.sin(cam.phi) * Math.cos(cam.theta) * cam.radius
      );
      camera.lookAt(def.cameraTarget[0], targetY, def.cameraTarget[2]);

      // Update active world physics
      const rt = activeRuntime;
      if (rt) {
        rt.skyMat.uniforms.uPulse.value = smoothBass * impulse;

        // Emissive + point light pulse
        for (const m of rt.emissiveMats) {
          m.emissiveIntensity = 1.2 + smoothBass * 2.8 * impulse + smoothHigh * 0.9;
        }
        for (const l of rt.accentLights) {
          l.intensity = 3.2 + smoothBass * 6.5 * impulse;
        }

        // Hero composite landmark kinematics
        rt.heroGroup.children.forEach((child) => {
          if (child.name.startsWith('orbit-ring-')) {
            const idx = Number(child.name.slice(-1)) || 0;
            child.rotation.z += dt * (0.35 + idx * 0.2 + smoothMid * 1.4 * impulse);
            child.rotation.y += dt * (0.2 + smoothBass * 0.8 * impulse);
          } else if (child.name === 'accretion-disk') {
            child.rotation.z += dt * (0.7 + smoothBass * 2.2 * impulse);
          } else if (child.name === 'photon-halo' || child.name === 'harmonic-ring-a') {
            child.rotation.y += dt * (0.45 + smoothMid * 1.3 * impulse);
            const s = 1 + smoothBass * 0.16 * impulse;
            child.scale.setScalar(s);
          } else if (child.name === 'harmonic-ring-b') {
            child.rotation.x += dt * (0.3 + smoothHigh * 1.1 * impulse);
          } else if (child.name === 'crown-gem' || child.name === 'floating-core') {
            child.rotation.y += dt * 0.9;
            child.position.y = (child.name === 'floating-core' ? 5.2 : 7.9) + Math.sin(elapsedSec * 2.2) * 0.25 + smoothBass * 0.55 * impulse;
          }
        });

        // Water / Gerstner Waves + Tactile Ripple Shockwave
        if (rt.waterMesh && rt.waterBaseY) {
          const wPos = rt.waterMesh.geometry.attributes.position as THREE.BufferAttribute;
          const rip = rippleRef.current;
          const ripAge = elapsedSec - rip.time;
          const ripActive = ripAge >= 0 && ripAge < 3.2 && rip.strength > 0.01;
          for (let i = 0; i < wPos.count; i++) {
            const x = wPos.getX(i);
            const z = wPos.getZ(i);
            let y =
              Math.sin(x * 0.26 + elapsedSec * (1.8 + turb)) * (0.14 + smoothBass * 0.45 * impulse) +
              Math.cos(z * 0.22 - elapsedSec * 1.4) * (0.12 + smoothMid * 0.32 * impulse);
            if (ripActive) {
              const d = Math.hypot(x - rip.x, z - rip.z);
              const waveFront = ripAge * 10.5;
              const env = Math.exp(-Math.abs(d - waveFront) * 0.45) * Math.exp(-ripAge * 0.9);
              y += Math.sin((d - waveFront) * 2.4) * env * 1.15;
            }
            wPos.setY(i, rt.waterBaseY[i] + y);
          }
          wPos.needsUpdate = true;
        }

        // Instanced physics actors (gravity, wind sway, buoyancy, Keplerian orbit, harmonic spring, tactile shockwave)
        const rip = rippleRef.current;
        const ripAge = elapsedSec - rip.time;
        const ripActive = ripAge >= 0 && ripAge < 2.6;

        for (const inst of rt.instances) {
          const { mesh, basePos, velY, phase, baseScale, count, kind } = inst;
          for (let i = 0; i < count; i++) {
            const bx = basePos[i * 3];
            const by = basePos[i * 3 + 1];
            const bz = basePos[i * 3 + 2];
            const ph = phase[i];
            const sc = baseScale[i];

            const specVal = (frame.spectrum[(i * 2) % frame.spectrum.length] ?? 20) / 255;
            let px = bx;
            let py = by;
            let pz = bz;
            let rx = 0;
            let ry = ph;
            let rz = 0;
            let sx = sc;
            let sy = sc;
            let sz = sc;

            if (kind === 'tree') {
              // Wind turbulence cantilever bending
              const wind = Math.sin(elapsedSec * (1.4 + turb * 2.0) + ph) * (0.04 + turb * 0.14 + smoothMid * 0.12 * impulse);
              rz = wind;
              rx = wind * 0.5;
              sy = sc * (1 + specVal * 0.18 * impulse);
            } else if (kind === 'pillar' || kind === 'crystal') {
              // Harmonic spring FFT vertical extrusion
              const lift = specVal * (1.8 + smoothBass * 1.4) * impulse;
              sy = sc * (0.65 + lift);
              py = by;
            } else if (kind === 'orbit') {
              // Keplerian orbital angular velocity inversely proportional to radius^1.5
              const r = Math.max(4, Math.hypot(bx, bz));
              const omega = (1.6 / Math.pow(r * 0.25, 1.3)) * (0.5 + smoothMid * 1.2 * impulse);
              const ang = Math.atan2(bz, bx) + elapsedSec * omega;
              px = Math.cos(ang) * r;
              pz = Math.sin(ang) * r;
              py = by + Math.sin(elapsedSec * 1.4 + ph) * 0.45;
              rx = elapsedSec * 0.6 + ph;
              ry = elapsedSec * 0.8;
            } else if (kind === 'buoy') {
              // Fluid buoyancy bobbing + drag
              py = by + 1.2 + Math.sin(elapsedSec * (1.5 + turb) + ph) * (0.65 + smoothBass * 0.9 * impulse);
              px = bx + Math.cos(elapsedSec * 0.6 + ph) * 0.45 * turb;
              ry = elapsedSec * 0.5 + ph;
            } else if (kind === 'rain') {
              // Gravity terminal-velocity rain
              const speed = (6.5 + grav * 9.5) * velY[i];
              py = 14 - ((elapsedSec * speed + ph * 4) % 14);
              sx = 1;
              sy = 1 + smoothHigh * 0.8;
              sz = 1;
            } else {
              // Ballistic ember / floating rock under gravity + bass seismic impulse
              const cycle = (elapsedSec * (0.7 + velY[i] * (0.5 + grav * 0.4)) + ph) % 4.5;
              const launchV = 2.8 + smoothBass * 4.5 * impulse;
              const hBallistic = Math.max(0, launchV * cycle - 0.5 * (1.2 + grav * 2.2) * cycle * cycle);
              py = by + 0.5 + hBallistic;
              px = bx + Math.sin(elapsedSec * 1.1 + ph) * (0.4 + turb * 1.2);
              rx = elapsedSec + ph;
              ry = elapsedSec * 0.7;
            }

            // Tactile raycast shockwave kick
            if (ripActive) {
              const d = Math.hypot(px - rip.x, pz - rip.z);
              const front = ripAge * 12;
              if (Math.abs(d - front) < 3.2) {
                const kick = (1 - Math.abs(d - front) / 3.2) * Math.exp(-ripAge * 1.1) * 1.8;
                py += kick;
                sy *= 1 + kick * 0.25;
              }
            }

            _vecB.set(px, py, pz);
            _dummy.position.copy(_vecB);
            _dummy.rotation.set(rx, ry, rz);
            _dummy.scale.set(sx, sy, sz);
            _dummy.updateMatrix();
            mesh.setMatrixAt(i, _dummy.matrix);
          }
          mesh.instanceMatrix.needsUpdate = true;
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      rebuildWorldFnRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      interObs.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      if (activeRuntime) {
        scene.remove(activeRuntime.group);
        disposeGroupResources(activeRuntime.group);
      }
      envRT.dispose();
      renderer.dispose();
    };
  }, [isBackdrop]);

  const activeWorld = getWorld3DById(worldId);

  if (isBackdrop) {
    return (
      <div
        ref={mountRef}
        aria-hidden="true"
        data-testid="world3d-backdrop"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{ opacity: quietMode ? 0.35 : 0.72 }}
      />
    );
  }

  return (
    <div
      data-testid="world-3d-viewport"
      className={`relative overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[#06090f] ${
        fullscreen ? 'fixed inset-3 z-50 h-[calc(100vh-24px)]' : 'w-full h-[460px] sm:h-[520px]'
      }`}
    >
      {/* Dedicated isolated WebGL canvas container (zero sibling DOM inside!) */}
      <div
        ref={mountRef}
        data-testid="world3d-viewport-canvas"
        aria-label={`3D Generative World: ${activeWorld.name}`}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#090d16]/90 text-xs text-slate-300">
          WebGL context unavailable — switch to 2D Reactive Effects or reload to restore 3D rendering.
        </div>
      )}

      {/* Minimal Top-Left World Spec Badge (no backdrop-blur over WebGL per threejs skill!) */}
      <div className="absolute top-3 left-3 z-10 pointer-events-auto max-w-[78%] rounded-lg border border-white/15 bg-[#090d16]/88 px-3 py-2">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <span className="truncate">
            {String(activeWorld.index).padStart(2, '0')}. {activeWorld.name}
          </span>
        </div>
        <div className="text-[11px] text-slate-300 mt-0.5 truncate">
          {activeWorld.physicsSummary}
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono-tabular text-slate-400 mt-1">
          <Cpu className="w-3 h-3 text-[var(--accent)]" />
          <span>
            Three.js r{BUNDLED_THREE_REVISION} · {gpuCaps.software ? 'Software GL Guard' : gpuCaps.webgpu ? 'WebGL2 PBR · WebGPU Ready' : 'WebGL2 PBR'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Power: {powerProfile}</span>
          <span aria-hidden="true">·</span>
          <span>Drag to orbit · Tap for ripple</span>
        </div>
      </div>

      {/* Top-Right Cinema Fullscreen + Use as Backdrop */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
        {onUseAsBackdrop && (
          <button
            type="button"
            onClick={onUseAsBackdrop}
            className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#090d16]/88 text-[11px] font-medium text-slate-100 hover:border-[var(--accent)] whitespace-nowrap"
          >
            Set as Live Backdrop
          </button>
        )}
        <button
          type="button"
          onClick={() => setFullscreen((v) => !v)}
          aria-label={fullscreen ? 'Exit 3D cinema mode' : 'Expand 3D cinema mode'}
          className="p-2 rounded-lg border border-white/15 bg-[#090d16]/88 text-slate-100 hover:border-[var(--accent)]"
        >
          {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Expand className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Collapsible Unified Bottom Physics & World Switcher Dock (zero side-panel occlusion!) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(94%,880px)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="px-3 py-1 rounded-t-lg border border-b-0 border-white/15 bg-[#090d16]/92 text-[11px] font-medium text-slate-200 hover:text-white flex items-center gap-1"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide Physics Dock' : 'Show Physics & World Dock'}
        </button>

        {dockOpen && (
          <div className="w-full rounded-xl border border-white/15 bg-[#090d16]/92 px-3.5 py-2.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Quick World Selector */}
            <div className="md:col-span-4 flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous 3D World"
                onClick={() => {
                  const idx = (activeWorld.index - 2 + AAA_3D_WORLDS.length) % AAA_3D_WORLDS.length;
                  onSelectWorld(AAA_3D_WORLDS[idx].id);
                }}
                className="px-2 py-1.5 rounded bg-white/10 text-xs text-white hover:bg-white/20"
              >
                Prev
              </button>
              <select
                aria-label="Select AAA 3D World"
                value={worldId}
                onChange={(e) => onSelectWorld(e.target.value)}
                className="min-w-0 flex-1 px-2 py-1.5 rounded bg-[#111827] border border-white/15 text-xs text-slate-100"
              >
                {AAA_3D_WORLDS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {String(w.index).padStart(2, '0')}. {w.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Next 3D World"
                onClick={() => {
                  const idx = activeWorld.index % AAA_3D_WORLDS.length;
                  onSelectWorld(AAA_3D_WORLDS[idx].id);
                }}
                className="px-2 py-1.5 rounded bg-white/10 text-xs text-white hover:bg-white/20"
              >
                Next
              </button>
            </div>

            {/* Real-Time Physics Controls */}
            <div className="md:col-span-6 grid grid-cols-3 gap-3 text-[11px] text-slate-300">
              <label className="flex flex-col gap-1.5 py-0.5">
                <div className="flex justify-between font-mono-tabular leading-none">
                  <span>Gravity</span>
                  <span className="text-[var(--accent)]">{physics.gravity.toFixed(1)}g</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={physics.gravity}
                  onChange={(e) => onUpdatePhysics({ ...physics, gravity: Number(e.target.value) })}
                  className="hw-slider"
                />
              </label>

              <label className="flex flex-col gap-1.5 py-0.5">
                <div className="flex justify-between font-mono-tabular leading-none">
                  <span>Turbulence</span>
                  <span className="text-[var(--accent)]">{physics.turbulence}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={physics.turbulence}
                  onChange={(e) => onUpdatePhysics({ ...physics, turbulence: Number(e.target.value) })}
                  className="hw-slider"
                />
              </label>

              <label className="flex flex-col gap-1.5 py-0.5">
                <div className="flex justify-between font-mono-tabular leading-none">
                  <span>Audio Force</span>
                  <span className="text-[var(--accent)]">{physics.audioImpulse}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={physics.audioImpulse}
                  onChange={(e) => onUpdatePhysics({ ...physics, audioImpulse: Number(e.target.value) })}
                  className="hw-slider"
                />
              </label>
            </div>

            {/* Tactile Ripple & Auto-Orbit toggles */}
            <div className="md:col-span-2 flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => onUpdatePhysics({ ...physics, tactileRipple: !physics.tactileRipple })}
                className={`px-2 py-1.5 rounded text-[11px] font-medium border flex items-center gap-1 whitespace-nowrap ${
                  physics.tactileRipple
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                <Waves className="w-3 h-3" />
                Ripple
              </button>
              <button
                type="button"
                onClick={() => onUpdatePhysics({ ...physics, autoOrbit: !physics.autoOrbit })}
                className={`px-2 py-1.5 rounded text-[11px] font-medium border whitespace-nowrap ${
                  physics.autoOrbit
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                Orbit
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
