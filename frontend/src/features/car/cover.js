import * as T from 'three';

// Reconstruct the original baked cloth cage for the offline film renderer.
async function loadPoses() {
  const response = await fetch('/assets/fastback-cloth.bin');
  if (!response.ok) throw new Error('Cannot load the fastback cloth poses');
  const stream = response.body.pipeThrough(new DecompressionStream('deflate-raw'));
  const bytes = await new Response(stream).arrayBuffer();
  const header = new DataView(bytes);
  if (header.getUint32(0, true) !== 0x434c5436) throw new Error('Unexpected cloth cache format');
  const count = header.getUint16(4, true);
  const rows = header.getUint16(6, true);
  const cols = header.getUint16(8, true);
  const scale = header.getFloat32(12, true);
  const stride = (rows + 1) * (cols + 1) * 3;
  const values = new Int16Array(bytes, 16, count * stride);
  for (let i = stride; i < values.length; i++) values[i] += values[i - stride];
  const metadata = new Uint8Array(bytes, 16 + values.byteLength);
  return { rows, cols, count, scale, stride, values, metadata };
}

// Cubic B-spline basis + exact analytical first-derivative weights for C2 smooth normals.
function splineAxis(sourceSegments, outputSegments) {
  return Array.from({ length: outputSegments + 1 }, (_, i) => {
    const t = i * sourceSegments / outputSegments;
    const base = Math.min(sourceSegments - 1, Math.floor(t));
    const f = t - base;
    const omf = 1 - f;
    return {
      index: [-1, 0, 1, 2].map(n => T.MathUtils.clamp(base + n, 0, sourceSegments)),
      weights: [omf ** 3, 3 * f ** 3 - 6 * f * f + 4, -3 * f ** 3 + 3 * f * f + 3 * f + 1, f ** 3].map(w => w / 6),
      dWeights: [-0.5 * omf * omf, 1.5 * f * f - 2 * f, -1.5 * f * f + f + 0.5, 0.5 * f * f],
    };
  });
}

// Procedural 512x512 2x2 diagonal twill silk albedo, normal, and roughness maps.
function createSilkTwillTextures() {
  const size = 512;
  const albedo = new Uint8Array(size * size * 4);
  const normalData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const cells = 128; // 32 repeats of a 4-thread twill cell across the tile -> micro-fine threads
  const freq = (cells * Math.PI * 2) / size;

  for (let y = 0; y < size; y++) {
    const rowPhase = y * freq;
    for (let x = 0; x < size; x++) {
      const colPhase = x * freq;
      const idx = y * size + x;
      // 2x2 diagonal silk twill interference + micro-yarn crown
      const warp = Math.cos(colPhase);
      const weft = Math.cos(rowPhase + colPhase * 0.5);
      const twillDiag = Math.sin((x + y) * freq * 0.5);
      const slub = 0.06 * Math.sin(y * 0.098 + Math.cos(x * 0.049) * 1.4);
      const h = 0.42 * twillDiag + 0.34 * warp + 0.24 * weft + slub;
      height[idx] = h;

      const shade = T.MathUtils.clamp(Math.round(244 + h * 11), 220, 255);
      const k = idx * 4;
      albedo[k] = shade;
      albedo[k + 1] = Math.min(255, shade - 1);
      albedo[k + 2] = Math.min(255, shade - 3);
      albedo[k + 3] = 255;

      const rVal = T.MathUtils.clamp(Math.round(138 - h * 24), 96, 178);
      roughData[k] = roughData[k + 1] = roughData[k + 2] = rVal;
      roughData[k + 3] = 255;
    }
  }

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dhdx = (height[y * size + xp] - height[y * size + xm]) * 0.85;
      const dhdy = (height[yp * size + x] - height[ym * size + x]) * 0.85;
      const inv = 1 / Math.hypot(dhdx, dhdy, 1);
      const k = (y * size + x) * 4;
      normalData[k] = Math.round(((-dhdx * inv) * 0.5 + 0.5) * 255);
      normalData[k + 1] = Math.round(((-dhdy * inv) * 0.5 + 0.5) * 255);
      normalData[k + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normalData[k + 3] = 255;
    }
  }

  const setup = (data, colorSpace) => {
    const tex = new T.DataTexture(data, size, size);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(24, 42);
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.anisotropy = 8;
    tex.generateMipmaps = true;
    if (colorSpace) tex.colorSpace = colorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: setup(albedo, T.SRGBColorSpace),
    normalMap: setup(normalData, T.NoColorSpace),
    roughnessMap: setup(roughData, T.NoColorSpace),
  };
}

export async function createCover({ clothMatte = false } = {}) {
  const { rows, cols, count, stride, scale, values, metadata } = await loadPoses();
  const width = 148, height = 220;
  const geometry = new T.PlaneGeometry(1, 1, width, height);
  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  // The capture mask stores silhouette coverage in green and simulated lift in red.
  const colors = clothMatte ? new T.Float32BufferAttribute(new Float32Array(positions.count * 3), 3) : null;
  if (colors) geometry.setAttribute('color', colors);
  const horizontal = splineAxis(cols, width);
  const vertical = splineAxis(rows, height);
  const rowSize = 3 * (width + 1);
  const interPos = new Float32Array((rows + 1) * rowSize);
  const interDu = new Float32Array((rows + 1) * rowSize);
  const silk = createSilkTwillTextures();
  const material = new T.MeshPhysicalMaterial({
    map: silk.map,
    normalMap: silk.normalMap,
    normalScale: new T.Vector2(0.18, 0.18),
    roughnessMap: silk.roughnessMap,
    color: 0xe6dfd3,
    roughness: 0.56,
    metalness: 0,
    sheen: 1.0,
    sheenRoughness: 0.28,
    sheenColor: 0xfff7ec,
    side: T.DoubleSide,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = true;

  function pose(progress) {
    mesh.visible = progress < .87;
    if (!mesh.visible) return;
    const frame = T.MathUtils.clamp(progress, 0, 1) * (count - 1);
    const a = Math.floor(frame) * stride;
    const b = Math.min(count - 1, Math.floor(frame) + 1) * stride;
    const blend = frame % 1;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= width; c++) {
        const { index, weights, dWeights } = horizontal[c];
        const dest = (r * (width + 1) + c) * 3;
        for (let axis = 0; axis < 3; axis++) {
          let sum = 0, dSum = 0;
          for (let k = 0; k < 4; k++) {
            const j = (r * (cols + 1) + index[k]) * 3 + axis;
            const v = T.MathUtils.lerp(values[a + j], values[b + j], blend);
            sum += weights[k] * v;
            dSum += dWeights[k] * v;
          }
          interPos[dest + axis] = sum * scale;
          interDu[dest + axis] = dSum * scale;
        }
      }
    }

    const posArr = positions.array;
    const normArr = normals.array;
    for (let r = 0; r <= height; r++) {
      const { index, weights, dWeights } = vertical[r];
      const i0 = index[0] * rowSize, i1 = index[1] * rowSize, i2 = index[2] * rowSize, i3 = index[3] * rowSize;
      const w0 = weights[0], w1 = weights[1], w2 = weights[2], w3 = weights[3];
      const dw0 = dWeights[0], dw1 = dWeights[1], dw2 = dWeights[2], dw3 = dWeights[3];
      for (let c = 0; c <= width; c++) {
        const pOff = r * rowSize + c * 3;
        const c3 = c * 3;
        let px = 0, py = 0, pz = 0;
        let dux = 0, duy = 0, duz = 0;
        let dvx = 0, dvy = 0, dvz = 0;

        px = w0 * interPos[i0 + c3] + w1 * interPos[i1 + c3] + w2 * interPos[i2 + c3] + w3 * interPos[i3 + c3];
        py = w0 * interPos[i0 + c3 + 1] + w1 * interPos[i1 + c3 + 1] + w2 * interPos[i2 + c3 + 1] + w3 * interPos[i3 + c3 + 1];
        pz = w0 * interPos[i0 + c3 + 2] + w1 * interPos[i1 + c3 + 2] + w2 * interPos[i2 + c3 + 2] + w3 * interPos[i3 + c3 + 2];

        dux = w0 * interDu[i0 + c3] + w1 * interDu[i1 + c3] + w2 * interDu[i2 + c3] + w3 * interDu[i3 + c3];
        duy = w0 * interDu[i0 + c3 + 1] + w1 * interDu[i1 + c3 + 1] + w2 * interDu[i2 + c3 + 1] + w3 * interDu[i3 + c3 + 1];
        duz = w0 * interDu[i0 + c3 + 2] + w1 * interDu[i1 + c3 + 2] + w2 * interDu[i2 + c3 + 2] + w3 * interDu[i3 + c3 + 2];

        dvx = dw0 * interPos[i0 + c3] + dw1 * interPos[i1 + c3] + dw2 * interPos[i2 + c3] + dw3 * interPos[i3 + c3];
        dvy = dw0 * interPos[i0 + c3 + 1] + dw1 * interPos[i1 + c3 + 1] + dw2 * interPos[i2 + c3 + 1] + dw3 * interPos[i3 + c3 + 1];
        dvz = dw0 * interPos[i0 + c3 + 2] + dw1 * interPos[i1 + c3 + 2] + dw2 * interPos[i2 + c3 + 2] + dw3 * interPos[i3 + c3 + 2];

        posArr[pOff] = px;
        posArr[pOff + 1] = py;
        posArr[pOff + 2] = pz;

        // Analytic outward normal = dV x dU (matches PlaneGeometry CCW winding)
        let nx = dvy * duz - dvz * duy;
        let ny = dvz * dux - dvx * duz;
        let nz = dvx * duy - dvy * dux;
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen > 1e-8) {
          const inv = 1 / nLen;
          nx *= inv; ny *= inv; nz *= inv;
        } else {
          nx = 0; ny = 1; nz = 0;
        }
        normArr[pOff] = nx;
        normArr[pOff + 1] = ny;
        normArr[pOff + 2] = nz;
      }
    }
    if (colors) {
      for (let r = 0; r <= height; r++) {
        const row = Math.round(r * rows / height) * (cols + 1);
        for (let c = 0; c <= width; c++) {
          const offset = 2 * (row + Math.round(c * cols / width)) + 1;
          const lift = T.MathUtils.lerp(metadata[2 * (a / 3) + offset], metadata[2 * (b / 3) + offset], blend);
          colors.setXYZ(r * (width + 1) + c, lift / 255, 1, 0);
        }
      }
      colors.needsUpdate = true;
    }
    positions.needsUpdate = true;
    normals.needsUpdate = true;
  }
  pose(0);
  return { mesh, pose };
}
