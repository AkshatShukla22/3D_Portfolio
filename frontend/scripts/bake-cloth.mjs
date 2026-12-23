/* Bake a high-precision, zero-self-intersection CLT6 cloth animation cache
   for /assets/fastback-cloth.bin from the Mustang Fastback geometry. */
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });

try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('console', msg => console.log('[bake]', msg.text()));
  await page.route('**/bake-stage', route => route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }));
  await page.goto(server.resolvedUrls.local[0] + 'bake-stage');

  const result = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js');
    const { createFastback, coverHeight } = await import('/src/features/car/fastback.js');

    const clamp = T.MathUtils.clamp;
    const lerp = T.MathUtils.lerp;
    const smooth = T.MathUtils.smoothstep;

    const PHYS_ROWS = 84;
    const PHYS_COLS = 58;
    const KEYFRAME_COUNT = 100;
    const TOTAL_FRAMES = 300;
    const SUBSTEPS = 6;
    const POS_SCALE = 0.00025;
    const CACHE_MAGIC = 0x434c5436;

    function buildCollisionField(car) {
      const step = 0.015;
      const width = 235;
      const depth = 380;
      const halfW = (width - 1) * step * 0.5;
      const halfD = (depth - 1) * step * 0.5;
      const raw = new Float32Array(width * depth);

      car.updateMatrixWorld(true);
      const v0 = new T.Vector3();
      const v1 = new T.Vector3();
      const v2 = new T.Vector3();

      car.traverse(obj => {
        if (!obj.isMesh || !obj.geometry) return;
        const geom = obj.geometry;
        const pos = geom.attributes.position;
        if (!pos) return;
        const idx = geom.index;
        const mat = obj.matrixWorld;
        const triCount = idx ? idx.count : pos.count;

        for (let t = 0; t < triCount; t += 3) {
          const i0 = idx ? idx.getX(t) : t;
          const i1 = idx ? idx.getX(t + 1) : t + 1;
          const i2 = idx ? idx.getX(t + 2) : t + 2;
          v0.fromBufferAttribute(pos, i0).applyMatrix4(mat);
          v1.fromBufferAttribute(pos, i1).applyMatrix4(mat);
          v2.fromBufferAttribute(pos, i2).applyMatrix4(mat);

          const det = (v1.z - v2.z) * (v0.x - v2.x) + (v2.x - v1.x) * (v0.z - v2.z);
          if (Math.abs(det) < 1e-10) continue;

          const x0 = Math.max(0, Math.ceil((Math.min(v0.x, v1.x, v2.x) + halfW) / step));
          const x1 = Math.min(width - 1, Math.floor((Math.max(v0.x, v1.x, v2.x) + halfW) / step));
          const z0 = Math.max(0, Math.ceil((Math.min(v0.z, v1.z, v2.z) + halfD) / step));
          const z1 = Math.min(depth - 1, Math.floor((Math.max(v0.z, v1.z, v2.z) + halfD) / step));

          for (let j = z0; j <= z1; j++) {
            const z = -halfD + j * step;
            for (let k = x0; k <= x1; k++) {
              const x = -halfW + k * step;
              const a = ((v1.z - v2.z) * (x - v2.x) + (v2.x - v1.x) * (z - v2.z)) / det;
              const b = ((v2.z - v0.z) * (x - v2.x) + (v0.x - v2.x) * (z - v2.z)) / det;
              if (a < -0.001 || b < -0.001 || a + b > 1.001) continue;
              const y = a * v0.y + b * v1.y + (1 - a - b) * v2.y;
              const cell = j * width + k;
              if (y > raw[cell]) raw[cell] = y;
            }
          }
        }
      });

      const field = raw.slice();
      const radius = 4;
      for (let j = radius; j < depth - radius; j++) {
        for (let k = radius; k < width - radius; k++) {
          let peak = raw[j * width + k];
          for (let dz = -radius; dz <= radius; dz++) {
            for (let dx = -radius; dx <= radius; dx++) {
              const d2 = (dx * dx + dz * dz) * step * step;
              if (d2 === 0 || d2 > 0.0040) continue;
              const h = raw[(j + dz) * width + k + dx] - 0.12 * Math.sqrt(d2);
              if (h > peak) peak = h;
            }
          }
          const wx = -halfW + k * step;
          const wz = -halfD + j * step;
          const mdx = Math.abs(wx) - 0.995;
          const mdz = wz + 0.36;
          const md2 = mdx * mdx + mdz * mdz;
          if (md2 < 0.036) {
            const mh = 0.965 * Math.exp(-md2 / 0.015);
            if (mh > peak) peak = mh;
          }
          const fdx = Math.abs(wx) - 0.935;
          const fdz = (wz + 1.44) * 0.50;
          const fd2 = fdx * fdx + fdz * fdz;
          if (fd2 < 0.038) {
            const fh = 0.910 * Math.exp(-fd2 / 0.021);
            if (fh > peak) peak = fh;
          }
          const hdx = Math.abs(wx) - 0.992;
          const hdz = (wz - 1.36) * 0.45;
          const hd2 = hdx * hdx + hdz * hdz;
          if (hd2 < 0.048) {
            const hh = 0.948 * Math.exp(-hd2 / 0.026);
            if (hh > peak) peak = hh;
          }
          if (wz > -1.84 && wz < -0.82 && Math.abs(wx) < 0.30 && peak > 0.50) {
            peak += 0.028 * Math.exp(-((wx / 0.24) ** 4));
          }
          if (wz > -2.58 && wz < -2.06 && Math.abs(wx) < 0.94 && peak > 0.52) {
            const browT = smooth(wz, -2.58, -2.46) * (1 - smooth(wz, -2.24, -2.04));
            const centerBoost = 0.65 + 0.35 * Math.exp(-((wx / 0.30) ** 4));
            peak += 0.064 * browT * centerBoost;
          }
          if (wz > 1.92 && wz < 2.60 && Math.abs(wx) < 0.99) {
            const ddx = Math.max(0, Math.abs(wx) - 0.82) / 0.16;
            const ddz = Math.max(0, Math.abs(wz - 2.34) - 0.12) / 0.16;
            const duckPeak = 1.015 * Math.exp(-ddx * ddx * 0.75 - ddz * ddz);
            if (duckPeak > peak) peak = duckPeak;
          }
          field[j * width + k] = peak;
        }
      }

      // Upward-only valley fill smoothing: NEVER shave protective peaks
      let buf = field.slice();
      for (let pass = 0; pass < 4; pass++) {
        const next = buf.slice();
        for (let j = 1; j < depth - 1; j++) {
          for (let k = 1; k < width - 1; k++) {
            const i = j * width + k;
            const avg = (buf[i - 1] + buf[i + 1] + buf[i - width] + buf[i + width]) * 0.25;
            if (avg > buf[i]) next[i] = lerp(buf[i], avg, 0.44);
          }
        }
        buf = next;
      }

      for (const dir of [1, -1]) {
        for (let row = 1; row < depth - 1; row++) {
          for (let col = 1; col < width - 1; col++) {
            const j = dir === 1 ? row : depth - 1 - row;
            const k = dir === 1 ? col : width - 1 - col;
            const i = j * width + k;
            const x = -halfW + k * step;
            const z = -halfD + j * step;
            const sideDrop = Math.abs(x) > 1.08 ? 0.16 : 0.036;
            const endDrop = Math.abs(z) > 2.48 ? 0.16 : 0.040;
            buf[i] = Math.max(buf[i], buf[i - dir] - sideDrop, buf[i - dir * width] - endDrop);
          }
        }
      }

      const finalH = buf.slice();
      for (let j = 1; j < depth - 1; j++) {
        for (let k = 1; k < width - 1; k++) {
          const i = j * width + k;
          const avg = (buf[i] * 2 + buf[i - 1] + buf[i + 1] + buf[i - width] + buf[i + width]) / 6;
          if (avg > finalH[i]) finalH[i] = avg;
        }
      }

      function sampleRaw(x, z) {
        const u = (x + halfW) / step;
        const v = (z + halfD) / step;
        const k = Math.floor(u), j = Math.floor(v);
        if (k < 0 || k >= width - 1 || j < 0 || j >= depth - 1) return 0;
        const i = j * width + k, fu = u - k, fv = v - j;
        return lerp(lerp(raw[i], raw[i + 1], fu), lerp(raw[i + width], raw[i + width + 1], fu), fv);
      }

      function sample(x, z) {
        const u = (x + halfW) / step;
        const v = (z + halfD) / step;
        const k = Math.floor(u), j = Math.floor(v);
        if (k < 0 || k >= width - 1 || j < 0 || j >= depth - 1) return 0;
        const i = j * width + k, fu = u - k, fv = v - j;
        return lerp(lerp(finalH[i], finalH[i + 1], fu), lerp(finalH[i + width], finalH[i + width + 1], fu), fv);
      }

      function sampleGrad(x, z, out) {
        const h = sample(x, z);
        const eps = 0.022;
        out[0] = h;
        out[1] = (sample(x + eps, z) - sample(x - eps, z)) / (2 * eps);
        out[2] = (sample(x, z + eps) - sample(x, z - eps)) / (2 * eps);
        return h;
      }

      return { sample, sampleRaw, sampleGrad };
    }

    // Camera-choreographed slow-motion peel [z, y, xShift]:
    // Midpoint timing so p=0.38 reveals driver flank, p=0.54 clears ducktail safely, and p=0.72 frames trailing tail off right edge!
    const PULL_WAYPOINTS = [
      [-2.64, 0.06,  0.00], // 0.00: tailored hem hugging cleanly around front splitter & headlights
      [-2.86, 1.34,  0.02], // 0.14: lifts high & well clear ahead of center nose brow & headlights
      [-0.78, 1.86,  0.28], // 0.30: clears high over hood, arcing diagonally across cabin toward passenger side
      [ 1.55, 1.95,  0.96], // 0.46: crests past rear roof while lifting driver flank clear of door/wheels
      [ 3.45, 1.80,  2.35], // 0.62: sails high over rear ducktail toward passenger rear quarter
      [ 4.80, 1.64,  4.25], // 0.78: trailing silk corner sweeps cleanly past screen-right behind taillights at p=0.72
      [ 5.85, 1.68,  6.85], // 1.00: far outside camera frustum
    ];

    function evalPullSpine(u, out) {
      const n = PULL_WAYPOINTS.length - 1;
      const s = clamp(u, 0, 1) * n;
      const i = Math.min(n - 1, Math.floor(s));
      const t = s - i;
      const p0 = PULL_WAYPOINTS[Math.max(0, i - 1)];
      const p1 = PULL_WAYPOINTS[i];
      const p2 = PULL_WAYPOINTS[Math.min(n, i + 1)];
      const p3 = PULL_WAYPOINTS[Math.min(n, i + 2)];
      const t2 = t * t, t3 = t2 * t;
      for (let k = 0; k < 3; k++) {
        out[k] = 0.5 * (
          (2 * p1[k]) +
          (-p0[k] + p2[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
          (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3
        );
      }
    }

    const car = createFastback({ live: false });
    const field = buildCollisionField(car);

    const rows = PHYS_ROWS, cols = PHYS_COLS;
    const stride = cols + 1;
    const vertCount = (rows + 1) * stride;
    const pos = new Float32Array(vertCount * 3);
    const prev = new Float32Array(vertCount * 3);
    const prevRef = new Float32Array(vertCount * 3);
    const vel = new Float32Array(vertCount * 3);
    const force = new Float32Array(vertCount * 3);
    const invMass = new Float32Array(vertCount).fill(1);
    const aoAttr = new Float32Array(vertCount);
    const airAttr = new Float32Array(vertCount);
    const restX = new Float32Array(vertCount);

    const dx = 2.96 / cols;
    const dz = 5.40 / rows;
    for (let r = 0; r <= rows; r++) {
      const u = r / rows;
      const lengthNorm = 2 * u - 1;
      const end = Math.abs(lengthNorm);
      for (let c = 0; c <= cols; c++) {
        const i = r * stride + c;
        const v = 2 * (c / cols) - 1;
        const side = Math.abs(v);
        // Full tailored wrap covering wheels & lights at p=0.00, tucked softly along rockers (no floor skirt flare)
        const cornerTip = 1 - 0.045 * (end ** 4) * (side ** 3);
        const endTaper = 1 - 0.075 * (end ** 4);
        const z = lengthNorm * 2.64 * (1 - 0.026 * (side ** 4)) * cornerTip;
        const x = (c - cols * 0.5) * dx * endTaper * cornerTip;

        const sideDrop = smooth(side, 0.46, 0.94);
        const endDrop = smooth(end, 0.78, 0.99);
        const drop = 1 - (1 - sideDrop) * (1 - endDrop);
        const pleatPhase = z * 4.2 + side * 0.8;
        const pleatMask = smooth(drop, 0.35, 0.92);
        const pleatAmp = (0.004 * sideDrop + 0.002 * endDrop) * pleatMask * (1 - 0.40 * sideDrop * endDrop);
        const hemX = x * (1 - 0.038 * (sideDrop ** 2)) + Math.sign(x || 1) * pleatAmp * Math.sin(pleatPhase);
        const endTuck = smooth(end, 0.88, 1.0) * (1 - 0.30 * sideDrop);
        const hemZ = z - Math.sign(z || 1) * endTuck * 0.04 + Math.sign(z || 1) * (0.002 * endDrop * pleatMask * Math.sin(x * 4.2));
        const cornerRelief = 0.016 * smooth(end * side, 0.70, 0.99);
        const bodyY = coverHeight(clamp(hemZ, -2.31, 2.35)) + 0.048;
        const drapeY = bodyY * (1 - drop) + 0.062 + cornerRelief + 0.014 * Math.sin(Math.PI * drop);
        const y = Math.max(field.sample(hemX, hemZ) + 0.048, drapeY);

        pos[i * 3] = hemX;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = hemZ;
        restX[i] = hemX;
      }
    }

    const constraintsA = [], constraintsB = [], constraintsRest = [], constraintsComp = [];
    function addLink(a, b, compliance) {
      constraintsA.push(a);
      constraintsB.push(b);
      const ia = a * 3, ib = b * 3;
      const dist = Math.hypot(pos[ib] - pos[ia], pos[ib + 1] - pos[ia + 1], pos[ib + 2] - pos[ia + 2]);
      constraintsRest.push(dist);
      constraintsComp.push(compliance);
    }

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const i = r * stride + c;
        if (c + 1 <= cols) addLink(i, i + 1, 0.000001);
        if (r + 1 <= rows) addLink(i, i + stride, 0.000001);
        if (r + 1 <= rows && c + 1 <= cols) addLink(i, i + stride + 1, 0.00010);
        if (r + 1 <= rows && c - 1 >= 0) addLink(i, i + stride - 1, 0.00010);
      }
    }
    const structEnd = constraintsA.length;

    // Silky smooth multi-scale bending stiffness (2, 3, 4, 5-cell span): eliminates sharp folds & paper creases
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const i = r * stride + c;
        if (c + 2 <= cols) addLink(i, i + 2, 0.00045);
        if (r + 2 <= rows) addLink(i, i + 2 * stride, 0.00045);
        if (c + 3 <= cols) addLink(i, i + 3, 0.0012);
        if (r + 3 <= rows) addLink(i, i + 3 * stride, 0.0012);
        if (c + 4 <= cols) addLink(i, i + 4, 0.0028);
        if (r + 4 <= rows) addLink(i, i + 4 * stride, 0.0028);
        if (c + 5 <= cols) addLink(i, i + 5, 0.0060);
        if (r + 5 <= rows) addLink(i, i + 5 * stride, 0.0060);
      }
    }

    const cCount = constraintsA.length;
    const cA = new Int32Array(constraintsA);
    const cB = new Int32Array(constraintsB);
    const cRest = new Float32Array(constraintsRest);
    const cComp = new Float32Array(constraintsComp);
    const cLambda = new Float32Array(cCount);

    const tris = [], triRowCenter = [], triColCenter = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * stride + c, b = a + stride;
        if ((r + c) % 2 === 0) tris.push(a, b, a + 1, b, b + 1, a + 1);
        else tris.push(a, b, b + 1, a, b + 1, a + 1);
        triRowCenter.push(r + 0.5, r + 0.5);
        triColCenter.push(c + 0.5, c + 0.5);
      }
    }
    const triCount = tris.length / 3;
    const triIdx = new Int32Array(tris);

    const HASH_SIZE = 65536;
    const TRI_CELL = 0.070;
    const CELL_SIZE = 0.044;
    const MIN_SEP = 0.034;
    const THICK = 0.032;
    const EDGE_THICK = 0.026;
    const hashHead = new Int32Array(HASH_SIZE);
    const hashNext = new Int32Array(vertCount);
    const triHead = new Int32Array(HASH_SIZE);
    const MAX_TRI_REFS = triCount * 64;
    const triRefIdx = new Int32Array(MAX_TRI_REFS);
    const triRefNext = new Int32Array(MAX_TRI_REFS);
    const colMass = new Float32Array(vertCount);

    // Prebuild structural grid edges for fast AABB-hashed Edge-Edge scissor prevention
    const edgeA = [], edgeB = [], edgeRC = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const i = r * stride + c;
        if (c + 1 <= cols) { edgeA.push(i); edgeB.push(i + 1); edgeRC.push([r, c + 0.5]); }
        if (r + 1 <= rows) { edgeA.push(i); edgeB.push(i + stride); edgeRC.push([r + 0.5, c]); }
      }
    }
    const edgeCount = edgeA.length;
    const eA = new Int32Array(edgeA), eB = new Int32Array(edgeB);
    const MAX_EDGE_REFS = edgeCount * 24;
    const eHead = new Int32Array(HASH_SIZE);
    const eRefIdx = new Int32Array(MAX_EDGE_REFS);
    const eRefNext = new Int32Array(MAX_EDGE_REFS);

    const dtFrame = 1 / 54;
    const h = dtFrame / SUBSTEPS;
    const h2 = h * h;
    const gradSample = [0, 0, 0];
    const hitMask = new Uint8Array(vertCount);

    function refreshCollisionMass() {
      for (let i = 0; i < vertCount; i++) {
        if (invMass[i] === 0) { colMass[i] = 0; continue; }
        const k = i * 3;
        const g = field.sample(pos[k], pos[k + 2]);
        const clearance = g > 0.025 ? 0.058 : 0.014;
        // Resting/sliding cloth vertices right on car or floor never get hammered down into the car
        const contact = clamp(1 - (pos[k + 1] - (g + clearance)) / 0.025, 0, 1);
        colMass[i] = invMass[i] * lerp(1.0, 0.03, contact);
      }
    }

    function resolveBodyAndFloor(markHits = false) {
      if (markHits) hitMask.fill(0);
      for (let i = 0; i < vertCount; i++) {
        const k = i * 3;
        const x = pos[k], y = pos[k + 1], z = pos[k + 2];
        const ground = field.sampleGrad(x, z, gradSample);
        const gx = gradSample[1], gz = gradSample[2];
        const isCar = ground > 0.025;
        const frontBrowBoost = (z > -2.62 && z < -2.14) ? 0.056 * (1 - smooth(Math.abs(x), 0.72, 0.99)) : 0.0;
        const rearDeckBoost = (z > 1.70 && z < 2.58) ? 0.052 : 0.0;
        const clearance = isCar ? 0.054 + frontBrowBoost + rearDeckBoost : 0.012;
        const minY = Math.max(0.012, ground + clearance);

        if (y < minY) {
          if (markHits) hitMask[i] = 1;
          const pen = minY - y;
          const slope2 = gx * gx + gz * gz;
          const onTopDeck = (
            (Math.abs(x) < 0.92 && z > -2.55 && z < -0.45)
            || (Math.abs(x) < 0.94 && z > 1.68 && z < 2.54)
          ) && y > ground - 0.14;
          if (isCar && slope2 > 0.20) {
            const invNorm = 1 / Math.sqrt(slope2 + 1);
            const nx = -gx * invNorm, ny = invNorm, nz = -gz * invNorm;
            const push = Math.min(0.090, pen * ny);
            pos[k] += nx * push * 0.98;
            pos[k + 1] += ny * push * 0.94 + Math.min(0.030, pen * 0.25);
            pos[k + 2] += nz * push * 0.98;
            if (onTopDeck && pos[k + 1] < minY) pos[k + 1] = minY;
          } else {
            pos[k + 1] = minY;
          }
        }

        const nx = Math.abs(pos[k]), ny = pos[k + 1];
        // Guard full vertical nose overhang INCLUDING curved center Le Mans brow up to -2.32 (stops stripe poke-through)
        if (nx < 0.94 && ny > 0.06 && ny < Math.min(0.92, ground + 0.015)) {
          const noseLimit = -2.555 + 0.048 * nx * nx;
          if (pos[k + 2] > noseLimit && pos[k + 2] < -2.32 && (nx < 0.40 || ny < ground - 0.045)) {
            pos[k + 2] = noseLimit;
            if (markHits) hitMask[i] = 1;
          }
          const tailLimit = 2.515 - 0.048 * nx * nx;
          if (pos[k + 2] < tailLimit && pos[k + 2] > 2.28 && ny < ground - 0.045) {
            pos[k + 2] = tailLimit;
            if (markHits) hitMask[i] = 1;
          }
        }
      }
    }

    function closestPointOnTri(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz, out) {
      const abx = bx - ax, aby = by - ay, abz = bz - az;
      const acx = cx - ax, acy = cy - ay, acz = cz - az;
      const apx = px - ax, apy = py - ay, apz = pz - az;
      const d1 = abx * apx + aby * apy + abz * apz;
      const d2 = acx * apx + acy * apy + acz * apz;
      if (d1 <= 0 && d2 <= 0) { out[0] = ax; out[1] = ay; out[2] = az; out[3] = 1; out[4] = 0; out[5] = 0; return; }
      const bpx = px - bx, bpy = py - by, bpz = pz - bz;
      const d3 = abx * bpx + aby * bpy + abz * bpz;
      const d4 = acx * bpx + acy * bpy + acz * bpz;
      if (d3 >= 0 && d4 <= d3) { out[0] = bx; out[1] = by; out[2] = bz; out[3] = 0; out[4] = 1; out[5] = 0; return; }
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        const v = d1 / (d1 - d3);
        out[0] = ax + v * abx; out[1] = ay + v * aby; out[2] = az + v * abz;
        out[3] = 1 - v; out[4] = v; out[5] = 0; return;
      }
      const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
      const d5 = abx * cpx + aby * cpy + abz * cpz;
      const d6 = acx * cpx + acy * cpy + acz * cpz;
      if (d6 >= 0 && d5 <= d6) { out[0] = cx; out[1] = cy; out[2] = cz; out[3] = 0; out[4] = 0; out[5] = 1; return; }
      const vb = d5 * d2 - d1 * d6;
      if (vb <= 0 && d2 >= 0 && d6 <= 0) {
        const w = d2 / (d2 - d6);
        out[0] = ax + w * acx; out[1] = ay + w * acy; out[2] = az + w * acz;
        out[3] = 1 - w; out[4] = 0; out[5] = w; return;
      }
      const va = d3 * d6 - d5 * d4;
      if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) {
        const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
        out[0] = bx + w * (cx - bx); out[1] = by + w * (cy - by); out[2] = bz + w * (cz - bz);
        out[3] = 0; out[4] = 1 - w; out[5] = w; return;
      }
      const denom = 1 / (va + vb + vc || 1);
      const v = vb * denom, w = vc * denom;
      out[0] = ax + abx * v + acx * w;
      out[1] = ay + aby * v + acy * w;
      out[2] = az + abz * v + acz * w;
      out[3] = 1 - v - w; out[4] = v; out[5] = w;
    }

    const triOut = new Float64Array(6);

    function solveTriangleCollision(strength) {
      triHead.fill(-1);
      let refCount = 0;
      const pad = THICK + 0.008;
      for (let t = 0; t < triCount; t++) {
        const i0 = triIdx[t * 3] * 3, i1 = triIdx[t * 3 + 1] * 3, i2 = triIdx[t * 3 + 2] * 3;
        const minX = Math.floor((Math.min(pos[i0], pos[i1], pos[i2]) - pad) / TRI_CELL);
        const maxX = Math.floor((Math.max(pos[i0], pos[i1], pos[i2]) + pad) / TRI_CELL);
        const minY = Math.floor((Math.min(pos[i0 + 1], pos[i1 + 1], pos[i2 + 1]) - pad) / TRI_CELL);
        const maxY = Math.floor((Math.max(pos[i0 + 1], pos[i1 + 1], pos[i2 + 1]) + pad) / TRI_CELL);
        const minZ = Math.floor((Math.min(pos[i0 + 2], pos[i1 + 2], pos[i2 + 2]) - pad) / TRI_CELL);
        const maxZ = Math.floor((Math.max(pos[i0 + 2], pos[i1 + 2], pos[i2 + 2]) + pad) / TRI_CELL);
        for (let cz = minZ; cz <= maxZ && refCount < MAX_TRI_REFS; cz++) {
          for (let cy = minY; cy <= maxY && refCount < MAX_TRI_REFS; cy++) {
            for (let cx = minX; cx <= maxX && refCount < MAX_TRI_REFS; cx++) {
              const hash = ((cx * 73856093) ^ (cy * 19349663) ^ (cz * 83492791)) & (HASH_SIZE - 1);
              triRefIdx[refCount] = t;
              triRefNext[refCount] = triHead[hash];
              triHead[hash] = refCount++;
            }
          }
        }
      }

      const thick2 = THICK * THICK;
      for (let i = 0; i < vertCount; i++) {
        if (invMass[i] === 0) continue;
        const ri = Math.floor(i / stride), ci = i % stride;
        const k = i * 3;
        const px = pos[k], py = pos[k + 1], pz = pos[k + 2];
        const cx = Math.floor(px / TRI_CELL), cy = Math.floor(py / TRI_CELL), cz = Math.floor(pz / TRI_CELL);
        const hash = ((cx * 73856093) ^ (cy * 19349663) ^ (cz * 83492791)) & (HASH_SIZE - 1);
        let ref = triHead[hash];
        while (ref !== -1) {
          const t = triRefIdx[ref];
          ref = triRefNext[ref];
          if (Math.abs(ri - triRowCenter[t]) <= 2.1 && Math.abs(ci - triColCenter[t]) <= 2.1) continue;

          const va = triIdx[t * 3], vb = triIdx[t * 3 + 1], vc = triIdx[t * 3 + 2];
          const ka = va * 3, kb = vb * 3, kc = vc * 3;
          closestPointOnTri(
            px, py, pz,
            pos[ka], pos[ka + 1], pos[ka + 2],
            pos[kb], pos[kb + 1], pos[kb + 2],
            pos[kc], pos[kc + 1], pos[kc + 2],
            triOut
          );
          const rx = px - triOut[0], ry = py - triOut[1], rz = pz - triOut[2];
          const d2 = rx * rx + ry * ry + rz * rz;
          if (d2 >= thick2) continue;

          const qpx = prevRef[ka] * triOut[3] + prevRef[kb] * triOut[4] + prevRef[kc] * triOut[5];
          const qpy = prevRef[ka + 1] * triOut[3] + prevRef[kb + 1] * triOut[4] + prevRef[kc + 1] * triOut[5];
          const qpz = prevRef[ka + 2] * triOut[3] + prevRef[kb + 2] * triOut[4] + prevRef[kc + 2] * triOut[5];
          const dxp = prevRef[k] - qpx, dyp = prevRef[k + 1] - qpy, dzp = prevRef[k + 2] - qpz;

          const e1x = pos[kb] - pos[ka], e1y = pos[kb + 1] - pos[ka + 1], e1z = pos[kb + 2] - pos[ka + 2];
          const e2x = pos[kc] - pos[ka], e2y = pos[kc + 1] - pos[ka + 1], e2z = pos[kc + 2] - pos[ka + 2];
          let nx = e1y * e2z - e1z * e2y;
          let ny = e1z * e2x - e1x * e2z;
          let nz = e1x * e2y - e1y * e2x;
          const nLen = Math.hypot(nx, ny, nz) || 1;
          nx /= nLen; ny /= nLen; nz /= nLen;

          const d = Math.sqrt(d2);
          const dotPrev = dxp * nx + dyp * ny + dzp * nz;
          const dotCurr = rx * nx + ry * ny + rz * nz;
          let pushX, pushY, pushZ, targetDist = THICK - d;
          if (d > 1e-4 && dotPrev * dotCurr >= -1e-6) {
            const invD = 1 / d;
            pushX = rx * invD; pushY = ry * invD; pushZ = rz * invD;
          } else {
            const sgn = dotPrev >= 0 ? 1 : -1;
            pushX = nx * sgn; pushY = ny * sgn; pushZ = nz * sgn;
            targetDist = THICK + d;
          }

          const corr = targetDist * strength;
          const wi = colMass[i];
          const ma = colMass[va], mb = colMass[vb], mc = colMass[vc];
          const wTri = triOut[3] * triOut[3] * ma + triOut[4] * triOut[4] * mb + triOut[5] * triOut[5] * mc;
          const scale = corr / (wi + wTri || 1);
          pos[k] += pushX * scale * wi;
          pos[k + 1] += pushY * scale * wi;
          pos[k + 2] += pushZ * scale * wi;

          const sa = scale * triOut[3] * ma;
          const sb = scale * triOut[4] * mb;
          const sc = scale * triOut[5] * mc;
          pos[ka] -= pushX * sa; pos[ka + 1] -= pushY * sa; pos[ka + 2] -= pushZ * sa;
          pos[kb] -= pushX * sb; pos[kb + 1] -= pushY * sb; pos[kb + 2] -= pushZ * sb;
          pos[kc] -= pushX * sc; pos[kc + 1] -= pushY * sc; pos[kc + 2] -= pushZ * sc;
        }
      }
    }

    function solveEdgeEdgeCollision(strength) {
      eHead.fill(-1);
      let eRefs = 0;
      const ePad = EDGE_THICK * 0.6;
      for (let e = 0; e < edgeCount; e++) {
        const ka = eA[e] * 3, kb = eB[e] * 3;
        const x0 = Math.floor((Math.min(pos[ka], pos[kb]) - ePad) / TRI_CELL);
        const x1 = Math.floor((Math.max(pos[ka], pos[kb]) + ePad) / TRI_CELL);
        const y0 = Math.floor((Math.min(pos[ka + 1], pos[kb + 1]) - ePad) / TRI_CELL);
        const y1 = Math.floor((Math.max(pos[ka + 1], pos[kb + 1]) + ePad) / TRI_CELL);
        const z0 = Math.floor((Math.min(pos[ka + 2], pos[kb + 2]) - ePad) / TRI_CELL);
        const z1 = Math.floor((Math.max(pos[ka + 2], pos[kb + 2]) + ePad) / TRI_CELL);
        for (let cz = z0; cz <= z1 && eRefs < MAX_EDGE_REFS; cz++) {
          for (let cy = y0; cy <= y1 && eRefs < MAX_EDGE_REFS; cy++) {
            for (let cx = x0; cx <= x1 && eRefs < MAX_EDGE_REFS; cx++) {
              const hE = ((cx * 73856093) ^ (cy * 19349663) ^ (cz * 83492791)) & (HASH_SIZE - 1);
              eRefIdx[eRefs] = e; eRefNext[eRefs] = eHead[hE]; eHead[hE] = eRefs++;
            }
          }
        }
      }
      const et2 = EDGE_THICK * EDGE_THICK;
      for (let e1 = 0; e1 < edgeCount; e1++) {
        const a1 = eA[e1], b1 = eB[e1];
        if (invMass[a1] === 0 && invMass[b1] === 0) continue;
        const [r1, c1] = edgeRC[e1];
        const k1 = a1 * 3, k2 = b1 * 3;
        const mx = (pos[k1] + pos[k2]) * 0.5, my = (pos[k1 + 1] + pos[k2 + 1]) * 0.5, mz = (pos[k1 + 2] + pos[k2 + 2]) * 0.5;
        const hE = ((Math.floor(mx / TRI_CELL) * 73856093) ^ (Math.floor(my / TRI_CELL) * 19349663) ^ (Math.floor(mz / TRI_CELL) * 83492791)) & (HASH_SIZE - 1);
        for (let ref = eHead[hE]; ref !== -1; ref = eRefNext[ref]) {
            const e2 = eRefIdx[ref];
            if (e2 <= e1) continue;
            const [r2, c2] = edgeRC[e2];
            if (Math.abs(r1 - r2) <= 2.1 && Math.abs(c1 - c2) <= 2.1) continue;
            const a2 = eA[e2], b2 = eB[e2];
            const k3 = a2 * 3, k4 = b2 * 3;
            const uX = pos[k2] - pos[k1], uY = pos[k2 + 1] - pos[k1 + 1], uZ = pos[k2 + 2] - pos[k1 + 2];
            const vX = pos[k4] - pos[k3], vY = pos[k4 + 1] - pos[k3 + 1], vZ = pos[k4 + 2] - pos[k3 + 2];
            const wX = pos[k1] - pos[k3], wY = pos[k1 + 1] - pos[k3 + 1], wZ = pos[k1 + 2] - pos[k3 + 2];
            const a = uX * uX + uY * uY + uZ * uZ;
            const b = uX * vX + uY * vY + uZ * vZ;
            const c = vX * vX + vY * vY + vZ * vZ;
            const dDot = uX * wX + uY * wY + uZ * wZ;
            const eDot = vX * wX + vY * wY + vZ * wZ;
            const D = a * c - b * b;
            let sN, sD = D, tN, tD = D;
            if (D < 1e-8) { sN = 0; sD = 1; tN = eDot; tD = c; }
            else {
              sN = b * eDot - c * dDot; tN = a * eDot - b * dDot;
              if (sN < 0) { sN = 0; tN = eDot; tD = c; }
              else if (sN > sD) { sN = sD; tN = eDot + b; tD = c; }
            }
            if (tN < 0) {
              tN = 0;
              if (-dDot < 0) sN = 0; else if (-dDot > a) sN = sD; else { sN = -dDot; sD = a; }
            } else if (tN > tD) {
              tN = tD;
              if (-dDot + b < 0) sN = 0; else if (-dDot + b > a) sN = sD; else { sN = -dDot + b; sD = a; }
            }
            const sc = Math.abs(sN) < 1e-8 ? 0 : sN / sD;
            const tc = Math.abs(tN) < 1e-8 ? 0 : tN / tD;
            const dPx = wX + sc * uX - tc * vX, dPy = wY + sc * uY - tc * vY, dPz = wZ + sc * uZ - tc * vZ;
            const dist2 = dPx * dPx + dPy * dPy + dPz * dPz;
            if (dist2 >= et2) continue;

            // Side-consistent recovery using pre-step segment closest points
            const pX1 = prevRef[k1] + sc * (prevRef[k2] - prevRef[k1]), pY1 = prevRef[k1 + 1] + sc * (prevRef[k2 + 1] - prevRef[k1 + 1]), pZ1 = prevRef[k1 + 2] + sc * (prevRef[k2 + 2] - prevRef[k1 + 2]);
            const pX2 = prevRef[k3] + tc * (prevRef[k4] - prevRef[k3]), pY2 = prevRef[k3 + 1] + tc * (prevRef[k4 + 1] - prevRef[k3 + 1]), pZ2 = prevRef[k3 + 2] + tc * (prevRef[k4 + 2] - prevRef[k3 + 2]);
            const prX = pX1 - pX2, prY = pY1 - pY2, prZ = pZ1 - pZ2;
            const prLen = Math.hypot(prX, prY, prZ);
            const dist = Math.sqrt(dist2);
            let nx, ny, nz, targetGap = EDGE_THICK - dist;
            if (dist > 1e-5 && (prX * dPx + prY * dPy + prZ * dPz >= 0 || prLen < 1e-5)) {
              nx = dPx / dist; ny = dPy / dist; nz = dPz / dist;
            } else if (prLen > 1e-5) {
              nx = prX / prLen; ny = prY / prLen; nz = prZ / prLen;
              targetGap = EDGE_THICK + dist;
            } else continue;

            const w10 = (1 - sc) * colMass[a1], w11 = sc * colMass[b1];
            const w20 = (1 - tc) * colMass[a2], w21 = tc * colMass[b2];
            const wSum = (1 - sc) * w10 + sc * w11 + (1 - tc) * w20 + tc * w21 || 1;
            const corr = targetGap * strength / wSum;
            pos[k1] += nx * corr * w10; pos[k1 + 1] += ny * corr * w10; pos[k1 + 2] += nz * corr * w10;
            pos[k2] += nx * corr * w11; pos[k2 + 1] += ny * corr * w11; pos[k2 + 2] += nz * corr * w11;
            pos[k3] -= nx * corr * w20; pos[k3 + 1] -= ny * corr * w20; pos[k3 + 2] -= nz * corr * w20;
            pos[k4] -= nx * corr * w21; pos[k4 + 1] -= ny * corr * w21; pos[k4 + 2] -= nz * corr * w21;
        }
      }
    }

    function solveSelfCollision(strength = 0.52, withTri = true) {
      refreshCollisionMass();
      hashHead.fill(-1);
      for (let i = 0; i < vertCount; i++) {
        const k = i * 3;
        const cx = Math.floor(pos[k] / CELL_SIZE), cy = Math.floor(pos[k + 1] / CELL_SIZE), cz = Math.floor(pos[k + 2] / CELL_SIZE);
        const hash = ((cx * 73856093) ^ (cy * 19349663) ^ (cz * 83492791)) & (HASH_SIZE - 1);
        hashNext[i] = hashHead[hash];
        hashHead[hash] = i;
      }

      const minSep2 = MIN_SEP * MIN_SEP;
      for (let i = 0; i < vertCount; i++) {
        if (invMass[i] === 0) continue;
        const ri = Math.floor(i / stride), ci = i % stride;
        const k = i * 3;
        const x = pos[k], y = pos[k + 1], z = pos[k + 2];
        const cx0 = Math.floor(x / CELL_SIZE), cy0 = Math.floor(y / CELL_SIZE), cz0 = Math.floor(z / CELL_SIZE);

        for (let dz0 = -1; dz0 <= 1; dz0++) {
          for (let dy0 = -1; dy0 <= 1; dy0++) {
            for (let dx0 = -1; dx0 <= 1; dx0++) {
              const hash = (((cx0 + dx0) * 73856093) ^ ((cy0 + dy0) * 19349663) ^ ((cz0 + dz0) * 83492791)) & (HASH_SIZE - 1);
              let j = hashHead[hash];
              while (j !== -1) {
                if (j > i) {
                  const rj = Math.floor(j / stride), cj = j % stride;
                  const dr = Math.abs(ri - rj), dc = Math.abs(ci - cj);
                  if (dr > 2 || dc > 2) {
                    const kj = j * 3;
                    const rx = x - pos[kj], ry = y - pos[kj + 1], rz = z - pos[kj + 2];
                    const d2 = rx * rx + ry * ry + rz * rz;
                    if (d2 > 1e-8 && d2 < minSep2) {
                      const targetSep = Math.min(MIN_SEP, Math.hypot(dr * dz, dc * dx) * 0.78);
                      if (d2 < targetSep * targetSep) {
                        const d = Math.sqrt(d2);
                        const corr = (targetSep - d) * strength;
                        const invD = 1 / d;
                        const nx = rx * invD, ny = ry * invD, nz = rz * invD;
                        const wi = colMass[i], wj = colMass[j], wsum = wi + wj || 1;
                        const bi = y > pos[kj + 1] ? Math.max(0.58, wi / wsum) : wi / wsum;
                        const bj = 1 - bi;
                        pos[k] += nx * corr * bi; pos[k + 1] += ny * corr * bi; pos[k + 2] += nz * corr * bi;
                        pos[kj] -= nx * corr * bj; pos[kj + 1] -= ny * corr * bj; pos[kj + 2] -= nz * corr * bj;
                      }
                    }
                  }
                }
                j = hashNext[j];
              }
            }
          }
        }
      }
      if (withTri) {
        solveTriangleCollision(strength * 1.25);
        solveEdgeEdgeCollision(strength * 1.15);
      }
    }

    function solveXpbdPass(iterCount) {
      for (let it = 0; it < iterCount; it++) {
        for (let ci = 0; ci < cCount; ci++) {
          const a = cA[ci], b = cB[ci];
          const wa = invMass[a], wb = invMass[b], wsum = wa + wb;
          if (wsum < 1e-6) continue;
          const ia = a * 3, ib = b * 3;
          const dxp = pos[ia] - pos[ib], dyp = pos[ia + 1] - pos[ib + 1], dzp = pos[ia + 2] - pos[ib + 2];
          const len = Math.sqrt(dxp * dxp + dyp * dyp + dzp * dzp);
          if (len < 1e-6) continue;
          const C = len - cRest[ci];
          const alphaTilde = cComp[ci] / h2;
          const dl = (-C - alphaTilde * cLambda[ci]) / (wsum + alphaTilde);
          cLambda[ci] += dl;
          const scale = dl / len;
          const sa = wa * scale, sb = wb * scale;
          pos[ia] += dxp * sa; pos[ia + 1] += dyp * sa; pos[ia + 2] += dzp * sa;
          pos[ib] -= dxp * sb; pos[ib + 1] -= dyp * sb; pos[ib + 2] -= dzp * sb;
        }
      }
    }

    function enforceStrainLimit(passes = 3) {
      for (let p = 0; p < passes; p++) {
        const fwd = (p & 1) === 0;
        for (let idx = 0; idx < structEnd; idx++) {
          const ci = fwd ? idx : structEnd - 1 - idx;
          const a = cA[ci], b = cB[ci];
          const wa = invMass[a], wb = invMass[b], wsum = wa + wb;
          if (wsum < 1e-6) continue;
          const ia = a * 3, ib = b * 3;
          const dxp = pos[ia] - pos[ib], dyp = pos[ia + 1] - pos[ib + 1], dzp = pos[ia + 2] - pos[ib + 2];
          const len = Math.sqrt(dxp * dxp + dyp * dyp + dzp * dzp);
          if (len < 1e-6) continue;
          const maxLen = cRest[ci] * 1.010;
          if (len <= maxLen) continue;
          const corr = (len - maxLen) * 0.5 / len;
          const sa = (wa / wsum) * corr * 2, sb = (wb / wsum) * corr * 2;
          pos[ia] -= dxp * sa; pos[ia + 1] -= dyp * sa; pos[ia + 2] -= dzp * sa;
          pos[ib] += dxp * sb; pos[ib + 1] += dyp * sb; pos[ib + 2] += dzp * sb;
        }
      }
    }

    // Continuous wide front grip (rows 0..1) so headlights unveil together in a sweeping arc without dog-ear flaps
    const gripAnchors = [];
    const gripWeights = [0.95, 0.42];
    for (let r = 0; r < gripWeights.length; r++) {
      for (let c = 0; c <= cols; c++) {
        const s = 2 * (c / cols) - 1;
        const bell = 0.44 + 0.56 * smooth(1 - Math.abs(s), 0.0, 0.72);
        gripAnchors.push({ i: r * stride + c, r, s, strength: gripWeights[r] * bell });
      }
    }

    prevRef.set(pos);
    for (let frame = 0; frame < 42; frame++) {
      for (let sub = 0; sub < SUBSTEPS; sub++) {
        for (let i = 0; i < vertCount; i++) {
          const k = i * 3;
          prev[k] = pos[k]; prev[k + 1] = pos[k + 1]; prev[k + 2] = pos[k + 2];
          const ground = field.sample(pos[k], pos[k + 2]);
          const touchingCar = ground > 0.025 && pos[k + 1] - ground < 0.052;
          const fric = touchingCar ? 0.58 : 0.80;
          vel[k] *= fric;
          vel[k + 1] = (vel[k + 1] - 9.81 * h) * 0.82;
          vel[k + 2] *= fric;
          pos[k] += vel[k] * h; pos[k + 1] += vel[k + 1] * h; pos[k + 2] += vel[k + 2] * h;
        }
        cLambda.fill(0);
        solveXpbdPass(4);
        solveSelfCollision(0.58, true);
        solveXpbdPass(3);
        enforceStrainLimit(3);
        resolveBodyAndFloor();
        if (sub === SUBSTEPS - 1) {
          solveSelfCollision(0.72, true);
          resolveBodyAndFloor();
          solveSelfCollision(0.65, true);
        }
        prevRef.set(pos);
        for (let i = 0; i < vertCount; i++) {
          const k = i * 3;
          vel[k] = clamp((pos[k] - prev[k]) / h, -6, 6) * 0.50;
          vel[k + 1] = clamp((pos[k + 1] - prev[k + 1]) / h, -6, 6) * 0.50;
          vel[k + 2] = clamp((pos[k + 2] - prev[k + 2]) / h, -6, 6) * 0.50;
        }
      }
    }
    vel.fill(0);

    const settledPos = pos.slice();
    const spinePt = [0, 0, 0];

    function stepFrame(frameIdx) {
      const tNorm = frameIdx / TOTAL_FRAMES;
      // Finish peel cleanly by tNorm = 0.82 so trailing tail sweeps past right margin of taillights around p=0.70..0.74
      const pullLin = clamp((tNorm - 0.01) / 0.80, 0, 1);
      const pullU = clamp(pullLin * 0.56 + smooth(tNorm, 0.01, 0.81) * 0.44, 0, 1);
      const liftArc = Math.sin(Math.PI * clamp(pullU * 1.02, 0, 1));
      const exitSweep = smooth(tNorm, 0.28, 0.78);
      const frontOpen = pullU > 0.002;
      evalPullSpine(pullU, spinePt);

      const airX = 4.20 * exitSweep;
      const airY = 1.06 * liftArc + 0.60 * exitSweep;
      const airZ = 1.65 * smooth(tNorm, 0.22, 0.70);

      for (let sub = 0; sub < SUBSTEPS; sub++) {
        force.fill(0);
        if (frontOpen) {
          for (let t = 0; t < triCount; t++) {
            const i0 = triIdx[t * 3], i1 = triIdx[t * 3 + 1], i2 = triIdx[t * 3 + 2];
            const k0 = i0 * 3, k1 = i1 * 3, k2 = i2 * 3;
            const e1x = pos[k1] - pos[k0], e1y = pos[k1 + 1] - pos[k0 + 1], e1z = pos[k1 + 2] - pos[k0 + 2];
            const e2x = pos[k2] - pos[k0], e2y = pos[k2 + 1] - pos[k0 + 1], e2z = pos[k2 + 2] - pos[k0 + 2];
            const nxRaw = e1y * e2z - e1z * e2y;
            const nyRaw = e1z * e2x - e1x * e2z;
            const nzRaw = e1x * e2y - e1y * e2x;
            const normLen = Math.sqrt(nxRaw * nxRaw + nyRaw * nyRaw + nzRaw * nzRaw);
            if (normLen < 1e-6) continue;
            const area = 0.5 * normLen, invLen = 1 / normLen;
            const nx = nxRaw * invLen, ny = nyRaw * invLen, nz = nzRaw * invLen;

            const vfx = (vel[k0] + vel[k1] + vel[k2]) / 3;
            const vfy = (vel[k0 + 1] + vel[k1 + 1] + vel[k2 + 1]) / 3;
            const vfz = (vel[k0 + 2] + vel[k1 + 2] + vel[k2 + 2]) / 3;
            const relX = vfx - airX, relY = vfy - airY, relZ = vfz - airZ;
            const relMag = Math.sqrt(relX * relX + relY * relY + relZ * relZ);
            const vn = relX * nx + relY * ny + relZ * nz;
            const kDrag = 2.40 * area * vn * (Math.abs(vn) + 0.40);
            const kTang = 0.22 * area * (relMag + 0.18);

            const fx = clamp(-kDrag * nx - kTang * (relX - vn * nx), -0.26, 0.26);
            const fy = clamp(-kDrag * ny - kTang * (relY - vn * ny), -0.24, 0.28);
            const fz = clamp(-kDrag * nz - kTang * (relZ - vn * nz), -0.26, 0.26);
            force[k0] += fx; force[k0 + 1] += fy; force[k0 + 2] += fz;
            force[k1] += fx; force[k1 + 1] += fy; force[k1 + 2] += fz;
            force[k2] += fx; force[k2 + 1] += fy; force[k2 + 2] += fz;
          }
        }

        invMass.fill(1);
        for (let i = 0; i < vertCount; i++) {
          const k = i * 3;
          prev[k] = pos[k]; prev[k + 1] = pos[k + 1]; prev[k + 2] = pos[k + 2];
          const ground = field.sample(pos[k], pos[k + 2]);
          const gap = pos[k + 1] - ground;
          const onFloor = ground < 0.025 && gap < 0.026;
          const onCar = ground >= 0.025 && gap < 0.048;
          const rIdx = Math.floor(i / stride);
          const rowFrac = rIdx / rows;
          const peelWave = smooth(pullU * 1.15 - rowFrac * 0.65, 0.05, 0.35);

          const damp = onFloor ? lerp(0.90, 0.992, peelWave) : onCar ? lerp(0.96, 0.994, peelWave) : 0.995;

          // Smooth diagonal passenger-side release sweeps trailing edge clear over ducktail & taillights
          const tailRelease = smooth(rowFrac, 0.60, 1.0) * smooth(pullU, 0.36, 0.75);
          const flankLift = smooth(pullU, 0.18, 0.55) * smooth(-restX[i], 0.22, 1.32);
          const streamX = flankLift * 2.25 + tailRelease * 3.35 + smooth(tNorm, 0.30, 0.78) * 4.75;
          const streamY = peelWave * 1.15 * smooth(tNorm, 0.12, 0.64) * (1 - rowFrac * 0.35) + tailRelease * 1.95 + flankLift * 1.45;
          const streamZ = tailRelease * 2.30;

          vel[k] = clamp((vel[k] + (force[k] + streamX) * h) * damp, -6.5, 6.5);
          vel[k + 1] = clamp((vel[k + 1] + (force[k + 1] + streamY - 9.81) * h) * damp, -6.5, 6.5);
          vel[k + 2] = clamp((vel[k + 2] + (force[k + 2] + streamZ) * h) * damp, -6.5, 6.5);

          pos[k] += vel[k] * h; pos[k + 1] += vel[k + 1] * h; pos[k + 2] += vel[k + 2] * h;
        }

        if (frontOpen) {
          const anchorBlend = smooth(pullU, 0.0, 0.05);
          const lateGather = smooth(pullU, 0.62, 0.96);
          for (let g = 0; g < gripAnchors.length; g++) {
            const { i, r, s, strength } = gripAnchors[g];
            const k = i * 3;
            // Subtle +1.5% tautness along front hem prevents lateral Euler S-buckling; gentle arch lifts front corners gracefully past headlamps
            const animX = restX[i] * lerp(1.018, 0.86, lateGather) + spinePt[2];
            const animY = spinePt[1] - r * 0.042 + (s * s) * 0.04;
            const animZ = lerp(settledPos[k + 2], spinePt[0] + r * 0.024 * smooth(pullU, 0.20, 0.48) + (s * s) * 0.12 * smooth(pullU, 0.0, 0.16), smooth(pullU, 0.0, 0.14));
            const targetX = lerp(settledPos[k], animX, anchorBlend);
            const targetY = lerp(settledPos[k + 1], animY, anchorBlend);
            const targetZ = lerp(settledPos[k + 2], animZ, anchorBlend);
            const gain = strength * 0.52 * anchorBlend;
            pos[k] = lerp(pos[k], targetX, gain);
            pos[k + 1] = Math.max(0.020, lerp(pos[k + 1], targetY, gain));
            pos[k + 2] = lerp(pos[k + 2], targetZ, gain);
            invMass[i] = 1 - gain * 0.82;
          }
        }

        cLambda.fill(0);
        solveXpbdPass(4);
        solveSelfCollision((sub & 1) === 0 ? 0.64 : 0.50, (sub & 1) === 0 || !frontOpen);
        solveXpbdPass(3);
        enforceStrainLimit(3);
        resolveBodyAndFloor(true);
        if (sub === SUBSTEPS - 1 || (frontOpen && (sub & 1) === 1)) {
          solveSelfCollision(0.75, true);
          resolveBodyAndFloor(true);
          if (sub === SUBSTEPS - 1) {
            solveXpbdPass(2);
            enforceStrainLimit(2);
            solveSelfCollision(0.76, true);
          }
        }
        prevRef.set(pos);

        for (let i = 0; i < vertCount; i++) {
          const k = i * 3;
          let vx = clamp((pos[k] - prev[k]) / h, -7, 7);
          let vy = clamp((pos[k + 1] - prev[k + 1]) / h, -7, 7);
          let vz = clamp((pos[k + 2] - prev[k + 2]) / h, -7, 7);
          if (hitMask[i]) {
            vx *= 0.42; vy = Math.min(vy, 0.55); vz *= 0.42;
          }
          // Block rear wind/slope from sliding un-peeled back glass forward under front hood
          const ground = field.sample(pos[k], pos[k + 2]);
          if (ground > 0.025 && pos[k + 1] - ground < 0.060 && pos[k + 2] > -2.20 && vz < 0.0) {
            vz = 0.0;
          }
          vel[k] = vx; vel[k + 1] = vy; vel[k + 2] = vz;
        }
      }
    }

    function computeFoldMetrics() {
      for (let r = 0; r <= rows; r++) {
        for (let c = 0; c <= cols; c++) {
          const i = r * stride + c, k = i * 3;
          const x = pos[k], y = pos[k + 1], z = pos[k + 2];
          const iL = r * stride + Math.max(0, c - 1), iR = r * stride + Math.min(cols, c + 1);
          const iU = Math.max(0, r - 1) * stride + c, iD = Math.min(rows, r + 1) * stride + c;
          const avgX = (pos[iL * 3] + pos[iR * 3] + pos[iU * 3] + pos[iD * 3]) * 0.25;
          const avgY = (pos[iL * 3 + 1] + pos[iR * 3 + 1] + pos[iU * 3 + 1] + pos[iD * 3 + 1]) * 0.25;
          const avgZ = (pos[iL * 3 + 2] + pos[iR * 3 + 2] + pos[iU * 3 + 2] + pos[iD * 3 + 2]) * 0.25;
          const tx = pos[iR * 3] - pos[iL * 3], ty = pos[iR * 3 + 1] - pos[iL * 3 + 1], tz = pos[iR * 3 + 2] - pos[iL * 3 + 2];
          const bx = pos[iD * 3] - pos[iU * 3], by = pos[iD * 3 + 1] - pos[iU * 3 + 1], bz = pos[iD * 3 + 2] - pos[iU * 3 + 2];
          const nwx = by * tz - bz * ty, nwy = bz * tx - bx * tz, nwz = bx * ty - by * tx;
          const nLen = Math.hypot(nwx, nwy, nwz) || 1;
          const lapDotN = ((avgX - x) * nwx + (avgY - y) * nwy + (avgZ - z) * nwz) / nLen;
          const concav = Math.max(0, avgY - y) * 6.5 + Math.max(0, lapDotN) * 11.0;
          const floorShade = smooth(y, 0.01, 0.16);
          aoAttr[i] = clamp((1.0 - clamp(concav, 0, 0.30)) * lerp(0.88, 1.0, floorShade), 0.68, 1.0);

          const restGap = settledPos[k + 1] - field.sample(settledPos[k], settledPos[k + 2]);
          const curGap = y - field.sample(x, z);
          const lifted = smooth(curGap, 0.06, 0.22) * smooth(curGap - restGap, 0.025, 0.14);
          airAttr[i] = clamp(lifted * smooth(y, 0.08, 0.32), 0, 1);
        }
      }
    }

    function auditGeometry(kfIdx) {
      let minVertClearance = 99;
      for (let i = 0; i < vertCount; i++) {
        const k = i * 3;
        const g = field.sampleRaw(pos[k], pos[k + 2]);
        if (g > 0.03) {
          const margin = pos[k + 1] - g;
          if (margin < minVertClearance) minVertClearance = margin;
        }
      }
      triHead.fill(-1);
      let refCount = 0;
      const cell = 0.068;
      for (let t = 0; t < triCount; t++) {
        const i0 = triIdx[t * 3] * 3, i1 = triIdx[t * 3 + 1] * 3, i2 = triIdx[t * 3 + 2] * 3;
        const minX = Math.floor(Math.min(pos[i0], pos[i1], pos[i2]) / cell);
        const maxX = Math.floor(Math.max(pos[i0], pos[i1], pos[i2]) / cell);
        const minY = Math.floor(Math.min(pos[i0 + 1], pos[i1 + 1], pos[i2 + 1]) / cell);
        const maxY = Math.floor(Math.max(pos[i0 + 1], pos[i1 + 1], pos[i2 + 1]) / cell);
        const minZ = Math.floor(Math.min(pos[i0 + 2], pos[i1 + 2], pos[i2 + 2]) / cell);
        const maxZ = Math.floor(Math.max(pos[i0 + 2], pos[i1 + 2], pos[i2 + 2]) / cell);
        for (let cz = minZ; cz <= maxZ && refCount < MAX_TRI_REFS; cz++) {
          for (let cy = minY; cy <= maxY && refCount < MAX_TRI_REFS; cy++) {
            for (let cx = minX; cx <= maxX && refCount < MAX_TRI_REFS; cx++) {
              const hash = ((cx * 73856093) ^ (cy * 19349663) ^ (cz * 83492791)) & (HASH_SIZE - 1);
              triRefIdx[refCount] = t; triRefNext[refCount] = triHead[hash]; triHead[hash] = refCount++;
            }
          }
        }
      }
      let piercings = 0;
      for (let t = 0; t < triCount; t++) {
        const rT = triRowCenter[t], cT = triColCenter[t];
        const va = triIdx[t * 3], vb = triIdx[t * 3 + 1], vc = triIdx[t * 3 + 2];
        for (const [p, q] of [[va, vb], [vb, vc], [vc, va]]) {
          if (p > q) continue;
          const kp = p * 3, kq = q * 3;
          const ox = pos[kp], oy = pos[kp + 1], oz = pos[kp + 2];
          const dxE = pos[kq] - ox, dyE = pos[kq + 1] - oy, dzE = pos[kq + 2] - oz;
          const cx = Math.floor((ox + dxE * 0.5) / cell);
          const cy = Math.floor((oy + dyE * 0.5) / cell);
          const cz = Math.floor((oz + dzE * 0.5) / cell);
          const hash = ((cx * 73856093) ^ (cy * 19349663) ^ (cz * 83492791)) & (HASH_SIZE - 1);
          let ref = triHead[hash];
          while (ref !== -1) {
            const t2 = triRefIdx[ref]; ref = triRefNext[ref];
            if (Math.abs(rT - triRowCenter[t2]) <= 2.1 && Math.abs(cT - triColCenter[t2]) <= 2.1) continue;
            const u0 = triIdx[t2 * 3] * 3, u1 = triIdx[t2 * 3 + 1] * 3, u2 = triIdx[t2 * 3 + 2] * 3;
            const e1x = pos[u1] - pos[u0], e1y = pos[u1 + 1] - pos[u0 + 1], e1z = pos[u1 + 2] - pos[u0 + 2];
            const e2x = pos[u2] - pos[u0], e2y = pos[u2 + 1] - pos[u0 + 1], e2z = pos[u2 + 2] - pos[u0 + 2];
            const px = dyE * e2z - dzE * e2y, py = dzE * e2x - dxE * e2z, pz = dxE * e2y - dyE * e2x;
            const det = e1x * px + e1y * py + e1z * pz;
            if (Math.abs(det) < 1e-8) continue;
            const inv = 1 / det;
            const tx = ox - pos[u0], ty = oy - pos[u0 + 1], tz = oz - pos[u0 + 2];
            const bu = (tx * px + ty * py + tz * pz) * inv;
            if (bu <= 0.01 || bu >= 0.99) continue;
            const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
            const bv = (dxE * qx + dyE * qy + dzE * qz) * inv;
            if (bv <= 0.01 || bu + bv >= 0.99) continue;
            const bt = (e2x * qx + e2y * qy + e2z * qz) * inv;
            if (bt > 0.01 && bt < 0.99) piercings++;
          }
        }
      }
      return { kf: kfIdx, minClearance: +minVertClearance.toFixed(4), piercings };
    }

    const stridePos = vertCount * 3;
    const strideMeta = vertCount * 2;
    const headerBytes = 16;
    const rawOut = new ArrayBuffer(headerBytes + KEYFRAME_COUNT * (stridePos * 2 + strideMeta));
    const view = new DataView(rawOut);
    view.setUint32(0, CACHE_MAGIC, true);
    view.setUint16(4, KEYFRAME_COUNT, true);
    view.setUint16(6, PHYS_ROWS, true);
    view.setUint16(8, PHYS_COLS, true);
    view.setFloat32(12, POS_SCALE, true);

    const posOut = new Int16Array(rawOut, headerBytes, KEYFRAME_COUNT * stridePos);
    const metaOut = new Uint8Array(rawOut, headerBytes + KEYFRAME_COUNT * stridePos * 2, KEYFRAME_COUNT * strideMeta);
    const prevQ = new Int16Array(stridePos);

    let curFrame = 0;
    const audits = [];
    for (let kf = 0; kf < KEYFRAME_COUNT; kf++) {
      const target = clamp(Math.round((kf / (KEYFRAME_COUNT - 1)) * TOTAL_FRAMES), 0, TOTAL_FRAMES);
      while (curFrame < target) stepFrame(++curFrame);
      computeFoldMetrics();
      if (kf % 10 === 0 || (kf >= 7 && kf <= 13) || kf === 54 || kf === KEYFRAME_COUNT - 1) {
        const a = auditGeometry(kf);
        audits.push(a);
        console.log('kf ' + kf + ': clear=' + a.minClearance + ' piercings=' + a.piercings);
      }

      const pOff = kf * stridePos;
      for (let i = 0; i < stridePos; i++) {
        const q = clamp(Math.round(pos[i] / POS_SCALE), -32767, 32767);
        posOut[pOff + i] = q - prevQ[i];
        prevQ[i] = q;
      }
      const mOff = kf * strideMeta;
      for (let i = 0; i < vertCount; i++) {
        metaOut[mOff + i * 2] = Math.round(clamp(aoAttr[i], 0, 1) * 255);
        metaOut[mOff + i * 2 + 1] = Math.round(clamp(airAttr[i], 0, 1) * 255);
      }
    }

    let b64 = '';
    const u8 = new Uint8Array(rawOut);
    for (let i = 0; i < u8.length; i += 32768) {
      b64 += String.fromCharCode(...u8.subarray(i, Math.min(i + 32768, u8.length)));
    }
    return { b64: btoa(b64), audits };
  });

  const compressed = deflateRawSync(Buffer.from(result.b64, 'base64'), { level: 9 });
  await writeFile(path.join(process.cwd(), 'public', 'assets', 'fastback-cloth.bin'), compressed);
  console.log('Baked fastback-cloth.bin:', compressed.byteLength, 'bytes');
  console.log('Audits:', JSON.stringify(result.audits));
} finally {
  await browser.close();
  await server.close();
}
