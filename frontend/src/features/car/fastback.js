import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const smooth = T.MathUtils.smoothstep;
// True 1:1 1968-1969 Mustang Fastback proportions (wheelbase 2.74 m, length ~4.70 m, width ~1.84 m, height ~1.30 m).
const wheels = [-1.37, 1.37];

// Longitudinal stations: [z, halfWidth, fenderTopY, beltY]
const stations = [
  [-2.32, .878, .778, .718], [-2.12, .898, .808, .748], [-1.72, .916, .834, .770],
  [-1.37, .924, .842, .776], [-.75,  .892, .835, .772], [-.30,  .868, .830, .770],
  [.55,   .878, .838, .778], [1.15,  .934, .896, .832], [1.37,  .942, .904, .840],
  [1.86,  .912, .878, .820], [2.36,  .842, .852, .800],
];

function station(z, column) {
  let i = 1;
  while (i < stations.length - 1 && z > stations[i][0]) i++;
  const a = stations[i - 1], b = stations[i];
  const previous = stations[Math.max(0, i - 2)], next = stations[Math.min(stations.length - 1, i + 1)];
  const span = b[0] - a[0], t = T.MathUtils.clamp((z - a[0]) / span, 0, 1);
  const tangentA = span * (b[column] - previous[column]) / (b[0] - previous[0]);
  const tangentB = span * (next[column] - a[column]) / (next[0] - a[0]);
  return T.MathUtils.lerp(a[column], b[column], t * t * (3 - 2 * t))
    + t * (1 - t) * ((1 - t) * tangentA - t * tangentB);
}

const cowl = -.64, deck = 2.22;
// True SportsRoof fastback spine: continuous sweeping slope all the way to the rear decklid.
const roofProfile = [
  [cowl, 0, .68], [-.12, .372, .74], [.06, .458, .14],
  [.32, .470, .005], [.72, .452, -.13], [1.18, .360, -.25], [1.75, .185, -.33], [deck, 0, -.30],
];

function cabinRise(z) {
  if (z <= cowl || z >= deck) return 0;
  const i = roofProfile.findIndex(row => row[0] >= z);
  const [za, ya, ma] = roofProfile[i - 1], [zb, yb, mb] = roofProfile[i], span = zb - za, t = (z - za) / span;
  return T.MathUtils.lerp(ya, yb, t * t * (3 - 2 * t)) + span * t * (1 - t) * ((1 - t) * ma - t * mb);
}

// Subtle global body taper for nose/tail planform & Coke-bottle waist without softening panel crispness.
function bodyPoint(x, y, z, out) {
  const end = smooth(Math.abs(z), 1.85, 2.40);
  const tail = smooth(z, 1.65, 2.38);
  const canopy = smooth(y, .84, 1.32);
  const waist = Math.exp(-((z + .05) ** 2) / .48);
  const fenders = Math.exp(-((z + 1.37) ** 2) / .20) + Math.exp(-((z - 1.37) ** 2) / .24);
  const sill = 1 - smooth(y, .19, .54);
  const width = 1 - .016 * end - .022 * canopy - .014 * waist + .016 * fenders - .046 * sill;
  const drop = .020 * tail + .016 * canopy;
  const rake = end * (.032 * x * x + .042 * (1 - smooth(y, .20, .64)));
  return out.set(x * width, y - drop + .042 * end * sill, z - Math.sign(z) * rake + .020 * canopy);
}

function formBody(geometry) {
  const positions = geometry.attributes.position, normals = geometry.attributes.normal;
  const point = new T.Vector3(), dx = new T.Vector3(), dy = new T.Vector3(), dz = new T.Vector3();
  const normal = new T.Vector3(), jacobian = new T.Matrix4(), normalMatrix = new T.Matrix3();
  const step = .001;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    bodyPoint(x, y, z, point);
    bodyPoint(x + step, y, z, dx).sub(point).divideScalar(step);
    bodyPoint(x, y + step, z, dy).sub(point).divideScalar(step);
    bodyPoint(x, y, z + step, dz).sub(point).divideScalar(step);
    normalMatrix.getNormalMatrix(jacobian.makeBasis(dx, dy, dz));
    normal.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix);
    normals.setXYZ(i, normal.x, normal.y, normal.z);
    positions.setXYZ(i, point.x, point.y, point.z);
  }
}

const coverSample = new T.Vector3();
export function coverHeight(z) {
  const height = station(z, 2) + cabinRise(z) + .06;
  return bodyPoint(0, height, z, coverSample).y;
}

// Smooth quarter-panel lower skirt taper past rear wheel well eliminates hanging corner valance fin.
function arch(z) {
  const distance = Math.min(...wheels.map(w => Math.abs(z - w)));
  if (distance < .368) return .336 + Math.sqrt(.368 ** 2 - distance ** 2);
  const baseArch = .195 + .141 * (1 - smooth(distance, .368, .418));
  const rearApronLift = .090 * smooth(z, 1.82, 2.36);
  return baseArch + rearApronLift;
}

export function surface(rows, cols, point, wrapCol = false, wrapRow = false, includeUv = false) {
  const xyz = [], uvs = [], indices = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const u = r / rows, v = c / cols;
    xyz.push(...point(u, v));
    if (includeUv) uvs.push(u, v);
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = r * (cols + 1) + c, b = a + cols + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  if (includeUv) g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  if (wrapCol || wrapRow) {
    const n = g.attributes.normal;
    const va = new T.Vector3(), vb = new T.Vector3();
    if (wrapCol) {
      for (let r = 0; r <= rows; r++) {
        const i0 = r * (cols + 1), i1 = i0 + cols;
        va.fromBufferAttribute(n, i0);
        vb.fromBufferAttribute(n, i1);
        va.add(vb).normalize();
        n.setXYZ(i0, va.x, va.y, va.z);
        n.setXYZ(i1, va.x, va.y, va.z);
      }
    }
    if (wrapRow) {
      for (let c = 0; c <= cols; c++) {
        const i0 = c, i1 = rows * (cols + 1) + c;
        va.fromBufferAttribute(n, i0);
        vb.fromBufferAttribute(n, i1);
        va.add(vb).normalize();
        n.setXYZ(i0, va.x, va.y, va.z);
        n.setXYZ(i1, va.x, va.y, va.z);
      }
    }
  }
  return g;
}

const rawSurface = surface;

export function createFastback({ live = false } = {}) {
  const group = new T.Group();
  const surface = live
    ? (rows, cols, point, wrapCol = false, wrapRow = false, includeUv = false) =>
        rawSurface(
          rows > 8 ? Math.max(4, Math.round(rows * .34)) : rows,
          cols > 6 ? Math.max(4, Math.round(cols * .34)) : cols,
          point, wrapCol, wrapRow, includeUv
        )
    : rawSurface;
  const rbox = (w, h, d, seg, r) => new RoundedBoxGeometry(w, h, d, live ? Math.min(2, seg) : seg, r);
  const seg = (n, minSeg = 8) => (live ? Math.max(minSeg, Math.round(n * .45)) : n);
  const standard = (color, metalness, roughness) => new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });
  // Subtle hand-sprayed automotive lacquer orange-peel normal map for realistic clearcoat reflections.
  const ccSz = 256, ccData = new Uint8Array(ccSz * ccSz * 4);
  for (let y = 0; y < ccSz; y++) for (let x = 0; x < ccSz; x++) {
    const nx = Math.sin(x * .24 + Math.cos(y * .19) * 1.4) + .5 * Math.sin(x * .49 - y * .37);
    const ny = Math.cos(y * .24 + Math.sin(x * .21) * 1.4) + .5 * Math.cos(y * .45 + x * .39);
    ccData.set([128 + nx * 14, 128 + ny * 14, 255, 255], 4 * (y * ccSz + x));
  }
  const ccMap = new T.DataTexture(ccData, ccSz, ccSz);
  ccMap.wrapS = ccMap.wrapT = T.RepeatWrapping; ccMap.repeat.set(32, 32);
  ccMap.generateMipmaps = true; ccMap.minFilter = T.LinearMipmapLinearFilter; ccMap.needsUpdate = true;

  // Deep wet obsidian metallic automotive lacquer with crisp clearcoat reflections.
  const paint = live
    ? new T.MeshPhysicalMaterial({
        color: 0x090b10, metalness: .36, roughness: .19, clearcoat: 1, clearcoatRoughness: .018,
        specularIntensity: 1, envMapIntensity: 2.15, side: T.DoubleSide,
      })
    : new T.MeshPhysicalMaterial({
        color: 0x090b10, metalness: .36, roughness: .19, clearcoat: 1, clearcoatRoughness: .014,
        clearcoatNormalMap: ccMap, clearcoatNormalScale: new T.Vector2(.0022, .0022),
        specularIntensity: 1, envMapIntensity: 2.15, side: T.DoubleSide,
      });
  const red = standard(0xb41422, .64, .24), satinChrome = standard(0xd0d5dc, .92, .16);
  const stripeCrimson = live
    ? new T.MeshPhysicalMaterial({
        color: 0x8a0c17, metalness: .44, roughness: .20, clearcoat: .96, clearcoatRoughness: .035,
        specularIntensity: 1, envMapIntensity: 2.0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: T.DoubleSide,
      })
    : new T.MeshPhysicalMaterial({
        color: 0x8a0c17, metalness: .44, roughness: .20, clearcoat: .96, clearcoatRoughness: .028,
        clearcoatNormalMap: ccMap, clearcoatNormalScale: new T.Vector2(.0016, .0016),
        specularIntensity: 1, envMapIntensity: 2.0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: T.DoubleSide,
      });
  const stripeSilver = new T.MeshStandardMaterial({
    color: 0xd8dee6, metalness: .90, roughness: .14, envMapIntensity: 1.92,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide,
  });
  const inset = standard(0x050608, .15, .56), gapMat = standard(0x020203, 0, 1);
  // Seamless Nappa pebble & diamond-quilted full-grain leather normal maps.
  function makeLeatherMap(quilted) {
    const lSz = 128, lData = new Uint8Array(lSz * lSz * 4);
    for (let y = 0; y < lSz; y++) for (let x = 0; x < lSz; x++) {
      const u = x / lSz, v = y / lSz;
      let gx = Math.sin(u * 26 * Math.PI + Math.cos(v * 20 * Math.PI)) + .6 * Math.cos(u * 44 * Math.PI - v * 36 * Math.PI);
      let gy = Math.cos(v * 26 * Math.PI + Math.sin(u * 22 * Math.PI)) + .6 * Math.sin(v * 44 * Math.PI + u * 38 * Math.PI);
      if (quilted) {
        const dA = (u + v) * 4 * Math.PI, dB = (u - v) * 4 * Math.PI;
        const seamA = Math.exp(-((Math.abs(Math.sin(dA)) ) ** 2) / .018) * Math.sign(Math.cos(dA));
        const seamB = Math.exp(-((Math.abs(Math.sin(dB)) ) ** 2) / .018) * Math.sign(Math.cos(dB));
        const perf = Math.exp(-((Math.sin(u * 32 * Math.PI) ** 2 + Math.sin(v * 32 * Math.PI) ** 2) / .18));
        gx = gx * .55 + (seamA + seamB) * 3.2 - Math.cos(u * 64 * Math.PI) * perf * 1.4;
        gy = gy * .55 + (seamA - seamB) * 3.2 - Math.cos(v * 64 * Math.PI) * perf * 1.4;
      }
      lData.set([
        T.MathUtils.clamp(128 + gx * 16, 0, 255),
        T.MathUtils.clamp(128 + gy * 16, 0, 255),
        250, 255,
      ], 4 * (y * lSz + x));
    }
    const map = new T.DataTexture(lData, lSz, lSz);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter; map.needsUpdate = true;
    return map;
  }
  const nappaMap = makeLeatherMap(false), quiltNappaMap = makeLeatherMap(true);
  const leatherDark = live
    ? standard(0x151416, .04, .44)
    : new T.MeshPhysicalMaterial({
        color: 0x151416, metalness: .02, roughness: .42, specularIntensity: .48, sheen: .30, sheenColor: 0x3b3533, sheenRoughness: .50,
        normalMap: nappaMap, normalScale: new T.Vector2(.28, .28), envMapIntensity: .32, side: T.DoubleSide,
      });
  const leatherOxblood = live
    ? standard(0x6b3d22, .04, .42)
    : new T.MeshPhysicalMaterial({
        color: 0x6b3d22, metalness: .02, roughness: .40, specularIntensity: .46, sheen: .32, sheenColor: 0xa26c48, sheenRoughness: .44,
        normalMap: quiltNappaMap, normalScale: new T.Vector2(.38, .38), envMapIntensity: .34, side: T.DoubleSide,
      });
  const alcantara = live
    ? standard(0x09090c, 0, .92)
    : new T.MeshPhysicalMaterial({
        color: 0x09090c, metalness: 0, roughness: .92, specularIntensity: .06, sheen: .12, sheenColor: 0x202228, sheenRoughness: .74, envMapIntensity: .14, side: T.DoubleSide,
      });
  const stitchRed = standard(0x885232, .10, .44);

  // Crisp procedural 2D analog Mustang gauge dial CanvasTexture (zero flat glowing circles).
  const gCan = document.createElement('canvas'); gCan.width = gCan.height = 256;
  const gCtx = gCan.getContext('2d');
  gCtx.fillStyle = '#090a0d'; gCtx.fillRect(0, 0, 256, 256);
  gCtx.strokeStyle = '#d4d8df'; gCtx.lineWidth = 2;
  for (let i = 0; i <= 24; i++) {
    const a = (-210 + (i / 24) * 240) * Math.PI / 180;
    const major = i % 4 === 0, r1 = major ? 86 : 96, r2 = 108;
    gCtx.strokeStyle = i >= 20 ? '#c4242b' : (major ? '#e2e6ee' : '#7b828e');
    gCtx.lineWidth = major ? 3 : 1.5;
    gCtx.beginPath(); gCtx.moveTo(128 + r1 * Math.cos(a), 128 + r1 * Math.sin(a));
    gCtx.lineTo(128 + r2 * Math.cos(a), 128 + r2 * Math.sin(a)); gCtx.stroke();
  }
  gCtx.strokeStyle = '#d8322c'; gCtx.lineWidth = 4;
  gCtx.beginPath(); gCtx.moveTo(128, 128); gCtx.lineTo(128 - 64, 128 - 52); gCtx.stroke();
  gCtx.fillStyle = '#aeb4be'; gCtx.beginPath(); gCtx.arc(128, 128, 13, 0, Math.PI * 2); gCtx.fill();
  const gTex = new T.CanvasTexture(gCan); gTex.colorSpace = T.SRGBColorSpace;
  const dialGlow = new T.MeshStandardMaterial({
    map: gTex, emissiveMap: gTex, emissive: 0xffe4c0, emissiveIntensity: .42, roughness: .22, metalness: .15,
  });
  dialGlow.userData.keepUv = true;
  leatherDark.userData.triplanarUv = leatherOxblood.userData.triplanarUv = true;

  const caliperMat = live
    ? new T.MeshStandardMaterial({ color: 0xa61220, metalness: .72, roughness: .20, envMapIntensity: 1.5, side: T.DoubleSide })
    : new T.MeshPhysicalMaterial({ color: 0xa61220, metalness: .72, roughness: .18, clearcoat: .95, clearcoatRoughness: .05, envMapIntensity: 1.55, side: T.DoubleSide });
  const alloy = new T.MeshStandardMaterial({ color: 0xe6ecf4, metalness: 1, roughness: .042, envMapIntensity: 1.80, side: T.DoubleSide });
  const graphite = standard(0x1f2228, .88, .22);
  const grilleAbs = standard(0x121418, .22, .42);
  const spokeMat = new T.MeshStandardMaterial({ color: 0x282d36, metalness: .88, roughness: .20, envMapIntensity: 1.45, side: T.DoubleSide });
  const mirrorGlass = standard(0x1b2128, 1, .035);
  function createAutoGlass({ baseOpacity = .18, sunBand = false, defroster = false, rxFrit = .055, ryFrit = .055 }) {
    const mat = new T.MeshPhysicalMaterial({
      color: 0x0b1617, roughness: .005, metalness: 0, ior: 1.52,
      specularIntensity: 1, envMapIntensity: 1.58,
      transparent: true, opacity: baseOpacity, depthWrite: false, side: T.DoubleSide,
    });
    mat.userData.keepUv = true;
    mat.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 vGlassUv;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vGlassUv = uv;');
      shader.fragmentShader = 'varying vec2 vGlassUv;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec2 cUv = abs(vGlassUv - 0.5) * 2.0;
        float bx = 1.0 - smoothstep(1.0 - ${rxFrit.toFixed(3)} * 2.0, 1.0 - ${rxFrit.toFixed(3)} * 0.4, cUv.x);
        float by = 1.0 - smoothstep(1.0 - ${ryFrit.toFixed(3)} * 2.0, 1.0 - ${ryFrit.toFixed(3)} * 0.4, cUv.y);
        float fritMask = bx * by;
        float cornerR = max(0.0, length(max(cUv - vec2(0.84), 0.0)) - 0.16);
        fritMask *= 1.0 - smoothstep(0.0, 0.055, cornerR);
        float dotSeed = sin(vGlassUv.x * 420.0) * sin(vGlassUv.y * 280.0);
        float fritEdge = smoothstep(0.18, 0.82, fritMask + dotSeed * 0.08 * (1.0 - fritMask) * step(0.05, fritMask));
        float grazing = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.15);
        float clearAlpha = mix(opacity, 0.90, grazing);
        ${sunBand ? 'clearAlpha = mix(clearAlpha, max(clearAlpha, 0.56), smoothstep(0.84, 0.96, vGlassUv.x));' : ''}
        ${defroster ? `
          float defLine = smoothstep(0.93, 0.995, abs(cos(3.14159 * 15.0 * vGlassUv.x))) * smoothstep(0.10, 0.18, vGlassUv.y) * smoothstep(0.90, 0.82, vGlassUv.y) * smoothstep(0.10, 0.16, vGlassUv.x) * smoothstep(0.90, 0.84, vGlassUv.x);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.06, 0.035), defLine * fritEdge * 0.45);
        ` : ''}
        diffuseColor.rgb = mix(vec3(0.002, 0.003, 0.004), diffuseColor.rgb, fritEdge);
        diffuseColor.a = mix(0.99, clearAlpha, fritEdge);
        #include <opaque_fragment>`);
    };
    return mat;
  }
  const glassFront = createAutoGlass({ baseOpacity: .21, sunBand: true, rxFrit: .048, ryFrit: .062 });
  const glassSide = createAutoGlass({ baseOpacity: .22, rxFrit: .042, ryFrit: .052 });
  const glassRear = createAutoGlass({ baseOpacity: .23, defroster: true, rxFrit: .055, ryFrit: .058 });
  const rubber = standard(0x030304, .01, .68);
  const bulb = new T.MeshStandardMaterial({
    color: 0xfff8e8, roughness: .18, metalness: 0,
    emissive: 0xffd27d, emissiveIntensity: 6.2,
  });
  const smokedLens = new T.MeshPhysicalMaterial({
    color: 0xf4f8ff, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .02,
    ior: 1.52, transparent: true, opacity: .24, depthWrite: false, envMapIntensity: 1.70, side: T.DoubleSide,
  });
  const headlampGlassMat = new T.MeshPhysicalMaterial({
    color: 0xf4f8ff, roughness: .035, metalness: 0, clearcoat: 1, clearcoatRoughness: .02,
    ior: 1.52, transparent: true, opacity: .24, depthWrite: false, envMapIntensity: 1.80, side: T.DoubleSide,
  });
  headlampGlassMat.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 color; varying vec3 vLampUv;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vLampUv = color;'
    );
    shader.fragmentShader = 'varying vec3 vLampUv;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       vec2 pXY = (vLampUv.xy - 0.5) * 2.0;
       float rad = clamp(vLampUv.z, 0.0, 1.0);
       float flutes = 0.78 + 0.22 * cos(pXY.x * 26.0 * 3.14159);
       float rings = 0.90 + 0.10 * cos(rad * 7.0 * 3.14159);
       float coreBeam = exp(-rad * rad * 6.5);
       float edgeRing = smoothstep(0.84, 0.96, rad) * (1.0 - smoothstep(0.96, 1.01, rad));
       totalEmissiveRadiance += vec3(1.0, 0.90, 0.68) * (coreBeam * 1.10 * flutes * rings + edgeRing * 0.16);`
    );
  };
  const ruby = new T.MeshPhysicalMaterial({
    color: 0x3b0205, roughness: .075, metalness: 0, clearcoat: 1,
    clearcoatRoughness: .035, emissive: 0xe61408, emissiveIntensity: 1.65, envMapIntensity: 1.55, side: T.DoubleSide,
  });
  ruby.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 color; varying vec3 lampFlux;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n lampFlux=color;');
    shader.fragmentShader = 'varying vec3 lampFlux;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= lampFlux;');
  };
  const halo = new T.MeshStandardMaterial({ color: 0xffecd0, emissive: 0xffc670, emissiveIntensity: 1.45 });
  const lampSilver = new T.MeshStandardMaterial({
    color: 0xdce2ea, metalness: .97, roughness: .075, emissive: 0xffb34e, emissiveIntensity: .35,
    envMapIntensity: 1.75, side: T.DoubleSide,
  });
  const headlampDishMat = new T.MeshStandardMaterial({
    color: 0xdce2ea, metalness: .97, roughness: .075, emissive: 0xffb34e, emissiveIntensity: .55,
    envMapIntensity: 1.80, side: T.DoubleSide,
  });
  headlampDishMat.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 color; varying vec3 vDishUv;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vDishUv = color;'
    );
    shader.fragmentShader = 'varying vec3 vDishUv;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       vec2 pXY = (vDishUv.xy - 0.5) * 2.0;
       float rNorm = clamp(vDishUv.z, 0.0, 1.0);
       float ang = atan(pXY.y, pXY.x);
       float facets = 0.72 + 0.28 * cos(ang * 16.0) * smoothstep(0.10, 0.72, rNorm);
       float beamWash = exp(-rNorm * rNorm * 4.5) * facets;
       vec3 dishTint = mix(vec3(1.0, 0.68, 0.28), vec3(1.0, 0.96, 0.84), exp(-rNorm * rNorm * 8.0));
       totalEmissiveRadiance = dishTint * (0.12 + 3.05 * beamWash);`
    );
  };
  const amber = new T.MeshStandardMaterial({ color: 0xd06214, emissive: 0xff7818, emissiveIntensity: 1.85 });
  const markerAmber = new T.MeshPhysicalMaterial({ color: 0xd86210, roughness: .08, metalness: .10, clearcoat: 1, emissive: 0x441803, emissiveIntensity: .24, side: T.DoubleSide });
  const markerRed = new T.MeshPhysicalMaterial({ color: 0x8f0d16, roughness: .12, metalness: .15, clearcoat: 1, emissive: 0x300407, emissiveIntensity: .20, side: T.DoubleSide });

  // High-DPI sculpted brushed-chrome galloping Mustang & Red-White-Cobalt Tri-Bar emblem texture + bump relief.
  function makeMustangEmblemTextures() {
    const W = 1024, H = 512;
    const cAl = document.createElement('canvas'); cAl.width = W; cAl.height = H;
    const cBp = document.createElement('canvas'); cBp.width = W; cBp.height = H;
    const ctx = cAl.getContext('2d'), btx = cBp.getContext('2d');

    btx.fillStyle = '#101010'; btx.fillRect(0, 0, W, H);

    // Classic Red / Brushed-White / Ford Cobalt Tri-Bars tilted backward behind pony.
    const drawTriBars = (g, isBump) => {
      g.save(); g.translate(W * .50, H * .50); g.transform(1, 0, -.25, 1, 0, 0);
      const bars = [[-74, '#b81322', '#700811'], [-16, '#eef2f7', '#b4bcc9'], [42, '#1652ab', '#0b2c63']];
      for (const [bx, topCol, botCol] of bars) {
        if (isBump) {
          g.fillStyle = '#707070';
        } else {
          const grad = g.createLinearGradient(0, -172, 0, 172);
          grad.addColorStop(0, topCol); grad.addColorStop(.52, topCol); grad.addColorStop(1, botCol);
          g.fillStyle = grad;
        }
        g.fillRect(bx, -172, 46, 344);
        if (!isBump) {
          g.strokeStyle = 'rgba(0,0,0,0.65)'; g.lineWidth = 3;
          g.strokeRect(bx, -172, 46, 344);
        }
      }
      g.restore();
    };
    drawTriBars(ctx, false);
    drawTriBars(btx, true);

    // Thoroughbred cubic-Bezier galloping Mustang stallion facing LEFT (-x) with crisp slim legs & luminous chrome polish.
    const tracePony = g => {
      g.beginPath();
      g.moveTo(192, 196);
      g.bezierCurveTo(206, 180, 234, 168, 266, 150);
      g.bezierCurveTo(276, 142, 286, 134, 294, 132);
      g.lineTo(308, 108); g.lineTo(318, 134);
      g.bezierCurveTo(368, 124, 420, 148, 474, 194);
      g.bezierCurveTo(540, 200, 614, 186, 684, 196);
      g.bezierCurveTo(742, 178, 804, 184, 856, 206);
      g.bezierCurveTo(816, 208, 788, 218, 824, 228);
      g.bezierCurveTo(780, 232, 742, 224, 702, 218);
      g.bezierCurveTo(718, 238, 728, 258, 738, 276);
      g.bezierCurveTo(768, 312, 796, 344, 822, 368);
      g.lineTo(808, 373);
      g.bezierCurveTo(778, 340, 748, 304, 708, 272);
      g.bezierCurveTo(714, 302, 712, 338, 730, 368);
      g.lineTo(716, 372);
      g.bezierCurveTo(692, 334, 684, 294, 660, 268);
      g.bezierCurveTo(584, 274, 502, 270, 440, 266);
      g.bezierCurveTo(454, 308, 470, 342, 488, 370);
      g.lineTo(474, 374);
      g.bezierCurveTo(452, 338, 434, 304, 416, 272);
      g.bezierCurveTo(400, 276, 386, 294, 396, 326);
      g.lineTo(384, 336);
      g.bezierCurveTo(366, 318, 352, 302, 344, 290);
      g.bezierCurveTo(334, 268, 340, 248, 348, 236);
      g.bezierCurveTo(334, 206, 312, 186, 286, 192);
      g.bezierCurveTo(264, 200, 228, 206, 192, 196);
      g.closePath();
    };

    btx.save(); btx.filter = 'blur(2.5px)'; btx.fillStyle = '#ffffff'; tracePony(btx); btx.fill(); btx.restore();

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)'; ctx.shadowBlur = 16; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 5;
    tracePony(ctx);
    const chrome = ctx.createLinearGradient(190, 108, 856, 374);
    chrome.addColorStop(0, '#ffffff'); chrome.addColorStop(.35, '#f2f5fa');
    chrome.addColorStop(.60, '#cdd5e2'); chrome.addColorStop(.85, '#eff3f9'); chrome.addColorStop(1, '#ffffff');
    ctx.fillStyle = chrome; ctx.fill();
    ctx.restore();

    ctx.save();
    tracePony(ctx); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.96)'; ctx.lineWidth = 4; ctx.stroke();
    const ribShade = ctx.createRadialGradient(485, 222, 25, 505, 235, 165);
    ribShade.addColorStop(0, 'rgba(255,255,255,0.42)'); ribShade.addColorStop(1, 'rgba(42,48,60,0.30)');
    ctx.fillStyle = ribShade; ctx.fillRect(180, 100, 700, 290);
    ctx.restore();

    tracePony(ctx);
    ctx.strokeStyle = 'rgba(18, 22, 28, 0.72)'; ctx.lineWidth = 2.5; ctx.stroke();

    const map = new T.CanvasTexture(cAl); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const bumpMap = new T.CanvasTexture(cBp); bumpMap.anisotropy = 8;
    const mat = new T.MeshPhysicalMaterial({
      map, bumpMap, bumpScale: .0012, alphaTest: .44,
      emissiveMap: map, emissive: new T.Color(0x565c68), emissiveIntensity: .32,
      metalness: .32, roughness: .18, clearcoat: .95, clearcoatRoughness: .05, envMapIntensity: 1.45,
    });
    mat.userData.keepUv = true;
    return mat;
  }
  const amberLens = new T.MeshPhysicalMaterial({ color: 0xe6680c, roughness: .06, metalness: .04, clearcoat: 1, clearcoatRoughness: .04, emissive: 0x581b03, emissiveIntensity: .38, transparent: true, opacity: .88, side: T.DoubleSide });
  const emblemMat = makeMustangEmblemTextures();
  function addMustangEmblem(cx, cy, cz, dirSign = -1, s = 1, circular = false, rotY = 0) {
    let g;
    if (circular) {
      g = new T.CircleGeometry(.047 * s, 48);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setX(i, .5 + (uv.getX(i) - .5) * .64);
        uv.setY(i, .5 + (uv.getY(i) - .5) * .96);
      }
    } else {
      g = new T.PlaneGeometry(.134 * s, .054 * s, 12, 6);
    }
    if (dirSign < 0) g.rotateY(Math.PI);
    part(g, emblemMat, cx, cy, cz + dirSign * (rotY ? 0 : .0015 * s), 0, rotY, 0);
  }

  const parts = new Map();
  const fitTrim = new TessellateModifier(.075, 5);
  function part(geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const matrix = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (!live && g.attributes.position.count <= 1200) {
      g.computeBoundingBox();
      if (g.boundingBox.getSize(new T.Vector3()).length() > .28) {
        const divided = fitTrim.modify(g); g.dispose(); g = divided;
      }
    }
    g.applyMatrix4(matrix);
    if (material.userData?.triplanarUv && !live) {
      const pos = g.attributes.position, norm = g.attributes.normal, uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const ax = Math.abs(norm.getX(i)), ay = Math.abs(norm.getY(i)), az = Math.abs(norm.getZ(i));
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        const u = ax >= ay && ax >= az ? pz : px;
        const v = ay >= ax && ay >= az ? pz : py;
        uvs[2 * i] = u * 6.5; uvs[2 * i + 1] = v * 6.5;
      }
      g.setAttribute('uv', new T.BufferAttribute(uvs, 2));
    } else if (!material.userData?.keepUv) g.deleteAttribute('uv');
    geometry.dispose();
    if (!parts.has(material)) parts.set(material, []);
    parts.get(material).push(g);
  }
  const box = (w, h, d, m, x, y, z, rx = 0, ry = 0, rz = 0) => part(new T.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz);
  function line(points, r, m) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    part(new T.TubeGeometry(path, Math.max(8, points.length * (live ? 1 : 4)), r, live ? 4 : 6, false), m);
  }

  // Crisp Mustang hood & ducktail deck profile: proud outer fender crests framing a taut hood center.
  function hoodY(x, z) {
    const f = Math.abs(x) / station(z, 1);
    const hoodGap = -.0035 * Math.exp(-((f - .655) ** 2) / .00035) * (1 - smooth(z, -.76, -.60)) * smooth(z, -2.31, -2.22);
    const centerBulge = .018 * (1 - smooth(f, .18, .55)) * (1 - smooth(z, -.82, -.48));
    const fenderPeak = .024 * Math.exp(-((f - .84) ** 2) / .016) * (1 - smooth(z, -.85, -.45));
    const ducktail = .038 * smooth(z, 1.98, 2.36) * (1 - smooth(f, .62, .96));
    return station(z, 2) + ducktail + centerBulge + fenderPeak + hoodGap;
  }

  // Smooth Mustang body flanks: crisp upper character ridge, Coke-bottle waist & smooth wheel flares (no body dents).
  function flankWidth(z, y) {
    const w = station(z, 1), top = hoodY(.95 * w, z), belt = station(z, 3);
    const shoulder = .034 * Math.exp(-((y - belt) ** 2) / .0032);
    const haunch = .048 * Math.exp(-((z - 1.34) ** 2) / .38 - ((y - .71) ** 2) / .034);
    const flare = (Math.exp(-((z + 1.37) ** 2) / .15) + Math.exp(-((z - 1.37) ** 2) / .16)) * .022 * smooth(y, .42, .74);
    const crease = .35 + .075 * smooth(z, -.50, .82);
    const pocket = smooth(z, -.85, -.25) * (1 - smooth(z, .55, .95))
      * smooth(y, crease - .06, crease + .12) * (1 - smooth(y, .54, .78));
    const rocker = .014 * Math.exp(-((y - .265) ** 2) / .0014) * smooth(z, -.96, -.74) * (1 - smooth(z, .68, .90));
    const roll = .068 * (1 - smooth(y, .195, .44));
    const lipY = arch(z), lipDistance = y - lipY;
    const lipRoll = .012 * (1 - smooth(lipDistance, .002, .044)) * smooth(lipY, .195, .35);
    return w * .95 + lipRoll + (shoulder + haunch + flare - .014 * pocket + rocker - roll) * (1 - smooth(y, belt, top));
  }

  // Exterior shell: hood, fenders, doors, quarter panels, wheel lips & full liners.
  for (const side of [-1, 1]) {
    for (const [start, end, opening] of [[-2.32, cowl, 0], [cowl, deck, .815], [deck, 2.36, 0]]) {
      const isTail = end > 2.3;
      part(surface(Math.ceil((end - start) * 65), 32, (u, v) => {
        const z = T.MathUtils.lerp(start, end, u);
        let x = side * T.MathUtils.lerp(opening, .95 * station(z, 1), v);
        const y = hoodY(x, z);
        if (isTail) {
          const tailFillet = smooth(z, 2.24, 2.36);
          const edgeMask = smooth(v, .66, 1);
          const f2 = tailFillet * tailFillet * edgeMask;
          x -= side * .026 * f2;
          return [x, y, z - .028 * f2];
        }
        return [x, y, z];
      }), paint);
    }
    const flankX = (z, y) => side * flankWidth(z, y);
    part(surface(220, 40, (u, v) => {
      const z = -2.32 + 4.68 * u, top = hoodY(station(z, 1) * .95, z);
      const y = T.MathUtils.lerp(top, arch(z), v);
      const tailFillet = smooth(z, 2.24, 2.36);
      const f2 = tailFillet * tailFillet;
      const xRaw = flankX(z, y);
      return [xRaw - side * .026 * f2, y, z - .028 * f2];
    }), paint);
    // Crisp door shutline aligned directly to the B-pillar at z = .67.
    const seam = [[-.64, .825], [-.58, .71], [-.54, .52], [-.50, .31], [-.42, .275],
      [.38, .275], [.50, .305], [.57, .47], [.62, .69], [.67, .835]];
    const doorPath = new T.CatmullRomCurve3(seam.map(([z, y]) => new T.Vector3(0, y, z)));
    const doorPoints = doorPath.getPoints(64).map(({ y, z }) => [flankX(z, y) - side * .0006, y, z]);
    line(doorPoints, .0020, gapMat);
    const handleX = flankX(.48, .724);
    // Sculpted chrome door handle assembly: EPDM gasket, recessed finger pocket, contoured bridge grip & push-button plunger.
    part(new RoundedBoxGeometry(.009, .036, .162, 3, .012), rubber, handleX, .724, .48);
    part(new RoundedBoxGeometry(.010, .026, .142, 3, .010), inset, handleX + side * .0025, .724, .48);
    part(new RoundedBoxGeometry(.017, .018, .026, 3, .005), alloy, handleX + side * .008, .724, .434);
    part(new RoundedBoxGeometry(.017, .020, .030, 3, .006), alloy, handleX + side * .008, .724, .526);
    part(new RoundedBoxGeometry(.011, .0145, .106, 4, .006), alloy, handleX + side * .0185, .725, .48);
    part(new T.CylinderGeometry(.0082, .0090, .007, 20), satinChrome, handleX + side * .012, .724, .536, 0, 0, Math.PI / 2);
    part(new T.CylinderGeometry(.0062, .0062, .008, 20), alloy, handleX + side * .016, .724, .536, 0, 0, Math.PI / 2);
    // Rolled wheel-well returns, stainless wheel-arch trim moldings & sealed inner wheelhouses.
    for (const axle of wheels) {
      part(surface(112, 6, (u, v) => {
        const z = axle - .418 + .836 * u, lipY = arch(z), a = v * Math.PI / 2;
        return [flankX(z, lipY) - side * .010 * (1 - Math.cos(a)), lipY - .006 * Math.sin(a), z];
      }), paint);
      line(Array.from({ length: 48 }, (_, i) => {
        const theta = T.MathUtils.lerp(-Math.PI * .43, Math.PI * .43, i / 47);
        const z = axle + .371 * Math.sin(theta), ly = .336 + .371 * Math.cos(theta);
        return [flankX(z, ly) + side * .0024, ly, z];
      }), .0022, alloy);
      part(surface(112, 8, (u, v) => {
        const z = axle - .418 + .836 * u, lipY = arch(z);
        return [flankX(z, lipY) - side * (.010 + .12 * v), lipY - .006 + .015 * v, z];
      }), inset);
      part(surface(80, 12, (u, v) => {
        const z = axle - .43 + .86 * u, topY = Math.max(.20, arch(z) + .045);
        return [side * .64, T.MathUtils.lerp(.192, topY, v), z];
      }), inset);
    }
    const hoodSeam = Array.from({ length: 24 }, (_, i) => {
      const z = -2.27 + i * (1.62 / 23), x = side * (.57 + .040 * Math.cos(i * Math.PI / 23));
      return [x, hoodY(x, z) + .0005, z];
    });
    line(hoodSeam, .0020, gapMat);
    // Layered GT/Mach 1 rocker stripe (crimson main band + satin silver pinstripes) & upper crimson shoulder coachline.
    for (const [yBot, yTop, mat] of [[.256, .260, stripeSilver], [.265, .310, stripeCrimson], [.314, .318, stripeSilver]]) {
      part(surface(80, 3, (u, v) => {
        const y = T.MathUtils.lerp(yBot, yTop, v);
        const zEnd = .94 - (y - .255) * .65;
        const z = T.MathUtils.lerp(-zEnd, zEnd, u);
        return [flankX(z, y) + side * .0016, y, z];
      }), mat);
    }
    for (const [za, zb] of [[-2.24, -1.80], [-.94, .69], [1.78, 2.26]]) {
      part(surface(36, 2, (u, v) => {
        const z = T.MathUtils.lerp(za, zb, u);
        const y = station(z, 3) - .024 + (v - .5) * .0055;
        return [flankX(z, y) + side * .0016, y, z];
      }), stripeCrimson);
    }
    line(Array.from({ length: 28 }, (_, i) => {
      const z = -.94 + 1.88 * (i / 27);
      return [flankX(z, .248) + side * .0022, .248, z];
    }), .0030, alloy);
    // Side front-fender GT / Mustang crest plaque & passive jewel-like side marker reflectors with chrome bezel trim.
    const badgeY = .582, badgeZ = -.84, badgeX = flankX(badgeZ, badgeY);
    part(new RoundedBoxGeometry(.008, .024, .092, 3, .004), alloy, badgeX + side * .001, badgeY, badgeZ);
    part(new RoundedBoxGeometry(.009, .016, .084, 2, .003), graphite, badgeX + side * .002, badgeY, badgeZ);
    part(new RoundedBoxGeometry(.004, .006, .064, 2, .002), stripeCrimson, badgeX + side * .0055, badgeY, badgeZ);
    addMustangEmblem(badgeX + side * .007, badgeY + .022, badgeZ, 1, .42, false, side * Math.PI / 2);
    for (const [z, markerFinish] of [[-2.04, markerAmber], [2.04, markerRed]]) {
      const y = .525, x = flankX(z, y);
      part(new RoundedBoxGeometry(.018, .036, .112, 4, .007), alloy, x, y, z);
      part(new RoundedBoxGeometry(.014, .026, .096, 4, .005), markerFinish, x + side * .009, y, z);
    }
    // Sleek sculpted Mustang quarter scoop garnish with 4 brushed billet aero intake vanes inside mouth.
    part(surface(28, 16, (u, v) => {
      const y = T.MathUtils.lerp(.39, .64, v), z = T.MathUtils.lerp(.71, .94, u) + .05 * (v - .5);
      const env = Math.sin(Math.PI * v) ** .45 * (1 - smooth(u, .25, 1));
      const bump = .020 * env;
      return [flankX(z, y) + side * bump, y, z];
    }), paint);
    part(surface(6, 16, (u, v) => {
      const y = T.MathUtils.lerp(.40, .63, v), z = .71 + .05 * (v - .5) + u * .018;
      const env = Math.sin(Math.PI * v) ** .45;
      return [flankX(z, y) + side * (.019 * env * (1 - .85 * u)), y, z];
    }), inset);
    for (const vy of [.440, .488, .536, .584]) {
      part(new RoundedBoxGeometry(.016, .0050, .038, 2, .0016), alloy, flankX(.726, vy) + side * .0135, vy, .726);
    }
    part(surface(20, 4, (u, v) => {
      const y = T.MathUtils.lerp(.40, .63, u), z = .710 + .05 * (u - .5) + v * .005;
      const env = Math.sin(Math.PI * u) ** .45;
      return [flankX(z, y) + side * (.020 * env + .001), y, z];
    }), alloy);
    // Sleek sculpted sport bullet side mirror, separate chrome lock cylinder & passenger fender whip antenna.
    const mirror = surface(32, 64, (u, v) => {
      const a = v * 2 * Math.PI, theta = .03 + u * 1.90;
      return [.084 * Math.sin(theta) * Math.cos(a), .056 * Math.sin(theta) * Math.sin(a), -.120 * Math.cos(theta)];
    }, true, false);
    part(mirror, paint, side * .932, .882, -.36, 0, side * .08, 0);
    const mirrorFace = surface(16, 64, (r, v) => {
      const a = 2 * Math.PI * v;
      return [.076 * r * Math.cos(a), .050 * r * Math.sin(a), .005 * (1 - r * r)];
    }, true, false);
    part(mirrorFace, mirrorGlass, side * .932, .882, -.320, 0, side * .08, 0);
    const keyX = flankX(.48, .676);
    part(new T.CylinderGeometry(.0135, .0150, .009, 24), alloy, keyX + side * .002, .676, .48, 0, 0, Math.PI / 2);
    part(new T.CylinderGeometry(.0095, .0095, .010, 24), satinChrome, keyX + side * .0035, .676, .48, 0, 0, Math.PI / 2);
    part(new T.BoxGeometry(.003, .0095, .0022), gapMat, keyX + side * .0082, .676, .48);
    if (side === 1) {
      const antY = hoodY(.79, -.76);
      part(new T.CylinderGeometry(.011, .016, .010, 20), alloy, .79, antY + .004, -.76, 0, 0, -.06);
      part(new T.CylinderGeometry(.0045, .0065, .016, 16), satinChrome, .791, antY + .014, -.76, 0, 0, -.06);
      part(new T.SphereGeometry(.0052, 12, 8), alloy, .792, antY + .023, -.76);
    }
    // Tapered door-mounted pedestal pylon + flush mounting foot.
    part(new RoundedBoxGeometry(.026, .024, .095, 3, .008), paint, flankX(-.37, .815), .815, -.37, 0, side * .05, 0);
    part(new RoundedBoxGeometry(.115, .018, .042, 3, .006), paint, side * .875, .845, -.365, 0, side * .06, side * .32);
  }

  // Front transverse hood shutline, sealed underbody tray & cowl grille vents.
  line(Array.from({ length: 33 }, (_, i) => {
    const x = -.610 + i * (1.220 / 32);
    return [x, hoodY(x, -2.27) + .0005, -2.27];
  }), .0020, gapMat);
  part(new RoundedBoxGeometry(1.44, .026, 4.10, 2, .01), inset, 0, .218, -.14);
  for (let i = -5; i <= 5; i++) {
    box(.058, .005, .034, inset, i * .088, hoodY(i * .088, -.675) + .001, -.675);
  }

  // Authentic recessed fastback greenhouse: structural A/B/C pillars, jamb returns, EPDM seals, chrome trim & frit glass.
  function roofPoint(z, sLat) {
    const rise = cabinRise(z), rail = .815 - .175 * rise / .470;
    const x = sLat * rail;
    const buttress = smooth(z, 1.06, 1.18) * (1 - smooth(z, 2.04, 2.20))
      * (1 - smooth(Math.abs(sLat), .52, .72));
    return [x, hoodY(x, z) + rise * (1 - .082 * sLat * sLat) - .072 * buttress, z];
  }
  function sidePoint(z, side, sill, withLouver = false) {
    const rise = cabinRise(z), rail = .815 - .175 * rise / .470;
    let louver = 0;
    if (withLouver) {
      const ventRow = (sill - .23) / .118, saw = (ventRow % 1 + 1) % 1;
      const stepLouver = saw < .74 ? saw / .74 : (1 - saw) / .26;
      const ventWindow = smooth(z, 1.18, 1.22) * (1 - smooth(z, 1.51, 1.55))
        * smooth(sill, .22, .25) * (1 - smooth(sill, .69, .73));
      louver = ventWindow * .011 * stepLouver;
    }
    const x = side * (T.MathUtils.lerp(rail, .815, sill) + louver);
    return [x, hoodY(x, z) + rise * (1 - sill) * .918, z];
  }
  const cabinCenter = new T.Vector3(0, .82, .45);
  function inwardNormal(fn, u, v) {
    const eps = .0025;
    const [px, py, pz] = fn(u, v);
    const [ux1, uy1, uz1] = fn(Math.min(1, u + eps), v), [ux0, uy0, uz0] = fn(Math.max(0, u - eps), v);
    const [vx1, vy1, vz1] = fn(u, Math.min(1, v + eps)), [vx0, vy0, vz0] = fn(u, Math.max(0, v - eps));
    const tu = new T.Vector3(ux1 - ux0, uy1 - uy0, uz1 - uz0);
    const tv = new T.Vector3(vx1 - vx0, vy1 - vy0, vz1 - vz0);
    const n = new T.Vector3().crossVectors(tu, tv).normalize();
    if (new T.Vector3(px, py, pz).sub(cabinCenter).dot(n) < 0) n.negate();
    return n;
  }
  function addWindowPane(rows, cols, ptFn, glassMat, depth = .012, sealTrim = true) {
    const recessFn = (u, v, d = depth) => {
      const p = ptFn(u, v), n = inwardNormal(ptFn, u, v);
      return [p[0] - n.x * d, p[1] - n.y * d, p[2] - n.z * d];
    };
    part(surface(rows, cols, (u, v) => recessFn(u, v, depth), false, false, true), glassMat);
    // 12mm steel pinch-weld return lip & matte EPDM rubber perimeter gasket.
    const perim = [
      [u => 0, v => v, cols], [u => 1, v => v, cols],
      [u => u, v => 0, rows], [u => u, v => 1, rows],
    ];
    for (const [uFn, vFn, nSeg] of perim) {
      part(surface(nSeg, 2, (t, w) => recessFn(uFn(t), vFn(t), w * (depth + .002))), inset);
      if (sealTrim) {
        const edgePts = Array.from({ length: nSeg + 1 }, (_, i) => recessFn(uFn(i / nSeg), vFn(i / nSeg), depth * .72));
        line(edgePts, .0036, rubber);
      }
    }
  }

  const wsLat = .90, headerEnd = .125, rearLat = .55, rearTop = 1.14, rearBot = 2.05;
  const zWsBot = s => -.596 + .048 * s * s;
  const zWsTop = s => .014 + .062 * s * s;
  const zRoofBack = s => T.MathUtils.lerp(1.10, .915, smooth(Math.abs(s), .58, 1.0));
  const sillTop = .085, sillBot = .945;
  const zDoorFront = s => T.MathUtils.lerp(.125, -.462, s);
  const zDoorRear = s => T.MathUtils.lerp(.605, .640, s);
  const zQtrFront = s => T.MathUtils.lerp(.675, .705, s);
  const zQtrRear = s => T.MathUtils.lerp(.915, 1.075, s);

  // Center cowl, header, main roof, rear tunnel surround & flying-buttress outer cheeks.
  part(surface(8, 36, (u, v) => {
    const s = 2 * v - 1, sClip = Math.min(Math.abs(s), wsLat);
    return roofPoint(T.MathUtils.lerp(cowl, zWsBot(sClip), u), s);
  }), paint);
  part(surface(8, 36, (u, v) => {
    const s = (2 * v - 1) * wsLat;
    return roofPoint(T.MathUtils.lerp(zWsTop(s), headerEnd, u), s);
  }), paint);
  part(surface(28, 40, (u, v) => {
    const s = 2 * v - 1;
    return roofPoint(T.MathUtils.lerp(headerEnd, zRoofBack(s), u), s);
  }), paint);
  part(surface(8, 24, (u, v) => {
    const s = (2 * v - 1) * rearLat;
    return roofPoint(T.MathUtils.lerp(1.10, rearTop, u), s);
  }), paint);
  part(surface(10, 24, (u, v) => {
    const s = (2 * v - 1) * rearLat;
    return roofPoint(T.MathUtils.lerp(rearBot, deck, u), s);
  }), paint);
  for (const side of [-1, 1]) {
    part(surface(36, 16, (u, v) => {
      const s = side * T.MathUtils.lerp(rearLat, 1, v);
      return roofPoint(T.MathUtils.lerp(zRoofBack(s), deck, u), s);
    }), paint);
    // Painted crown A-pillar strip bridging windshield side opening to roof edge rail.
    part(surface(28, 6, (u, v) => {
      const s = side * T.MathUtils.lerp(wsLat, 1, v);
      return roofPoint(T.MathUtils.lerp(zWsBot(wsLat), headerEnd, u), s);
    }), paint);
    // Painted side cowl cheek, thick structural A-pillar, roof cant rail, B-pillar, beltline & louver C-pillar.
    part(surface(28, 12, (u, v) => {
      const s = u;
      return sidePoint(T.MathUtils.lerp(cowl, zDoorFront(s), v), side, s);
    }), paint);
    part(surface(6, 36, (u, v) => {
      const s = u * sillTop;
      return sidePoint(T.MathUtils.lerp(zDoorFront(s), zQtrRear(s), v), side, s);
    }), paint);
    part(surface(6, 40, (u, v) => {
      const s = T.MathUtils.lerp(sillBot, 1, u);
      return sidePoint(T.MathUtils.lerp(zDoorFront(s), zQtrRear(s), v), side, s);
    }), paint);
    part(surface(20, 6, (u, v) => {
      const s = T.MathUtils.lerp(sillTop, sillBot, u);
      return sidePoint(T.MathUtils.lerp(zDoorRear(s), zQtrFront(s), v), side, s);
    }), paint);
    part(surface(38, 34, (u, v) => {
      const s = u;
      return sidePoint(T.MathUtils.lerp(zQtrRear(s), deck, v), side, s, true);
    }), paint);
    for (let k = 0; k < 4; k++) {
      const s = .24 + k * .118;
      line(Array.from({ length: 12 }, (_, i) => {
        const pt = sidePoint(1.21 + .30 * (i / 11), side, s);
        return [pt[0] + side * .0008, pt[1], pt[2]];
      }), .0030, gapMat);
      line(Array.from({ length: 12 }, (_, i) => {
        const pt = sidePoint(1.21 + .30 * (i / 11), side, s - .014);
        return [pt[0] + side * .0016, pt[1], pt[2]];
      }), .0022, satinChrome);
    }

    // Recessed front door glass, rear fastback quarter glass & brightwork reveals.
    const doorPt = (u, v) => {
      const s = T.MathUtils.lerp(sillTop, sillBot, v);
      return sidePoint(T.MathUtils.lerp(zDoorFront(s), zDoorRear(s), u), side, s);
    };
    addWindowPane(40, 28, doorPt, glassSide, .013, true);
    const qtrPt = (u, v) => {
      const s = T.MathUtils.lerp(sillTop, sillBot, v);
      return sidePoint(T.MathUtils.lerp(zQtrFront(s), zQtrRear(s), u), side, s);
    };
    addWindowPane(24, 24, qtrPt, glassSide, .013, true);

    // Classic Mustang drip rail starting smoothly from upper A-pillar header over cant rail & quarter glass.
    const dripPts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, s = T.MathUtils.lerp(.24, .035, t);
      const p = sidePoint(zDoorFront(s) - .008, side, s);
      dripPts.push([p[0] + side * .0032, p[1] + .0018, p[2]]);
    }
    for (let i = 1; i <= 22; i++) {
      const t = i / 22;
      const p = sidePoint(T.MathUtils.lerp(.10, .96, t), side, T.MathUtils.lerp(.035, .055, smooth(t, .75, 1)));
      dripPts.push([p[0] + side * .0032, p[1] + .0022, p[2]]);
    }
    line(dripPts, .0026, alloy);
    // Horizontal door & quarter beltline chrome molding + recessed inner window wipe seal.
    line(Array.from({ length: 28 }, (_, i) => {
      const z = T.MathUtils.lerp(-.458, 1.075, i / 27), p = sidePoint(z, side, sillBot);
      return [p[0] + side * .0022, p[1] + .0022, p[2]];
    }), .0032, alloy);
    // Slim chrome quarter-vent wing divider post, B-pillar divider trim & angled rear quarter-glass trailing trim.
    line(Array.from({ length: 14 }, (_, i) => {
      const f = i / 13, s = T.MathUtils.lerp(sillTop, sillBot, f);
      const p = sidePoint(T.MathUtils.lerp(-.145, -.315, f), side, s);
      return [p[0] + side * .0016, p[1], p[2]];
    }), .0022, alloy);
    line(Array.from({ length: 14 }, (_, i) => {
      const s = T.MathUtils.lerp(sillTop, sillBot, i / 13), p = sidePoint(zDoorRear(s) + .010, side, s);
      return [p[0] + side * .0018, p[1], p[2]];
    }), .0024, alloy);
    line(Array.from({ length: 14 }, (_, i) => {
      const s = T.MathUtils.lerp(sillTop, sillBot, i / 13), p = sidePoint(zQtrRear(s) + .002, side, s);
      return [p[0] + side * .0018, p[1], p[2]];
    }), .0024, alloy);
  }

  // Recessed laminated windshield & stainless reveal molding.
  const wsPt = (u, v) => {
    const s = (2 * v - 1) * wsLat;
    return roofPoint(T.MathUtils.lerp(zWsBot(s), zWsTop(s), u), s);
  };
  addWindowPane(40, 44, wsPt, glassFront, .012, true);
  for (const [uFn, vFn, nSeg] of [
    [t => 0, t => t, 36], [t => 1, t => t, 36], [t => t, t => 0, 24], [t => t, t => 1, 24],
  ]) {
    line(Array.from({ length: nSeg + 1 }, (_, i) => {
      const u = uFn(i / nSeg), v = vFn(i / nSeg), p = wsPt(u, v), n = inwardNormal(wsPt, u, v);
      return [p[0] + n.x * .001, p[1] + n.y * .001, p[2] + n.z * .001];
    }), .0028, alloy);
  }

  // Recessed rear flying-buttress tunnel backlight glass, defroster & reveal molding.
  const rearPt = (u, v) => {
    const s = (2 * v - 1) * rearLat;
    return roofPoint(T.MathUtils.lerp(rearBot, rearTop, u), s);
  };
  addWindowPane(36, 36, rearPt, glassRear, .012, true);
  for (const [uFn, vFn, nSeg] of [
    [t => 0, t => t, 28], [t => 1, t => t, 28], [t => t, t => 0, 20], [t => t, t => 1, 20],
  ]) {
    line(Array.from({ length: nSeg + 1 }, (_, i) => {
      const u = uFn(i / nSeg), v = vFn(i / nSeg), p = rearPt(u, v), n = inwardNormal(rearPt, u, v);
      return [p[0] + n.x * .001, p[1] + n.y * .001, p[2] + n.z * .001];
    }), .0026, alloy);
  }

  // Carpeted fastback luggage deck behind the folding rear seat. The bright
  // rub strips follow the deck and terminate inside the rear window surround.
  part(rbox(1.42,.065,.93,3,.023), alcantara, 0,.749,1.56);
  part(rbox(1.42,.34,.065,3,.022), leatherDark, 0,.60,1.12);
  for (const x of [-.52,-.31,-.10,.10,.31,.52]) {
    part(rbox(.019,.009,.69,2,.004), satinChrome,x,.786,1.54);
    part(rbox(.010,.005,.65,2,.002), inset,x,.792,1.54);
  }
  for (const side of [-1,1]) {
    part(rbox(.078,.12,.89,3,.026), leatherDark,side*.69,.78,1.57);
  }

  // True 1:1 sports-coupe interior ergonomics (floor y=.25m, seat H-point y=.42m, wheel y=.775m, dash tucked < .81m cowl).
  part(surface(24, 16, (u, v) => {
    const z = T.MathUtils.lerp(-.01, 1.08, u), rise = cabinRise(z), rail = .78 - .16 * rise / .470;
    const x = (2 * v - 1) * rail * .84;
    return [x, hoodY(x, z) + rise * (1 - .082 * (2 * v - 1) ** 2) - .022, z];
  }), alcantara);
  part(new RoundedBoxGeometry(.10, .014, .14, 3, .005), graphite, 0, 1.248, .12);
  // Sealed floorpan carpet & front firewall bulkhead blocking studio floor light from entering footwell.
  part(new RoundedBoxGeometry(1.46, .040, 1.84, 3, .012), alcantara, 0, .245, .36);
  part(new RoundedBoxGeometry(1.42, .58, .045, 3, .012), alcantara, 0, .52, -.55);

  // Sculpted 1968-69 Mustang Deluxe / Touring restomod bucket seats: contoured charcoal Nappa bolsters,
  // recessed cognac Comfortweave horizontal pleats, contrast welt piping, tufted buttons & chrome-post headrests.
  function addBucketSeat(cx, cy, cz, scale = 1, isFront = true) {
    const s = scale, sideSign = Math.sign(cx) || 1;
    // Steel sliding floor tracks under front buckets.
    if (isFront) {
      for (const ox of [-.145, .145]) {
        part(new RoundedBoxGeometry(.024, .036, .42, 2, .004), inset, cx + ox, .275, cz - .19);
      }
      part(new RoundedBoxGeometry(.014, .048, .085, 3, .005), satinChrome, cx + sideSign * .238, cy + .055, cz + .018);
    }

    // Closed 360-degree contoured seat pan with wrap-around thigh bolsters.
    const cushLen = (isFront ? .465 : .385) * s;
    part(surface(28, 36, (u, v) => {
      const a = 2 * Math.PI * v, lat = Math.sin(a), up = Math.cos(a), aLat = Math.abs(lat);
      const endPinch = Math.sin(Math.PI * T.MathUtils.clamp(u / .07, 0, 1)) * Math.sin(Math.PI * T.MathUtils.clamp((1 - u) / .08, 0, 1));
      const w = .238 * s * (1 - .07 * u) * (.44 + .56 * Math.sqrt(endPinch));
      const thigh = up > 0 ? .042 * s * smooth(aLat, .44, .84) * up * (1 - .32 * smooth(u, .82, 1)) : 0;
      const under = up < 0 ? .054 * s * up : .016 * s * up;
      const bullnose = -.036 * s * (smooth(u, .78, 1) ** 1.3);
      return [cx + lat * w, cy + .022 * s * (1 - u) + under + thigh + bullnose, cz - u * cushLen];
    }, true, false), leatherDark);

    // Recessed horizontal cognac Comfortweave cushion channels + French piping border.
    part(surface(28, 18, (u, v) => {
      const lat = 2 * v - 1, aLat = Math.abs(lat);
      const ch = .0062 * s * Math.sin(Math.PI * ((u * 5) % 1)) * (1 - smooth(aLat, .62, 1));
      return [
        cx + lat * .126 * s * (1 - .06 * u),
        cy + .034 * s * (1 - u) + .010 * s * (1 - aLat * aLat) + ch - .022 * s * smooth(u, .82, 1),
        cz - (.045 + u * (cushLen / s - .085)) * s,
      ];
    }), leatherOxblood);
    for (const sgn of [-1, 1]) {
      line(Array.from({ length: 14 }, (_, i) => {
        const u = i / 13;
        return [cx + sgn * .126 * s * (1 - .06 * u), cy + .036 * s * (1 - u) - .020 * s * smooth(u, .82, 1), cz - (.045 + u * (cushLen / s - .085)) * s];
      }), .0024 * s, stitchRed);
    }

    // Closed 360-degree touring GT backrest with lumbar swell, torso bolster wings & shoulder taper.
    const backH = (isFront ? .505 : .385) * s, backTilt = isFront ? .25 : .29;
    function backW(u) {
      const topCap = Math.sqrt(Math.max(.02, 1 - smooth(u, .91, 1) ** 2));
      if (!isFront) return .202 * s * (1 - .14 * u * u) * topCap;
      const waist = 1 - .06 * Math.exp(-((u - .28) ** 2) / .042);
      const shld = .045 * Math.exp(-((u - .66) ** 2) / .038);
      const topTaper = 1 - .22 * smooth(u, .76, 1);
      return .234 * s * (waist + shld) * topTaper * topCap;
    }
    part(surface(40, 40, (u, v) => {
      const a = 2 * Math.PI * v, lat = Math.sin(a), face = Math.cos(a), aLat = Math.abs(lat);
      const h = u * backH, w = backW(u);
      const lumbar = .024 * s * Math.exp(-((u - .24) ** 2) / .036) * Math.max(0, face);
      const wing = face > 0 ? -.045 * s * smooth(aLat, .40, .86) * face * (1 - smooth(u, .72, .96)) : 0;
      const shell = face < 0 ? .062 * s * (-face) * (1 - .28 * smooth(u, .78, 1)) : .004 * s * face;
      return [cx + lat * w, cy + .020 * s + h, cz + h * Math.sin(backTilt) - lumbar + wing + shell];
    }, true, false), leatherDark);

    // Recessed pleated cognac backrest insert, contrast French seams & authentic 1968 Deluxe twin buttons.
    const insMax = isFront ? .88 : .90;
    part(surface(36, 18, (u, v) => {
      const lat = 2 * v - 1, aLat = Math.abs(lat), hu = .06 + u * (insMax - .06), h = hu * backH;
      const lumbar = .024 * s * Math.exp(-((hu - .24) ** 2) / .036);
      const tuck = .0065 * s * Math.sin(Math.PI * ((u * (isFront ? 6 : 4)) % 1)) * (1 - aLat * aLat) * (1 - smooth(hu, .74, .90));
      return [cx + lat * backW(hu) * .54, cy + .026 * s + h, cz + h * Math.sin(backTilt) - lumbar - .010 * s * (1 - aLat * aLat) - tuck];
    }), leatherOxblood);
    for (const sgn of [-1, 1]) {
      line(Array.from({ length: 16 }, (_, i) => {
        const u = i / 15, hu = .06 + u * (insMax - .06), h = hu * backH;
        const lumbar = .024 * s * Math.exp(-((hu - .24) ** 2) / .036);
        return [cx + sgn * backW(hu) * .54, cy + .026 * s + h, cz + h * Math.sin(backTilt) - lumbar - .006 * s];
      }), .0024 * s, stitchRed);
    }

    if (isFront) {
      const huBtn = .76, hBtn = huBtn * backH, bzBtn = cz + hBtn * Math.sin(backTilt) - .015 * s;
      for (const bx of [-.048, .048]) {
        const btn = new T.SphereGeometry(.0072 * s, 14, 10);
        btn.scale(1, 1, .45);
        part(btn, stitchRed, cx + bx * s, cy + .026 * s + hBtn, bzBtn);
      }
      // Classic Mustang low-profile twin-post sculpted headrest (crest y ≈ .995m).
      const topZ = cz + backH * Math.sin(backTilt) + .022 * s, topY = cy + .020 * s + backH;
      for (const hx of [-.056, .056]) {
        part(new T.CylinderGeometry(.0055, .0055, .062, 12), alloy, cx + hx, topY + .018, topZ + .004, .18);
      }
      part(new RoundedBoxGeometry(.188, .088, .062, 4, .024), leatherDark, cx, topY + .064, topZ + .008, .18);
      part(new RoundedBoxGeometry(.104, .048, .0628, 3, .016), leatherOxblood, cx, topY + .063, topZ + .007, .18);
    }
  }

  for (const side of [-1, 1]) {
    line([[side * .72, .88, -.48], [side * .59, 1.24, .06]], .030, alcantara);
    line([[side * .74, .76, .66], [side * .61, 1.25, .64]], .034, alcantara);
    line([[side * .73, .82, 1.08], [side * .61, 1.20, 1.02]], .040, alcantara);
    part(new RoundedBoxGeometry(.34, .016, .11, 3, .006), leatherDark, side * .33, 1.225, .09, -.16);

    // Low backs leave a clear sightline through the fastback quarter glass.
    addBucketSeat(side * .355, .405, .42, 1.0, true);
    addBucketSeat(side * .335, .385, 1.05, .80, false);

    // Sculpted door trim panel spanning y=.34..78m strictly below exterior door sill (.83m).
    part(surface(16, 24, (u, v) => {
      const z = T.MathUtils.lerp(-.42, .68, v), y = T.MathUtils.lerp(.34, .78, u);
      const roll = .028 * Math.sin(Math.PI * u);
      return [side * (.715 - roll), y, z];
    }), leatherDark);
    part(surface(10, 18, (u, v) => {
      const z = T.MathUtils.lerp(-.24, .50, v), y = T.MathUtils.lerp(.48, .66, u);
      const arch = .018 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      return [side * (.685 - arch), y, z];
    }), leatherOxblood);
    part(new RoundedBoxGeometry(.056, .038, .38, 4, .016), leatherDark, side * .660, .528, .12);
    part(new RoundedBoxGeometry(.022, .020, .078, 3, .005), alloy, side * .668, .680, -.05);
  }

  // Ergonomic driveshaft center tunnel, low stitched console & compact short-throw shifter (well below sill).
  part(new RoundedBoxGeometry(.22, .22, 1.56, 4, .038), leatherDark, 0, .36, .26);
  part(new RoundedBoxGeometry(.185, .13, .88, 5, .034), leatherDark, 0, .482, .08);
  part(new RoundedBoxGeometry(.188, .044, .36, 5, .020), leatherOxblood, 0, .558, .29);
  part(new RoundedBoxGeometry(.138, .014, .24, 3, .004), graphite, 0, .552, -.09);
  part(new RoundedBoxGeometry(.118, .016, .20, 3, .004), spokeMat, 0, .554, -.09);
  part(new T.CylinderGeometry(.020, .038, .038, 20), leatherDark, 0, .574, -.08);
  line([[0, .580, -.08], [0, .642, -.062]], .0055, alloy);
  part(new T.SphereGeometry(.0185, 22, 16), leatherDark, 0, .648, -.060);

  // Sleek Mustang dual-cowl leather dashboard cleanly tucked below cowl (.805m) with non-overlapping recessed dials.
  part(surface(18, 48, (u, v) => {
    const x = (v * 2 - 1) * .615;
    const arch = .018 * (Math.exp(-((x + .355) ** 2) / .028) + Math.exp(-((x - .355) ** 2) / .028));
    const z = T.MathUtils.lerp(-.51, -.31 + .012 * arch, u);
    const y = .780 + arch + .012 * Math.sin(Math.PI * u) * (1 - .14 * (v * 2 - 1) ** 2);
    return [x, y, z];
  }), leatherDark);
  part(new RoundedBoxGeometry(1.18, .125, .038, 3, .008), graphite, 0, .728, -.330);
  part(new RoundedBoxGeometry(.44, .068, .022, 3, .005), spokeMat, -.355, .742, -.320);
  part(new RoundedBoxGeometry(.38, .060, .022, 3, .005), spokeMat, .355, .740, -.320);
  part(new RoundedBoxGeometry(.14, .185, .052, 3, .01), graphite, 0, .658, -.326, -.22);
  for (const [gx, gy, gr] of [[-.425, .744, .027], [-.290, .744, .027], [-.492, .740, .014], [-.357, .738, .014], [-.222, .740, .014]]) {
    part(new T.TorusGeometry(gr, .0028, 10, 32), alloy, gx, gy, -.3065);
    part(new T.CircleGeometry(gr * .92, 28), dialGlow, gx, gy, -.3075);
  }

  // Authentic sports-coupe height deep-dish 3-spoke brushed billet & charcoal Nappa steering wheel (top at .89m).
  // Console seatbelt receiver stalks & aluminum Rallye floor pedals visible inside footwell.
  for (const bx of [-.12, .12]) {
    part(new RoundedBoxGeometry(.024, .065, .036, 2, .005), inset, bx, .48, .44, -.28);
    part(new RoundedBoxGeometry(.016, .014, .012, 2, .002), red, bx, .512, .43, -.28);
  }
  for (const [px, pw, ph] of [[-.44, .032, .085], [-.35, .062, .052], [-.27, .048, .050]]) {
    part(new RoundedBoxGeometry(pw, ph, .008, 2, .003), alloy, px, .34, -.46, -.52);
  }
  // Authentic sports-coupe height deep-dish 3-spoke brushed billet & charcoal Nappa steering wheel (top at .89m).
  part(new T.CylinderGeometry(.024, .030, .185, 16), leatherDark, -.355, .722, -.285, Math.PI / 2 - .34);
  part(new T.TorusGeometry(.136, .0135, 12, 56), leatherDark, -.355, .762, -.175, -.34);
  for (const angle of [.10, Math.PI - .10, -Math.PI / 2]) {
    const dirX = Math.cos(angle), dirY = Math.sin(angle);
    part(new RoundedBoxGeometry(.020, .095, .005, 2, .002), spokeMat,
      -.355 + dirX * .069, .762 + dirY * .069 * Math.cos(.34), -.192 - dirY * .069 * Math.sin(.34),
      -.34, 0, angle - Math.PI / 2);
  }
  part(new T.CylinderGeometry(.028, .028, .018, 24), spokeMat, -.355, .762, -.206, Math.PI / 2 - .34);
  part(new T.CylinderGeometry(.016, .016, .020, 24), inset, -.355, .762, -.203, Math.PI / 2 - .34);
  line([[-.365, .736, -.228], [-.460, .760, -.218]], .0034, alloy);
  line([[0, 1.24, .02], [0, 1.19, -.022]], .007, graphite);
  part(new RoundedBoxGeometry(.155, .044, .016, 4, .008), inset, 0, 1.18, -.028, .06);

  function screenPoint(x, z, clearance) {
    const rise = cabinRise(z), rail = .815 - .175 * rise / .470;
    return [x, hoodY(x, z) + rise * (1 - .082 * (x / rail) ** 2) + clearance, z];
  }
  for (const pivot of [-.29, .39]) {
    const bladeX = pivot - .09;
    line([screenPoint(pivot, -.665, .009), screenPoint(pivot - .06, -.605, .012), screenPoint(bladeX, -.575, .004)], .0050, graphite);
    const blade = Array.from({ length: 18 }, (_, i) => {
      const t = i / 17;
      return screenPoint(bladeX + (t - .5) * .48, -.575 + .042 * (t - .5), .002);
    });
    line(blade, .0058, rubber);
  }
  part(new RoundedBoxGeometry(1.24, .044, .44, 4, .018), alcantara, 0, .825, 1.24);
  part(new RoundedBoxGeometry(.15, .14, .32, 4, .03), leatherDark, 0, .44, 1.02);

  // Slotted aero cowl wiper plenum grille ahead of windshield wipers.
  part(surface(36, 6, (u, v) => {
    const x = T.MathUtils.lerp(-.50, .50, u), z = T.MathUtils.lerp(-.742, -.656, v);
    return [x, hoodY(x, z) + .0008, z];
  }), inset);
  for (let i = -14; i <= 14; i++) {
    const x = i * .033;
    part(surface(4, 4, (u, v) => {
      const z = T.MathUtils.lerp(-.738, -.660, u), a = (v - .5) * .005;
      return [x + a, hoodY(x, z) + .0022, z];
    }), spokeMat);
  }
  line([[-.50, hoodY(-.50, -.742) + .002, -.742], [0, hoodY(0, -.742) + .002, -.742], [.50, hoodY(.50, -.742) + .002, -.742]], .0025, spokeMat);

  // Sculpted Mustang power-dome hood scoop with billet intake louvers, twin heat extractors & pinned hood lanyards.
  for (const side of [-1, 1]) {
    function scoop(u, v) {
      const z = -1.72 + .82 * u, x = side * v * (.225 - .025 * u);
      const lip = .044 * (1 - smooth(v, .68, 1)) * (1 - smooth(u, .20, 1));
      return [x, hoodY(x, z) + .0012 + lip, z];
    }
    part(surface(52, 26, scoop), paint);
    part(surface(28, 8, (v, u) => {
      const [x, top, z] = scoop(0, v), base = hoodY(x, z) + .001;
      return [x, T.MathUtils.lerp(base, top, 1 - .15 * u), z + .042 * u];
    }), paint);
    part(surface(28, 5, (v, u) => {
      const [x, top, z] = scoop(0, v);
      return [x, T.MathUtils.lerp(hoodY(x, z) + .001, top, u), z + .044];
    }), inset);
    // Brushed billet intake surround bezel & 3 horizontal aero vanes inside the hood scoop mouth.
    line(Array.from({ length: 18 }, (_, i) => {
      const [x, top, z] = scoop(0, i / 17);
      return [x, top - .0015, z - .0015];
    }), .0024, spokeMat);
    for (const hFrac of [.28, .52, .74]) {
      line(Array.from({ length: 14 }, (_, i) => {
        const [x, top, z] = scoop(0, (i / 13) * .88);
        return [x, T.MathUtils.lerp(hoodY(x, z) + .002, top, hFrac), z + .018];
      }), .0018, spokeMat);
    }
    if (side === 1) {
      const [x, top, z] = scoop(0, 0);
      box(.013, top - hoodY(x, z), .042, alloy, 0, (top + hoodY(x, z)) / 2, z + .020);
    }
    // Dual subtle hood heat-extractor louver vents flanking the power dome.
    for (let li = 0; li < 4; li++) {
      const z0 = -1.46 + li * .058, xMid = side * .335;
      part(surface(8, 4, (u, v) => {
        const x = xMid + side * (u - .5) * .088, z = z0 + v * .034;
        return [x, hoodY(x, z) + .0028 * v + .0006, z];
      }), graphite);
      line([[xMid - .044, hoodY(xMid - .044, z0 + .034) + .0034, z0 + .034], [xMid + .044, hoodY(xMid + .044, z0 + .034) + .0034, z0 + .034]], .0014, spokeMat);
    }
    // Race-spec hood pins: brushed stainless scuff plate, micro-rivets, locking clip & braided retaining lanyard.
    const pinX = side * .52, pinZ = -2.02, pinY = hoodY(pinX, pinZ);
    const eps = .005;
    const dx = (hoodY(pinX + eps, pinZ) - hoodY(pinX - eps, pinZ)) / (2 * eps);
    const dz = (hoodY(pinX, pinZ + eps) - hoodY(pinX, pinZ - eps)) / (2 * eps);
    const rx = -Math.atan(dz), rz = Math.atan(dx);
    part(new T.CylinderGeometry(.032, .034, .005, 32), alloy, pinX, pinY + .0035, pinZ, rx, 0, rz);
    part(new T.CylinderGeometry(.0065, .0065, .016, 16), alloy, pinX, pinY + .010, pinZ, rx, 0, rz);
    part(new T.TorusGeometry(.016, .0024, 8, 32), spokeMat, pinX, pinY + .0085, pinZ, Math.PI / 2 + rx, 0, rz);
    for (const [ox, oz] of [[-.022, 0], [.022, 0], [0, -.022], [0, .022]]) {
      part(new T.SphereGeometry(.0020, 8, 6), spokeMat, pinX + ox, hoodY(pinX + ox, pinZ + oz) + .0058, pinZ + oz);
    }
    const lan = Array.from({ length: 16 }, (_, i) => {
      const t = i / 15, px = T.MathUtils.lerp(pinX + side * .014, pinX - side * .035, t);
      const pz = T.MathUtils.lerp(pinZ - .010, -2.305, t);
      const sag = .0035 * Math.sin(Math.PI * t);
      return [px, hoodY(px, pz) + .0025 + sag * (1 - t), pz];
    });
    line(lan, .0016, spokeMat);
  }

  // Twin Satin Crimson Le Mans racing stripes with Satin Silver outer pinstripes across nose, hood/scoop, roof & fastback tail.
  function hoodTopY(x, z) {
    let y = hoodY(x, z);
    if (z > -1.718 && z < -.902) {
      const u = (z + 1.718) / .816;
      const v = Math.abs(x) / (.225 - .025 * u);
      if (v < 1) {
        y += .0012 + .044 * (1 - smooth(v, .68, 1)) * (1 - smooth(u, .20, 1));
      }
    }
    return y;
  }
  const leMansBands = [[.022, .184, stripeCrimson, 10], [.191, .203, stripeSilver, 3]];
  for (const side of [-1, 1]) {
    for (const [xA, xB, mat, cols] of leMansBands) {
      const [xLo, xHi] = side > 0 ? [side * xA, side * xB] : [side * xB, side * xA];
      // Front hood section (nose edge up to billet scoop mouth) & raised scoop/cowl hood section.
      for (const [z0, z1, rows] of [[-2.314, -1.732, 32], [-1.716, -.646, 56]]) {
        part(surface(rows, cols, (u, v) => {
          const z = T.MathUtils.lerp(z0, z1, u), x = T.MathUtils.lerp(xLo, xHi, v);
          return [x, hoodTopY(x, z) + .0018, z];
        }), mat);
      }
      // Roof center spine cleanly spanning windshield molding to fastback rear glass header.
      part(surface(48, cols, (u, v) => {
        const z = T.MathUtils.lerp(.130, 1.094, u), x = T.MathUtils.lerp(xLo, xHi, v);
        const rail = .815 - .175 * cabinRise(z) / .470;
        const p = roofPoint(z, x / rail);
        return [p[0], p[1] + .0018, p[2]];
      }), mat);
      // Rear fastback lower tunnel surround & ducktail trunk decklid.
      part(surface(28, cols, (u, v) => {
        const z = T.MathUtils.lerp(2.056, 2.356, u), x = T.MathUtils.lerp(xLo, xHi, v);
        return [x, hoodY(x, z) + .0018, z];
      }), mat);
    }
  }

  function endCap(z, depthAt, lowerEdge = () => .195) {
    const width = .95 * station(z, 1);
    const isRear = z > 0;
    function rim(t) {
      const x = width * t;
      return [x, hoodY(x, z), z];
    }
    function reach(t) {
      const edgeFade = 1 - smooth(Math.abs(t), .66, 1);
      return isRear ? edgeFade * edgeFade * (3 - 2 * edgeFade) : Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 4.2));
    }
    part(surface(120, 48, (u, v) => {
      const t = 2 * u - 1, [, top] = rim(t), r = reach(t);
      const cornerIn = isRear ? .026 * (1 - r) : 0;
      const y = T.MathUtils.lerp(lowerEdge(t), top - .022 * r, v);
      const fx = t * flankWidth(z, y);
      const x = fx - Math.sign(fx) * cornerIn;
      const zEdge = isRear ? z - .028 * (1 - r) : z;
      return [x, y, zEdge + (depthAt(x, y) - zEdge) * r];
    }), paint);
    part(surface(120, 16, (u, v) => {
      const t = 2 * u - 1, [x0, top] = rim(t), r = reach(t), angle = v * Math.PI / 2;
      const cornerIn = isRear ? .026 * (1 - r) : 0;
      const y = top - .022 * r * (1 - Math.cos(angle));
      const fx = t * flankWidth(z, y);
      const xRim = x0 - Math.sign(x0) * cornerIn;
      const xDest = fx - Math.sign(fx) * cornerIn;
      const zEdge = isRear ? z - .028 * (1 - r) : z;
      return [T.MathUtils.lerp(xRim, xDest, Math.sin(angle)), y,
        zEdge + (depthAt(xDest, y) - zEdge) * r * Math.sin(angle)];
    }), paint);
  }

  // Authentic flat-shouldered Mustang shark-nose front: proud fender headlight nacelles flanking a recessed corral grille!
  function noseDepth(x, y) {
    const corner = smooth(Math.abs(x), .58, .85);
    const cornerSweep = .026 * smooth(Math.abs(x), .66, .82)
      + .054 * T.MathUtils.clamp((Math.abs(x) - .77) / .10, 0, 1) ** 2;
    const valance = .055 * (1 - smooth(y, .195, .425));
    const centerProw = .020 * (1 - smooth(Math.abs(x), 0, .55));
    const nacelleForward = .028 * corner * smooth(y, .50, .78);
    return -2.415 + valance + .041*x*x + cornerSweep - .052 * (y - .49) - centerProw - nacelleForward;
  }
  function noseStrip(y0, y1, left, right, finish, setback = 0) {
    part(surface(52, 8, (u, v) => {
      const y = T.MathUtils.lerp(y0, y1, v), x = T.MathUtils.lerp(left(v), right(v), u);
      return [x, y, noseDepth(x, y) + setback];
    }), finish);
  }
  const outer = y => flankWidth(-2.32, y);
  const hoodEdge = .95 * station(-2.32, 1);
  const edgeTop = hoodY(hoodEdge, -2.32);
  const browDrop = .022;
  // Shared edge curves keep the fender, brow and lamp surround watertight.
  part(surface(92, 18, (u, v) => {
    const t = 2 * u - 1, angle = Math.PI * v / 2;
    const y = hoodY(t * hoodEdge, -2.32) - browDrop * (1 - Math.cos(angle));
    const x = t * outer(edgeTop - browDrop * (1 - Math.cos(angle)));
    return [x, y, T.MathUtils.lerp(-2.32, noseDepth(x, y), Math.sin(angle))];
  }), paint);
  for (const side of [-1, 1]) {
    part(surface(56, 18, (u, v) => {
      const angle = Math.PI * v / 2;
      const y = T.MathUtils.lerp(.195, edgeTop - browDrop * (1 - Math.cos(angle)), u);
      const x = side * outer(y);
      return [x, y, T.MathUtils.lerp(-2.32, noseDepth(x, y), Math.sin(angle))];
    }), paint);
  }
  noseStrip(.195, .265, v => -outer(.195 + .070 * v), v => outer(.195 + .070 * v), paint);
  noseStrip(.385, .492, v => -outer(.385 + .107 * v), v => outer(.385 + .107 * v), paint);
  for (const side of [-1, 1]) {
    for (const [xA, xB, mat, cols] of leMansBands) {
      const [xLo, xHi] = side > 0 ? [side * xA, side * xB] : [side * xB, side * xA];
      // Curved front nose brow wrapping seamlessly down onto header above chrome corral grille.
      part(surface(cols, 12, (u, v) => {
        const x = T.MathUtils.lerp(xLo, xHi, u), angle = Math.PI * v / 2;
        const y = hoodY(x, -2.32) - browDrop * (1 - Math.cos(angle)) + .0016 * Math.cos(angle);
        const z = T.MathUtils.lerp(-2.32, noseDepth(x, y), Math.sin(angle)) - .0018 * Math.sin(angle);
        return [x, y, z];
      }), mat);
      // Front upper header panel above grille corral & lower valance strips.
      part(surface(cols, 6, (u, v) => {
        const x = T.MathUtils.lerp(xLo, xHi, u);
        const y = T.MathUtils.lerp(.732, hoodY(x, -2.32) - browDrop + .001, v);
        return [x, y, noseDepth(x, y) - .0018];
      }), mat);
      for (const [y0, y1] of [[.234, .262], [.388, .488]]) {
        part(surface(cols, 4, (u, v) => {
          const x = T.MathUtils.lerp(xLo, xHi, u), y = T.MathUtils.lerp(y0, y1, v);
          return [x, y, noseDepth(x, y) - .0018];
        }), mat);
      }
    }
  }

  function grille(y0, y1, base, top, pitch, recess = .098, radCore = true) {
    const half = v => T.MathUtils.lerp(base, top, smooth(v, 0, 1));
    noseStrip(y0, y1, v => -half(v), half, inset, recess);
    // Deep recessed dark anodized radiator core + oil-cooler hardware visible subtly behind mesh.
    if (radCore) {
      const cw = Math.min(base, top) - .042;
      for (let i = 0; i < 12; i++) {
        const y = T.MathUtils.lerp(y0 + .012, y1 - .012, i / 11);
        line([[-cw, y, noseDepth(-cw, y) + recess - .012], [0, y, noseDepth(0, y) + recess - .012], [cw, y, noseDepth(cw, y) + recess - .012]], .0015, graphite);
      }
      for (const side of [-1, 1]) {
        part(new RoundedBoxGeometry(.022, y1 - y0 - .018, .016, 2, .004), inset, side * cw, (y0 + y1) / 2, noseDepth(side * cw, (y0 + y1) / 2) + recess - .010);
      }
    }
    // Clean straight-clipped satin ABS diamond honeycomb grille (non-overlapping analytical blades).
    const yMid = (y0 + y1) / 2, ySpan = y1 - y0 - .008, slope = 1.15;
    for (const [sgn, zBias] of [[-1, 0], [1, .0006]]) {
      const pStep = live ? pitch * 1.45 : pitch;
      for (let d0 = -(Math.max(base, top) + ySpan * slope * .62); d0 <= Math.max(base, top) + ySpan * slope * .62; d0 += pStep) {
        let yA = null, yB = null, xA = 0, xB = 0;
        for (let k = 0; k <= 80; k++) {
          const v = k / 80, y = T.MathUtils.lerp(y0 + .003, y1 - .003, v), wMax = half(v) - .004;
          const x = d0 - sgn * slope * (y - yMid);
          if (Math.abs(x) <= wMax) {
            if (yA === null) { yA = y; xA = x; }
            yB = y; xB = x;
          }
        }
        if (yA !== null && Math.hypot(xB - xA, yB - yA) > .018) {
          part(surface(live ? 2 : 8, live ? 3 : 4, (u, t) => {
            const x = T.MathUtils.lerp(xA, xB, u), y = T.MathUtils.lerp(yA, yB, u);
            const a = 2 * Math.PI * t, edge = Math.cos(a) * .0015, depth = Math.sin(a) * .0085;
            return [x + edge, y + edge * .6, noseDepth(x, y) + .029 + zBias + depth];
          }, true, false), grilleAbs);
        }
      }
    }
    // Molded perimeter tunnel walls.
    for (const side of [-1, 1]) {
      part(surface(28, 6, (v, u) => {
        const y = T.MathUtils.lerp(y0, y1, v), x = side * half(v);
        return [x, y, noseDepth(x, y) + recess * u];
      }), inset);
    }
    for (const [edgeY, edgeW] of [[y0, base], [y1, top]]) {
      part(surface(28, 6, (u, v) => {
        const x = (2 * u - 1) * edgeW;
        return [x, edgeY, noseDepth(x, edgeY) + recess * v];
      }), inset);
    }
  }
  grille(.265, .385, .40, .465, .034, .085, true);
  grille(.492, .728, .545, .490, .040, .105, true);

  // Continuous radiused-corner closed chrome trapezoidal corral bezel, joined spears & high-DPI pony crest.
  const cPts = [[-.545, .492], [.545, .492], [.490, .728], [-.490, .728]];
  const corralFrame = [];
  for (let i = 0; i < 4; i++) {
    const pPrev = cPts[(i + 3) % 4], pCurr = cPts[i], pNext = cPts[(i + 1) % 4];
    const dIn = Math.hypot(pCurr[0] - pPrev[0], pCurr[1] - pPrev[1]);
    const dOut = Math.hypot(pNext[0] - pCurr[0], pNext[1] - pCurr[1]);
    const rF = .014;
    const cIn = [pCurr[0] - (pCurr[0] - pPrev[0]) * rF / dIn, pCurr[1] - (pCurr[1] - pPrev[1]) * rF / dIn];
    const cOut = [pCurr[0] + (pNext[0] - pCurr[0]) * rF / dOut, pCurr[1] + (pNext[1] - pCurr[1]) * rF / dOut];
    for (let k = 0; k < (live ? 4 : 6); k++) {
      const t = k / (live ? 4 : 6), omt = 1 - t;
      corralFrame.push([omt * omt * cIn[0] + 2 * omt * t * pCurr[0] + t * t * cOut[0],
        omt * omt * cIn[1] + 2 * omt * t * pCurr[1] + t * t * cOut[1]]);
    }
    const eEnd = [pNext[0] - (pNext[0] - pCurr[0]) * rF / dOut, pNext[1] - (pNext[1] - pCurr[1]) * rF / dOut];
    for (let k = 0; k < (live ? 14 : 22); k++) {
      const t = k / (live ? 14 : 22);
      corralFrame.push([T.MathUtils.lerp(cOut[0], eEnd[0], t), T.MathUtils.lerp(cOut[1], eEnd[1], t)]);
    }
  }
  part(rawSurface(corralFrame.length, live ? 8 : 14, (u, v) => {
    const idx = Math.floor(u * corralFrame.length) % corralFrame.length;
    const nxt = (idx + 1) % corralFrame.length, prv = (idx - 1 + corralFrame.length) % corralFrame.length;
    const [px, py] = corralFrame[idx];
    const tx = corralFrame[nxt][0] - corralFrame[prv][0], ty = corralFrame[nxt][1] - corralFrame[prv][1];
    const len = Math.hypot(tx, ty) || 1, nx = -ty / len, ny = tx / len;
    const a = 2 * Math.PI * v, bev = n => Math.sign(n) * Math.abs(n) ** .42;
    const rx = px + nx * .0065 * bev(Math.cos(a)), ry = py + ny * .0065 * bev(Math.cos(a));
    return [rx, ry, noseDepth(rx, ry) + .004 + .0075 * bev(Math.sin(a))];
  }, true, true), alloy);
  for (const side of [-1, 1]) {
    for (const [xStart, xEnd] of [[.074, .312], [.396, .518]]) {
      line(Array.from({ length: 12 }, (_, i) => {
        const x = side * T.MathUtils.lerp(xStart, xEnd, i / 11);
        return [x, .610, noseDepth(x, .610) + .018];
      }), .0054, alloy);
    }
  }
  const bBaseZ = noseDepth(0, .610) + .017;
  part(new RoundedBoxGeometry(.138, .054, .008, 3, .012), inset, 0, .610, bBaseZ + .005);
  addMustangEmblem(0, .610, bBaseZ + .001, -1, 1.0, false);
  part(surface(56, 14, (u, v) => {
    const a = 2 * Math.PI * u, ca = Math.cos(a), sa = Math.sin(a), va = 2 * Math.PI * v;
    const rx = .074 * Math.sign(ca) * Math.abs(ca) ** .46, ry = .031 * Math.sign(sa) * Math.abs(sa) ** .46;
    const rad = .0048, nx = ca, ny = sa;
    return [rx + nx * rad * Math.cos(va), .610 + ry + ny * rad * Math.cos(va), bBaseZ + rad * Math.sin(va)];
  }, true, true), alloy);

  for (const side of [-1, 1]) {
    noseStrip(.265, .385, v => side * T.MathUtils.lerp(.40, .465, smooth(v, 0, 1)), v => side * outer(.265 + .120 * v), paint);
    noseStrip(.492, .728, v => side * T.MathUtils.lerp(.545, .490, smooth(v, 0, 1)), () => side * .625, paint);
    // Painted headlamp surround with true circular cutout for the 7-inch lamp nacelle.
    part(surface(96, 10, (u, v) => {
      const theta = 2 * Math.PI * u, ux = Math.cos(theta), uy = Math.sin(theta);
      let tMax = Math.min(
        uy > 1e-4 ? (.728 - .614) / uy : uy < -1e-4 ? (.492 - .614) / uy : 99,
        ux < -1e-4 ? (.625 - .732) / ux : 99
      );
      if (ux > 1e-4) {
        for (let k = 0; k < 2; k++) {
          const yHit = T.MathUtils.clamp(.614 + Math.min(tMax, (outer(.614) - .732) / ux) * uy, .492, .728);
          tMax = Math.min(tMax, (outer(yHit) - .732) / ux);
        }
      }
      const rad = T.MathUtils.lerp(.094, tMax, v);
      const px = side * (.732 + rad * ux), py = .614 + rad * uy;
      return [px, py, noseDepth(px, py)];
    }, true, false), paint);
    part(surface(64, 8, (u, v) => {
      const hx = u * hoodEdge;
      const yTop = hoodY(hx, -2.32) - browDrop;
      const y = T.MathUtils.lerp(.724, yTop, v);
      const x = side * T.MathUtils.lerp(u * outer(y), hx, v);
      return [x, y, noseDepth(x, y)];
    }), paint);
    // Deep 7-inch Mustang outer headlamp buckets & conformal GT driving lamps sealed edge-to-edge along curved noseDepth.
    const x = .732, r = .088;
    part(surface(64, 14, (u, v) => {
      const a = u * 2 * Math.PI, radius = T.MathUtils.lerp(.096, r * .94, v);
      const px = side * x + radius * Math.cos(a), py = .614 + radius * Math.sin(a);
      return [px, py, noseDepth(px, py) + .056 * v];
    }, true, false), inset);
    // Surface-conformed tubular chrome bezel ring + integrated upper eyebrow shroud matching fender curve 1:1.
    part(surface(72, 12, (u, v) => {
      const a = u * 2 * Math.PI, va = v * 2 * Math.PI;
      const rad = .0935 + .0058 * Math.cos(va);
      const px = side * x + rad * Math.cos(a), py = .614 + rad * Math.sin(a);
      return [px, py, noseDepth(px, py) + .0015 - .0055 * Math.sin(va)];
    }, true, true), alloy);
    part(surface(36, 8, (u, v) => {
      const a = T.MathUtils.lerp(.10 * Math.PI, .90 * Math.PI, u);
      const bx = side * x + .094 * Math.cos(a), by = .614 + .094 * Math.sin(a);
      return [bx, by, noseDepth(bx, by) + .001 - .015 * (Math.sin(Math.PI * u) ** 1.35) * v];
    }), alloy);
    conformalLamp(side * x, .614, r, .022);
    const drivingX = side * .355, fr = .042;
    part(surface(48, 10, (u, v) => {
      const a = u * 2 * Math.PI, radius = T.MathUtils.lerp(fr + .005, fr * .92, v);
      const px = drivingX + radius * Math.cos(a), py = .610 + radius * Math.sin(a);
      return [px, py, noseDepth(px, py) + .013 + .032 * v];
    }, true, false), inset);
    part(surface(48, 12, (u, v) => {
      const a = u * 2 * Math.PI, va = v * 2 * Math.PI;
      const rad = fr + .003 + .0048 * Math.cos(va);
      const px = drivingX + rad * Math.cos(a), py = .610 + rad * Math.sin(a);
      return [px, py, noseDepth(px, py) + .013 - .0048 * Math.sin(va)];
    }, true, true), alloy);
    conformalLamp(drivingX, .610, fr, .018);
  }

  function conformalLamp(cx, cy, r, depthOff) {
    // Faceted parabolic mirror dish conformed directly onto noseDepth surface with per-lamp local UV attribute.
    const dishUv = [];
    const dishGeo = surface(20, 72, (u, v) => {
      const a = 2 * Math.PI * v, radius = r * (.015 + .985 * u);
      const dx = radius * Math.cos(a), dy = radius * Math.sin(a);
      dishUv.push(.5 + .5 * (dx / r), .5 + .5 * (dy / r), u);
      const px = cx + dx, py = cy + dy;
      const prism = .0014 * Math.cos(20 * a) * Math.sin(Math.PI * u);
      return [px, py, noseDepth(px, py) + depthOff + r * .36 * (1 - u * u) + prism];
    }, false, true);
    dishGeo.setAttribute('color', new T.Float32BufferAttribute(dishUv, 3));
    part(dishGeo, headlampDishMat);
    // Inner chrome retainer ring hugging parabolic dish rim cleanly.
    part(surface(64, 8, (u, v) => {
      const a = u * 2 * Math.PI, va = v * 2 * Math.PI;
      const rad = r * .95 + .0032 * Math.cos(va);
      const px = cx + rad * Math.cos(a), py = cy + rad * Math.sin(a);
      return [px, py, noseDepth(px, py) + depthOff - .0032 * Math.sin(va)];
    }, true, true), alloy);
    // Centered tungsten quartz bulb & satin micro-diffuser shield nestled deeply inside the reflector.
    part(new T.SphereGeometry(r * .19, seg(22, 12), seg(14, 10)), bulb, cx, cy, noseDepth(cx, cy) + depthOff + r * .13);
    part(new T.SphereGeometry(r * .085, seg(16, 10), seg(12, 8)), graphite, cx, cy, noseDepth(cx, cy) + depthOff + r * .04);
    // Fluted crystal automotive outer glass dome sealed flush inside bezel lip.
    const lensUv = [];
    const lensGeo = surface(28, 84, (u, v) => {
      const a = 2 * Math.PI * v, dx = r * u * Math.cos(a), dy = r * u * Math.sin(a);
      lensUv.push(.5 + .5 * (dx / r), .5 + .5 * (dy / r), u);
      const px = cx + dx, py = cy + dy;
      const flute = .0014 * (1 - Math.cos(16 * Math.PI * dx / r)) * (1 - u * u);
      return [px, py, noseDepth(px, py) + depthOff - .002 - r * .14 * (1 - u * u) - flute];
    }, false, true);
    lensGeo.setAttribute('color', new T.Float32BufferAttribute(lensUv, 3));
    part(lensGeo, headlampGlassMat);
  }

  // Stamped C-channel wrap-around chrome front bumper with fender turnbacks, rubber overriders & carriage bolts.
  part(surface(180, 32, (u, v) => {
    const t = u * 2 - 1, d = Math.abs(t);
    const side = Math.sign(t), a = 2 * Math.PI * v;
    const bev = n => Math.sign(n) * Math.abs(n) ** .34;
    const turn = Math.min(1, Math.max(0, (d - .79) / .145)) * Math.PI / 2;
    const x = Math.min(d, .79) * .97 + .098 * Math.sin(turn);
    const cornerZ = noseDepth(side * .7663, .435) - .039;
    const z = d < .79 ? noseDepth(side * x, .435) - .039
      : cornerZ + .085 * (1 - Math.cos(turn)) + .12 * Math.max(0, (d - .935) / .065);
    const taper = 1 - .42 * smooth(d, .88, 1);
    const endCap = Math.sqrt(Math.max(0, 1 - smooth(d, .985, 1) ** 2));
    const reach = .024 * bev(Math.cos(a)) * taper * endCap;
    return [side * (x + reach * Math.sin(turn)),
      .436 + .010 * smooth(d, .62, 1) + .031 * bev(Math.sin(a)) * taper * endCap, z - reach * Math.cos(turn)];
  }, true), alloy);
  for (const side of [-1, 1]) {
    const ovZ = noseDepth(side * .34, .436) - .039;
    part(new RoundedBoxGeometry(.038, .084, .042, 5, .014), alloy, side * .34, .436, ovZ);
    part(new RoundedBoxGeometry(.024, .064, .018, 4, .006), rubber, side * .34, .436, ovZ - .016);
    part(new RoundedBoxGeometry(.028, .024, .065, 2, .003), graphite, side * .45, .436, ovZ + .048);
    part(new T.SphereGeometry(.0060, 12, 8), alloy, side * .62, .438, noseDepth(side * .62, .436) - .063);
    part(new T.SphereGeometry(.0060, 12, 8), alloy, side * .18, .436, noseDepth(side * .18, .436) - .063);
  }

  // Sculpted matte Boss/Mach 1 front chin spoiler with feathered corner taper & gunmetal tie-rods.
  const chinW = outer(.20) - .003;
  part(surface(112, 16, (u, v) => {
    const x = (2 * u - 1) * chinW, wrap = smooth(Math.abs(x), chinW * .70, chinW);
    const zBase = noseDepth(x, .20) + .004 + .072 * wrap * wrap;
    const drop = .072 * (1 - .45 * wrap);
    const y = T.MathUtils.lerp(.232 + .014 * wrap, .232 - drop, v);
    const z = T.MathUtils.lerp(zBase, zBase - .038 * (1 - .45 * wrap), v);
    return [x, y, z];
  }), graphite);
  part(surface(112, 6, (u, v) => {
    const x = (2 * u - 1) * chinW, wrap = smooth(Math.abs(x), chinW * .70, chinW);
    const zBase = noseDepth(x, .20) + .004 + .072 * wrap * wrap;
    const drop = .072 * (1 - .45 * wrap);
    return [x, .232 - drop, zBase - .038 * (1 - .45 * wrap) + v * .12];
  }), rubber);
  for (const sx of [-.22, 0, .22]) {
    part(new RoundedBoxGeometry(.012, .016, .080, 2, .003), rubber, sx, .165, noseDepth(sx, .20) - .002);
  }
  for (const side of [-1, 1]) {
    const rx = side * .43, zTip = noseDepth(rx, .16) - .030, zTop = noseDepth(rx, .24) + .002;
    line([[rx, .165, zTip], [rx, .238, zTop]], .0024, spokeMat);
    part(new T.SphereGeometry(.0045, 10, 8), spokeMat, rx, .165, zTip);
    part(new T.SphereGeometry(.0045, 10, 8), spokeMat, rx, .238, zTop);

    // Lower valance twin proud brake-cooling air ducts + recessed chrome-bezeled dual-chamber amber turn lamps.
    const dx = side * .525, dy = .326, dz = noseDepth(dx, dy);
    part(new RoundedBoxGeometry(.078, .044, .014, 3, .005), spokeMat, dx, dy, dz - .002);
    part(new RoundedBoxGeometry(.064, .030, .014, 2, .003), inset, dx, dy, dz - .004);
    for (const vOff of [-.006, .006]) part(new RoundedBoxGeometry(.060, .0035, .012, 2, .001), spokeMat, dx, dy + vOff, dz - .006);

    const lx = side * .660, ly = .326, lz = noseDepth(lx, ly);
    part(new RoundedBoxGeometry(.108, .038, .020, 4, .007), alloy, lx, ly, lz - .001);
    part(new RoundedBoxGeometry(.092, .024, .016, 3, .004), inset, lx, ly, lz - .003);
    part(new RoundedBoxGeometry(.088, .021, .004, 2, .002), lampSilver, lx, ly, lz - .004);
    part(new RoundedBoxGeometry(.088, .022, .009, 3, .004), amberLens, lx, ly, lz - .007);
    box(.0045, .024, .008, alloy, lx, ly, lz - .011);
  }

  // Sculpted concave Fastback tail panel, rounded rear quarter endcaps, deep individual tri-bar ruby pods & contoured valance.
  function tailDepth(x, y) {
    const band = smooth(y, .46, .57) * (1 - smooth(y, .74, .82));
    return 2.412 - .048 * Math.abs(x / .80) ** 3.2 - .070 * band
      - .096 * (1 - smooth(y, .19, .42)) + .032 * smooth(y, .80, .91);
  }
  function rearSkin(x, y) {
    const t = Math.min(1, Math.abs(x) / flankWidth(2.36, y));
    return 2.36 + (tailDepth(x, y) - 2.36) * Math.sqrt(Math.max(0, 1 - t ** 4.2));
  }
  endCap(2.36, tailDepth, t => {
    const x = Math.abs(t) * .76;
    const cornerSweep = .090 * smooth(Math.abs(t), .70, 1);
    return .195 + cornerSweep + .078 * Math.exp(-((x - .565) ** 2) / .012);
  });
  // Rear ducktail trailing lip & lower/upper tail apron Le Mans racing stripes (clearing center Mustang cap & license plate).
  for (const side of [-1, 1]) {
    for (const [xA, xB, mat, cols] of leMansBands) {
      const [xLo, xHi] = side > 0 ? [side * xA, side * xB] : [side * xB, side * xA];
      part(surface(cols, 12, (u, v) => {
        const x = T.MathUtils.lerp(xLo, xHi, u), angle = v * Math.PI / 2;
        const yTop = hoodY(x, 2.36);
        const y = yTop - .022 * (1 - Math.cos(angle)) + .0018 * Math.cos(angle);
        const z = 2.36 + (tailDepth(x, y) - 2.36) * Math.sin(angle) + .0020 * Math.sin(angle);
        return [x, y, z];
      }), mat);
      part(surface(cols, 6, (u, v) => {
        const x = T.MathUtils.lerp(xLo, xHi, u), yTop = hoodY(x, 2.36) - .022;
        const y = T.MathUtils.lerp(.726, yTop, v);
        return [x, y, rearSkin(x, y) + .0020];
      }), mat);
      part(surface(cols, 8, (u, v) => {
        const x = T.MathUtils.lerp(xLo, xHi, u), y = T.MathUtils.lerp(.204, .372, v);
        return [x, y, rearSkin(x, y) + .0020];
      }), mat);
    }
  }
  // Dark recessed body shadow cove molding framing both taillight housings subtly without harsh bright outlines.
  const coveLoop = [];
  for (let i = 0; i <= 72; i++) {
    const a = 2 * Math.PI * (i / 72);
    const ca = Math.cos(a), sa = Math.sin(a);
    const x = .742 * Math.sign(ca) * Math.abs(ca) ** .18;
    const y = .610 + .142 * Math.sign(sa) * Math.abs(sa) ** .22;
    coveLoop.push([x, y, rearSkin(x, y) + .002]);
  }
  line(coveLoop, .0020, graphite);
  const trunkSeam = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32, x = .62 * (2 * t - 1), z = 2.02 + .035 * (2 * t - 1) ** 2;
    trunkSeam.push([x, hoodY(x, z) + .0005, z]);
  }
  line(trunkSeam, .0020, gapMat);
  for (const side of [-1, 1]) {
    const edge = Array.from({ length: 24 }, (_, i) => {
      const t = i / 23, z = 2.055 + .305 * t, x = side * (.620 + .028 * t);
      return [x, hoodY(x, z) + .0005, z];
    });
    line(edge, .0020, gapMat);
    const drop = Array.from({ length: 12 }, (_, i) => {
      const y = T.MathUtils.lerp(hoodY(side * .648, 2.36), .78, i / 11);
      return [side * .648, y, rearSkin(side * .648, y) + .0005];
    });
    line(drop, .0018, gapMat);
  }
  for (const side of [-1, 1]) {
    const center = .455 * side, yCenter = .635;
    function lampPoint(u, v, width, height, offset) {
      const x = center + u * width;
      const y = yCenter + v * height + .012 * (Math.abs(x) - .45);
      return [x, y, rearSkin(x, y) + offset + .002];
    }
    function perimeter(angle) {
      const shape = n => Math.sign(n) * Math.abs(n) ** .24;
      return [shape(Math.cos(angle)), shape(Math.sin(angle))];
    }
    const rings = [[.275, .086, .000], [.273, .083, .008], [.265, .076, .013], [.256, .070, .006]];
    for (let i = 1; i < rings.length; i++) {
      part(surface(144, 4, (u, v) => {
        const [x, y] = perimeter(2 * Math.PI * u);
        const dims = rings[i].map((n, k) => T.MathUtils.lerp(rings[i - 1][k], n, v));
        return lampPoint(x, y, ...dims);
      }, true, false), i === 1 ? inset : graphite);
    }
    part(surface(36, 12, (u, v) => lampPoint(2 * u - 1, 2 * v - 1, .254, .068, .006)), inset);
    for (const pod of [-1, 0, 1]) {
      const uCenter = pod * .335, podW = .068;
      const xCenter = center + uCenter * .256;
      // Individual stepped chrome bezel around each of the 3 Mustang tri-bar pods.
      for (const [bw, bh, dz, mat] of [[podW * .56, .070, .015, alloy], [podW * .48, .062, .019, graphite]]) {
        part(surface(32, 4, (u, v) => {
          const a = 2 * Math.PI * u, px = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .28;
          const py = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .28;
          const xl = xCenter + px * bw, yl = yCenter + py * bh + .012 * (Math.abs(xl) - .45);
          return [xl, yl, rearSkin(xl, yl) + dz * v];
        }, true, false), mat);
      }
      const flux = [];
      const lens = surface(36, 32, (u, v) => {
        const lx = 2 * u - 1, ly = 2 * v - 1;
        const xLocal = xCenter + lx * podW * .44;
        const yLocal = yCenter + ly * .060 + .012 * (Math.abs(xLocal) - .45);
        const edge = (1 - smooth(Math.abs(lx), .74, 1)) * (1 - smooth(Math.abs(ly), .72, 1));
        const prism = .5 + .5 * Math.cos(2 * Math.PI * 10 * u);
        const flute = .5 + .5 * Math.cos(2 * Math.PI * 14 * v);
        const bulbGlow = Math.exp(-(lx * lx) / .09 - (ly * ly) / .13);
        const intensity = .04 + edge * (.16 + 1.15 * bulbGlow) * (.68 + .18 * prism + .14 * flute);
        flux.push(intensity, intensity * (.18 + .32 * bulbGlow), intensity * .08);
        return [xLocal, yLocal, rearSkin(xLocal, yLocal) + .016 + .005 * edge + (.0011 * prism + .0007 * flute) * edge];
      });
      lens.setAttribute('color', new T.Float32BufferAttribute(flux, 3));
      part(lens, ruby);
    }
  }

  const plaque = document.createElement('canvas');
  plaque.width = 640; plaque.height = 280;
  const ink = plaque.getContext('2d');
  ink.fillStyle = '#141719'; ink.fillRect(0, 0, 640, 280);
  ink.strokeStyle = '#ada48a'; ink.lineWidth = 6; ink.strokeRect(14, 14, 612, 252);
  ink.fillStyle = '#e0d4af'; ink.textAlign = 'center'; ink.textBaseline = 'middle';
  ink.font = 'bold 78px Georgia'; ink.fillText('FASTBACK', 320, 144);
  const printing = new T.CanvasTexture(plaque); printing.colorSpace = T.SRGBColorSpace;
  const plateGeometry = new T.PlaneGeometry(.276, .120, 24, 8).toNonIndexed();
  const plateZ = rearSkin(0, .50) + .010;
  plateGeometry.translate(0, .50, plateZ);
  const plate = new T.Mesh(plateGeometry, new T.MeshStandardMaterial({ map: printing, roughness: .48, metalness: .22 }));
  group.add(plate);
  part(new RoundedBoxGeometry(.296, .138, .016, 4, .007), inset, 0, .50, plateZ - .008);
  part(new RoundedBoxGeometry(.290, .132, .006, 4, .006), alloy, 0, .50, plateZ - .002);
  for (const dx of [-.08, .08]) {
    part(new RoundedBoxGeometry(.032, .012, .016, 2, .004), alloy, dx, .572, plateZ + .002);
  }
  for (const dx of [-.122, .122]) part(new T.SphereGeometry(.0035, 10, 8), alloy, dx, .544, plateZ + .003);
  const lockZ = rearSkin(0, .655);
  part(new T.CylinderGeometry(.048, .044, .015, 64), alloy, 0, .655, lockZ + .007, Math.PI / 2);
  part(new T.CylinderGeometry(.038, .038, .005, 64), graphite, 0, .655, lockZ + .015, Math.PI / 2);
  part(new T.TorusGeometry(.040, .0028, 10, 64), alloy, 0, .655, lockZ + .017);
  addMustangEmblem(0, .655, lockZ + .017, 1, .84, true);

  // Undercarriage dual mufflers & rear differential housing for authentic low-angle silhouettes.
  part(new T.SphereGeometry(.105, 20, 14), inset, 0, .25, 1.37);
  for (const side of [-1, 1]) {
    part(new RoundedBoxGeometry(.15, .09, .38, 3, .022), graphite, side * .52, .225, 1.88);
    line([[side * .48, .225, 2.06], [side * .565, .240, 2.22]], .025, spokeMat);
  }

  const bumperCurve = new T.CatmullRomCurve3([
    [-.860, .418, 2.16], [-.868, .418, 2.28], [-.845, .416, 2.365], [-.755, .410, 2.418],
    [-.48, .405, 2.438], [0, .404, 2.446], [.48, .405, 2.438], [.755, .410, 2.418],
    [.845, .416, 2.365], [.868, .418, 2.28], [.860, .418, 2.16],
  ].map(coords => new T.Vector3(...coords)));
  part(surface(180, 36, (u, v) => {
    const center = bumperCurve.getPointAt(u), tangent = bumperCurve.getTangentAt(u);
    const cap = Math.sqrt(smooth(Math.min(u, 1 - u), 0, .014)), angle = 2 * Math.PI * v;
    const bevel = n => Math.sign(n) * Math.abs(n) ** .34;
    const offset = .028 * cap * bevel(Math.sin(angle));
    return [center.x - offset * tangent.z, center.y + .035 * cap * bevel(Math.cos(angle)), center.z + offset * tangent.x];
  }, true, false), alloy);
  for (const side of [-1, 1]) {
    part(new RoundedBoxGeometry(.038, .080, .042, 4, .012), alloy, side * .38, .404, 2.435);
    part(new RoundedBoxGeometry(.024, .062, .016, 3, .005), rubber, side * .38, .404, 2.452);
    part(new RoundedBoxGeometry(.028, .024, .065, 2, .003), graphite, side * .45, .405, 2.39);
  }

  for (const side of [-1, 1]) {
    const reverseX = side * .40, reverseY = .320, reverseZ = rearSkin(reverseX, reverseY);
    part(new T.CylinderGeometry(.032, .030, .013, 48), inset, reverseX, reverseY, reverseZ + .004, Math.PI / 2);
    part(new T.TorusGeometry(.027, .0032, 8, 40), alloy, reverseX, reverseY, reverseZ + .011);
    part(surface(12, 48, (r, t) => {
      const a = 2 * Math.PI * t, x = .025 * r * Math.cos(a);
      return [x, .025 * r * Math.sin(a), -.003 * (1 - r * r)];
    }), lampSilver, reverseX, reverseY, reverseZ + .009);
    part(surface(16, 48, (r, t) => {
      const a = 2 * Math.PI * t, x = .026 * r * Math.cos(a);
      return [x, .026 * r * Math.sin(a), .005 * (1 - r * r) + .0007 * Math.cos(500 * x) * (1 - r)];
    }), smokedLens, reverseX, reverseY, reverseZ + .012);
  }

  function assembleParts() {
    for (const [material, geometries] of parts) {
      const mesh = new T.Mesh(mergeGeometries(geometries), material);
      mesh.castShadow = material === paint || material === stripeCrimson || (!live && material === rubber);
      mesh.receiveShadow = material === paint || material === stripeCrimson || material === alloy;
      group.add(mesh);
      geometries.forEach(g => g.dispose());
    }
    parts.clear();
  }
  assembleParts();
  group.children.forEach(mesh => formBody(mesh.geometry));

  // Unwarped stainless dual exhaust tips protruding cleanly under rear valance cutouts.
  for (const side of [-1, 1]) {
    const tip = new T.LatheGeometry([[.042, 0], [.046, .15], [.045, .158], [.041, .160], [.038, .155], [.0375, .135]]
      .map(([r, d]) => new T.Vector2(r, d)), live ? 16 : 64);
    part(tip, alloy, side * .565, .240, 2.20, Math.PI / 2);
    part(new T.CylinderGeometry(.0375, .0375, .14, live ? 16 : 48, 1, true), inset, side * .565, .240, 2.27, Math.PI / 2);
    part(new T.CylinderGeometry(.0375, .0375, .005, live ? 16 : 48), inset, side * .565, .240, 2.23, Math.PI / 2);
  }

  // True 1:1 18-inch forged Torq-Thrust D-spoke deep-dish wheels & 275/40 ZR18 tires (r_rim = 0.229 m, r_tire = 0.342 m).
  const castWheel = standard(0x747c88, .92, .20);
  const rimLip = new T.MeshStandardMaterial({ color: 0xecf1f7, metalness: .99, roughness: .035, envMapIntensity: 1.85, side: T.DoubleSide });
  const wheelBarrel = standard(0x303640, .82, .26);
  const rotorEdge = standard(0x585b62, .80, .38);
  // The swept surface of a brake disc features concentric wear tracks, CNC J-slots, and cross-drilled cooling vents.
  const wearCanvas = document.createElement('canvas');
  wearCanvas.width = 1024; wearCanvas.height = 512;
  const wearCtx = wearCanvas.getContext('2d');
  for (let row = 0; row < wearCanvas.height; row++) {
    const level = Math.round(182 + 12 * Math.sin(row * 1.72) + 6 * Math.cos(row * .33)
      + 4 * Math.sin(row * .06));
    wearCtx.fillStyle = 'rgb(' + [level, level, level - 2].join(',') + ')';
    wearCtx.fillRect(0, row, wearCanvas.width, 1);
  }
  // Crisp CNC J-slots and staggered cross-drilled cooling holes across machined cast-iron rotor faces.
  wearCtx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const start = (i + .20) * wearCanvas.width / 6;
    wearCtx.beginPath();
    wearCtx.moveTo(start, 54);
    wearCtx.quadraticCurveTo(start + 12, 200, start + 36, 351);
    wearCtx.strokeStyle = '#32353a'; wearCtx.lineWidth = 4.4; wearCtx.stroke();
    wearCtx.strokeStyle = '#181a1e'; wearCtx.lineWidth = 2.0; wearCtx.stroke();
    for (let h = 0; h < 3; h++) {
      const hx = (i + .55 + h * .11) * wearCanvas.width / 6;
      const hy = 95 + h * 112;
      wearCtx.fillStyle = '#141518';
      wearCtx.beginPath(); wearCtx.arc(hx, hy, 5.2, 0, Math.PI * 2); wearCtx.fill();
      wearCtx.strokeStyle = 'rgba(220,226,235,0.45)'; wearCtx.lineWidth = 1.4; wearCtx.stroke();
    }
  }
  const wearMap = new T.CanvasTexture(wearCanvas);
  wearMap.colorSpace = T.SRGBColorSpace;
  const rotorFace = new T.MeshStandardMaterial({
    map: wearMap, color: 0xf0f4fa, metalness: .90, roughness: .22,
    envMapIntensity: 1.55, vertexColors: true, side: T.DoubleSide,
  });
  rotorFace.userData.keepUv = true;
  const swW = 2048, swH = 256;
  const swAlbedo = document.createElement('canvas'); swAlbedo.width = swW; swAlbedo.height = swH;
  const swBump = document.createElement('canvas'); swBump.width = swW; swBump.height = swH;
  const swRough = document.createElement('canvas'); swRough.width = swW; swRough.height = swH;
  const ctxA = swAlbedo.getContext('2d'), ctxB = swBump.getContext('2d'), ctxR = swRough.getContext('2d');
  ctxA.fillStyle = '#151619'; ctxA.fillRect(0, 0, swW, swH);
  ctxB.fillStyle = '#787878'; ctxB.fillRect(0, 0, swW, swH);
  ctxR.fillStyle = '#cccdcf'; ctxR.fillRect(0, 0, swW, swH);
  for (let x = 0; x < swW; x += 4) {
    ctxB.fillStyle = (x / 4) % 2 === 0 ? '#989898' : '#5e5e5e';
    ctxB.fillRect(x, 54, 2, 152);
  }
  for (const [yRing, hRing, colB, colA] of [[224, 7, '#c2c2c2', '#26272b'], [208, 5, '#464646', '#101012'], [48, 5, '#b2b2b2', '#222327']]) {
    ctxB.fillStyle = colB; ctxB.fillRect(0, yRing, swW, hRing);
    ctxA.fillStyle = colA; ctxA.fillRect(0, yRing, swW, hRing);
  }
  for (let i = 0; i < 72; i++) {
    const bx = i * (swW / 72);
    ctxB.fillStyle = '#c4c4c4'; ctxB.fillRect(bx + 3, 0, 16, 46);
    ctxA.fillStyle = '#1e1f23'; ctxA.fillRect(bx + 3, 0, 16, 46);
    ctxR.fillStyle = '#9c9c9c'; ctxR.fillRect(bx + 3, 0, 16, 46);
  }
  for (const [ctx, color] of [[ctxB, '#d6d6d6'], [ctxA, '#35373d'], [ctxR, '#9a9a9a']]) {
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 53px Arial'; ctx.fillText('SPORT  RADIAL', 512, 128);
    ctx.font = 'bold 44px Arial'; ctx.fillText('275 / 40  ZR18', 1536, 128);
    ctx.font = 'bold 22px Arial'; ctx.fillText('OUTSIDE', 1024, 128); ctx.fillText('99Y  EXTRA  LOAD', 120, 128);
  }
  const makeSidewallTex = (canvas, srgb) => {
    const t = new T.CanvasTexture(canvas);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.wrapS = T.RepeatWrapping; t.anisotropy = 8; return t;
  };
  const sidewallMat = new T.MeshStandardMaterial({
    map: makeSidewallTex(swAlbedo, true),
    bumpMap: makeSidewallTex(swBump, false), bumpScale: .0028,
    roughnessMap: makeSidewallTex(swRough, false), roughness: .84, metalness: 0,
    side: T.DoubleSide,
  });
  // Bake continuous rain grooves and staggered shoulder slots at texture
  // resolution so their edges survive the lower live mesh resolution.
  const treadWidth = 2048, treadHeight = 256;
  const pattern = new Uint8Array(treadWidth * treadHeight * 4);
  for (let row = 0; row < treadHeight; row++) {
    const lateral = 2 * (row + .5) / treadHeight - 1;
    const band = Math.abs(lateral);
    const channel = 1 - smooth(Math.min(Math.abs(band - .27), Math.abs(band - .66)), .019, .052);
    for (let col = 0; col < treadWidth; col++) {
      const u = (col + .5) / treadWidth;
      const pitch = 52*u + .14*Math.sin(12*Math.PI*u) + (lateral < 0 ? .48 : 0);
      const arc = pitch + .9*band - .37*band*band;
      const notch = 1 - smooth(Math.abs(arc - Math.round(arc)), .037, .100);
      const sipePhase = arc + .42 + .035*Math.sin(24*lateral);
      const sipe = 1 - smooth(Math.abs(sipePhase - Math.round(sipePhase)), .012, .046);
      const cut = Math.max(channel, notch*smooth(band,.14,.54), .42*sipe*smooth(band,.36,.70));
      const grain = Math.sin(53.17*col + 43.61*row) * 43758.5453;
      const height = Math.round(199 - 154*cut + 12*(grain-Math.floor(grain)));
      pattern.set([height,height,height,255],4*(row*treadWidth+col));
    }
  }
  const treadRelief = new T.DataTexture(pattern,treadWidth,treadHeight);
  treadRelief.wrapS = T.RepeatWrapping;
  treadRelief.generateMipmaps = true;
  treadRelief.minFilter = T.LinearMipmapLinearFilter;
  treadRelief.magFilter = T.LinearFilter;
  treadRelief.anisotropy = 8;
  treadRelief.needsUpdate = true;
  const treadMat = new T.MeshStandardMaterial({
    color: 0x1c1d20, map: treadRelief, bumpMap: treadRelief, bumpScale: .0042,
    roughness: .88, metalness: 0, side: T.DoubleSide,
  });

  const sideProfile = [
    [.228, .122], [.234, .128], [.241, .135], [.249, .131], [.262, .133], [.278, .134],
    [.296, .131], [.310, .124], [.322, .114], [.330, .103], [.335, .090],
  ];
  function sampleSideProfile(v) {
    const f = v * (sideProfile.length - 1), i = Math.min(sideProfile.length - 2, Math.floor(f)), t = f - i;
    return [T.MathUtils.lerp(sideProfile[i][0], sideProfile[i + 1][0], t),
      T.MathUtils.lerp(sideProfile[i][1], sideProfile[i + 1][1], t)];
  }
  function squatTire(lx, ly, lz, hubY) {
    const worldY = hubY + ly;
    const contact = smooth(-ly, .22, .337);
    const compressedY = .002 + .5 * (worldY - .002 + Math.hypot(worldY - .002, .003));
    const bulge = Math.sign(lx) * .009 * contact * smooth(Math.abs(lx), .060, .130);
    return [lx + bulge, compressedY - hubY, lz];
  }

  const wheelSeg = live ? 52 : 112;
  const swU = live ? 72 : 160;
  const swV = live ? 8 : 24;
  const trU = live ? 96 : 288;
  const trV = live ? 16 : 48;
  for (const s of [-1, 1]) for (const z of wheels) {
    const y = .336, x = s * (z > 0 ? .800 : .784);
    const wScale = z > 0 ? 1.04 : .96;
    const innerPts = sideProfile.map(([r, d]) => new T.Vector2(r, s * d * wScale));
    const innerGeo = new T.LatheGeometry(innerPts, wheelSeg);
    innerGeo.rotateZ(Math.PI / 2);
    const ip = innerGeo.attributes.position;
    for (let i = 0; i < ip.count; i++) {
      const [sx, sy, sz] = squatTire(ip.getX(i), ip.getY(i), ip.getZ(i), y);
      ip.setXYZ(i, sx, sy, sz);
    }
    innerGeo.computeVertexNormals();
    part(innerGeo, rubber, x, y, z);

    const outerGeo = rawSurface(swU, swV, (u, v) => {
      const a = -s * 2 * Math.PI * u, [r, d] = sampleSideProfile(v);
      return squatTire(s * d * wScale, r * Math.cos(a), r * Math.sin(a), y);
    }, false, true);
    const swUv = [];
    for (let i = 0; i <= swU; i++) for (let j = 0; j <= swV; j++) swUv.push(i / swU + .25, j / swV);
    outerGeo.setAttribute('uv', new T.Float32BufferAttribute(swUv, 2));
    outerGeo.translate(x, y, z);
    const outerMesh = new T.Mesh(outerGeo, sidewallMat);
    outerMesh.castShadow = !live; group.add(outerMesh);

    const treadGeo = rawSurface(trU, trV, (u, v) => {
      const angle = 2 * Math.PI * u, band = Math.abs(2*v - 1);
      const lateral = (2*v - 1) * .090 * wScale;
      const groove = 1 - smooth(Math.min(Math.abs(band-.27),Math.abs(band-.66)), .019, .052);
      const radius = .342 - .007 * band**2 - .0035*groove;
      return squatTire(lateral, radius * Math.cos(angle), radius * Math.sin(angle), y);
    }, false, true, true);
    treadGeo.translate(x, y, z);
    const treadMesh = new T.Mesh(treadGeo, treadMat);
    treadMesh.castShadow = false; group.add(treadMesh);

    const disc = (r, depth, m, offset) => part(new T.CylinderGeometry(r, r, depth, live ? 20 : 64), m, x + s * offset, y, z, 0, 0, Math.PI / 2);
    // All axial dimensions are measured from the wheel centre toward its street side.
    // A hollow barrel leaves the rotor and caliper visible through the five windows.
    function turned(profile, material) {
      const geometry = new T.LatheGeometry(profile.map(([r, d]) => new T.Vector2(r, d * wScale)), wheelSeg);
      part(geometry, material, x, y, z, 0, 0, -s * Math.PI / 2);
    }
    turned([[.226,-.117],[.223,-.116],[.209,-.092],[.196,-.057],
      [.196,-.026],[.205,.005],[.207,.068],[.207,.082],[.209,.094]], wheelBarrel);
    turned([[.209,.094],[.2095,.102],[.212,.110],[.218,.119],[.224,.123],
      [.2265,.1265],[.230,.127],[.2325,.1245],[.232,.119]], rimLip);
    for (let bi = 0; bi < 20; bi++) {
      const ba = 2 * Math.PI * bi / 20;
      part(new T.CylinderGeometry(.0034, .0034, .005, 6), rimLip,
        x + s * .097 * wScale, y + .210 * Math.cos(ba), z + .210 * Math.sin(ba), 0, 0, Math.PI / 2);
    }

    const rotorR = z < 0 ? .170 : .156;
    disc(rotorR + .006, .003, wheelBarrel, .019);
    for (const depth of [.035, .053]) {
      const shading = [];
      const face = rawSurface(live ? 24 : 112, live ? 4 : 20, (u, v) => {
        const angle = u * 2 * Math.PI, radius = T.MathUtils.lerp(.088, rotorR, v);
        const shade = .48 + .22 * v - .11 * Math.cos(angle) + .045 * Math.sin(2 * angle);
        shading.push(shade, shade, shade);
        return [x + s * depth, y + radius * Math.cos(angle), z + radius * Math.sin(angle)];
      }, false, true, true);
      face.setAttribute('color', new T.Float32BufferAttribute(shading, 3));
      part(face, rotorFace);
      turned([[rotorR, (depth - .004) / wScale],[rotorR, depth / wScale]], rotorEdge);
    }
    for (let j = 0; j < (live ? 16 : 40); j++) {
      const a = 2 * Math.PI * j / (live ? 16 : 40);
      box(.015, .026, .003, rotorEdge, x + s * .044, y + (rotorR - .016) * Math.cos(a),
        z + (rotorR - .016) * Math.sin(a), a + .25);
    }
    turned([[.088,.053 / wScale],[.085,.055 / wScale],[.072,.072 / wScale],[.047,.073 / wScale]], graphite);
    for (let hi = 0; hi < 10; hi++) {
      const ha = 2 * Math.PI * hi / 10;
      part(new T.CylinderGeometry(.0038, .0038, .005, 8), rimLip,
        x + s * .061 * wScale, y + .081 * Math.cos(ha), z + .081 * Math.sin(ha), 0, 0, Math.PI / 2);
    }

    // Flush-straddling 6-piston fixed Brembo/Wilwood radial bridge caliper wrapping inner & outer rotor faces.
    const calAngle = z < 0 ? 1.28 : -1.24;
    const calR = rotorR - .012;
    const calY = y + calR * Math.cos(calAngle), calZ = z + calR * Math.sin(calAngle);
    const caliperPoint = (angle, radius, axial) => [
      x + s * axial, y + radius * Math.cos(angle), z + radius * Math.sin(angle)];
    const halfArc = z < 0 ? .42 : .36;
    part(surface(live ? 10 : 36, live ? 6 : 26, (u, v) => {
      const angle = calAngle + (2 * u - 1) * halfArc, a = 2 * Math.PI * v;
      const cap = Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - 6 * Math.min(u, 1 - u)) ** 2));
      const bridgeRib = .0030 * Math.cos(6 * Math.PI * u);
      const rad = calR + (.020 + .004 * cap) * Math.cos(a);
      const ax = .044 + (.026 + bridgeRib) * cap * Math.sin(a);
      return caliperPoint(angle, rad, ax);
    }, true), caliperMat);
    // Recessed inspection window, visible brake pad backing & radial mounting knuckle arm.
    part(surface(live ? 8 : 18, live ? 5 : 12, (u, v) => {
      const angle = calAngle + (2 * u - 1) * halfArc * .58;
      return caliperPoint(angle, calR + .022, .036 + .016 * v);
    }), inset);
    const [kx, ky, kz] = caliperPoint(calAngle, calR - .036, .028);
    part(new RoundedBoxGeometry(.024, .054, .032, live ? 1 : 3, .005), graphite, kx, ky, kz, calAngle);
    for (const offset of [-.24, 0, .24]) {
      const [px, py, pz] = caliperPoint(calAngle + offset, calR + .003, .068);
      part(new T.CylinderGeometry(.0042,.0042,.004,6), alloy, px, py, pz, 0, 0, Math.PI / 2);
    }

    // Broad muscular forged Torq-Thrust 5-spoke D-beams in satin machined titanium with dark center pockets.
    const phase = z < 0 ? .28 : -.19;
    for (let i = 0; i < 5; i++) {
      const axis = phase + i * 2 * Math.PI / 5;
      part(surface(live ? 18 : 48, live ? 10 : 28, (u, v) => {
        const r = .048 + .164 * u, a = 2 * Math.PI * v;
        const halfAngle = .285 * (1 - .38 * u) + .110 * (1 - smooth(u, 0, .28)) + .088 * (u ** 4);
        const theta = axis + halfAngle * Math.cos(a);
        const dish = .099 * (1 - smooth(u, .08, .55)) + .085 * smooth(u, .08, .55) + .022 * smooth(u, .72, 1);
        const frontBack = Math.sin(a);
        const spine = frontBack > 0 ? (.017 * (1 - .18 * u) * (frontBack ** .65)) : (.007 * frontBack);
        return [x + s * (dish + spine) * wScale, y + r * Math.cos(theta), z + r * Math.sin(theta)];
      }, true), castWheel);
    }
    turned([[.026,.116],[.039,.119],[.052,.115],[.064,.109],[.068,.099],[.064,.082],[.045,.077]], rimLip);
    disc(.032, .009, graphite, .120 * wScale);
    turned([[.0001,.132],[.020,.132],[.028,.129],[.031,.124],[.031,.120]], rimLip);
    disc(.015, .005, caliperMat, .132 * wScale);
    for (let i = 0; i < 5; i++) {
      const angle = phase + (i + .50) * 2 * Math.PI / 5;
      const py = y + .050 * Math.cos(angle), pz = z + .050 * Math.sin(angle);
      part(new T.CylinderGeometry(.011,.010,.004, live ? 10 : 24), graphite, x + s * .112 * wScale, py, pz, 0, 0, Math.PI / 2);
      part(new T.CylinderGeometry(.008,.009,.011,6), alloy, x + s * .118 * wScale, py, pz, 0, 0, Math.PI / 2);
      const cap = new T.SphereGeometry(1, live ? 8 : 16, live ? 6 : 10);
      cap.scale(.0038, .0078, .0078);
      part(cap, rimLip, x + s * (.118 * wScale + .005), py, pz);
    }
    const valveAngle = phase + .70;
    const vy = y + .207 * Math.cos(valveAngle), vz = z + .207 * Math.sin(valveAngle);
    part(new T.CylinderGeometry(.0035,.0045,.016, live ? 8 : 12), rubber, x + s * .106 * wScale, vy, vz, 0, 0, Math.PI / 2);
    part(new T.CylinderGeometry(.0038,.0038,.006, live ? 8 : 12), alloy, x + s * .116 * wScale, vy, vz, 0, 0, Math.PI / 2);
  }
  assembleParts();
  return group;
}
