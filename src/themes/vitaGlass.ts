import { useEffect, useRef } from "react";
import { frameLoop, useThemeActive } from "../performance";

// One shared depth buffer and one indexed oblate ellipsoid. Each tile gets its
// own viewport and texture, then the DOM handles selection, travel and input.
const vertex = `#version 300 es
layout(location=0) in vec3 sphere;
uniform vec2 tilt;
uniform vec2 slot;
out vec3 normal;
out vec3 world;
out float face;
out vec2 uv;
const float thickness = .32;
const float radius = 68.;
const float eye = 1700.;
void main() {
  vec2 c = cos(tilt), s = sin(tilt);
  mat3 yaw = mat3(c.x,0.,-s.x, 0.,1.,0., s.x,0.,c.x);
  mat3 pitch = mat3(1.,0.,0., 0.,c.y,-s.y, 0.,s.y,c.y);
  mat3 rotation = pitch * yaw;
  face = smoothstep(-.85,-.18,sphere.z);
  vec3 local = sphere * vec3(1.,1.,thickness);
  normal = rotation * normalize(sphere / vec3(1.,1.,thickness));
  world = vec3(slot,0.) + radius * (rotation * local);
  float w = 1. - world.z/eye;
  gl_Position = vec4((world.xy-slot*w)/radius, -world.z/radius, w);
  uv = vec2(.5) + sphere.xy * vec2(.5,-.5);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 normal;
in vec3 world;
in float face;
in vec2 uv;
uniform sampler2D artwork;
uniform sampler2D sky;
uniform bool clearGlass;
out vec4 result;
void main() {
  vec3 n = normalize(normal);
  vec3 view = normalize(vec3(0.,0.,1700.) - world);
  vec3 light = normalize(vec3(-50.,385.,850.) - world);
  float facing = clamp(dot(view,n),0.,1.);
  float diffuse = pow(max(.0, .5 + .5*dot(light,n)),2.);
  float shine = pow(max(dot(normalize(light+view),n),0.),145.);
  vec3 ray = reflect(-view,n);
  vec2 env = .5 + vec2(ray.x,-ray.y) * (acos(clamp(ray.z,-1.,1.)) / (6.283185 * max(.001,length(ray.xy))));
  vec3 reflection = texture(sky,env).rgb;
  float rim = .55 * (1. - smoothstep(.47,1.,facing));
  // Keep fine artwork legible when a specular highlight crosses the centre.
  shine *= mix(.20,.42,smoothstep(.1,.42,length(uv-.5)));
  vec3 gloss = reflection * rim + vec3(shine);
  // The picture curves with the face. Refraction compresses it near the lip.
  vec3 printColor = texture(artwork,uv - .03*vec2(n.x,-n.y)).rgb;
  vec3 base = printColor * (.045 + .94*diffuse);
  base = mix(vec3(.53) + .18*printColor,base,face);
  result = clearGlass ? vec4(gloss,clamp(rim + shine,0.,1.)) : vec4(base + gloss,1.);
}`;

function makeRenderer(gl: WebGL2RenderingContext) {
  const program=gl.createProgram()!;
  for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const) {
    const shader=gl.createShader(type)!;
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    const error=gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(error || "Vita glass shader unavailable");
  }
  gl.useProgram(program);
  const positions:number[]=[], triangles:number[]=[];
  const sides=56, rings=24;
  for(let j=0;j<=rings;j++){
    const latitude=Math.PI*j/rings;
    for(let i=0;i<sides;i++){
      const angle=2*Math.PI*i/sides;
      positions.push(Math.sin(latitude)*Math.cos(angle),Math.sin(latitude)*Math.sin(angle),Math.cos(latitude));
      if(j===rings)continue;
      const a=j*sides+i,b=j*sides+(i+1)%sides;
      triangles.push(a,a+sides,b,b,a+sides,b+sides);
    }
  }
  const vertices=gl.createBuffer(),indices=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(positions),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles),gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  const slot=gl.getUniformLocation(program,"slot"),tilt=gl.getUniformLocation(program,"tilt");
  const clearGlass=gl.getUniformLocation(program,"clearGlass");
  gl.uniform1i(gl.getUniformLocation(program,"sky"),1);
  function texture(unit:number){
    const t=gl.createTexture()!;
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return t;
  }
  const sky=texture(gl.TEXTURE1);
  return {
    upload(canvas:HTMLCanvasElement){
      const t=texture(gl.TEXTURE0);
      try {
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
        return t;
      } catch(error){gl.deleteTexture(t);throw error;}
    },
    reflect(canvas:HTMLCanvasElement){
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
    },
    begin(){
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
    },
    draw(t:WebGLTexture,x:number,y:number,folder:boolean,yaw:number,pitch:number){
      gl.uniform2f(tilt,yaw,-pitch);
      gl.bindTexture(gl.TEXTURE_2D,t);
      gl.uniform2f(slot,x,-y);
      gl.uniform1i(clearGlass,folder?1:0);
      gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0);
    },
    dispose(){
      gl.deleteTexture(sky);
      gl.deleteBuffer(vertices);
      gl.deleteBuffer(indices);
      gl.deleteProgram(program);
    }
  };
}

const size=192,columns=4;
type Tile={
  canvas:HTMLCanvasElement;
  ctx:CanvasRenderingContext2D;
  texture?:WebGLTexture;
  cancel?:()=>void;
  x:number; y:number; folder:boolean;
  launch?: Animation;
};

// Match the CSS flight timing while letting the mesh turn edge-on in depth.
function launchAngle(animation:Animation) {
  const t=animation.effect?.getComputedTiming().progress ?? 0;
  const keys=(animation as CSSAnimation).animationName==="vitaFlight"
    ? [[.04,0],[.23,208],[.48,443],[.74,380],[1,360]]
    : [[0,0],[.32,78],[.62,360],[1,360]];
  for(let i=1;i<keys.length;i++){
    const [a,start]=keys[i-1], [b,end]=keys[i];
    if(t<=b)return (start+(end-start)*Math.max(0,(t-a)/(b-a)))*Math.PI/180;
  }
  return 0;
}

function createBoard(root:HTMLElement, enabled:()=>boolean, moving:()=>boolean) {
  const doc=root.ownerDocument;
  const atlas=doc.createElement("canvas");
  atlas.width=columns*size;
  atlas.height=3*size;
  const context=atlas.getContext("webgl2",{alpha:true,antialias:true,depth:true});
  if(!context)return;
  const gl=context;
  const renderer=makeRenderer(gl);
  const info=gl.getExtension("WEBGL_debug_renderer_info");
  const software=info && /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
  const tiles=new Map<HTMLCanvasElement,Tile>();
  const surface=(n:number)=>{
    const canvas=doc.createElement("canvas");
    canvas.width=canvas.height=n;
    return canvas.getContext("2d")!;
  };
  const env=surface(96),paint=surface(256);
  let lastReflection=-Infinity;
  let blocked:Element|null=null;
  function updateReflection(){
    const bg=root.querySelector<HTMLVideoElement|HTMLCanvasElement|HTMLImageElement>(".dht-vita-bg :is(video,canvas,img)");
    const gradient=env.createLinearGradient(0,0,0,96);
    gradient.addColorStop(0,"#031d42");
    gradient.addColorStop(.5,"#1477bd");
    gradient.addColorStop(.8,"#49c9ef");
    gradient.addColorStop(1,"#2696d6");
    function fill(){env.fillStyle=gradient;env.fillRect(0,0,96,96);}
    fill();
    if(bg && bg!==blocked){
      try {
        env.drawImage(bg,0,0,96,96);
        renderer.reflect(env.canvas);
        return;
      } catch {
        // A cross-origin wallpaper may be displayable but not sampleable.
        env.canvas.width=96;
        fill();
        blocked=bg;
      }
    }
    renderer.reflect(env.canvas);
  }
  let clock:Animation|undefined, amplitude=0, launching=false;
  // Keep the last GPU frame when no tilt input or wallpaper has changed.
  let lastYaw=NaN, lastPitch=NaN, dirty=true;
  const loop=frameLoop(atlas,(now,animate)=>{
    if(!tiles.size || gl.isContextLost())return;
    const reflect=now-lastReflection>100 || !animate;
    const phase=animate ? clock?.effect?.getComputedTiming().progress : null;
    const angle=(phase??0)*2*Math.PI;
    const swing=phase==null?0:amplitude;
    const tilt=(axis:string)=>animate ? Number(root.style.getPropertyValue("--dht-tilt-"+axis))*.12 : 0;
    const yaw=Math.cos(angle)*swing+tilt("x"), pitch=Math.sin(angle)*swing+tilt("y");
    if(!dirty && yaw===lastYaw && pitch===lastPitch && !launching &&
       (!reflect || !root.querySelector(".dht-vita-bg :is(canvas,video,img)")))return;
    dirty=false;
    lastYaw=yaw;lastPitch=pitch;
    if(reflect){updateReflection();lastReflection=now;}
    renderer.begin();
    let i=0;
    for(const tile of tiles.values()){
      if(!tile.texture)continue;
      gl.viewport(i%columns*size,atlas.height-(Math.floor(i/columns)+1)*size,size,size);
      renderer.draw(tile.texture,tile.x,tile.y,tile.folder,tile.launch?launchAngle(tile.launch):yaw,tile.launch?0:pitch);
      i++;
    }
    i=0;
    for(const {texture,ctx,canvas} of tiles.values()){
      if(!texture)continue;
      ctx.globalCompositeOperation="copy";
      ctx.drawImage(atlas,i%columns*size,Math.floor(i/columns)*size,size,size,0,0,size,size);
      if(!canvas.hasAttribute("data-drawn"))canvas.setAttribute("data-drawn","");
      i++;
    }
  },moving,enabled,software ? 24 : 60);

  function clear(tile:Tile){
    tile.cancel?.();
    tile.cancel=undefined;
    if(tile.texture)gl.deleteTexture(tile.texture);
    tile.texture=undefined;
    tile.canvas.removeAttribute("data-drawn");
  }
  function refresh(tile:Tile){
    clear(tile);
    const icon=tile.canvas.parentElement!;
    // Preserve the live progress bar, and let CSS render any unsupported layers.
    if(icon.querySelector(".dht-dl-bar"))return;
    const art=icon.querySelector<HTMLElement>(".dht-bubble-spin > :last-child, .vita-launch-art");
    const images=art?.querySelectorAll("img");
    const glyph=art?.querySelector("svg");
    const folder=tile.folder;
    const initials=art?.querySelector<HTMLElement>("[data-game-art-fallback]");
    if(!folder && !images?.length && !glyph && !initials)return;
    if(!folder && images && Array.from(images).some(img=>!img.complete || !img.naturalWidth))return;
    const sources=Array.from(images??[]);
    const load=(url:string,index:number)=>{
      const img=doc.createElement("img");
      img.crossOrigin="anonymous";
      img.onload=()=>{sources[index]=img;upload();};
      img.src=url;
      tile.cancel=()=>{img.onload=null;};
    };
    const upload=()=>{
      if(gl.isContextLost())return;
      const bg=art?.closest<HTMLElement>(".dht-bubble-art")?.parentElement?.style;
      paint.fillStyle=bg?.backgroundColor || (bg?.backgroundImage ? "#eef3f8" : "#152c43");
      paint.fillRect(0,0,256,256);
      if(initials && !sources.length){
        paint.fillStyle="#fff";
        paint.font="bold 52px sans-serif";
        paint.textAlign="center";
        paint.textBaseline="middle";
        paint.fillText(initials.textContent || "?",128,128);
      }
      try {
        for(const [i,img] of sources.entries()){
          const style=images?.[i]?.style;
          const contain=style?.objectFit==="contain" || glyph;
          const ratio=img.naturalWidth/img.naturalHeight;
          const box=glyph || images?.[i]?.hasAttribute("data-dht-icon") ? 132 : style?.width==="86%" ? 220 : 256;
          const w=(contain ? Math.min(1,ratio) : Math.max(1,ratio))*box,h=w/ratio;
          const y=style?.objectPosition.includes("36%") ? .36 : .5;
          paint.filter=style?.filter || "none";
          paint.drawImage(img,(256-w)/2,(256-h)*y,w,h);
        }
        paint.filter="none";
        tile.texture=renderer.upload(paint.canvas);
        dirty=true;
        loop.invalidate();
      } catch {
        // Steam's image element may have been loaded without CORS. Retry once
        // with anonymous access, keeping the real DOM picture until it succeeds.
        paint.canvas.width=256;
        const i=sources.findIndex((img,index)=>img===images?.[index] && /^https?:/.test(img.src));
        if(i>=0)load(sources[i].src,i);
      }
    };
    if(glyph && !sources.length){
      const svg=glyph.cloneNode(true) as SVGSVGElement;
      svg.setAttribute("xmlns","http://www.w3.org/2000/svg");
      load("data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg.outerHTML),0);
    } else upload();
  }

  // Only observe image replacement and the currently mounted page. No artwork
  // decoding, DOM snapshots or React updates are needed in the animation loop.
  function sync(changes:MutationRecord[]=[]){
    if(gl.isContextLost())return;
    const visible=root.querySelectorAll<HTMLCanvasElement>(".dht-vita-mesh");
    dirty=true;
    launching=false;
    const changedIcons=new Set<Element>();
    for(const change of changes){
      const icon=(change.target as Element).closest?.(".dht-bubble-icon");
      if(icon)changedIcons.add(icon);
    }
    for(const [canvas,tile] of tiles){
      if(!root.contains(canvas)){clear(tile);tiles.delete(canvas);}
    }
    for(const canvas of visible){
      const icon=canvas.parentElement!,slot=icon.parentElement!;
      let tile=tiles.get(canvas);
      if(!tile){
        canvas.width=canvas.height=size;
        const ctx=canvas.getContext("2d");
        if(!ctx)continue;
        tile={canvas,ctx,x:0,y:0,folder:!!icon.querySelector(".dht-vita-folder-icon")};
        tiles.set(canvas,tile);
        changedIcons.add(icon);
      }
      if(icon.classList.contains("vita-launch-face"))tile.launch=slot.getAnimations().find(a=>["vitaFlight","dhtBubbleOpen"].includes((a as CSSAnimation).animationName));
      if(tile.launch)launching=true;
      tile.x=Number(slot.style.getPropertyValue("--orb-x"));
      tile.y=Number(slot.style.getPropertyValue("--orb-y"));
      if(changedIcons.has(icon))refresh(tile);
    }
    const orbit=root.querySelector<HTMLElement>(".dht-vita-orbit");
    clock=orbit?.getAnimations().find(a=>(a as CSSAnimation).animationName==="dhtVitaOrbit");
    amplitude=orbit?.dataset.sway==="lively" ? .19 : .15;
    loop.invalidate();
  }
  const loaded=(e:Event)=>{
    const target=e.target as Element;
    const canvas=target.closest?.(".dht-bubble-icon")?.querySelector<HTMLCanvasElement>(".dht-vita-mesh");
    if(canvas && tiles.has(canvas))refresh(tiles.get(canvas)!);
    if(target.closest?.(".dht-vita-bg")){blocked=null;lastReflection=-Infinity;loop.invalidate();}
  };
  const observer=new MutationObserver(sync);
  observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:["src","data-sway","data-selected"]});
  const lost=()=>{for(const tile of tiles.values())clear(tile); loop.dispose();};
  atlas.addEventListener("webglcontextlost",lost);
  root.addEventListener("load",loaded,true);
  root.addEventListener("loadeddata",loaded,true);
  root.addEventListener("animationstart",syncClock);
  function syncClock(event:AnimationEvent){
    if(event.animationName==="dhtVitaOrbit" && clock?.playState!=="running")sync();
  }
  sync();
  return {sync,dispose(){
    observer.disconnect();
    root.removeEventListener("load",loaded,true);
    root.removeEventListener("loadeddata",loaded,true);
    root.removeEventListener("animationstart",syncClock);
    atlas.removeEventListener("webglcontextlost",lost);
    loop.dispose();
    for(const tile of tiles.values())clear(tile);
    renderer.dispose();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }};
}

export function useVitaGlass(root:HTMLElement|null, orb:boolean, visible:boolean, animate:boolean){
  const active=useThemeActive();
  const state=useRef({visible:false,animate:false});
  const board=useRef<ReturnType<typeof createBoard>>(undefined);
  useEffect(()=>{
    if(!root || !orb)return;
    try{
      board.current=createBoard(root,()=>state.current.visible,()=>state.current.animate);
    }catch{/* The CSS bubbles remain usable without a GPU. */}
    return ()=>{board.current?.dispose();board.current=undefined;};
  },[root,orb]);
  useEffect(()=>{
    state.current={visible:active&&visible,animate};
    board.current?.sync();
  },[root,orb,active,visible,animate]);
}
