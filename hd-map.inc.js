// Prepare a single high-resolution backing layer. Pan and pinch only move the
// existing board, including all markers. No canvas copies on animation frames.
;(() => {
  const board = document.getElementById('tourBoard');
  if (!board || board.querySelector('[data-uq-map-hd]')) return;
  const url = getComputedStyle(board).getPropertyValue('--world-art').trim()
    .match(/^url\(\s*["']?([^"']+?)["']?\s*\)$/i);
  if (!url || !/^(?:data:image\/|blob:|https:\/\/)/i.test(url[1])) return;
  const build = async () => {
    if (!board.isConnected) return;
    const mobile = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 4;
    const img = new Image();
    img.decoding = 'async';
    if (/^https:/i.test(url[1])) img.crossOrigin = 'anonymous';
    img.src = url[1];
    await img.decode();
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!board.isConnected || !w || !h || w*h>5200000) return;
    const scratch = document.createElement('canvas');
    const gl = scratch.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
    if (!gl) return;
    const release = () => {
      scratch.width = scratch.height = 1;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
    let direct = false;
    try {
      const maxSize = Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
      // 4.1 MP phone, 9.1 MP desktop. Cap peak working set even on large DPR displays.
      const factor = Math.min(maxSize / Math.max(w,h),Math.sqrt((mobile ? 4100000 : 9100000)/(w*h)),2.45);
      if (factor < 1.12) return;
      scratch.width = Math.floor(w * factor);
      scratch.height = Math.floor(h * factor);
      if (gl.drawingBufferWidth!==scratch.width || gl.drawingBufferHeight!==scratch.height) return;
      const program = gl.createProgram();
      const shader = (type,source) => {
        const s = gl.createShader(type);
        gl.shaderSource(s,source);
        gl.compileShader(s);
        gl.attachShader(program,s);
        gl.deleteShader(s);
      };
      shader(gl.VERTEX_SHADER,`
        attribute vec2 p;
        varying highp vec2 uv;
        void main(){
          gl_Position=vec4(p,0.,1.);
          uv=vec2(0.5)+p*vec2(0.5,-0.5);
        }`);
      shader(gl.FRAGMENT_SHADER,`
        precision highp float;
        varying highp vec2 uv;
        uniform sampler2D art;
        uniform vec2 size;
        float lum(vec3 v){return dot(v,vec3(.2126,.7152,.0722));}
        vec4 cubic(float f){
          float g=1.-f; float l=-.68*f*g*g, r=-.68*g*f*f;
          return vec4(l,g*g*(1.+2.*f)-r,
                       f*f*(1.+2.*g)-l,r);
        }
        vec3 combine(vec3 a,vec3 b,vec3 c,vec3 d,vec4 k){
          return a*k.x+b*k.y+c*k.z+d*k.w;
        }
        vec3 smoothed(vec3 a,vec3 b,vec3 c,vec3 d,float t){
          return .25*(mix(a,d,t)+mix(b,c,t)+b+c);
        }
        void main(){
          vec2 t=uv*size-.5, frac=fract(t), q=(floor(t)+.5)/size;
          vec2 u=vec2(1./size.x,0.), v=vec2(0.,1./size.y);
          vec3 a=texture2D(art,q-u-v).rgb, b=texture2D(art,q-v).rgb;
          vec3 c=texture2D(art,q+u-v).rgb, d=texture2D(art,q+2.*u-v).rgb;
          vec3 e=texture2D(art,q-u).rgb, f=texture2D(art,q).rgb;
          vec3 g=texture2D(art,q+u).rgb, h=texture2D(art,q+2.*u).rgb;
          vec3 i=texture2D(art,q-u+v).rgb, j=texture2D(art,q+v).rgb;
          vec3 k=texture2D(art,q+u+v).rgb, l=texture2D(art,q+2.*u+v).rgb;
          vec3 m=texture2D(art,q-u+2.*v).rgb, n=texture2D(art,q+2.*v).rgb;
          vec3 o=texture2D(art,q+u+2.*v).rgb, p=texture2D(art,q+2.*u+2.*v).rgb;
          vec4 x=cubic(frac.x),y=cubic(frac.y);
          vec3 detail=combine(combine(a,b,c,d,x),combine(e,f,g,h,x),
                              combine(i,j,k,l,x),combine(m,n,o,p,x),y);
          vec3 low=min(min(f,g),min(j,k)), high=max(max(f,g),max(j,k));
          vec3 blur=smoothed(smoothed(a,b,c,d,frac.x),smoothed(e,f,g,h,frac.x),
                              smoothed(i,j,k,l,frac.x),smoothed(m,n,o,p,frac.x),frac.y);
          float edge=length(vec2(lum(g+k-f-j),lum(j+k-f-g)))*.5;
          float range=lum(high-low);
          vec3 margin=(high-low)*.045+.002;
          vec3 base=clamp(detail,low-margin,high+margin);
          // Sharpen luminance most on painted detail, gently on strong silhouettes.
          float gain=(.68-.36*smoothstep(.17,.52,edge))*smoothstep(.009,.06,range);
          float sharpen=clamp(lum(base-blur)*gain,-.078,.078);
          gl_FragColor=vec4(clamp(base+sharpen,low-margin,high+margin),1.);
        }`);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const pos = gl.getAttribLocation(program,'p');
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      for (const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.uniform2f(gl.getUniformLocation(program,'size'),w,h);
      gl.viewport(0,0,scratch.width,scratch.height);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if (gl.isContextLost() || gl.getError()!==gl.NO_ERROR) return;
      let canvas = document.createElement('canvas');
      const target = window.createImageBitmap && canvas.getContext('bitmaprenderer');
      if (target) {
        const pixels = await createImageBitmap(scratch);
        if (!board.isConnected || gl.isContextLost()) { pixels.close(); return; }
        canvas.width = pixels.width;
        canvas.height = pixels.height;
        target.transferFromImageBitmap(pixels);
      } else {
        canvas = scratch;
        direct = true;
        canvas.addEventListener('webglcontextlost',()=>canvas.remove(),{once:true});
      }
      canvas.setAttribute('aria-hidden','true');
      canvas.dataset.uqMapHd = '1';
      canvas.style.cssText = 'display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-2147483647;';
      board.prepend(canvas);
    } finally {
      if (!direct) release();
    }
  };
  const run = () => build().catch(()=>{}); // The CSS map stays available on low-memory or GPU-limited devices.
  const schedule=()=>{if ('requestIdleCallback' in window) requestIdleCallback(run,{timeout:1400});else setTimeout(run,250);};
  if(document.getElementById('uqIntro')) document.addEventListener('uq-intro-done',schedule,{once:true});
  else schedule();
})();
