// The look of the game: sky, water, light, models, camera film. No rules in here.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export {THREE};
export const $=i=>document.getElementById(i), clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, PI=Math.PI;
export const smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
export const calm=matchMedia('(prefers-reduced-motion:reduce)').matches, touch=matchMedia('(pointer:coarse)').matches;
export const rngOf=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

/* ---------- renderer ---------- */
export const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'});
renderer.toneMapping=THREE.AgXToneMapping;renderer.autoClear=false;renderer.setClearColor(0,0);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const gl=renderer.getContext(),HF=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')?THREE.HalfFloatType:THREE.UnsignedByteType;
export const scene=new THREE.Scene, cam=new THREE.PerspectiveCamera(54,1,.25,5000);cam.layers.enable(1);

/* ---------- loading ---------- */
const TEX={},GLB={};let done=0,total=1;
const SKY=['gold','storm','fog','ice','moon','blue'];
const tick=()=>{done++;const b=$('go');if(b&&b.disabled)b.textContent=`Loading ${Math.round(done/total*100)}%`};
const img=(n,srgb)=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>{const t=new THREE.Texture(i);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=touch?4:8;t.needsUpdate=true;TEX[n]=t;tick();ok(t)};i.onerror=()=>no(new Error('image '+n));i.src='m/'+n+'.webp'});
const pack=fetch('m/models.json').then(r=>{if(!r.ok)throw new Error('models');return r.json()}); // every 3D model, as base64 text
const glb=n=>pack.then(j=>{const b=atob(j[n]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new GLTFLoader().parseAsync(u.buffer,'')}).then(g=>{GLB[n]=g.scene;tick()});
const sets=['buoy','boulder2','cliff','mount','barrel','crate','chest','lantern'],jobs=[];
for(const s of sets)jobs.push([s+'_d',1],[s+'_n'],[s+'_a']);
for(const s of['ship_hull','ship_sails','ship_rig','pier_planks','pier_poles','paint','deck','wood','grass','cliffside','linen'])jobs.push([s+'_d',1],[s+'_n']);
jobs.push(['foam'],['spray']);const models=['ship','buoy','boulder2','cliff','mount','pier','barrel','crate','chest','lantern','sailor'];
total=jobs.length+models.length;
await Promise.all([...jobs.map(j=>img(...j)),...models.map(glb)]);
for(const n in TEX)if(n.endsWith('_n')||n.endsWith('_d')||n.endsWith('_a'))if(!/paint|deck|wood$|wood_|grass|cliffside|linen/.test(n))TEX[n].flipY=false;

/* ---------- shared numbers for every shader ---------- */
const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const WL=[[92,.1,1.12],[57,-.34,.78],[37,.5,.47],[23.5,-.62,.27],[14.5,.8,.15],[9.6,-.2,.085]];
export const U={uT:{value:0},uAmp:{value:1},uW:{value:WL.map(([L,a,A])=>new THREE.Vector4(Math.sin(a),Math.cos(a),2*PI/L,A))},
 uR:{value:[0,1,2].map(()=>new THREE.Vector4(0,1,0,0))},uRb:{value:[0,1,2].map(()=>V3(9,0,70))},
 uPano:{value:null},uRot:{value:0},uSun:{value:V3(0,1,0)},uSunC:{value:new THREE.Color},uDeep:{value:new THREE.Color},uScat:{value:new THREE.Color},
 uFog:{value:.002},uDark:{value:0},uFlash:{value:0},uRough:{value:1},uMir:{value:0},uMirY:{value:0},uEnv:{value:1},
 uFoam:{value:TEX.foam},uA:{value:null},uB:{value:null},uRock:{value:Array.from({length:8},()=>V3(0,9999,1))},uLamp:{value:V3()},uLampI:{value:0},uGust:{value:new THREE.Vector4(0,0,1,0)}};
const G_PANO=`
uniform sampler2D uPano;uniform float uRot,uDark,uFlash,uFog;
vec3 pano(vec3 d,float lod){float el=asin(clamp(d.y,-1.,1.))/1.5707963;return textureLod(uPano,vec2(atan(d.x,-d.z)*.1591549+uRot,max(el,.004)),lod).rgb;}
vec3 haze(vec3 d){vec2 h=normalize(d.xz+1e-5);vec3 c=pano(normalize(vec3(h.x,.035,h.y)),5.);return c*(1.-uDark*.55)+uFlash*vec3(.10,.12,.17);}
float fogAmt(float d){return 1.-exp(-pow(d*uFog*(1.+uDark*1.5),1.45));}`;

/* every solid surface goes through here: sky-coloured haze, wetness near the water, and the mirror pass */
export function dress(m,o={}){
  const wet=o.wet||0,tri=o.tri,def={uSunC:U.uSunC};
  m.onBeforeCompile=s=>{for(const k of['uPano','uRot','uDark','uFlash','uFog','uMir','uMirY','uT'])s.uniforms[k]=U[k];if(o.uniforms)Object.assign(s.uniforms,o.uniforms);
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;varying vec3 vLp;varying vec3 vLn;'+(o.vh||'')).replace('#include <begin_vertex>','#include <begin_vertex>\nvLp=position;vLn=normal;'+(o.vb||'')).replace('#include <project_vertex>','#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWp=(modelMatrix*q).xyz;}');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;varying vec3 vLp;varying vec3 vLn;uniform float uMir,uMirY,uT;'+G_PANO+(o.fh||''))
    .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(uMir>.5&&vWp.y<uMirY)discard;')
    .replace('#include <map_fragment>',(o.map||'#include <map_fragment>'))
    .replace('#include <color_fragment>','#include <color_fragment>\n'+(wet?`float wt=1.-smoothstep(${(wet*.45).toFixed(2)},${wet.toFixed(2)},vWp.y+sin(vWp.x*.8+vWp.z*.6)*.35);diffuseColor.rgb*=mix(1.,.38,wt);`:'')+(o.col||''))
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+(wet?'roughnessFactor=mix(roughnessFactor,.22,wt);':'')+(o.rough||''))
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(o.em||''))
    .replace('#include <opaque_fragment>','#include <opaque_fragment>\n{vec3 fv=vWp-cameraPosition;float fd=length(fv);if(any(isnan(gl_FragColor.rgb))||any(isinf(gl_FragColor.rgb)))gl_FragColor.rgb=diffuseColor.rgb*haze(fv/fd);gl_FragColor.rgb=mix(gl_FragColor.rgb,haze(fv/fd),fogAmt(fd));}')};
  m.customProgramCacheKey=()=>'d'+wet+(o.key||'');return m}
const std=(n,o={},d={})=>{const p={map:TEX[n+'_d'],normalMap:TEX[n+'_n'],...o};if(TEX[n+'_a']){p.roughnessMap=p.aoMap=p.metalnessMap=TEX[n+'_a'];p.metalness=1;p.roughness=1}else p.roughness??=.85;return dress(new THREE.MeshStandardMaterial(p),d)};
const rep=(t,x,y,r=0)=>{const c=t.clone();c.repeat.set(x,y);c.rotation=r;c.needsUpdate=true;return c};
const plain=(color,o={},d={})=>dress(new THREE.MeshStandardMaterial({color,roughness:.8,...o}),d);
const glowMat=c=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(6)});

/* ---------- photographed sky, decoded once per sea into a bright-range texture ---------- */
const quadG=new THREE.PlaneGeometry(2,2),quadC=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quadM=new THREE.Mesh(quadG),quadS=new THREE.Scene;quadM.frustumCulled=false;quadS.add(quadM);
const FV='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass=(fragmentShader,uniforms,o={})=>new THREE.ShaderMaterial({vertexShader:FV,fragmentShader,uniforms,depthTest:false,depthWrite:false,toneMapped:false,...o});
export function blit(m,t){quadM.material=m;renderer.setRenderTarget(t);renderer.render(quadS,quadC)}
const rt=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:HF,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});
const panoRT=rt(2048,512,{wrapS:THREE.RepeatWrapping,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});U.uPano.value=panoRT.texture;
const decodeM=pass(`varying vec2 vUv;uniform sampler2D t;uniform vec3 lo,hi;uniform float ex,sat,con;void main(){vec3 e=texture2D(t,vUv).rgb;vec3 r=pow(e,vec3(2.2));vec3 c=r/max(1.-r,.02);
 c=pow(c/.4,vec3(con))*.4;float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,sat);c*=mix(lo,hi,smoothstep(0.,.55,vUv.y))*ex;gl_FragColor=vec4(min(c,vec3(60.)),1.);}`,{t:{value:null},lo:{value:new THREE.Color},hi:{value:new THREE.Color},ex:{value:1},sat:{value:1},con:{value:1}});
const G_DOME='varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const domeG=new THREE.SphereGeometry(3000,48,32);
export const dome=new THREE.Mesh(domeG,new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,vertexShader:G_DOME,
 fragmentShader:'varying vec3 vD;'+G_PANO+`void main(){vec3 d=normalize(vD);vec3 c=pano(d,0.);float h=1.-smoothstep(0.,.10+uFog*22.,max(d.y,0.));c=mix(c*(1.-uDark*.5),haze(d),h*clamp(.15+uFog*70.,0.,.96));c+=uFlash*vec3(.5,.6,.8)*(.15+min(dot(c,vec3(.4)),.6));gl_FragColor=vec4(c,1.);}`}));
dome.frustumCulled=false;dome.renderOrder=-1;scene.add(dome);
const envScene=new THREE.Scene,envM=new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,vertexShader:G_DOME,fragmentShader:'uniform vec3 uDeep,uScat;varying vec3 vD;'+G_PANO+'void main(){vec3 d=normalize(vD);vec3 c=d.y>0.?min(pano(d,1.),vec3(9.)):mix(haze(d)*.55,uDeep*1.5+uScat*.12,smoothstep(0.,-.35,d.y));gl_FragColor=vec4(c,1.);}'});
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10,32,24),envM));const pm=new THREE.PMREMGenerator(renderer);let envRT=null;

export const sunL=new THREE.DirectionalLight(0xffffff,2);sunL.castShadow=true;sunL.shadow.mapSize.setScalar(touch?1024:2048);sunL.shadow.bias=-.0015;sunL.shadow.normalBias=.06;sunL.shadow.radius=2.5;
Object.assign(sunL.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:90});scene.add(sunL,sunL.target);
export let S0=null;const skyC={};
export async function setLook(S){S0=S;if(!skyC[S.sky])await img('sky_'+S.sky);skyC[S.sky]=1;if(S0!==S)return;
  const t=TEX['sky_'+S.sky],e=S.el*PI/180,a=S.az*PI/180,u=decodeM.uniforms;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.wrapT=THREE.ClampToEdgeWrapping;
  U.uRot.value=S.u-S.az/360;u.t.value=t;u.lo.value.set(...S.lo);u.hi.value.set(...S.hi);u.ex.value=S.ex;u.sat.value=S.sat??1;u.con.value=S.con??1;blit(decodeM,panoRT);
  U.uSun.value.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));U.uSunC.value.set(...S.sun);U.uDeep.value.set(...S.deep);U.uScat.value.set(...S.scat);U.uFog.value=S.fog;U.uAmp.value=S.amp;U.uDark.value=U.uFlash.value=0;
  sunL.color.set(...S.sun).multiplyScalar(1/Math.max(...S.sun,.01));sunL.intensity=Math.max(...S.sun)*S.li;
  if(envRT)envRT.dispose();envRT=pm.fromScene(envScene,.02,.1,50);scene.environment=envRT.texture;scene.environmentIntensity=S.env??1;film.uniforms.ex.value=S.film;film.uniforms.tint.value.set(...(S.tint||[1,1,1]));renderer.setRenderTarget(null)}

/* ---------- water surface detail: 56 real wave trains summed on the graphics chip every frame ---------- */
const SIM=touch?192:256;
function spectrum(L,l0,l1,n,seed,gain){const r=rngOf(seed),o=[];for(let i=0;i<n;i++){let kx,ky,g=0;do{const l=l1*Math.pow(l0/l1,(i+r())/n),a=(r()+r()+r()-1.5)*1.75+.06;kx=Math.round(Math.sin(a)*L/l);ky=Math.round(Math.cos(a)*L/l)}while(!kx&&!ky&&g++<9);const k=Math.hypot(kx,ky)*2*PI/L;o.push(new THREE.Vector4(kx*2*PI/L,ky*2*PI/L,gain/Math.pow(k,1.0)/Math.sqrt(n),r()*6.28))}return o}
const NA=touch?22:30,NB=touch?18:26,LA=41,LB=6.3;
const simF=(n,L,foam)=>`varying vec2 vUv;uniform float uT,uRough;uniform vec4 w[${n}];uniform sampler2D prev;uniform float dt;void main(){vec2 p=vUv*${L.toFixed(1)};vec2 s=vec2(0.);float h=0.,f=0.;
 for(int i=0;i<${n};i++){vec4 v=w[i];float k=length(v.xy);float ph=dot(v.xy,p)-sqrt(9.8*k+.00008*k*k*k)*uT+v.w;float A=v.z*uRough;float c=cos(ph),q=sin(ph);s+=v.xy*A*c;h+=A*q;f+=k*A*q;}
 s/=max(1.-f*.75,.35);${foam?'float o=texture2D(prev,vUv).a;float a=max(o-dt*.16-o*dt*.35,smoothstep(.34,.85,f)*1.1);':'float a=dot(s,s);'}gl_FragColor=vec4(s,h,a);}`;
const mo={wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,anisotropy:touch?2:4};
let aRT=rt(SIM,SIM,mo),aRT2=rt(SIM,SIM,mo);const bRT=rt(SIM,SIM,mo);
const simA=pass(simF(NA,LA,1),{uT:U.uT,uRough:U.uRough,w:{value:spectrum(LA,1.1,13,NA,3,.33)},prev:{value:null},dt:{value:.016}}),simB=pass(simF(NB,LB,0),{uT:U.uT,uRough:U.uRough,w:{value:spectrum(LB,.11,1.3,NB,8,.27)}});

export const G_WAVE=`
uniform float uT,uAmp;uniform vec4 uW[6];uniform vec4 uR[3];uniform vec3 uRb[3];
vec3 waves(vec2 p,float dist,out vec3 n,out float crest,out float big){
  vec3 o=vec3(0.);n=vec3(0.,1.,0.);crest=0.;big=0.;
  for(int i=0;i<6;i++){vec4 w=uW[i];float L=6.2832/w.z;float f=1.-smoothstep(L*9.,L*26.,dist);float A=w.w*uAmp*f;
    float ph=w.z*dot(w.xy,p)-sqrt(9.8*w.z)*uT;float c=cos(ph),s=sin(ph);
    o.xz+=.7*A*w.xy*c;o.y+=A*s;n.xz-=w.xy*w.z*A*c;n.y-=.7*w.z*A*s;crest+=w.z*A*s;}
  for(int i=0;i<3;i++){vec4 r=uR[i];vec3 b=uRb[i];float q=dot(r.xy,p)-r.z;float l=(dot(vec2(-r.y,r.x),p)-b.y)/b.z;
    float w=q>0.?b.x*.62:b.x*1.4;float h=r.w*exp(-q*q/(w*w)-l*l);float g=h*.3;o.xz+=r.xy*g;o.y+=h;float sl=h*(-2.*q/(w*w));n.xz-=r.xy*sl;n.y+=sl*.3;
    float k=h/max(r.w,.01);big=max(big,smoothstep(1.6,4.6,h)*smoothstep(.80,1.,k)*step(-b.x*.9,q)+.55*smoothstep(1.6,4.6,h)*smoothstep(.25,.95,k)*step(0.,q));}
  return o;}`;
/* far-reaching grid: fine near the boat, coarse at the horizon */
const N=touch?168:240,og=new THREE.PlaneGeometry(2,2,N,N);{const p=og.attributes.position,f=u=>46*u+2900*u**7;for(let i=0;i<p.count;i++)p.setXYZ(i,f(p.getX(i)),0,-f(p.getY(i)))}
const uO={value:new THREE.Vector2},uMirT={value:null},uMirVP={value:new THREE.Matrix4},uShT={value:null},uShM={value:new THREE.Matrix4},uMirOn={value:1},uShOn={value:1},uBoat={value:new THREE.Matrix4};export const uDry={value:1};
export const sea=new THREE.Mesh(og,new THREE.ShaderMaterial({uniforms:{...U,uO,uMirT,uMirVP,uShT,uShM,uMirOn,uShOn,uBoat,uDry},
 vertexShader:G_WAVE+`uniform vec2 uO;uniform sampler2D uA;varying vec2 vP;varying vec3 vW;varying float vH;
 void main(){vP=position.xz+uO;vec3 n;float c,b;float d=distance(vP,cameraPosition.xz);vec3 o=waves(vP,d,n,c,b);o.y+=textureLod(uA,vP/${LA.toFixed(1)},1.).b*exp(-d*.02);vW=vec3(vP.x,0.,vP.y)+o;vH=o.y;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
 fragmentShader:`#include <packing>
 `+G_WAVE+G_PANO+`uniform sampler2D uA,uB,uFoam,uMirT,uShT;uniform mat4 uMirVP,uShM;uniform vec3 uSun,uSunC,uDeep,uScat,uLamp;uniform float uLampI,uMirOn,uShOn,uRough;uniform vec3 uRock[8];uniform vec4 uGust;varying vec2 vP;varying vec3 vW;varying float vH;
 void main(){
  if(uDry>.5){vec3 l=(uBoat*vec4(vW,1.)).xyz;float t=(3.2-l.z)/6.6;if(t>0.&&t<.985&&l.y<1.4&&l.y>-1.5){float hb=t>.42?1.1*(1.-pow((t-.42)/.58,2.15)):1.1*(1.-.3*pow((.42-t)/.42,2.));if(abs(l.x)<hb-.045)discard;}}
  vec3 V=cameraPosition-vW;float d=length(V);V/=d;vec3 N;float crest,big;waves(vP,d,N,crest,big);
  float gu=uGust.w*(1.-smoothstep(uGust.z*.45,uGust.z,distance(vP,uGust.xy)+sin(vP.x*.21)*3.+sin(vP.y*.17)*3.));
  vec4 a=texture2D(uA,vP/${LA.toFixed(1)});vec4 a2=texture2D(uA,(vP.yx*vec2(1.,-1.)+vec2(uT*.4,0.))/${(LA*2.37).toFixed(1)});vec4 b=texture2D(uB,vP/${LB.toFixed(1)});vec4 b2=texture2D(uB,vP.yx/${(LB*.41).toFixed(2)}+uT*.013);
  vec2 s=a.rg*.95+a2.gr*vec2(-1.,1.)*.45+(b.rg*(.8+gu*1.1)+b2.gr*.35)*exp(-d*.012);
  N=normalize(N);vec2 sl=-N.xz/max(N.y,.2)+s;N=normalize(vec3(-sl.x,1.,-sl.y));
  float var=.0022+.0065*uRough+gu*.05+.05*(1.-exp(-d*.006))*(.5+.5*uRough);
  vec3 Nv=N;float nv=dot(N,V);if(nv<.03){Nv=normalize(N+V*(.03-nv));nv=.03;}
  float far=1.-exp(-d*.006);float fr=.02+.98*pow(1.-nv,5.)/(1.+far*2.2+gu*1.4);
  vec3 R=reflect(-V,Nv);R.y=abs(R.y)*(1.-far*.2)+.01+far*.10+gu*.12;R=normalize(R);vec3 refl=min(pano(R,1.6+far*2.4+gu*1.5),vec3(14.))*(1.-uDark*.5)+uFlash*vec3(.2,.24,.32);
  if(uMirOn>.5){vec4 q=uMirVP*vec4(vW.x,uMirY0,vW.z,1.);vec2 m=q.xy/q.w*.5+.5+vec2(N.x,N.z)*vec2(.10,.16)*(6./(6.+d*.25))-vec2(0.,(vW.y-uMirY0)*.35/max(d,4.));vec4 c=texture2D(uMirT,m);float e=step(0.,m.x)*step(m.x,1.)*step(0.,m.y)*step(m.y,1.)*step(0.,q.w);refl=mix(refl,c.rgb/max(c.a,.01),c.a*e*.92);}
  float sh=1.;if(uShOn>.5){vec4 q=uShM*vec4(vW+vec3(N.x,0.,N.z)*.5,1.);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.){sh=0.;for(int i=0;i<4;i++){vec2 o=(vec2(float(i&1),float(i>>1))-.5)*.0032;sh+=step(q.z-.002,unpackRGBAToDepth(texture2D(uShT,q.xy+o)))*.25;}}}
  vec3 amb=pano(vec3(0.,.8,-.6),7.)*.7+haze(vec3(-V.x,0.,-V.z))*.3;amb*=(1.-uDark*.45);
  float up=clamp(vH*.13+.30,0.,1.5);float back=pow(max(dot(-V,normalize(uSun*vec3(1.,.35,1.))),0.),4.);
  float thin=clamp(1.-N.y,0.,1.)*1.6+smoothstep(.0,.3,crest)*.5+big*.8;
  vec3 body=uDeep*(amb*1.4+uSunC*.05*sh)+uScat*(amb*(.32+up*.55+thin*.5)+uSunC*(max(uSun.y,.05)*.10+back*up*(.10+thin*.16))*sh);
  float pt=texture2D(uFoam,vP*.021+uT*.0015).b;
  float lace=texture2D(uFoam,vP*.115+N.xz*.05).r,lac2=texture2D(uFoam,vP.yx*.31+uT*.004).r,bub=texture2D(uFoam,vP*.83).g,bub2=texture2D(uFoam,vP.yx*2.7).g;
  lace=mix(lace*.68+lac2*.32,lac2*.55+lace*.45,.3);
  float cov=smoothstep(.20,.62,crest*(1.+.35*uAmp)+(pt-.5)*.5)*.62+a.a*.26*(.4+pt*1.1)+big*1.15*(.75+pt*.5);
  float shore=0.,wash=0.;for(int i=0;i<8;i++){vec3 k=uRock[i];float q=distance(vP,k.xy)-k.z;float w=.75+k.z*.55;float t=1.-smoothstep(0.,w,q+sin(uT*1.1+vP.x*.35+vP.y*.2)*w*.22+(lac2-.5)*w*.5);shore=max(shore,t);wash=max(wash,1.-smoothstep(0.,w*2.6,q));}
  cov=max(cov,shore*.88);body+=uScat*amb*wash*.9;
  cov*=mix(1.,.55,far);cov=clamp(cov,0.,.96);
  float fm=smoothstep(1.02-cov,1.32-cov*.95,lace*.86+bub*.2);float soft=smoothstep(.25,1.,cov)*.35;fm=clamp(fm+soft*lac2,0.,1.);
  body+=uScat*amb*soft*1.6;
  vec3 col=mix(body,refl,fr);
  vec3 H=normalize(V+uSun);float ch=max(dot(N,H),.001);float t2=(1.-ch*ch)/(ch*ch);float D=exp(-t2/var)/(3.14159*var*ch*ch*ch*ch);float F=.02+.98*pow(1.-max(dot(V,H),0.),5.);
  col+=uSunC*min(D*F/(4.*max(nv,.16)),24.)*sh*smoothstep(-.02,.05,uSun.y);
  vec3 lv=uLamp-vW;float ld=length(lv);lv/=ld;vec3 lh=normalize(V+lv);float lc=max(dot(N,lh),.001);float l2=(1.-lc*lc)/(lc*lc);
  col+=vec3(1.,.5,.16)*uLampI*(exp(-l2/.012)*3.2/(1.+ld*.35)+.05*max(dot(N,lv),0.)/(1.+ld*ld*.06));
  float ndl=max(dot(normalize(N+vec3(0.,(bub-.5)*.8,0.)),uSun),0.);
  vec3 foam=(amb*(.62+.38*bub)+uSunC*.27*ndl*sh+vec3(1.,.55,.2)*uLampI*.10/(1.+ld*ld*.08))*(.50+.62*mix(bub,bub2,.5))*(.72+.4*lac2);foam+=uFlash*vec3(.25,.3,.4);
  col=mix(col,foam,fm*.92);
  col=mix(col,haze(-V),fogAmt(d));gl_FragColor=vec4(max(col,0.),1.);}`.replace(/uMirY0/g,'uMirY').replace('uniform vec4 uGust;','uniform vec4 uGust;uniform float uMirY;uniform mat4 uBoat;uniform float uDry;')}));
sea.frustumCulled=false;scene.add(sea);

/* wake ribbon, carried by the same waves */
export const WK=54;const WC=9,wg=new THREE.BufferGeometry,wp=new Float32Array(WK*WC*3),wa=new Float32Array(WK*WC*3),wi=[];
for(let i=0;i<WK-1;i++)for(let j=0;j<WC-1;j++){const a=i*WC+j;wi.push(a,a+WC,a+1,a+1,a+WC,a+WC+1)}
wg.setIndex(wi);wg.setAttribute('position',new THREE.BufferAttribute(wp,3));wg.setAttribute('aF',new THREE.BufferAttribute(wa,3));
const wake=new THREE.Mesh(wg,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:2,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-10,
 vertexShader:G_WAVE+`uniform sampler2D uA;attribute vec3 aF;varying vec3 vF;varying vec2 vP;varying vec3 vW;void main(){vF=aF;vP=position.xz;vec3 n;float c,b;vec3 o=waves(vP,0.,n,c,b);o.y+=textureLod(uA,vP/${LA.toFixed(1)},1.).b;vW=vec3(vP.x,.05,vP.y)+o;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
 fragmentShader:G_PANO+`uniform sampler2D uFoam;uniform vec3 uSunC,uSun;uniform float uT;varying vec3 vF;varying vec2 vP;varying vec3 vW;void main(){float e=abs(vF.x);float l=texture2D(uFoam,vP*.17).r*.55+texture2D(uFoam,vP.yx*.47).r*.45;float b=texture2D(uFoam,vP*1.1).g;
  float c=(smoothstep(1.,.86,e)*smoothstep(.5,.88,e)*.8+smoothstep(.62,.0,e)*.85)*vF.y;c=min(c,.82);float a=smoothstep(1.-c,1.45-c,l*.86+b*.2)*smoothstep(1.,.93,e);vec3 amb=pano(vec3(0.,.8,-.6),7.)*.7+haze(vW-cameraPosition)*.3;gl_FragColor=vec4((amb*(.62+.4*b)+uSunC*.3*max(uSun.y,.06))*(1.-uDark*.4),a*.8);}`}));
wake.frustumCulled=false;scene.add(wake);
export function setWake(trail,T,on){for(let i=0;i<WK;i++){const q=trail[Math.min(i,trail.length-1)];if(!q)break;const a=T-q.t,w=.7+a*.62,f=i>=trail.length-1?0:Math.exp(-a*.42)*Math.min(1,q.s/7)*(on?1:0);for(let j=0;j<WC;j++){const e=j/(WC-1)*2-1,o=(i*WC+j)*3;wp[o]=q.x+q.rx*e*w;wp[o+2]=q.z+q.rz*e*w;wa[o]=e;wa[o+1]=f;wa[o+2]=a}}wg.attributes.position.needsUpdate=wg.attributes.aF.needsUpdate=true}

/* ---------- spray ---------- */
const SP=touch?420:900,sg=new THREE.BufferGeometry,sp=new Float32Array(SP*3),ss=new Float32Array(SP*4),sv=Array.from({length:SP},()=>({l:0,x:0,y:0,z:0,m:1,s:1,d:1}));let sn=0;
sg.setAttribute('position',new THREE.BufferAttribute(sp,3));sg.setAttribute('aS',new THREE.BufferAttribute(ss,4));const uPx={value:1};
const spray=new THREE.Points(sg,new THREE.ShaderMaterial({uniforms:{...U,uPx,uS:{value:TEX.spray}},transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
 vertexShader:'attribute vec4 aS;uniform float uPx;varying vec4 vS;varying vec3 vW;void main(){vS=aS;vW=position;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(aS.x*uPx/-m.z,420.);gl_Position=projectionMatrix*m;}',
 fragmentShader:G_PANO+'uniform sampler2D uS;uniform vec3 uSunC,uSun,uLamp;uniform float uLampI;varying vec4 vS;varying vec3 vW;void main(){float r=vS.z*6.283;vec2 p=gl_PointCoord-.5;p=mat2(cos(r),-sin(r),sin(r),cos(r))*p;if(dot(p,p)>.25)discard;vec2 u=(p+.5)*.5+vec2(mod(floor(vS.w*4.),2.),floor(vS.w*2.))*.5;float a=texture2D(uS,u).r;a=smoothstep(1.-vS.y,1.7-vS.y,a+.35)*min(vS.y*1.6,1.)*.72;if(a<.006)discard;vec3 V=normalize(vW-cameraPosition);float b=pow(max(dot(V,uSun),0.),6.);float ld=distance(vW,uLamp);vec3 c=(pano(vec3(0.,.8,-.6),7.)*.65+haze(V)*.35)*(1.-uDark*.4)+uSunC*(.045+.16*b)+vec3(1.,.55,.2)*uLampI*.16/(1.+ld*ld*.12)+uFlash*.3;gl_FragColor=vec4(c*a,a);}'}));
spray.frustumCulled=false;spray.renderOrder=5;scene.add(spray);
export function burst(x,y,z,n,pow,spread=1,sz=1,vx=0,vz=0){for(let i=0;i<n;i++){const p=sv[sn],o=sn*3;sn=(sn+1)%SP;const a=Math.random()*PI*2,r=Math.sqrt(Math.random());sp[o]=x+Math.cos(a)*spread*r;sp[o+1]=y+Math.random()*.3;sp[o+2]=z+Math.sin(a)*spread*r;p.x=vx+Math.cos(a)*pow*.38*r;p.z=vz+Math.sin(a)*pow*.38*r;p.y=pow*(.35+Math.random()*.75);p.m=p.l=.55+Math.random()*.9;p.s=sz*(.6+Math.random()*1.3);p.d=.35+Math.random();ss[sn*4+2]=Math.random();ss[sn*4+3]=Math.random()*.999}}
export function moveSpray(dt){for(let i=0;i<SP;i++){const q=sv[i],o=i*3;if(q.l>0){q.l-=dt;const k=Math.exp(-q.d*dt);q.x=q.x*k-2.2*dt;q.z*=k;q.y=q.y*k-9.8*dt;sp[o]+=q.x*dt;sp[o+1]+=q.y*dt;sp[o+2]+=q.z*dt;const t=1-q.l/q.m;ss[i*4]=q.s*(.7+t*1.9);ss[i*4+1]=Math.max(0,(1-t)*Math.min(1,t*9))*.85}else ss[i*4+1]=0}sg.attributes.position.needsUpdate=sg.attributes.aS.needsUpdate=true}
const RN=touch?900:1700,rp=new Float32Array(RN*6),ro=new Float32Array(RN*4);{const r=rngOf(5);for(let i=0;i<RN;i++){const x=r()*44,y=r()*24,z=r()*44,l=.35+r()*.5;rp.set([x,y,z,x,y,z],i*6);ro.set([0,0,l*.32,l],i*4)}}
const rg=new THREE.BufferGeometry;rg.setAttribute('position',new THREE.BufferAttribute(rp,3));rg.setAttribute('aO',new THREE.BufferAttribute(ro,2));
export const rain=new THREE.LineSegments(rg,new THREE.ShaderMaterial({uniforms:{...U,uRa:{value:0}},transparent:true,depthWrite:false,
 vertexShader:'attribute vec2 aO;uniform float uT;varying float vA;varying vec3 vW;void main(){vec3 p=position;p.y-=uT*24.;p.x-=uT*7.6;vec3 c=cameraPosition-vec3(22.,9.,22.);p=c+mod(p-c,vec3(44.,24.,44.));p.xy+=aO;vW=p;vec4 m=viewMatrix*vec4(p,1.);vA=smoothstep(1.,5.,-m.z)*(1.-smoothstep(16.,26.,-m.z));gl_Position=projectionMatrix*m;}',
 fragmentShader:G_PANO+'uniform float uRa;varying float vA;varying vec3 vW;void main(){gl_FragColor=vec4(haze(vW-cameraPosition)*1.5+.02,uRa*vA*.30);}'}));rain.frustumCulled=false;scene.add(rain);

/* ---------- materials ---------- */
const M={paint:std('paint',{map:rep(TEX.paint_d,1,1,PI/2),normalMap:rep(TEX.paint_n,1,1,PI/2),color:new THREE.Color(1.75,1.72,1.6),roughness:.55,side:2},{key:'pt',col:'diffuseColor.rgb*=mix(vec3(.55,.5,.4),vec3(1.),smoothstep(-.15,.45,vLp.y));'}),
 anti:std('paint',{map:rep(TEX.paint_d,1,1,PI/2),normalMap:rep(TEX.paint_n,1,1,PI/2),color:new THREE.Color(.62,.12,.07),roughness:.6,side:2}),
 deck:std('deck',{color:new THREE.Color(2.5,2.1,1.7),roughness:.7,side:2}),wood:std('wood',{color:new THREE.Color(1.15,.82,.55),roughness:.65}),woodD:std('wood',{color:new THREE.Color(.42,.33,.25),roughness:.8,side:2}),
 rope:plain('#5d4f3a',{roughness:1}),iron:plain('#1a1a1b',{roughness:.5,metalness:.8}),
 sailor:dress(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,color:'#cfc7b8'}),{key:'man',fh:'uniform sampler2D gN;',uniforms:{gN:{value:TEX.linen_d}},col:'{float w=texture2D(gN,vLp.xy*3.+vLp.z*2.).r;diffuseColor.rgb*=.72+.36*w;}'}),
 rock:std('boulder2',{color:new THREE.Color(.62,.62,.64)},{wet:2.6}),cliff:std('cliff',{color:new THREE.Color(.6,.6,.62),side:2},{wet:3}),mount:std('mount',{color:new THREE.Color(.66,.66,.66),side:2},{wet:3}),
 crate:std('crate',{},{wet:.01}),barrel:std('barrel'),chest:std('chest'),brass:std('lantern'),buoy:std('buoy',{},{wet:1.2}),
 hull:std('ship_hull',{side:2,color:new THREE.Color(.75,.75,.75)},{wet:2}),shipSail:std('ship_sails',{side:2,alphaTest:.5}),shipRig:std('ship_rig',{side:2}),
 planks:std('pier_planks'),poles:std('pier_poles',{},{wet:1.8}),
 plaster:std('cliffside',{map:null,normalMap:rep(TEX.cliffside_n,.25,.25),normalScale:new THREE.Vector2(.35,.35),color:'#cfc8b8',roughness:.9}),plasterB:std('cliffside',{map:null,normalMap:rep(TEX.cliffside_n,.25,.25),normalScale:new THREE.Vector2(.35,.35),color:'#9a8f7c',roughness:.9}),
 roof:std('deck',{map:rep(TEX.deck_d,.5,.8),normalMap:rep(TEX.deck_n,.5,.8),color:new THREE.Color(.9,.75,.7),roughness:.8,side:2}),
 flag:plain('#b3135f',{side:2,emissive:'#b3135f',emissiveIntensity:.12}),glow:glowMat('#ffb45e'),win:glowMat('#ff9c40'),
 whale:dress(new THREE.MeshStandardMaterial({color:'#20272c',roughness:.28,normalMap:rep(TEX.cliffside_n,3,1),normalScale:new THREE.Vector2(.25,.25)}),{key:'wh',col:'float gv=smoothstep(.15,-.5,vLp.y+sin(vLp.x*18.)*.05);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.42,.40),gv*.7);'}),
 ice:dress(new THREE.MeshPhysicalMaterial({color:'#dcebf0',roughness:.34,clearcoat:.5,clearcoatRoughness:.25}),{key:'ice',wet:1.4,fh:'uniform sampler2D uFoam;',uniforms:{uFoam:U.uFoam},col:'{float cr=texture2D(uFoam,vLp.xy*.07+vLp.z*.05).r;float dp=smoothstep(3.5,-.5,vLp.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.55,.68),clamp(dp*.55+(1.-cr)*.25,0.,.8));}',em:'totalEmissiveRadiance+=vec3(.01,.07,.10)*smoothstep(3.,-.5,vLp.y)*haze(vWp-cameraPosition);'})};
M.crate.userData={};
export const sailC={value:new THREE.Color('#94563f')};
M.sail=dress(new THREE.MeshStandardMaterial({map:rep(TEX.linen_d,5,7),normalMap:rep(TEX.linen_n,5,7),normalScale:new THREE.Vector2(.7,.7),side:2,roughness:.92}),{key:'sail',fh:'uniform sampler2D uFoam;uniform vec3 uSail,uSunC,uSun;varying vec2 vC;',vh:'varying vec2 vC;',vb:'vC=uv;',uniforms:{uFoam:U.uFoam,uSail:sailC,uSunC:U.uSunC,uSun:U.uSun},
 col:`float pn=vC.x*6.+vC.y*.22;float sf=abs(fract(pn)-.5);float seam=smoothstep(.045,.03,sf);float st=smoothstep(.006,.0,abs(sf-.04))*step(.4,fract(vC.y*70.));float rf=smoothstep(.007,.0,abs(vC.y-.2))+smoothstep(.007,.0,abs(vC.y-.36));
 float n1=texture2D(uFoam,vC*vec2(.45,.6)).b,n2=texture2D(uFoam,vC*vec2(1.7,2.3)+.3).b,n3=texture2D(uFoam,vC*vec2(.3,1.9)).r;
 diffuseColor.rgb*=uSail*(.62+.55*n1)*(.82+.3*n2)*(1.-.28*seam)*(1.-.4*st)*(1.-.35*rf);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.52,.5),smoothstep(.78,.98,n3)*.5+smoothstep(.12,.0,vC.y)*.5);`,
 em:`vec3 ev=normalize(vWp-cameraPosition);float side=step(0.,dot(ev,uSun)*1.);totalEmissiveRadiance+=diffuseColor.rgb*uSunC*(.03+.16*pow(max(dot(ev,uSun),0.),2.))*side*(1.-.45*seam);`});

const sh=(o,c=true)=>{o.traverse(q=>{if(q.isMesh){q.castShadow=c;q.receiveShadow=true}});return o};
export const box=(w,h,d,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);return o};
export const cyl=(a,b,h,m,x=0,y=0,z=0,n=14)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,n),m);o.position.set(x,y,z);return o};
const rod=(a,b,r,m,r2=r)=>{const A=V3(...a),B=V3(...b),o=cyl(r2,r,A.distanceTo(B),m,0,0,0,8);o.position.copy(A).lerp(B,.5);o.quaternion.setFromUnitVectors(V3(0,1,0),B.sub(A).normalize());return o};
const haloT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.05,'rgba(255,255,255,.42)');r.addColorStop(.16,'rgba(255,255,255,.13)');r.addColorStop(.4,'rgba(255,255,255,.03)');r.addColorStop(.7,'rgba(255,255,255,.006)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
export const halo=(color,s,op=1,hot=1)=>{const o=new THREE.Sprite(new THREE.SpriteMaterial({map:haloT,color:new THREE.Color(color).multiplyScalar(hot),blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:op}));o.scale.setScalar(s);return o};
/* a scanned model with its own materials */
const MAP={crate:()=>M.crate,barrel:()=>M.barrel,chest:()=>M.chest,buoy:()=>M.buoy,boulder2:()=>M.rock,cliff:()=>M.cliff,mount:()=>M.mount,sailor:()=>M.sailor,
 lantern:n=>/glass/.test(n)?new THREE.MeshBasicMaterial({color:new THREE.Color(3.6,1.7,.55)}):M.brass,ship:n=>/sails/.test(n)?M.shipSail:/rigging/.test(n)?M.shipRig:M.hull,pier:n=>/planks/.test(n)?M.planks:M.poles};
for(const k in GLB)GLB[k].traverse(o=>{if(o.isMesh)o.material=MAP[k](o.material.name)});
export const model=k=>GLB[k].clone();

/* ---------- the boat ---------- */
const HB=t=>t>.42?1.1*(1-Math.pow((t-.42)/.58,2.15)):1.1*(1-.3*((.42-t)/.42)**2),HG=t=>.6+.66*Math.pow(Math.max(0,t-.32)/.68,2)+.13*(1-t)**2,HK=t=>.6*(1-Math.pow(t,6))+.02;
const zOf=(t,k=0)=>3.2-6.4*t-.42*(1-k)*t*t;
function strip(rows,I,uvs=[1,1]){const p=[],u=[],x=[],w=rows(0).length;for(let i=0;i<=I;i++){const r=rows(i/I);r.forEach((q,j)=>{p.push(...q);u.push(i/I*uvs[0],(q[3]??j/(w-1))*uvs[1])})}for(let i=0;i<I;i++)for(let j=0;j<w-1;j+=1){const a=i*w+j;x.push(a,a+1,a+w,a+1,a+w+1,a+w)}const g=new THREE.BufferGeometry;const P=[];for(let i=0;i<p.length;)P.push(p[i++]);g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(x);g.computeVertexNormals();return g}
function hullG(mt,mb,inn){const g=new THREE.Group,ST=8;
  const pt=(t,k,out)=>{const a=k*PI/2,c=Math.cos(a),s=Math.pow(Math.sin(a),.92);return[Math.pow(Math.max(c,0),.6)*HB(t)+out,lerp(HG(t),-HK(t),s),zOf(t,s)]};
  for(const sd of[-1,1]){for(let s=0;s<ST;s++){const k0=s/ST,k1=(s+1)/ST; // each plank overlaps the one below it
      const q=strip(t=>{const f=1-Math.pow(t,8);const a=pt(t,k0,.004*f),m=pt(t,(k0+k1)/2,.016*f),b=pt(t,k1,.03*f),c=pt(t,k1,.0);return[a,m,b,c].map(v=>[v[0]*sd,v[1],v[2]])},44,[3,.28]);
      if(sd>0)q.index.array.reverse();q.computeVertexNormals();g.add(new THREE.Mesh(q,s<5?mt:mb))}
    const q=strip(t=>[0,.12,.26,.42,.6,.8].map(k=>{const v=pt(t,k,-.05);return[Math.max(v[0],0)*sd,v[1],v[2]]}),30,[4,1.2]);g.add(new THREE.Mesh(q,inn));
    for(let i=1;i<17;i++){const t=.05+i*.052,pp=[0,.1,.22,.36,.52,.7].map(k=>{const v=pt(t,k,-.075);return V3(Math.max(v[0],0)*sd,v[1],v[2])});g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pp),8,.02,5),M.wood))}
    const rl=[];for(let i=0;i<=26;i++){const t=i/26*.99;rl.push(V3(sd*(HB(t)+.01),HG(t)+.02,zOf(t)))}const rb=new THREE.CatmullRomCurve3(rl);g.add(new THREE.Mesh(new THREE.TubeGeometry(rb,60,.042,7),M.wood));
    const r2=rl.map((v,i)=>V3(v.x+sd*.025,v.y-.13,v.z));g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r2),60,.026,6),M.woodD))}
  const s=new THREE.Shape;for(let j=0;j<=24;j++){const a=PI*j/24,c=Math.cos(a),k=Math.pow(Math.sin(a),.92),x=Math.sign(c)*Math.pow(Math.abs(c),.6)*HB(0),y=lerp(HG(0),-HK(0),k);j?s.lineTo(x,y):s.moveTo(x,y)}
  const tr=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.05,bevelEnabled:false}),M.wood);tr.position.z=3.17;g.add(tr);
  const stem=[];for(let i=0;i<=8;i++){const k=i/8;stem.push(V3(0,lerp(HG(1)+.12,-.5,k),zOf(1,k)-.02+(k>.8?.5*(k-.8)*5:0)))}g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stem),16,.05,7),M.wood),box(.09,.16,5.6,M.woodD,0,-.6,.3));return g}
export const boat=new THREE.Group,rig=new THREE.Group,man=new THREE.Group,tiller=new THREE.Group,loadG=[];boat.rotation.order='YXZ';scene.add(boat);
boat.add(hullG(M.paint,M.anti,M.deck));
boat.add(new THREE.Mesh(strip(t=>{const k=.03+t*.86,b=Math.max(.02,HB(k)*.80);return[[-b,.10,zOf(k,.5)],[b,.10,zOf(k,.5)]]},20,[3,1]),M.deck),new THREE.Mesh(strip(t=>{const k=.76+t*.23,b=Math.max(.01,HB(k)-.03);return[[-b,HG(k)-.03,zOf(k)],[0,HG(k)+.03,zOf(k)],[b,HG(k)-.03,zOf(k)]]},14,[1,1]),M.deck));
for(const z of[1.95,.55,-1.02]){const t=(3.2-z)/6.6;boat.add(box(HB(t)*1.93,.05,.3,M.wood,0,HG(t)-.17,z))}
boat.add(rod([0,-.3,-1.05],[0,6.6,-1.05],.082,M.wood,.045),rod([0,1.12,-3.05],[0,1.72,-4.95],.05,M.wood,.03));
for(const s of[-1,1]){boat.add(rod([0,6.3,-1.05],[s*1.05,.72,-.35],.011,M.rope),rod([0,6.3,-1.05],[s*1.0,.76,-1.15],.011,M.rope));boat.add(cyl(.035,.035,.09,M.woodD,s*1.05,.78,-.36),cyl(.035,.035,.09,M.woodD,s*1.0,.82,-1.15))}
boat.add(rod([0,6.3,-1.05],[0,1.7,-4.9],.012,M.rope));
{const c=new THREE.Group;for(let i=0;i<7;i++){const t=new THREE.Mesh(new THREE.TorusGeometry(.2-i%3*.03,.018,6,22),M.rope);t.rotation.x=PI/2;t.position.set(Math.sin(i)*.012,i*.026,Math.cos(i*2)*.012);c.add(t)}c.position.set(-.42,.13,1.2);boat.add(c);
 const oar=rod([.82,.62,1.7],[.72,.80,-1.9],.024,M.wood);boat.add(oar,box(.14,.02,.62,M.wood,.84,.6,2.0))}
/* sails: cloth that really bends */
function cloth(a,b,c,d,n=18){const g=new THREE.PlaneGeometry(1,1,n,n),p=g.attributes.position,base=[];for(let i=0;i<p.count;i++){const u=p.getX(i)+.5,v=p.getY(i)+.5,L=[0,1,2].map(k=>lerp(lerp(a[k],b[k],u),lerp(d[k],c[k],u),v));base.push([L[0],L[1],L[2],Math.pow(Math.sin(PI*Math.pow(Math.min(u,1),.75)),.8)*Math.sin(PI*(v*.78+.14)),u,v])}const m=new THREE.Mesh(g,M.sail);m.userData.b=base;m.frustumCulled=false;return m}
export const main=cloth([0,0,.06],[0,.16,3.15],[0,4.75,1.95],[0,3.3,.06]),jib=cloth([0,1.78,-4.7],[0,1.42,-1.45],[0,5.85,-1.2],[0,5.85,-1.2],12);
rig.position.set(0,1.5,-1.05);rig.add(main,rod([0,.02,0],[0,.13,3.3],.042,M.wood),rod([0,3.2,.0],[0,4.98,2.12],.036,M.wood));
for(let i=0;i<7;i++){const t=new THREE.Mesh(new THREE.TorusGeometry(.09,.013,5,14),M.woodD);t.rotation.x=PI/2-.15;t.position.set(0,.25+i*.45,0);rig.add(t)}
for(const v of[.2,.36])for(let i=1;i<9;i++){const u=i/9.3;const t=cyl(.007,.007,.24,M.rope,.03,lerp(.0,.16,u)+v*lerp(3.3,4.6,u)-.1,.06+u*lerp(3.1,2.6,v));t.userData.reef=1;rig.add(t)}
boat.add(rig,jib);
export function bend(m,depth,fl,t,tw=0){const p=m.geometry.attributes.position,b=m.userData.b;for(let i=0;i<b.length;i++){const q=b[i];const w=Math.sin(q[4]*9-t*13+q[5]*4)*fl*q[4]+Math.sin(q[4]*21-t*19+q[5]*7)*fl*.35*q[4];p.setXYZ(i,q[0]+q[3]*depth+w+tw*q[5]*q[5]*q[4],q[1]-q[3]*depth*.05,q[2])}p.needsUpdate=true;m.geometry.computeVertexNormals()}
man.position.set(-.06,.62,2.02);{const s=model('sailor');man.add(s)}boat.add(man);
tiller.position.set(0,.93,3.25);tiller.add(rod([0,0,0],[.27,-.03,-.86],.028,M.wood,.02));boat.add(tiller,box(.045,.85,.36,M.woodD,0,-.28,3.41),box(.05,.95,.13,M.woodD,0,.45,3.29),box(.08,.12,.2,M.wood,0,.93,3.29));
export const lampG=new THREE.Group;{const l=model('lantern');l.scale.setScalar(1.25);l.position.y=-.36;lampG.add(l)}lampG.position.set(.62,1.62,2.98);const lampH=halo('#ff9a45',2.2,.7);lampH.position.y=-.2;lampG.add(lampH);
export const lamp=new THREE.PointLight(0xff8d3a,0,16,1.8);lamp.position.set(.95,1.75,3.0);boat.add(lampG,lamp,rod([.62,.7,3.05],[.62,1.7,3.05],.018,M.iron));
[[-.42,.1,.95,.3],[.40,.1,1.05,-.2],[-.36,.12,-.2,.1],[.42,.12,-.15,1.4],[-.36,.4,-.18,.4],[.02,.12,-1.9,.1]].forEach(([x,y,z,r],i)=>{const c=model(i%3==1?'barrel':i==5?'chest':'crate');c.scale.setScalar(i%3==1?.66:.98);c.position.set(x,y,z);c.rotation.y=r;c.visible=false;loadG.push(c);boat.add(c)});
sh(boat);lampG.traverse(o=>{o.castShadow=false});
export const boatClone=()=>{const g=new THREE.Group,h=hullG(M.woodD,M.woodD,M.woodD);g.add(h);return g};

/* ---------- things at sea ---------- */
export const n3=(x,y,z)=>Math.sin(x*1.7+y*2.3)*.5+Math.sin(y*2.9-z*1.9+1.3)*.3+Math.sin(z*3.7+x*3.1+.7)*.24+Math.sin(x*7.3-y*6.1+z*5.3)*.12;
export function rock(r,seed,ice){const R=rngOf(seed*997+3|0),g=new THREE.Group;
  if(ice){const P=[];for(let i=0;i<17;i++){const a=R()*PI*2,y=R()*1.5-.45,q=Math.sqrt(Math.max(.02,1-Math.min(1,y*y)));P.push([Math.cos(a)*q,y,Math.sin(a)*q,.62+R()*.5])}
    const q=new THREE.IcosahedronGeometry(1,touch?14:22),p=q.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);let d=1.5;for(const n of P){const c=n[0]*x+n[1]*y+n[2]*z;if(c>.05)d=Math.min(d,n[3]/c)}d*=1+.02*n3(x*7+seed,y*7,z*7)+.012*n3(x*19,y*19+seed,z*19);p.setXYZ(i,x*d*r,y*d*r*1.15,z*d*r)}
    q.deleteAttribute('uv');q.computeVertexNormals();g.add(new THREE.Mesh(q,M.ice));return sh(g,false)}
  const kinds=[['boulder2',1.25,.55],['boulder2',1.2,.6]];const n=2+(R()*2|0);for(let i=0;i<n;i++){const o=model('boulder2'),s=r*(i?.55+R()*.25:.92),a=R()*PI*2;o.scale.set(s*(.85+R()*.3),s*(1.25+R()*.9),s*(1.25+R()*.4));o.position.set(i?Math.cos(a)*r*.5:0,-r*.32,i?Math.sin(a)*r*.5:0);o.rotation.set((R()-.5)*.5,R()*PI*2,(R()-.5)*.6);g.add(o)}
  if(r>3.4){const o=model('mount'),s=r*.16;o.scale.set(s,s*(1.0+R()*.5),s);o.position.set(0,-r*.25,0);o.rotation.set(-.12,R()*6,.1);g.add(o);const b=model('mount');b.scale.copy(o.scale);b.position.copy(o.position);b.rotation.set(-.12,o.rotation.y+PI,-.1);g.add(b)}return g}
export function label(txt,col='#fff'){const c=document.createElement('canvas'),g=c.getContext('2d');c.width=512;c.height=96;g.font='600 46px Cabin, "Gill Sans", sans-serif';g.textAlign='center';g.textBaseline='middle';g.shadowColor='#000b';g.shadowBlur=14;g.fillStyle=col;g.fillText(txt,256,48,490);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,depthTest:false}));s.renderOrder=9;s.layers.set(1);s.scale.set(7,1.3,1);return s}
export function oldShip(name){const g=new THREE.Group,s=model('ship');s.scale.setScalar(.62);s.rotation.set(.46,PI/2+.3,.20,'YXZ');s.position.y=-1.1;const t=label(name);t.position.y=12.5;const l=halo('#bfe0ff',3,.5,1.4);l.position.set(0,3.6,1);g.add(s,l,t);g.userData.tag=t;return g}
export function smallWreck(name,friend){const g=new THREE.Group,h=boatClone();h.rotation.set(-.5,.4,.55);h.position.y=-.35;g.add(h,rod([.2,.1,-.8],[1.5,5.2,-2.4],.07,M.woodD,.04));const f=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.9,8,8),friend?M.flag:M.shipSail);const p=f.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*3+p.getY(i)*2.2)*.16);f.geometry.computeVertexNormals();f.position.set(1.95,3.7,-2.0);f.rotation.set(-.3,.6,-.28);
  const l=halo(friend?'#ff5fae':'#ffb870',3,.8,2);l.position.set(1.55,5.3,-2.4);const t=label(name,friend?'#ffd3e8':'#fff');t.position.y=6.9;g.add(f,l,t);g.userData.tag=t;return g}
export function buoy(){const g=new THREE.Group,b=model('buoy');b.scale.setScalar(1.7);g.add(b);const l=halo('#ff3b2a',4.5,.9,3);l.position.y=3.0;g.add(l);g.userData.light=l;return g}
export function item(v){const g=new THREE.Group,o=model(v>10?'chest':'crate');if(v>10)o.scale.setScalar(1.7);else o.scale.setScalar(1.9);o.position.y=v>10?-.45:-.28;g.add(o);
  if(v>10){g.add(rod([.5,.2,0],[.62,2.3,0],.02,M.woodD));const f=new THREE.Mesh(new THREE.PlaneGeometry(.75,.48,6,3),M.flag);f.position.set(1.0,2.02,0);g.add(f)}
  const h=halo(v>10?'#ff6fb4':'#ffc27a',v>10?3.2:2.4,.32,1.2);h.position.y=.8;g.add(h);g.userData.halo=h;return g}
export const beamM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,uniforms:{uB:{value:.2}},vertexShader:'varying vec2 vU;varying vec3 vN,vV;void main(){vU=uv;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',fragmentShader:'uniform float uB;varying vec2 vU;varying vec3 vN,vV;void main(){float e=abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(vec3(1.,.84,.58)*pow(clamp(vU.y,0.,1.),2.4)*pow(clamp(e,0.,1.),1.7)*uB,0.);}'});
const landM=dress(new THREE.MeshStandardMaterial({roughness:.95}),{key:'land',wet:1.5,fh:'uniform sampler2D gA,gB,uFoam;',uniforms:{gA:{value:TEX.grass_d},gB:{value:TEX.cliffside_d},uFoam:U.uFoam},
 map:`vec3 bw=pow(abs(normalize(vLn)),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 rk=texture2D(gB,vLp.zy*.075).rgb*bw.x+texture2D(gB,vLp.xz*.075).rgb*bw.y+texture2D(gB,vLp.xy*.075).rgb*bw.z;float mc=texture2D(uFoam,vLp.xz*.02).b;rk=mix(vec3(dot(rk,vec3(.33))),rk,.45)*.8;vec3 gr=texture2D(gA,vLp.xz*.09).rgb*mix(vec3(.62,.60,.55),vec3(.9,.85,.7),texture2D(uFoam,vLp.xz*.011+.4).b);
 float gm=smoothstep(.70,.86,normalize(vLn).y+(mc-.5)*.22)*smoothstep(1.8,3.6,vLp.y+(mc-.5)*3.);diffuseColor.rgb*=mix(rk,gr,gm);`});
export function island(seed,n){const g=new THREE.Group,S=touch?110:150,q=new THREE.PlaneGeometry(120,120,S,S);q.rotateX(-PI/2);const p=q.attributes.position;
  const R=(x,z)=>1-Math.abs(n3(x,seed,z)),hh=(x,z)=>{const r=Math.hypot(x,z*.9)/46,f=1-smooth(.12,1,r+n3(x*.05+seed,2,z*.05)*.17);return -4.5+f*(9+7*Math.abs(n3(x*.045,seed,z*.045))+3.2*R(x*.10,z*.10)+1.5*R(x*.27+4,z*.27)+.7*R(x*.71,z*.71+9)+.25*n3(x*1.9,0,z*1.9))};
  for(let i=0;i<p.count;i++)p.setY(i,hh(p.getX(i),p.getZ(i)));q.computeVertexNormals();g.add(new THREE.Mesh(q,landM));
  const r=rngOf(seed*31+7|0);
  for(const[x,z,k,a]of[[-34,-16,1.0,1.9],[-30,22,1.1,1.0],[2,40,1.2,.1],[-10,-38,1.15,3.1]]){const c=model(k>1.12?'cliff':'mount');const s=k>1.12?1.25:.8*k;c.scale.setScalar(s);c.position.set(x,Math.min(hh(x,z),1)-2,z);c.rotation.y=-a;g.add(c)}
  for(let i=0;i<9;i++){const a=2.2+r()*2.1,d=42+r()*7,b=model('boulder2');b.scale.setScalar(1.6+r()*2.4);b.position.set(Math.cos(a)*d,-.6,Math.sin(a)*d);b.rotation.y=r()*6;g.add(b)}
  // lighthouse
  const L=new THREE.Group,ly=hh(-6,2);L.position.set(-6,ly-.9,2);const pr=[[2.5,0],[2.35,1.2],[2.0,4],[1.72,8],[1.6,11],[1.95,11.5],[1.95,11.8]].map(v=>new THREE.Vector2(...v));L.add(new THREE.Mesh(new THREE.LatheGeometry(pr,40),M.plaster),cyl(1.86,2.02,2.6,plain('#7a231b',{roughness:.7}),0,5.4,0,40),cyl(2.15,2.05,.2,M.iron,0,11.9,0,32));
  for(let i=0;i<16;i++){const a=i/16*PI*2;L.add(rod([Math.cos(a)*2.05,12,Math.sin(a)*2.05],[Math.cos(a)*2.05,12.9,Math.sin(a)*2.05],.022,M.iron))}for(const y of[12.5,12.9]){const t=new THREE.Mesh(new THREE.TorusGeometry(2.05,.026,6,40),M.iron);t.rotation.x=PI/2;t.position.y=y;L.add(t)}
  L.add(cyl(1.12,1.12,.5,M.iron,0,12.2,0,20),cyl(.42,.42,1.3,M.glow,0,13.1,0,14),cyl(.12,1.42,.95,M.iron,0,14.4,0,24),cyl(.03,.05,1.1,M.iron,0,15.3,0,6));for(let i=0;i<8;i++){const a=i/8*PI*2;L.add(rod([Math.cos(a)*1.1,12.4,Math.sin(a)*1.1],[Math.cos(a)*1.1,13.95,Math.sin(a)*1.1],.035,M.iron))}
  for(const[y,a]of[[3,1.7],[6.9,2.2],[9.4,1.4]]){const w=box(.1,.75,.42,M.win,-Math.cos(a-PI/2)*0,y,0);w.position.set(-1.95+y*.045,y,.1);L.add(w)}
  const bm=new THREE.Group;bm.position.y=13.1;for(const s of[0,PI]){const b=new THREE.Mesh(new THREE.ConeGeometry(4.4,72,24,1,true),beamM);b.geometry.translate(0,-36,0);b.rotation.z=PI/2;const w=new THREE.Group;w.rotation.y=s;w.add(b);bm.add(w)}const lh=halo('#ffd28a',13,.9,2.4);lh.position.y=13.1;L.add(bm,lh);g.add(L);g.userData.beam=bm;
  for(let i=0;i<10;i++){const x=-31+r()*13,z=-19+i*4.1+r()*1.6,y=hh(x,z);if(y<1.2)continue;const h=new THREE.Group,w=3+r()*1.3,d=3.8+r()*1.4,t=2.3+r()*.8,m=r()<.55?M.plaster:M.plasterB;h.add(box(w,t+2.4,d,m,0,t/2-1.2,0));
    const rs=w*.72,ang=.72;for(const s of[-1,1]){const f=box(rs,.12,d+.5,M.roof,s*w*.27,t+w*.21,0);f.rotation.z=-s*ang;h.add(f)}const gs=new THREE.Shape;gs.moveTo(-w/2,0);gs.lineTo(w/2,0);gs.lineTo(0,w*.44);const gb=new THREE.Mesh(new THREE.ExtrudeGeometry(gs,{depth:d,bevelEnabled:false}),m);gb.position.set(0,t,-d/2);h.add(gb);
    h.add(box(.5,1.3,.5,M.plasterB,w*.12,t+w*.45,d*.3));for(const e of[-.9,.8]){h.add(box(.06,.72,.5,M.win,-w/2-.01,t*.55,e),box(.1,.08,.66,M.woodD,-w/2-.03,t*.55-.42,e),box(.09,.74,.05,M.woodD,-w/2-.03,t*.55,e))}h.add(box(.06,1.5,.7,M.woodD,-w/2-.02,.75,0));h.position.set(x,y,z);h.rotation.y=(r()-.5)*.6;g.add(h)}
  const px=-46;for(const i of[0,1]){const w=model('pier');w.rotation.y=PI/2;w.position.set(px-3+i*13.4,-.55,5);g.add(w)}const pl=halo('#ffb05c',5,.9,2);pl.position.set(-53.4,5.4,5);g.add(pl);
  const t=label('Harbour '+n);t.scale.set(17,3.2,1);t.position.set(-22,20,0);g.add(t);g.userData.tag=t;return g}
/* whale */
export const whale=new THREE.Group;{const q=new THREE.CapsuleGeometry(1,1,40,48),p=q.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const t=clamp((y+1.5)/3,0,1),a=Math.atan2(z,x);const r=1.62*Math.pow(Math.sin(PI*Math.pow(clamp(t,.002,.998),.62)),.72)*(1-.42*t)+.14*t;const jaw=t<.42?1-.22*smooth(.42,0,t)*(Math.sin(a)<0?1:0):1;const c=Math.cos(a)*r*(t<.3?1.0:1),s=Math.sin(a)*r*jaw;p.setXYZ(i,c,s*.98+(t<.4?Math.sin(a)<-.2?Math.sin(a*26)*.035:0:0)+(t>.86?(t-.86)*1.2:0),t*13.5-5.4)}q.computeVertexNormals();whale.add(new THREE.Mesh(q,M.whale));
 const fin=(pts,th)=>{const s=new THREE.Shape;s.moveTo(...pts[0]);s.splineThru(pts.slice(1).map(v=>new THREE.Vector2(...v)));const g=new THREE.ExtrudeGeometry(s,{depth:th,bevelEnabled:true,bevelSize:.07,bevelThickness:.07,bevelSegments:3,curveSegments:24});g.rotateX(PI/2);g.computeVertexNormals();return new THREE.Mesh(g,M.whale)};
 for(const s of[-1,1]){const f=fin([[0,0],[s*.9,-.15],[s*2.1,.35],[s*2.5,.95],[s*1.6,.7],[s*.7,.75],[0,.9],[0,0]],.05);f.position.set(0,.28,7.7);whale.add(f);const w=fin([[0,0],[s*1.5,.25],[s*3.3,1.35],[s*4.2,2.5],[s*3.1,2.2],[s*1.4,1.35],[0,1.0],[0,0]],.09);w.position.set(s*1.15,-.55,-2.1);w.rotation.set(0,0,-s*.42);whale.add(w)}
 const d=fin([[0,0],[.35,.1],[.5,.7],[.25,.75],[0,.9],[0,0]],.06);d.rotation.z=PI/2;d.position.set(.03,1.0,2.7);whale.add(d)}
whale.visible=false;scene.add(whale);
export const world=new THREE.Group;scene.add(world);

/* ---------- film: mirror pass, bloom, lens water, grain ---------- */
let W=1,H=1,main3=null,mir=null,bl=[];export let tier=3;let dpr=Math.min(devicePixelRatio||1,1.5);const maxDpr=Math.min(devicePixelRatio||1,touch?1.75:2);
const down=pass('varying vec2 vUv;uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=texture2D(t,vUv+p*vec2(1.,1.)).rgb+texture2D(t,vUv+p*vec2(-1.,1.)).rgb+texture2D(t,vUv+p*vec2(1.,-1.)).rgb+texture2D(t,vUv+p*vec2(-1.,-1.)).rgb;c*=.25;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);if(k>.5)c=min(c,vec3(12.));gl_FragColor=vec4(c,1.);}',{t:{value:null},p:{value:new THREE.Vector2},k:{value:0}});
const upM=pass('varying vec2 vUv;uniform sampler2D t;uniform vec2 p;uniform float a;void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=(texture2D(t,vUv+p*vec2(1.,0.)).rgb+texture2D(t,vUv-p*vec2(1.,0.)).rgb+texture2D(t,vUv+p*vec2(0.,1.)).rgb+texture2D(t,vUv-p*vec2(0.,1.)).rgb)*2.;c+=texture2D(t,vUv+p).rgb+texture2D(t,vUv-p).rgb+texture2D(t,vUv+p*vec2(1.,-1.)).rgb+texture2D(t,vUv+p*vec2(-1.,1.)).rgb;gl_FragColor=vec4(c/16.*a,1.);}',{t:{value:null},p:{value:new THREE.Vector2},a:{value:1}},{blending:THREE.AdditiveBlending,transparent:true});
export const film=new THREE.ShaderMaterial({vertexShader:FV,depthTest:false,depthWrite:false,uniforms:{t:{value:null},b:{value:null},ex:{value:1},tint:{value:new THREE.Color(1,1,1)},time:{value:0},wet:{value:0},asp:{value:1},fade:{value:0}},
 fragmentShader:`varying vec2 vUv;uniform sampler2D t,b;uniform float ex,time,wet,asp,fade;uniform vec3 tint;
 vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
 vec3 drops(vec2 u,float s,float th){vec2 g=u*vec2(asp,1.)*s;vec2 id=floor(g);vec3 r=h3(id);vec2 f=fract(g)-.5-(r.xy-.5)*.55;float life=fract(time*(.06+r.z*.09)+r.x*7.);float on=step(1.-th,r.z)*smoothstep(0.,.04,life)*(1.-smoothstep(.5,.95,life));f.y*=.85;f.y+=life*.12;float R=(.05+.13*r.y*r.y)*on;f.x+=sin(f.y*9.+r.x*20.)*R*.07;float d=length(f*vec2(1.+r.x*.15,.88-r.x*.1));float m=R>.001?smoothstep(R,R*.75,d):0.;return vec3(f/max(R,.001)*m,m);}
 void main(){vec2 uv=vUv;vec2 c=uv-.5;float bl=0.;
  if(wet>.01){vec3 d=drops(uv,7.,wet*.2)+drops(uv+.37,9.,wet*.28)+drops(uv+.71,19.,wet*.42);uv-=d.xy*.035*min(d.z,1.);bl=min(d.z,1.);}
  float ca=dot(c,c)*.0035;vec3 col=vec3(texture2D(t,uv+c*ca).r,texture2D(t,uv).g,texture2D(t,uv-c*ca).b);vec3 bm=texture2D(b,uv).rgb;col=mix(col,bm,.085+bl*.10);
  col*=ex*tint;col*=1.-smoothstep(.25,1.05,length(c*vec2(.95,1.1)))*.5;
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  vec3 k=gl_FragColor.rgb;float l=dot(k,vec3(.2126,.7152,.0722));k=mix(vec3(l),k,1.32);k=max(k,0.);k=pow(k,vec3(1.18))*1.12;
  gl_FragColor=vec4(k,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(h3(gl_FragCoord.xy+fract(time)*61.).x-.5)*.032*(1.-l*.6);gl_FragColor.rgb*=1.-fade;}`});
export function size(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?66:54;cam.updateProjectionMatrix();W=Math.max(2,w*dpr|0);H=Math.max(2,h*dpr|0);
  for(const r of[main3,mir,...bl])r&&r.dispose();main3=rt(W,H,{depthBuffer:true,samples:tier<1?0:touch?2:4});mir=rt(W>>1,H>>1,{depthBuffer:true});uMirT.value=mir.texture;bl=[];for(let i=1;i<6;i++)bl.push(rt(Math.max(2,W>>i),Math.max(2,H>>i)));film.uniforms.asp.value=w/h;uPx.value=H*(w<h?.77:.98)}
addEventListener('resize',size);size();
/* trade sharpness, then extras, for smoothness on slower phones */
export function pace(a){const was=dpr,wt=tier;if(a>.026){if(dpr>.85)dpr=Math.max(.8,dpr*.82);else if(tier>0)tier--;else dpr=Math.max(.55,dpr*.85)}else if(a<.0172&&tier===3&&dpr<maxDpr)dpr=Math.min(maxDpr,dpr*1.07);
  uMirOn.value=tier>1?1:0;if(wt!==tier&&tier<1){sunL.castShadow=false;uShOn.value=0}if(Math.abs(was-dpr)>.01||wt!==tier)size()}
const mc=new THREE.PerspectiveCamera;mc.matrixAutoUpdate=false;const hide=[sea,dome,wake,spray,rain],mm=new THREE.Matrix4,fx=new THREE.Matrix4().makeScale(-1,1,1);
export function render(T,dt){boat.updateMatrixWorld();uBoat.value.copy(boat.matrixWorld).invert();
  U.uT.value=T;film.uniforms.time.value=T%600;
  if(dt>0){[aRT,aRT2]=[aRT2,aRT];simA.uniforms.prev.value=aRT2.texture;simA.uniforms.dt.value=Math.min(dt,.05);blit(simA,aRT);blit(simB,bRT)}U.uA.value=aRT.texture;U.uB.value=bRT.texture;
  sunL.target.position.copy(boat.position).add(V3(0,2,0));sunL.position.copy(sunL.target.position).addScaledVector(U.uSun.value,45);
  if(sunL.castShadow&&sunL.shadow.map){uShT.value=sunL.shadow.map.texture;uShM.value.copy(sunL.shadow.matrix);uShOn.value=1}else uShOn.value=0;
  cam.updateMatrixWorld();
  if(uMirOn.value){const y=boat.position.y+.0;U.uMirY.value=y-.12; // the world upside-down, for reflections of the boat and rocks
    mm.set(1,0,0,0, 0,-1,0,2*y, 0,0,1,0, 0,0,0,1);mc.matrixWorld.copy(cam.matrixWorld).premultiply(mm).multiply(fx);mc.matrixWorldInverse.copy(mc.matrixWorld).invert();mc.projectionMatrix.copy(cam.projectionMatrix);mc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    uMirVP.value.multiplyMatrices(mc.projectionMatrix,mc.matrixWorldInverse);const v=hide.map(o=>o.visible);hide.forEach(o=>o.visible=false);U.uMir.value=1;const a=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
    renderer.setRenderTarget(mir);renderer.clear();mc.matrixWorldAutoUpdate=false;renderer.render(scene,mc);renderer.shadowMap.autoUpdate=a;U.uMir.value=0;hide.forEach((o,i)=>o.visible=v[i])}
  renderer.setRenderTarget(main3);renderer.clear();renderer.render(scene,cam);
  let src=main3;for(let i=0;i<5;i++){down.uniforms.t.value=src.texture;down.uniforms.p.value.set(.5/src.width,.5/src.height);down.uniforms.k.value=i?0:1;blit(down,bl[i]);src=bl[i]}
  for(let i=4;i>0;i--){upM.uniforms.t.value=bl[i].texture;upM.uniforms.p.value.set(1/bl[i].width,1/bl[i].height);upM.uniforms.a.value=.85;blit(upM,bl[i-1])}
  film.uniforms.t.value=main3.texture;film.uniforms.b.value=bl[0].texture;blit(film,null)}
export const setO=(x,z)=>uO.value.set(Math.round(x*2)/2,Math.round(z*2)/2);
export const lampLook=(i)=>{lamp.intensity=i*.62;lampH.material.opacity=Math.min(1,.05+i*.10);U.uLampI.value=i*.26;beamM.uniforms.uB.value=i>1?.42:.07};
export const dbg=()=>({main3,sea,dome,wake,spray,rain,world,boat,whale,scene});
