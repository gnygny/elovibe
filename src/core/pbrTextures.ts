import * as THREE from 'three';
import type { TextureMaterialId } from './worlds3d';

export interface ProceduralPbrSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  roughness: number;
  metalness: number;
}

// Deterministic pseudo-random helper for tileable noise
function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeat = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const pbrCache = new Map<TextureMaterialId, ProceduralPbrSet>();

/**
 * Generates and caches high-fidelity procedural PBR texture triplets (Albedo + Bump + Roughness)
 * with zero external HTTP requests and minimal GPU memory overhead (256x256 seamless tiles).
 */
export function getProceduralPbrSet(
  id: TextureMaterialId,
  maxAnisotropy: number
): ProceduralPbrSet {
  const cached = pbrCache.get(id);
  if (cached) return cached;

  const size = 256;
  const [albedoC, aCtx] = createCanvas(size);
  const [bumpC, bCtx] = createCanvas(size);
  const [roughC, rCtx] = createCanvas(size);

  // Neutral mid-gray base for bump & roughness
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b0b0b0';
  rCtx.fillRect(0, 0, size, size);

  let roughness = 0.72;
  let metalness = 0.1;

  if (id === 'basalt') {
    roughness = 0.84;
    metalness = 0.12;
    aCtx.fillStyle = '#232022';
    aCtx.fillRect(0, 0, size, size);
    // Fractured volcanic veins & mineral grain
    for (let i = 0; i < 420; i++) {
      const x = hash2(i, 1, 1) * size;
      const y = hash2(i, 2, 1) * size;
      const r = 2 + hash2(i, 3, 1) * 14;
      const v = Math.floor(24 + hash2(i, 4, 1) * 34);
      aCtx.fillStyle = `rgb(${v + 4},${v},${v + 2})`;
      aCtx.beginPath();
      aCtx.arc(x, y, r, 0, Math.PI * 2);
      aCtx.fill();

      const bv = Math.floor(80 + hash2(i, 5, 1) * 120);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, r * 0.9, r * 0.6);
    }
    // Cooling cracks
    aCtx.strokeStyle = 'rgba(10,8,9,0.72)';
    bCtx.strokeStyle = '#1a1a1a';
    rCtx.strokeStyle = '#ffffff';
    for (let c = 0; c < 14; c++) {
      const sx = hash2(c, 10, 2) * size;
      const sy = hash2(c, 11, 2) * size;
      aCtx.lineWidth = 1.6;
      bCtx.lineWidth = 2.4;
      aCtx.beginPath();
      bCtx.beginPath();
      aCtx.moveTo(sx, sy);
      bCtx.moveTo(sx, sy);
      let px = sx;
      let py = sy;
      for (let s = 0; s < 5; s++) {
        px += (hash2(c, s, 3) - 0.5) * 52;
        py += (hash2(c, s, 4) - 0.5) * 52;
        aCtx.lineTo(px, py);
        bCtx.lineTo(px, py);
      }
      aCtx.stroke();
      bCtx.stroke();
    }
  } else if (id === 'glacier') {
    roughness = 0.24;
    metalness = 0.08;
    const grad = aCtx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#cfe9f7');
    grad.addColorStop(0.5, '#a8d5ee');
    grad.addColorStop(1, '#d8f1ff');
    aCtx.fillStyle = grad;
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#404040';
    rCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 160; i++) {
      const x = hash2(i, 1, 7) * size;
      const y = hash2(i, 2, 7) * size;
      const w = 14 + hash2(i, 3, 7) * 44;
      aCtx.strokeStyle = 'rgba(255,255,255,0.45)';
      bCtx.strokeStyle = 'rgba(220,220,220,0.6)';
      aCtx.beginPath();
      bCtx.beginPath();
      aCtx.moveTo(x, y);
      bCtx.moveTo(x, y);
      aCtx.lineTo(x + w, y + (hash2(i, 4, 7) - 0.5) * 20);
      bCtx.lineTo(x + w, y + (hash2(i, 4, 7) - 0.5) * 20);
      aCtx.stroke();
      bCtx.stroke();
    }
  } else if (id === 'moss-stone') {
    roughness = 0.88;
    metalness = 0.04;
    aCtx.fillStyle = '#363b35';
    aCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 450; i++) {
      const x = hash2(i, 1, 11) * size;
      const y = hash2(i, 2, 11) * size;
      const r = 3 + hash2(i, 3, 11) * 16;
      const isMoss = hash2(i, 4, 11) > 0.52;
      aCtx.fillStyle = isMoss
        ? `rgba(${34 + (i % 24)}, ${68 + (i % 34)}, ${36 + (i % 18)}, 0.65)`
        : `rgba(${56 + (i % 28)}, ${58 + (i % 28)}, ${54 + (i % 24)}, 0.55)`;
      aCtx.beginPath();
      aCtx.arc(x, y, r, 0, Math.PI * 2);
      aCtx.fill();

      const bv = isMoss ? 185 : 95;
      bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
      bCtx.beginPath();
      bCtx.arc(x, y, r * 0.8, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (id === 'sandstone') {
    roughness = 0.85;
    metalness = 0.05;
    aCtx.fillStyle = '#c4864b';
    aCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 3) {
      const wave = Math.sin((y / size) * Math.PI * 10) * 16;
      const shade = Math.floor(175 + wave + (hash2(y, 1, 13) - 0.5) * 18);
      aCtx.fillStyle = `rgb(${Math.min(245, shade + 24)}, ${Math.min(200, shade - 28)}, ${Math.max(40, shade - 96)})`;
      aCtx.fillRect(0, y, size, 3);
      const bv = Math.floor(128 + wave * 3.5);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, size, 3);
    }
  } else if (id === 'wet-asphalt') {
    roughness = 0.36;
    metalness = 0.22;
    aCtx.fillStyle = '#181c24';
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#c0c0c0';
    rCtx.fillRect(0, 0, size, size);
    // Aggregate grit
    for (let i = 0; i < 600; i++) {
      const x = hash2(i, 1, 19) * size;
      const y = hash2(i, 2, 19) * size;
      const v = 22 + Math.floor(hash2(i, 3, 19) * 28);
      aCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      aCtx.fillRect(x, y, 2, 2);
      bCtx.fillStyle = `rgb(${90 + v * 2},${90 + v * 2},${90 + v * 2})`;
      bCtx.fillRect(x, y, 2, 2);
    }
    // Mirror-smooth rain puddles (low roughness dark blobs in roughnessMap)
    for (let p = 0; p < 9; p++) {
      const px = hash2(p, 5, 19) * size;
      const py = hash2(p, 6, 19) * size;
      const pr = 18 + hash2(p, 7, 19) * 34;
      const pg = rCtx.createRadialGradient(px, py, 2, px, py, pr);
      pg.addColorStop(0, '#0a0a0a');
      pg.addColorStop(0.75, '#222222');
      pg.addColorStop(1, 'rgba(192,192,192,0)');
      rCtx.fillStyle = pg;
      rCtx.beginPath();
      rCtx.arc(px, py, pr, 0, Math.PI * 2);
      rCtx.fill();
    }
    // Subtle road lane dashes
    aCtx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    aCtx.fillRect(size * 0.48, 0, 5, size);
  } else if (id === 'brushed-titanium') {
    roughness = 0.26;
    metalness = 0.88;
    aCtx.fillStyle = '#64748b';
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#484848';
    rCtx.fillRect(0, 0, size, size);
    // Fine anisotropic horizontal brush strokes + panel seams
    for (let y = 0; y < size; y++) {
      const v = 92 + Math.floor((hash2(y, 1, 23) - 0.5) * 26);
      aCtx.fillStyle = `rgb(${v},${v + 6},${v + 14})`;
      aCtx.fillRect(0, y, size, 1);
      bCtx.fillStyle = `rgb(${v + 30},${v + 30},${v + 30})`;
      bCtx.fillRect(0, y, size, 1);
    }
    aCtx.strokeStyle = 'rgba(15,23,42,0.55)';
    bCtx.strokeStyle = '#181818';
    aCtx.lineWidth = 2;
    bCtx.lineWidth = 2;
    aCtx.strokeRect(2, 2, size - 4, size - 4);
    bCtx.strokeRect(2, 2, size - 4, size - 4);
  } else if (id === 'marble') {
    roughness = 0.28;
    metalness = 0.06;
    aCtx.fillStyle = '#e7e1d6';
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#4a4a4a';
    rCtx.fillRect(0, 0, size, size);
    for (let v = 0; v < 22; v++) {
      aCtx.beginPath();
      bCtx.beginPath();
      let x = 0;
      let y = hash2(v, 1, 29) * size;
      aCtx.moveTo(x, y);
      bCtx.moveTo(x, y);
      while (x < size) {
        x += 16;
        y += (hash2(v, x, 29) - 0.48) * 18;
        aCtx.lineTo(x, y);
        bCtx.lineTo(x, y);
      }
      aCtx.strokeStyle = v % 3 === 0 ? 'rgba(166,132,88,0.34)' : 'rgba(120,113,108,0.28)';
      aCtx.lineWidth = 1 + (v % 3);
      aCtx.stroke();
      bCtx.strokeStyle = 'rgba(90,90,90,0.4)';
      bCtx.stroke();
    }
  } else if (id === 'coral') {
    roughness = 0.78;
    metalness = 0.06;
    aCtx.fillStyle = '#1b5e68';
    aCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 320; i++) {
      const x = hash2(i, 1, 31) * size;
      const y = hash2(i, 2, 31) * size;
      const r = 3 + hash2(i, 3, 31) * 10;
      aCtx.strokeStyle = i % 3 === 0 ? 'rgba(251,113,133,0.45)' : 'rgba(45,212,191,0.45)';
      aCtx.lineWidth = 2;
      aCtx.beginPath();
      aCtx.arc(x, y, r, 0, Math.PI * 2);
      aCtx.stroke();

      bCtx.strokeStyle = '#e5e5e5';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.stroke();
    }
  } else if (id === 'bronze') {
    roughness = 0.34;
    metalness = 0.85;
    aCtx.fillStyle = '#8b5e34';
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#555555';
    rCtx.fillRect(0, 0, size, size);
    // Hammered antique patina dimples
    for (let i = 0; i < 240; i++) {
      const x = hash2(i, 1, 37) * size;
      const y = hash2(i, 2, 37) * size;
      const r = 4 + hash2(i, 3, 37) * 10;
      aCtx.fillStyle = i % 5 === 0 ? 'rgba(54, 114, 96, 0.22)' : 'rgba(217, 157, 82, 0.22)';
      aCtx.beginPath();
      aCtx.arc(x, y, r, 0, Math.PI * 2);
      aCtx.fill();

      const g = bCtx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, '#555555');
      g.addColorStop(1, '#c8c8c8');
      bCtx.fillStyle = g;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else {
    // obsidian
    roughness = 0.18;
    metalness = 0.55;
    aCtx.fillStyle = '#131520';
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#303030';
    rCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i++) {
      const x = hash2(i, 1, 41) * size;
      const y = hash2(i, 2, 41) * size;
      const w = 10 + hash2(i, 3, 41) * 32;
      aCtx.fillStyle = 'rgba(139, 92, 246, 0.08)';
      aCtx.fillRect(x, y, w, 2);
      bCtx.fillStyle = 'rgba(200,200,200,0.35)';
      bCtx.fillRect(x, y, w, 1.5);
    }
  }

  const result: ProceduralPbrSet = {
    map: finalizeTexture(albedoC, true, maxAnisotropy),
    bumpMap: finalizeTexture(bumpC, false, maxAnisotropy),
    roughnessMap: finalizeTexture(roughC, false, maxAnisotropy),
    roughness,
    metalness,
  };
  pbrCache.set(id, result);
  return result;
}
