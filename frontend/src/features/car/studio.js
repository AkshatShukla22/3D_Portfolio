import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createFastback } from './fastback';
import { revealEnd } from './studioStageConfig';
import { createCover } from './cover';


// This scene runs in the asset renderer. Visitors decode its finished frames.
export async function createStudio(canvas, opts = {}) {
  const { live = false, preserveBuffer = false } = opts;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: !live || preserveBuffer,
  });
  const pixelRatio = live ? Math.min(window.devicePixelRatio || 1, 1.1) : 1;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = live ? 1.06 : 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = !live;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  let portrait = canvas.height > canvas.width;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x09090c);
  scene.fog = new THREE.FogExp2(0x0a0a0d, .034);
  if (!live && opts.rectLights) RectAreaLightUniformsLib.init();

  // Continuous large-radius cyclorama sweep (flat out to r=9.5m so portrait cameras never clip behind the backdrop).
  const sweep = [new THREE.Vector2(.001,0), new THREE.Vector2(9.5,0)];
  for (let i=1; i<=36; i++) {
    const angle = i * Math.PI / 72;
    sweep.push(new THREE.Vector2(9.5+6.0*Math.sin(angle),6.0*(1-Math.cos(angle))));
  }
  sweep.push(new THREE.Vector2(15.5,85));
  const cyc = new THREE.Mesh(
    new THREE.LatheGeometry(sweep, live ? 64 : 160),
    live
      ? new THREE.MeshLambertMaterial({ color: 0x16161c })
      : new THREE.MeshStandardMaterial({
          color: 0x0b0b0e, roughness: .84, metalness: 0, envMapIntensity: .12, side: THREE.DoubleSide,
        })
  );
  cyc.receiveShadow = !live;
  scene.add(cyc);
  if (live) {
    // Soft radial overhead key-light floor pool at 0ms GPU cost restores depth around the dark studio car
    const fCan = document.createElement('canvas'); fCan.width = fCan.height = 128;
    const fCtx = fCan.getContext('2d');
    const fGrad = fCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
    fGrad.addColorStop(0, 'rgba(34, 34, 42, 0.92)');
    fGrad.addColorStop(0.55, 'rgba(22, 22, 28, 0.45)');
    fGrad.addColorStop(1, 'rgba(9, 9, 12, 0)');
    fCtx.fillStyle = fGrad; fCtx.fillRect(0, 0, 128, 128);
    const floorPoolMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 13.5),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fCan), transparent: true, depthWrite: false })
    );
    floorPoolMesh.rotation.x = -Math.PI / 2;
    floorPoolMesh.position.set(0, 0.001, 0);
    scene.add(floorPoolMesh);
  }

  // Floating architectural linear LED studio luminaires with slim dark housings, volumetric halation halos & stealth suspension wires.
  const fixtures = new THREE.Group();
  scene.add(fixtures);
  const lightingRig = new THREE.Scene();
  lightingRig.background = new THREE.Color(.006,.007,.010);
  const housingMat = new THREE.MeshStandardMaterial({color:0x1b1d23,metalness:.78,roughness:.30});
  const endCapMat = new THREE.MeshStandardMaterial({color:0x111317,metalness:.62,roughness:.40});
  const cableMat = new THREE.MeshStandardMaterial({color:0x121318,metalness:.30,roughness:.75});
  const ferruleMat = new THREE.MeshStandardMaterial({color:0x787e8a,metalness:.88,roughness:.24});
  function emitter(start,end,width,radiance,color,visible) {
    const from = new THREE.Vector3(...start), to = new THREE.Vector3(...end);
    const diff = to.clone().sub(from), len = diff.length(), dir = diff.clone().normalize();
    const mid = from.clone().lerp(to,.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),dir);
    const iblBar = new THREE.Mesh(
      new THREE.BoxGeometry(width*1.15,.045,len),
      new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(radiance)})
    );
    iblBar.position.copy(mid); iblBar.quaternion.copy(quat);
    lightingRig.add(iblBar);
    if (visible) {
      const fixture = new THREE.Group();
      fixture.position.copy(mid); fixture.quaternion.copy(quat);
      const lensMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uBoost: { value: (portrait ? .46 : 1.0) * Math.min(2.65, 1.52 + radiance * .062) },
          uLen: { value: len },
        },
        vertexShader: `varying vec2 vUv; varying vec3 vNormal; varying vec3 vViewPos;
          void main(){
            vUv=uv;
            vec4 mv=modelViewMatrix*vec4(position,1.);
            vViewPos=-mv.xyz;
            vNormal=normalize(normalMatrix*normal);
            gl_Position=projectionMatrix*mv;
          }`,
        fragmentShader: `uniform vec3 uColor; uniform float uBoost; uniform float uLen;
          varying vec2 vUv; varying vec3 vNormal; varying vec3 vViewPos;
          void main(){
            float ndv=clamp(abs(dot(normalize(vNormal),normalize(vViewPos))),0.,1.);
            float edgeFalloff=smoothstep(0.02,0.52,ndv);
            float endFade=smoothstep(0.0,0.018,vUv.y)*smoothstep(1.0,0.982,vUv.y);
            float baffle=1.0-0.16*smoothstep(0.95,0.996,abs(cos(3.14159*uLen*1.8*vUv.y)));
            float hotCore=0.68+0.40*pow(ndv,1.5);
            float core=mix(0.64,1.0,edgeFalloff)*endFade*baffle*hotCore;
            gl_FragColor=vec4(uColor*uBoost*core,1.);
          }`,
      });
      const diffuserGeo = new THREE.CylinderGeometry(width*.52,width*.52,len-.018,24,1);
      diffuserGeo.rotateX(Math.PI/2);
      const diffuser = new THREE.Mesh(diffuserGeo, lensMat);
      diffuser.scale.set(1,.54,1);
      fixture.add(diffuser);
      // Soft 3D cylindrical volumetric bloom halation aura around luminaire so optical glow reads naturally from every camera angle.
      const haloMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uAlpha: { value: portrait ? 0.22 : 0.36 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        vertexShader: `varying vec2 vUv; varying vec3 vNormal; varying vec3 vViewPos;
          void main(){
            vUv=uv;
            vec4 mv=modelViewMatrix*vec4(position,1.);
            vViewPos=-mv.xyz;
            vNormal=normalize(normalMatrix*normal);
            gl_Position=projectionMatrix*mv;
          }`,
        fragmentShader: `uniform vec3 uColor; uniform float uAlpha;
          varying vec2 vUv; varying vec3 vNormal; varying vec3 vViewPos;
          void main(){
            float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewPos)));
            float radialGlow = pow(ndv, 2.75);
            float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
            gl_FragColor = vec4(uColor * radialGlow * endFade * uAlpha, 1.0);
          }`,
      });
      const haloGeo = new THREE.CylinderGeometry(width * 2.65, width * 2.65, len + .14, 24, 1, true);
      haloGeo.rotateX(Math.PI / 2);
      const haloTube = new THREE.Mesh(haloGeo, haloMat);
      haloTube.scale.set(1, 0.72, 1);
      fixture.add(haloTube);
      // Ultra-slim flush anodized aluminum top casing & compact end-caps (zero bulky industrial rail bars).
      const spine = new THREE.Mesh(new THREE.BoxGeometry(width+.018,.020,len+.012),housingMat);
      spine.position.y = .018; fixture.add(spine);
      for (const s of [-1,1]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(.0045,.018,len+.012),housingMat);
        wall.position.set(s*(width*.5+.007),.008,0); fixture.add(wall);
      }
      for (const ez of [-len*.5-.002,len*.5+.002]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(width+.020,.032,.012),endCapMat);
        cap.position.set(0,.012,ez); fixture.add(cap);
      }
      const jointCount = Math.floor(len/.75);
      for (let j = 1; j <= jointCount; j++) {
        const jz = -len*.5 + (j/(jointCount+1))*len;
        const collar = new THREE.Mesh(new THREE.BoxGeometry(width+.020,.024,.006),endCapMat);
        collar.position.set(0,.008,jz); fixture.add(collar);
      }
      fixtures.add(fixture);
      for (const t of [.16,.84]) {
        const p = from.clone().lerp(to,t);
        const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(.0045,.0060,.016,12),ferruleMat);
        ferrule.position.set(p.x,p.y+.032,p.z); fixtures.add(ferrule);
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(.0015,.0015,2.4,8),cableMat);
        wire.position.set(p.x,p.y+1.23,p.z); fixtures.add(wire);
      }
    }
  }
  // Sculptural floating linear lightbank array at clean studio height (no bulky horizontal grey truss beams cutting across lights).
  emitter([-2.95,2.08,2.15],[2.15,2.08,.10],.066,15,0xfff4e4,true);
  emitter([-.88,2.16,3.95],[.88,2.16,-1.80],.070,17,0xf1f6ff,true);
  emitter([-2.40,2.24,.48],[2.45,2.24,2.65],.058,13,0xffffff,true);
  emitter([-1.65,2.14,-2.85],[2.25,2.14,-2.25],.056,11,0xedf3ff,true);
  emitter([-2.05,2.20,-1.15],[2.05,2.20,-1.15],.048,10,0xf6f9ff,true);
  // Crisp off-camera studio strip accent lines (sharp reflections on fenders, chrome & beltline).
  emitter([-4.2,2.8,-3.8],[-4.2,2.8,3.4],.12,3.8,0xe6f0ff,false);
  emitter([4.0,2.4,-3.4],[4.0,2.4,3.8],.16,3.8,0xfff0e4,false);
  emitter([-3.8,.52,-2.8],[-3.8,.52,2.8],.14,2.8,0xdce8fa,false);
  emitter([3.8,.52,-2.8],[3.8,.52,2.8],.14,2.2,0xffecd8,false);
  emitter([-2.6,3.8,-2.0],[2.6,3.8,-2.0],.75,3.4,0xf6f8ff,false);
  // High-contrast studio dome: deep velvet negative space with exponential gradient softbox ribbons.
  const bounce=new THREE.Mesh(new THREE.SphereGeometry(16,128,64),new THREE.ShaderMaterial({
    side:THREE.BackSide,
    vertexShader:`varying vec3 direction;
      void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 direction;
      void main(){
        vec3 d=normalize(direction);
        // Photographic softbox horizon ribbons: hot feathered top/core falling sharply into dark velvet below.
        float sideBand=pow(abs(d.x),2.6)*exp(-pow(max(d.y-.16,0.)/.11,2.))*exp(-pow(min(d.y-.16,0.)/.055,2.));
        float sillRibbon=0.52*pow(abs(d.x),2.2)*exp(-pow((d.y+.035)/.045,2.));
        float overheadStrip=0.95*pow(max(d.y,0.),3.2)*exp(-pow((abs(d.x)-.24)/.20,2.));
        float frontStrip=0.85*pow(max(-d.z,0.),4.5)*exp(-pow((d.y-.16)/.12,2.));
        float rearStrip=1.05*pow(max(d.z,0.),4.5)*exp(-pow((d.y-.18)/.13,2.));
        float floorBounce=0.024*smoothstep(0.02,-0.55,d.y);
        vec3 col=vec3(.004,.005,.007)
          +vec3(.88,.94,1.0)*(1.35*sideBand+sillRibbon+overheadStrip)
          +vec3(.92,.95,1.0)*frontStrip
          +vec3(.96,.82,.74)*rearStrip
          +vec3(.032,.034,.042)*floorBounce;
        gl_FragColor=vec4(col,1.);
      }`,
  }));
  lightingRig.add(bounce);
  const generator = new THREE.PMREMGenerator(renderer);
  const reflections = generator.fromScene(lightingRig, .003, .1, 40, { size: live ? 256 : 512 });
  scene.environment = reflections.texture;
  generator.dispose();

  let headSpillL, headSpillR, tailSpill, cabinLight, cabinRearLight, cabinDashLight;
  let lampFaces, tailLampFaces, headGlowLMat, headGlowRMat, tailGlowMat, cabinPoint;
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 64;
  const gCtx = glowCanvas.getContext('2d');
  const gGrad = gCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gGrad.addColorStop(0, 'rgba(255,255,255,1)');
  gGrad.addColorStop(0.28, 'rgba(255,235,195,.36)');
  gGrad.addColorStop(0.62, 'rgba(255,195,120,.08)');
  gGrad.addColorStop(1, 'rgba(255,180,100,0)');
  gCtx.fillStyle = gGrad;
  gCtx.fillRect(0, 0, 64, 64);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  // Headlight glow renders natively inside conformal fluted lenses & parabolic dishes (zero detached billboard planes).
  tailLampFaces = new THREE.MeshBasicMaterial({
    map: glowTex, color: 0xff2218, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  for (const x of [-.455, .455]) {
    const light = new THREE.Mesh(new THREE.PlaneGeometry(.34, .13), tailLampFaces);
    light.position.set(x, .635, 2.404);
    scene.add(light);
  }
  if (!live && opts.rectLights) {
    function softbox(color,intensity,w,h,position,target) {
      const light = new THREE.RectAreaLight(color,intensity,w,h);
      light.position.set(...position);light.lookAt(...target);scene.add(light);
    }
    // Slim sculptural cross-key & rim light ribbons (positioned cleanly outside glass glare angles).
    softbox(0xf4f7ff,5.2,4.4,1.15,[3.4,5.0,-2.6],[0,.55,0]);
    softbox(0xe2ecff,1.9,.22,4.6,[-3.4,4.8,1.4],[0,.62,.2]);
    softbox(0xffeede,1.5,2.4,.28,[2.8,4.2,4.2],[0,.58,1.6]);
    softbox(0xd8e2f6,1.4,4.4,.32,[-3.6,.48,.0],[0,.35,0]);
    softbox(0xd6e1f5,1.25,4.2,.30,[3.8,.44,-.2],[0,.38,0]);
    // Low grazing front fill strip softly models grille honeycomb, radiator depth & chin spoiler geometry.
    softbox(0xdde6f6,.88,3.0,.36,[.45,.62,-5.6],[0,.42,-2.2]);
  } else {
    // 2 sculpted directional fills + PMREM studio IBL + key spot (half fragment ALU for locked 60+ FPS).
    const dirKey = new THREE.DirectionalLight(0xf4f7ff, live ? .68 : .74);
    dirKey.position.set(3.4, 5.0, -2.6);
    const dirFrontRim = new THREE.DirectionalLight(0xdde6f6, live ? .48 : .48);
    dirFrontRim.position.set(-.6, 1.2, -5.2);
    scene.add(dirKey, dirFrontRim);
    if (!live) {
      const dirRim = new THREE.DirectionalLight(0xd8e2f6, .46);
      dirRim.position.set(-3.4, 2.2, 1.0);
      const dirRear = new THREE.DirectionalLight(0xffeede, .32);
      dirRear.position.set(2.4, 3.6, 4.2);
      scene.add(dirRim, dirRear);
    }
  }
  const key = new THREE.SpotLight(0xfff4ea, live ? 74 : 68, 26, .62, .95);
  key.position.set(2.4,7.4,-4.2);key.target.position.set(0,.2,0);key.castShadow=true;
  const shadowSz = live ? 512 : 1024;
  key.shadow.mapSize.set(shadowSz,shadowSz);key.shadow.radius=live ? 2.0 : 3.5;key.shadow.bias=-.0002;key.shadow.normalBias=.014;
  scene.add(key,key.target);
  const fill = new THREE.HemisphereLight(0xd2dcff,0x141214, live ? .12 : .055);scene.add(fill);

  if (!live) {
    // Forward/rearward aimed floor-beam SpotLights (zero bleed onto chrome bumpers or interior ceiling).
    function floorPool(color,x,y,z,tx,ty,tz,angle,penumbra,dist,decay=2) {
      const s = new THREE.SpotLight(color,0,dist,angle,penumbra,decay);
      s.position.set(x,y,z);s.target.position.set(tx,ty,tz);
      scene.add(s,s.target);
      return s;
    }
    headSpillL = floorPool(0xffcf88,-.72,.34,-2.64,-.82,0,-4.2,.48,.85,3.4);
    headSpillR = floorPool(0xffcf88, .72,.34,-2.64, .82,0,-4.2,.48,.85,3.4);
    tailSpill  = floorPool(0xff2218,  0,.32, 2.55,   0,0, 4.1,.55,.90,3.2);
    // Soft linear-decay dome fill illuminates stitched dash, seats & bolsters clearly through clear glass.
    cabinLight = floorPool(0xfff1e4, 0, 1.24, .05, 0, .48, .25, .82, 1.0, 1.20, 1);
    cabinRearLight = floorPool(0xfff1e4, 0, 1.15, .74, 0, .50, .98, .68, 1.0, .95, 1);
    cabinDashLight = floorPool(0xfff4ea, 0, 1.10, .18, 0, .68, -.28, .88, 1.0, .95, 1);
  } else {
    // Single cabin PointLight + additive radial glow floor decals replace 6 per-fragment SpotLights in live mode.
    cabinPoint = new THREE.PointLight(0xfff2e4, 0, 2.4, 1);
    cabinPoint.position.set(0, 1.12, .22);
    scene.add(cabinPoint);
    const makeGlow = (color, w, l, x, z) => {
      const mat = new THREE.MeshBasicMaterial({
        map: glowTex, color, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, .006, z);
      scene.add(mesh);
      return mat;
    };
    headGlowLMat = makeGlow(0xffd796, 1.48, 3.05, -.74, -3.72);
    headGlowRMat = makeGlow(0xffd796, 1.48, 3.05,  .74, -3.72);
    tailGlowMat  = makeGlow(0xff2218, 2.25, 2.15,   0,  3.15);
  }

  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 128;
  const ctx = stamp.getContext('2d');
  const gradient = ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'rgba(0,0,0,.96)');
  gradient.addColorStop(.52,'rgba(0,0,0,.78)');
  gradient.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,128,128);
  const contact = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(stamp), transparent: true, depthWrite: false });
  function contactPatch(x,z,width,length,y=.003) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,length),contact);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x,y,z);
    scene.add(mesh);
  }
  contactPatch(0,0,2.9,5.8,.005);
  for (const [x,z] of [[-.784,-1.37],[.784,-1.37],[-.800,1.37],[.800,1.37]]) contactPatch(x,z,.40,.72,.0015);

  const car = createFastback({ live });
  const cover = await createCover({ clothMatte: opts.clothMatte });
  cover.mesh.castShadow = true;
  scene.add(car, cover.mesh);
  let lastShadowWithCover = true;
  let lastShadowPose = -1;
  if (live) renderer.shadowMap.needsUpdate = true;
  let aspect = canvas.width / Math.max(1, canvas.height);
  const verticalFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17.5)) * Math.max(1,1.62/aspect));
  const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(verticalFov),aspect,.08,100);
  if (live) {
    // Warm up every live shader program cleanly up front (KHR_parallel_shader_compile / async compile when available)
    cover.pose(0.2, 0, 0);
    cover.mesh.visible = true;
    camera.position.set(-4.30, 1.26, -5.75);
    camera.lookAt(0, 0.74, -0.1);
    if (typeof renderer.compileAsync === 'function') {
      await renderer.compileAsync(scene, camera);
    } else {
      renderer.compile(scene, camera);
    }
    renderer.render(scene, camera);
  }
  let composer = null;
  let bloom = null;
  if (!live) {
    composer = new EffectComposer(renderer,new THREE.WebGLRenderTarget(
      Math.max(1, Math.round(canvas.width * pixelRatio)),
      Math.max(1, Math.round(canvas.height * pixelRatio)),
      {type:THREE.HalfFloatType,samples:0}
    ));
    composer.addPass(new RenderPass(scene,camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(canvas.width,canvas.height),.24,.46,1.14);
    composer.addPass(bloom);
    composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main(){
          vec4 c = texture2D(tDiffuse, vUv);
          vec2 q = vUv - 0.5;
          float vig = 1.0 - dot(q, q) * 0.42;
          c.rgb *= clamp(vig, 0.55, 1.0);
          gl_FragColor = c;
        }`,
    }));
    composer.addPass(new OutputPass());
  }
  const curve = points => new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const dolly = curve([
    [-4.35, 1.14, -5.85], // 0.00: wide centered studio establishing shot under crossing ceiling strips
    [-3.55, 0.82, -4.85], // 0.12: sweeping in low as front silk lifts
    [-1.82, 0.59, -3.52], // 0.22: hero close-up on blazing front headlamps & lifted curtain
    [-2.25, 0.67, -1.82], // 0.34: dynamic low front-left flank sweep
    [-3.80, 0.74,  0.55], // 0.46: broadside sweep watching folds roll over fastback roof
    [-3.70, 0.76,  2.85], // 0.56: cutting around rear quarter
    [-2.05, 0.62,  4.35], // 0.64: approaching rear bumper
    [-0.76, 0.62,  3.78], // 0.72: iconic low rear taillight angle through billowing cloth
    [ 1.75, 0.84,  5.35], // 0.80: pulling wide clear of trailing cloth
    [ 4.05, 1.00,  4.05], // 0.88: sweeping past passenger rear quarter
    [ 5.10, 0.96,  0.65], // 0.94: sweeping along passenger side
    [ 4.72, 0.88, -4.06], // 1.00: seamless handoff to liveShots[0]
  ]);
  const subjects = curve([
    [0.00, 0.74, -0.10],
    [0.08, 0.74, -0.75],
    [-0.61, 0.65, -1.99],
    [-0.56, 0.72, -1.08],
    [0.06, 0.78,  0.35],
    [0.10, 0.74,  1.05],
    [0.06, 0.68,  1.50],
    [-0.44, 0.65,  2.10],
    [0.08, 0.68,  1.50],
    [0.14, 0.64,  0.85],
    [0.05, 0.62,  0.25],
    [0.00, 0.60,  0.00],
  ]);
  // Map reveal progress [0..1] to spline parameter so camera hits headlamps (0.20), side (0.45),
  // rear taillights (0.62..0.82), and sweeps cleanly around passenger side (0.85..1.00).
  const CAM_TIMING = [
    [0.00, 0.00],
    [0.22, 0.135],
    [0.44, 0.32],
    [0.60, 0.49],
    [0.74, 0.57],
    [0.85, 0.68],
    [1.00, 1.00],
  ];
  function revealCamera(p) {
    let u = p;
    for (let i = 1; i < CAM_TIMING.length; i++) {
      if (p <= CAM_TIMING[i][0] || i === CAM_TIMING.length - 1) {
        const [p0, u0] = CAM_TIMING[i - 1];
        const [p1, u1] = CAM_TIMING[i];
        const s = THREE.MathUtils.clamp((p - p0) / Math.max(1e-5, p1 - p0), 0, 1);
        const smoothS = s * s * (3 - 2 * s);
        u = THREE.MathUtils.lerp(u0, u1, THREE.MathUtils.lerp(s, smoothS, 0.45));
        break;
      }
    }
    const t = dolly.getUtoTmapping(u);
    const eye = dolly.getPoint(t), focus = subjects.getPoint(t);
    const dutch = 0.040 * Math.sin(2.1 * Math.PI * p) * Math.sin(Math.PI * p);
    return [p, Math.atan2(eye.x, -eye.z), Math.hypot(eye.x, eye.z), eye.y,
      focus.y, dutch, -.88 * THREE.MathUtils.smoothstep(p, .84, 1), 0, focus.z, focus.x];
  }
  const liveShots = [
    [revealEnd, .86, 6.22, .88, .60, 0, -.88, 0],
    [0.21,  0.61, 5.85, 0.70, 0.60,  0.012, -1.16,  0.00],
    [0.37,  1.42, 5.12, 0.68, 0.56, -0.010,  1.24,  0.00],
    [0.54,  2.57, 5.02, 2.68, 0.54,  0.014,  1.20, -0.06],
    [0.68,  3.05, 5.95, 0.53, 0.60,  0.000,  0.00,  0.34],
    [0.81,  3.87, 4.85, 0.72, 0.56, -0.012, -1.18,  0.00],
    [0.90,  4.88, 5.65, 0.96, 0.56,  0.010,  1.18,  0.00],
    [1.00,  5.70, 7.45, 1.10, 0.60,  0.000,  1.22,  0.02],
  ];
  const camRight = new THREE.Vector3();
  const camForward = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const lookTarget = new THREE.Vector3();

  if (opts.clothMatte) {
    for (const child of scene.children) child.visible = child === car || child === cover.mesh;
    scene.background = new THREE.Color(0);
    scene.fog = null;
    renderer.shadowMap.enabled = false;
    const occluder = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide });
    car.traverse(child => { if (child.isMesh) child.material = occluder; });
    cover.mesh.material = new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide, toneMapped: false,
    });
  }

  function renderFrame(progress, time = 0, idleFactor = 0, focusOffset = null) {
    const revealProgress = live ? Math.min(1, progress / revealEnd) : progress;
    const opening = !live || progress <= revealEnd;
    let shot;
    if (opening) {
      shot = revealCamera(revealProgress);
    } else {
      const end = Math.max(1, liveShots.findIndex(key => key[0] >= progress));
      const a = liveShots[end - 1], b = liveShots[end];
      const t = THREE.MathUtils.smoothstep(progress, a[0], b[0]);
      shot = a.map((v, i) => THREE.MathUtils.lerp(v, b[i], t));
    }
    const value = index => shot[index] ?? 0;

    const portraitDistance = 1.09;
    const craneYaw = idleFactor * (.016 * Math.sin(time * .36) + .006 * Math.sin(time * .74));
    const craneLift = idleFactor * (.018 * Math.sin(time * .44 + .9));
    const craneDist = idleFactor * (.065 * Math.cos(time * .31));
    const craneRoll = idleFactor * (.0026 * Math.sin(time * .33));

    const offYaw = focusOffset?.yaw || 0;
    const offLift = focusOffset?.lift || 0;
    const offDist = focusOffset?.dist || 0;

    const yaw = value(1) + craneYaw + offYaw;
    const distance = value(2) * (portrait ? portraitDistance : 1) + craneDist + offDist;
    camera.position.set(
      distance * Math.sin(yaw),
      value(3) + craneLift + offLift,
      -distance * Math.cos(yaw)
    );

    const baseLookZ = value(8) + (portrait ? -.20 * Math.cos(yaw) : 0);
    const baseLookY = value(4) + (portrait ? (opening ? -.32 : -.32 - .42 * THREE.MathUtils.smoothstep(progress, revealEnd, .21)) : value(7));
    lookTarget.set(value(9), baseLookY, baseLookZ);
    {
      camForward.copy(lookTarget).sub(camera.position).normalize();
      camRight.crossVectors(camForward, worldUp).normalize();
      const panScale = portrait ? 0.08 : 1.0;
      lookTarget.addScaledVector(camRight, value(6) * panScale);
    }
    fixtures.visible = !opts.clothMatte && camera.position.y < 1.98;
    camera.lookAt(lookTarget);
    camera.rotateZ(value(5) + craneRoll);

    if (!live) {
      const frontReveal = 0.22 + 0.78 * THREE.MathUtils.smoothstep(progress, .05, .24);
      const rearReveal = 0.14 + 0.86 * THREE.MathUtils.smoothstep(progress, .42, .64);
      const cabinReveal = THREE.MathUtils.smoothstep(progress, .18, .48);
      tailLampFaces.opacity = .20 * rearReveal;
      headSpillL.intensity = headSpillR.intensity = 2.05 * frontReveal;
      tailSpill.intensity = 2.35 * rearReveal;
      cabinLight.intensity = .88 * cabinReveal;
      cabinRearLight.intensity = .58 * cabinReveal;
      cabinDashLight.intensity = .64 * cabinReveal;
      cover.pose(progress, time, idleFactor);
    } else {
      const coverProgress = revealProgress;
      const frontReveal = 0.20 + 0.80 * THREE.MathUtils.smoothstep(revealProgress, .05, .24);
      const rearReveal = 0.14 + 0.86 * THREE.MathUtils.smoothstep(revealProgress, .42, .64);
      const cabinReveal = THREE.MathUtils.smoothstep(revealProgress, .22, .52);
      tailLampFaces.opacity = .18 * rearReveal;
      headGlowLMat.opacity = headGlowRMat.opacity = .20 * frontReveal;
      tailGlowMat.opacity = .32 * rearReveal;
      cabinPoint.intensity = .82 * cabinReveal;
      cover.pose(coverProgress, time, idleFactor);
      if (renderer.shadowMap.enabled) {
        if (cover.mesh.visible && coverProgress !== lastShadowPose) {
          renderer.shadowMap.needsUpdate = true;
          lastShadowPose = coverProgress;
          lastShadowWithCover = true;
        } else if (!cover.mesh.visible && lastShadowWithCover) {
          renderer.shadowMap.needsUpdate = true;
          lastShadowWithCover = false;
        }
      }
    }
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }
  renderFrame.getStats = () => ({
    ...renderer.info.render,
    pixelRatio: renderer.getPixelRatio(),
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
  });
  let lastW = Math.max(1, Math.round(canvas.width));
  let lastH = Math.max(1, Math.round(canvas.height));
  let lastDpr = pixelRatio;
  renderFrame.resize = (width, height) => {
    const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
    const dpr = live ? Math.min(window.devicePixelRatio || 1, 1.1) : 1;
    if (w === lastW && h === lastH && dpr === lastDpr) return;
    lastW = w; lastH = h; lastDpr = dpr;
    portrait = h > w;
    aspect = w / h;
    const vFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17.5)) * Math.max(1, 1.62 / aspect));
    camera.aspect = aspect;
    camera.fov = THREE.MathUtils.radToDeg(vFov);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      bloom.resolution.set(w, h);
    }
  };
  renderFrame.dispose = () => {
    scene.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => {
          for (const key of Object.keys(m)) if (m[key] && m[key].isTexture) m[key].dispose();
          m.dispose();
        });
      }
    });
    reflections.dispose();
    composer?.dispose();
    renderer.dispose();
  };
  return renderFrame;
}
