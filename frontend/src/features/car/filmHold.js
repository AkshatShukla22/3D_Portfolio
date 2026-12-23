import { filmFrames, matteFrames, poseFrameAtTime } from './studioStageConfig';

// On a held frame only two textures are sampled. The expensive scene and cloth
// simulation are baked. A feathered matte keeps the studio and typography still.
export function createFilmHold(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, depth: false, antialias: false });
  if (!gl) return createCanvasHold(canvas);
  const program = gl.createProgram();
  const shaders = [];
  for (const [type, source] of [
    [gl.VERTEX_SHADER, `attribute vec2 point; varying vec2 uv;
      void main(){gl_Position=vec4(point,0.,1.);uv=vec2(point.x,-point.y)*.5+.5;}`],
    [gl.FRAGMENT_SHADER, `precision highp float;
      varying vec2 uv;
      uniform sampler2D film, atlas;
      uniform vec2 crop, tile, grid;
      uniform float time, amount, flutter;
      vec2 maskAt(vec2 p){
        return texture2D(atlas,(tile+clamp(p,.007,.993))/grid).rg;
      }
      void main(){
        // Subpixel camera drift continues even after the cloth has cleared.
        vec2 view=(uv-.5)*(1.-.009*amount)+.5;
        view+=amount*vec2(.0028*sin(time*.52),.0019*cos(time*.43));
        vec2 p=(view-.5)*crop+.5;
        // Extend the warp just past the silhouette so the hem moves with its folds.
        float cloth=maskAt(p).g;
        cloth=max(cloth,.86*max(maskAt(p+vec2(.004,0.)).g,maskAt(p-vec2(.004,0.)).g));
        cloth=max(cloth,.86*max(maskAt(p+vec2(0.,.007)).g,maskAt(p-vec2(0.,.007)).g));
        float swell=sin(time*1.48-9.*p.x+3.5*p.y);
        float ripple=sin(time*2.05-17.*p.x-6.*p.y);
        float freedom=.38+.95*maskAt(p).r;
        vec2 offset=amount*flutter*cloth*freedom*vec2(.0028*swell+.0011*ripple,.0058*swell+.0022*ripple);
        vec3 color=texture2D(film,clamp(p-offset,0.,1.)).rgb;
        color*=1.+amount*flutter*cloth*(.016*ripple+.009*swell);
        gl_FragColor=vec4(color,1.);
      }`],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    shaders.push(shader);
  }
  gl.linkProgram(program);
  const buffer = gl.createBuffer();
  const textures = [];
  function dispose() {
    textures.forEach(texture => gl.deleteTexture(texture));
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    shaders.forEach(shader => gl.deleteShader(shader));
  }
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { dispose(); return null; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const point = gl.getAttribLocation(program,'point');
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
  const uniforms = Object.fromEntries(['film','atlas','grid','crop','tile','time','amount','flutter']
    .map(name => [name,gl.getUniformLocation(program,name)]));
  for (const [index,name] of ['film','atlas'].entries()) {
    const texture = gl.createTexture();
    textures.push(texture);
    gl.activeTexture(gl.TEXTURE0+index);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR);
    for (const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
    gl.uniform1i(uniforms[name],index);
  }
  const columns=16, rows=Math.ceil((matteFrames+1)/columns);
  gl.uniform2f(uniforms.grid,columns,rows);
  let source='', ready=false, failed=false, uploaded=-1, disposed=false;
  return {
    draw(video, now, amount, flutter) {
      if (video.readyState < 2 || video.seeking || gl.isContextLost()) return false;
      if (source !== video.currentSrc) {
        source=video.currentSrc; ready=false; failed=false; uploaded=-1;
        const url=source, image=new Image();
        image.onload=()=>{
          if (disposed || source!==url || gl.isContextLost()) return;
          gl.activeTexture(gl.TEXTURE1);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
          ready=true;
        };
        image.onerror=()=>{if(source===url) failed=true;};
        image.src=url.replace(/\.mp4(?:\?.*)?$/, '-matte.png?v=6');
      }
      if (failed) return null;
      if (!ready) return false;
      const frame=Math.round(poseFrameAtTime(video.currentTime));
      const tile=Math.min(matteFrames, Math.round(frame * matteFrames / filmFrames));
      if (frame!==uploaded) {
        gl.activeTexture(gl.TEXTURE0);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,video);
        uploaded=frame;
      }
      const width=canvas.clientWidth, height=canvas.clientHeight;
      if (!width || !height) return false;
      const scale=Math.min(1,1280/Math.max(width,height));
      const w=Math.round(width*scale), h=Math.round(height*scale);
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
      const ratio=(width/height)/(video.videoWidth/video.videoHeight);
      gl.uniform2f(uniforms.crop,Math.min(1,ratio),Math.min(1,1/ratio));
      gl.uniform2f(uniforms.tile,tile%columns,Math.floor(tile/columns));
      gl.uniform1f(uniforms.time,now*.001);
      gl.uniform1f(uniforms.amount,amount);
      gl.uniform1f(uniforms.flutter,flutter);
      gl.drawArrays(gl.TRIANGLES,0,3);
      return true;
    },
    dispose(){disposed=true;dispose();},
  };
}

// Software playback for browsers without WebGL. Cache the held frame and its
// matte, then move narrow bands of fabric at 20 Hz.
function createCanvasHold(canvas) {
  const output = canvas.getContext('2d');
  if (!output) return null;
  const layer = () => document.createElement('canvas');
  const cloth = layer(), matte = layer();
  const masks = matte.getContext('2d', {willReadFrequently:true});
  let url, atlas, failed=false, disposed=false, frame=-1, lastDraw=0;
  function extract(layerCanvas, channel, pixels, video) {
    const ctx=layerCanvas.getContext('2d');
    const alpha=ctx.createImageData(layerCanvas.width,layerCanvas.height);
    for(let i=0;i<alpha.data.length;i+=4) alpha.data[i+3]=pixels[i+channel];
    ctx.putImageData(alpha,0,0);
    ctx.globalCompositeOperation='source-in';
    ctx.drawImage(video,0,0,layerCanvas.width,layerCanvas.height);
    ctx.globalCompositeOperation='source-over';
  }
  return {
    draw(video,now,amount,flutter) {
      if(video.readyState<2 || video.seeking) return false;
      if(url!==video.currentSrc) {
        url=video.currentSrc; atlas=null; failed=false; frame=-1;
        const image=new Image(), requested=url;
        image.onload=()=>{if(!disposed && requested===url) atlas=image;};
        image.onerror=()=>{if(requested===url) failed=true;};
        image.src=url.replace(/\.mp4(?:\?.*)?$/, '-matte.png?v=6');
      }
      if(failed) return null;
      if(!atlas) return false;
      const current=Math.round(poseFrameAtTime(video.currentTime));
      const tile=Math.min(matteFrames,Math.round(current * matteFrames / filmFrames));
      const w=Math.min(800,video.videoWidth), h=Math.round(w*video.videoHeight/video.videoWidth);
      if(current!==frame) {
        for(const element of [canvas,cloth,matte]) { element.width=w; element.height=h; }
        const tw=atlas.width/16, th=atlas.height/Math.ceil((matteFrames+1)/16);
        masks.drawImage(atlas,(tile%16)*tw,Math.floor(tile/16)*th,tw,th,0,0,w,h);
        const pixels=masks.getImageData(0,0,w,h).data;
        extract(cloth,1,pixels,video);
        frame=current; lastDraw=0;
      }
      if(now-lastDraw<50) return true;
      lastDraw=now;
      const t=now*.001;
      const zoom=1+.009*amount;
      output.setTransform(zoom,0,0,zoom,w*amount*(-.0045+.0028*Math.sin(t*.52)),h*amount*(-.0045+.0019*Math.cos(t*.43)));
      output.drawImage(video,0,0,w,h);
      for(let x=0;x<w;x+=4) {
        const dy=flutter*amount*h*(.005*Math.sin(1.48*t-9*x/w)+.0018*Math.sin(2.05*t-17*x/w));
        output.drawImage(cloth,x,0,4,h,x,dy,4,h);
      }
      return true;
    },
    dispose(){disposed=true;atlas=null;},
  };
}


// Only animate a settled, visible unveil. Each decoded frame is uploaded once.
export function animateHeldFrame(canvas, video) {
  const events = new AbortController();
  const { signal } = events;
  let effect;
  let inView = false;
  let timer = 0;
  let started = 0;
  const canDraw = () => inView && !document.hidden && !video.error && !video.seeking
    && video.readyState >= 2 && video.dataset.motion === 'hold'
    && poseFrameAtTime(video.currentTime) <= filmFrames + .5;

  function paint() {
    if (!canDraw()) return;
    if (effect === undefined) effect = createFilmHold(canvas);
    if (!effect) return;
    const now = performance.now();
    const phase = poseFrameAtTime(video.currentTime) / filmFrames;
    const wind = .23 + .77 * Math.min(1, phase / .14);
    const amount = Math.min(1, (now - started) / 300);
    const ready = effect.draw(video, now, amount, wind);
    if (ready === null) return;
    if (ready && canvas.dataset.ready !== 'true') canvas.dataset.ready = 'true';
    timer = window.setTimeout(paint, 1000 / 30);
  }

  function settle() {
    clearTimeout(timer);
    canvas.dataset.ready = 'false';
    if (canDraw()) {
      started = performance.now();
      paint();
    }
  }

  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    settle();
  });
  observer.observe(canvas);
  for (const event of ['filmphase', 'loadeddata', 'emptied', 'error']) {
    video.addEventListener(event, settle, { signal });
  }
  document.addEventListener('visibilitychange', settle, { signal });
  return () => {
    clearTimeout(timer);
    events.abort();
    observer.disconnect();
    canvas.dataset.ready = 'false';
    effect?.dispose();
  };
}
