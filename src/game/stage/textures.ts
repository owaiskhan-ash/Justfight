/** Canvas-painted textures for the temple arena (no image files needed). */
import * as THREE from 'three';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function seeded(seed: number) {
  let s = seed % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** top-down carved stone platform; `radius` in metres maps to the canvas half-size */
export function floorTexture(size: number, radius: number) {
  const [c, g] = canvas(size, size);
  const r = seeded(7);
  const m = size / 2 / radius;
  g.fillStyle = '#4b5058';
  g.fillRect(0, 0, size, size);
  g.translate(size / 2, size / 2);
  // tonal variation per slab
  const rings = [0, 1.55, 3.1, 4.7, 6.3, 7.8, radius + 0.2];
  for (let i = 1; i < rings.length; i++) {
    const n = i === 1 ? 8 : 10 + i * 4;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 + i * 0.37;
      const a1 = ((k + 1) / n) * Math.PI * 2 + i * 0.37;
      const v = Math.floor(r() * 34) - 17;
      g.fillStyle = `rgb(${74 + v},${78 + v},${86 + v})`;
      g.beginPath();
      g.arc(0, 0, rings[i] * m, a0, a1);
      g.arc(0, 0, rings[i - 1] * m, a1, a0, true);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(12,12,16,0.9)';
      g.lineWidth = size / 330;
      g.stroke();
      g.strokeStyle = 'rgba(180,190,205,0.10)';
      g.lineWidth = size / 900;
      g.stroke();
    }
  }
  // grain
  for (let i = 0; i < size * 26; i++) {
    const x = (r() - 0.5) * size;
    const y = (r() - 0.5) * size;
    const v = r();
    g.fillStyle = v > 0.5 ? 'rgba(200,205,215,0.07)' : 'rgba(0,0,0,0.13)';
    const s = r() * (size / 420) + 1;
    g.fillRect(x, y, s, s);
  }
  // cracks
  g.strokeStyle = 'rgba(8,8,10,0.75)';
  for (let i = 0; i < 90; i++) {
    let x = (r() - 0.5) * size;
    let y = (r() - 0.5) * size;
    let a = r() * Math.PI * 2;
    g.lineWidth = 1 + r() * 2.2;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) {
      a += (r() - 0.5) * 1.3;
      x += Math.cos(a) * (size / 110);
      y += Math.sin(a) * (size / 110);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // moss, mostly near the rim
  for (let i = 0; i < 520; i++) {
    const a = r() * Math.PI * 2;
    const d = (radius - Math.pow(r(), 2.4) * 5) * m;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const s = (0.08 + r() * 0.3) * m;
    const grd = g.createRadialGradient(x, y, 0, x, y, s);
    grd.addColorStop(0, `rgba(${44 + r() * 20},${84 + r() * 26},52,${0.18 + r() * 0.22})`);
    grd.addColorStop(1, 'rgba(40,80,50,0)');
    g.fillStyle = grd;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  // central emblem: ring, eight rays and crossing claw marks
  const gold = 'rgba(196,150,82,0.85)';
  g.strokeStyle = gold;
  g.fillStyle = 'rgba(20,16,14,0.55)';
  g.lineWidth = size / 260;
  g.beginPath();
  g.arc(0, 0, 1.45 * m, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 1.25 * m, 0, Math.PI * 2);
  g.stroke();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    g.beginPath();
    g.moveTo(Math.cos(a) * 1.27 * m, Math.sin(a) * 1.27 * m);
    g.lineTo(Math.cos(a) * 1.43 * m, Math.sin(a) * 1.43 * m);
    g.stroke();
  }
  g.fillStyle = gold;
  for (let k = -1; k <= 1; k++) {
    g.save();
    g.rotate(0.75);
    g.translate(k * 0.36 * m, 0);
    g.beginPath();
    g.moveTo(0, -0.95 * m);
    g.quadraticCurveTo(0.2 * m, 0, 0.02 * m, 0.95 * m);
    g.quadraticCurveTo(0.03 * m, 0, 0, -0.95 * m);
    g.fill();
    g.restore();
  }
  // inlaid rim bands
  g.strokeStyle = 'rgba(178,132,70,0.75)';
  g.lineWidth = size / 200;
  for (const rr of [7.15, 8.35]) {
    g.beginPath();
    g.arc(0, 0, rr * m, 0, Math.PI * 2);
    g.stroke();
  }
  return tex(c);
}

/** glowing rune ring (additive) */
export function runeTexture(size: number, radius: number, ringR: number) {
  const [c, g] = canvas(size, size);
  const r = seeded(23);
  const m = size / 2 / radius;
  g.translate(size / 2, size / 2);
  g.strokeStyle = '#ff8a3a';
  g.shadowColor = '#ff5a10';
  g.shadowBlur = size / 140;
  g.lineCap = 'round';
  g.lineWidth = size / 520;
  const n = 64;
  for (let i = 0; i < n; i++) {
    g.save();
    g.rotate((i / n) * Math.PI * 2);
    g.translate(0, -ringR * m);
    const s = 0.2 * m;
    g.beginPath();
    let x = 0;
    let y = -s / 2;
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x = (Math.floor(r() * 3) - 1) * s * 0.4;
      y = (Math.floor(r() * 3) - 1) * s * 0.5;
      g.lineTo(x, y);
    }
    g.stroke();
    g.restore();
  }
  g.lineWidth = size / 900;
  for (const rr of [ringR - 0.2, ringR + 0.2]) {
    g.beginPath();
    g.arc(0, 0, rr * m, 0, Math.PI * 2);
    g.stroke();
  }
  return tex(c);
}

export function bannerTexture(kind: 'tiger' | 'gorilla') {
  const [c, g] = canvas(256, 640);
  const grd = g.createLinearGradient(0, 0, 0, 640);
  if (kind === 'tiger') {
    grd.addColorStop(0, '#8a1620');
    grd.addColorStop(1, '#3c080e');
  } else {
    grd.addColorStop(0, '#1b2c44');
    grd.addColorStop(1, '#0b111e');
  }
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(256, 0);
  g.lineTo(256, 640);
  g.lineTo(128, 570);
  g.lineTo(0, 640);
  g.closePath();
  g.fill();
  g.strokeStyle = '#c9963f';
  g.lineWidth = 9;
  g.strokeRect(16, 16, 224, 520);
  g.lineWidth = 3;
  g.strokeRect(30, 30, 196, 492);
  g.translate(128, 250);
  g.fillStyle = '#d6a449';
  g.strokeStyle = '#d6a449';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(0, 0, 90, 0, Math.PI * 2);
  g.stroke();
  const poly = (pts: number[][]) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  if (kind === 'tiger') {
    for (const s of [-1, 1]) {
      poly([[s * 62, -34], [s * 58, -72], [s * 26, -54]]);
      poly([[s * 8, -18], [s * 46, -30], [s * 34, -6]]);
      poly([[s * 68, -4], [s * 30, 8], [s * 70, 16]]);
      poly([[s * 62, 32], [s * 30, 30], [s * 52, 52]]);
      poly([[s * 10, 44], [s * 16, 68], [s * 22, 42]]);
    }
    poly([[-22, -58], [22, -58], [0, -46]]);
    poly([[-14, -40], [14, -40], [0, -28]]);
    poly([[-17, 18], [17, 18], [0, 34]]);
  } else {
    poly([[-44, -30], [-26, -66], [0, -78], [26, -66], [44, -30], [20, -38], [0, -30], [-20, -38]]);
    for (const s of [-1, 1]) {
      poly([[s * 8, -16], [s * 40, -24], [s * 30, -6]]);
      poly([[s * 58, -12], [s * 74, 0], [s * 56, 20]]);
      poly([[s * 6, 14], [s * 18, 18], [s * 12, 26]]);
    }
    poly([[-42, 34], [0, 26], [42, 34], [30, 68], [0, 78], [-30, 68]]);
    g.fillStyle = '#0b111e';
    poly([[-30, 46], [0, 40], [30, 46], [0, 52]]);
  }
  return tex(c);
}

export function leafTexture() {
  const [c, g] = canvas(256, 256);
  const r = seeded(99);
  for (let i = 0; i < 90; i++) {
    const x = 128 + (r() - 0.5) * 190;
    const y = 128 + (r() - 0.5) * 190;
    if (Math.hypot(x - 128, y - 128) > 112) continue;
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(y - 128, x - 128) + (r() - 0.5));
    const l = 22 + r() * 30;
    const v = r() * 60;
    g.fillStyle = `rgb(${30 + v * 0.4},${80 + v},${54 + v * 0.5})`;
    g.beginPath();
    g.moveTo(-l, 0);
    g.quadraticCurveTo(0, -l * 0.45, l, 0);
    g.quadraticCurveTo(0, l * 0.45, -l, 0);
    g.fill();
    g.strokeStyle = 'rgba(10,30,20,0.6)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-l, 0);
    g.lineTo(l, 0);
    g.stroke();
    g.restore();
  }
  return tex(c);
}

export function mistTexture() {
  const [c, g] = canvas(256, 256);
  const r = seeded(5);
  for (let i = 0; i < 70; i++) {
    const x = 128 + (r() - 0.5) * 170;
    const y = 128 + (r() - 0.5) * 170;
    const s = 24 + r() * 56;
    const grd = g.createRadialGradient(x, y, 0, x, y, s);
    grd.addColorStop(0, 'rgba(255,255,255,0.12)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  return tex(c);
}

export function floorRoughnessTexture(size: number, radius: number) {
  const [c, g] = canvas(size, size);
  const r = seeded(19);
  const m = size / 2 / radius;
  // base medium-rough carved stone
  g.fillStyle = '#a8a8a8';
  g.fillRect(0, 0, size, size);
  g.translate(size / 2, size / 2);

  // damp moonlight-catching puddles / polished stone patches (darker = glossier)
  for (let i = 0; i < 65; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.pow(r(), 0.7) * (radius - 0.6) * m;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const s = (0.55 + r() * 1.45) * m;
    const grd = g.createRadialGradient(x, y, 0, x, y, s);
    grd.addColorStop(0, `rgba(48,48,48,${0.45 + r() * 0.35})`);
    grd.addColorStop(0.65, `rgba(92,92,92,${0.2 + r() * 0.2})`);
    grd.addColorStop(1, 'rgba(168,168,168,0)');
    g.fillStyle = grd;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  // matte slab seams
  const rings = [1.55, 3.1, 4.7, 6.3, 7.8];
  g.strokeStyle = '#ececec';
  g.lineWidth = size / 260;
  for (const rr of rings) {
    g.beginPath();
    g.arc(0, 0, rr * m, 0, Math.PI * 2);
    g.stroke();
  }
  // glossy inlaid gold rings & center emblem
  g.strokeStyle = '#383838';
  g.lineWidth = size / 180;
  for (const rr of [1.25, 1.45, 7.15, 8.35]) {
    g.beginPath();
    g.arc(0, 0, rr * m, 0, Math.PI * 2);
    g.stroke();
  }
  return tex(c, false);
}

/** Cracked ground crater decal with glowing molten/impact veins for heavy booms & slams. */
export function craterTexture() {
  const [c, g] = canvas(512, 512);
  const r = seeded(41);
  g.translate(256, 256);

  // scorched impact basin
  const scorch = g.createRadialGradient(0, 0, 8, 0, 0, 235);
  scorch.addColorStop(0, 'rgba(12,6,4,0.92)');
  scorch.addColorStop(0.42, 'rgba(18,12,10,0.68)');
  scorch.addColorStop(0.75, 'rgba(20,16,14,0.22)');
  scorch.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = scorch;
  g.beginPath();
  g.arc(0, 0, 235, 0, Math.PI * 2);
  g.fill();

  // radial shatter cracks (dark trench + hot orange inner glow)
  const rays = 14;
  for (let i = 0; i < rays; i++) {
    let a = (i / rays) * Math.PI * 2 + (r() - 0.5) * 0.25;
    let x = Math.cos(a) * 10;
    let y = Math.sin(a) * 10;
    const pts: [number, number][] = [[x, y]];
    const segs = 5 + Math.floor(r() * 4);
    for (let k = 0; k < segs; k++) {
      a += (r() - 0.5) * 0.55;
      const step = 22 + r() * 26;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      if (Math.hypot(x, y) > 240) break;
      pts.push([x, y]);
    }
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.95)';
    g.lineWidth = 7 + r() * 4;
    g.beginPath();
    pts.forEach(([px, py], idx) => (idx ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.stroke();

    g.strokeStyle = 'rgba(255,120,32,0.92)';
    g.shadowColor = '#ff5a10';
    g.shadowBlur = 10;
    g.lineWidth = 2.6;
    g.stroke();
    g.shadowBlur = 0;
  }

  // concentric fracture ring
  g.strokeStyle = 'rgba(255,150,55,0.75)';
  g.lineWidth = 2.2;
  g.beginPath();
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const rr = 78 + (r() - 0.5) * 26;
    if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.stroke();

  return tex(c);
}

export function rayTexture() {
  const [c, g] = canvas(64, 256);
  const h = g.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(255,255,255,0)');
  h.addColorStop(0.5, 'rgba(255,255,255,1)');
  h.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = h;
  g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = 'destination-in';
  const v = g.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.3, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 64, 256);
  return tex(c);
}
