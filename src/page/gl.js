// A small WebGL2 renderer: sun with shadows, reflecting water, sky with clouds, fog and a soft glow. No libraries.
import { mul, persp, look, ortho, inv } from './math.js';
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform sampler2D uN;float vn(vec2 p){return texture(uN,p/64.).r;}
float fbm(vec2 p){return texture(uN,p/32.).g;}`;
const COMMON = `#version 300 es
precision highp float;precision highp sampler2DShadow;
uniform vec3 uEye,uSun,uSunC,uAmb,uGnd,uZen,uHor,uFogC;uniform float uFog,uTime,uSea,uSnow,uExp,uCloud,uNight,uGlowSun,uNear;
${NOISE}
vec3 tone(vec3 c){c*=uExp;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 skyAt(vec3 d,float clouds){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(y,.48));float s=max(dot(d,uSun),0.);c+=uSunC*(pow(s,7.)*.13+pow(s,60.)*.28)*uGlowSun;c+=uSunC*smoothstep(.99935,.9997,s)*mix(9.,2.5,uNight);
if(clouds>0.&&d.y>.015){vec2 p=d.xz/(d.y+.12)*1.15+uTime*.006;float n=fbm(p),m=fbm(p+uSun.xz*.22+.05);float a=smoothstep(1.-uCloud,1.38-uCloud*.75,n+.18)*smoothstep(.015,.17,d.y);vec3 lit=mix(uAmb*1.25+uHor*.25,uSunC*.62+uHor*.55,clamp(.55+(n-m)*2.6,0.,1.));c=mix(c,lit,a*.9);}
if(uNight>.5&&d.y>0.){vec2 sp=d.xy/abs(d.z)*46.,g=floor(sp);float r=h21(g);vec2 so=fract(sp)-.2-.6*vec2(h21(g+7.),h21(g+11.));c+=vec3(.75,.85,1.1)*step(.86,r)*(.25+1.2*pow(h21(g+3.),4.))*smoothstep(.075,.01,length(so))*smoothstep(0.02,.25,d.y);}return c;}
vec3 fogged(vec3 c,vec3 w){vec3 v=w-uEye;float d=length(v);v/=d;d=max(d-uNear,0.);float low=exp(-max(w.y-uSea,0.)*.07);float f=1.-exp(-d*uFog*(.55+low));float s=max(dot(v,uSun),0.);return mix(c,uFogC+uSunC*pow(s,6.)*.22*uGlowSun,clamp(f,0.,1.));}
`;
const VS = `#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in float m;layout(location=4)in vec2 t;
uniform mat4 uVP,uSH;out vec3 W,N,C;out vec2 T;flat out float M;out float G;out vec4 S;uniform float uTime,uWind;
void main(){vec3 q=p;float k=floor(m+.001);if(k==8.){float a=sin(uTime*1.7+q.x*.4+q.z*.3)+.5*sin(uTime*3.1+q.x);q.x+=a*t.y*(.03+uWind*.12)+uWind*t.y*.12;}W=q;N=n;C=c;M=k;G=m-k;T=t;S=uSH*vec4(q,1.);gl_Position=uVP*vec4(q,1.);}`;
const FS = COMMON + `in vec3 W,N,C;in vec2 T;flat in float M;in float G;in vec4 S;out vec4 o;uniform sampler2DShadow uShadow;uniform float uClip;uniform vec4 uLamp[6];uniform int uLampN;uniform vec3 uLampC;
float shade(vec3 n){vec3 s=S.xyz/S.w*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||s.z>1.)return 1.;s.z-=.0011+.0016*(1.-max(dot(n,uSun),0.));float a=0.,e=1./2048.;for(int i=0;i<4;i++){vec2 q=vec2(i&1,i>>1)*2.-1.;a+=texture(uShadow,vec3(s.xy+q*e*.75,s.z));}return a*.25;}
void main(){if(uClip>.5&&W.y<uSea-.05)discard;vec3 n=normalize(N),a=C,v=normalize(uEye-W);float rough=.9,spec=.12,metal=0.,em=0.;int m=int(M+.5);
if(m==1){float g=fbm(vec2(T.x*1.3,T.y*16.)),k=vn(vec2(T.x*4.,T.y*70.));a*=.66+.42*g+.2*k;a=mix(a,a*vec3(.55,.48,.42),smoothstep(.72,.8,fbm(T*vec2(.7,3.)+9.)));n=normalize(n+vec3(0,(k-.5)*.22,(g-.5)*.2));spec=.16;rough=.75;}
else if(m==2){float g=fbm(T*vec2(3.,5.)),r=smoothstep(.56,.74,fbm(T*vec2(1.1,2.2)+W.x*.13));a=mix(a*(.85+.3*g),vec3(.26,.115,.055)*(.7+g*.8),r*.55);spec=mix(.75,.12,r);rough=mix(.34,.85,r);metal=.35*(1.-r);vec2 q=vec2(fract(T.x*2.2)-.5,abs(fract(T.y)-.5)-.32);float b=smoothstep(.085,.05,length(q*vec2(.46,.4)));a*=1.+b*.35;n=normalize(n+vec3(q.x,q.y,0)*b*3.);}
else if(m==3||m==9){vec3 b=abs(N);b=pow(b,vec3(4.));b/=b.x+b.y+b.z;float s1=fbm(vec2(W.z,W.y)*.55)*b.x+fbm(W.xz*.55)*b.y+fbm(W.xy*.55)*b.z,s2=fbm(vec2(W.z,W.y)*2.6)*b.x+fbm(W.xz*2.6)*b.y+fbm(W.xy*2.6)*b.z;
 if(m==3){float st=W.y*1.15+s1*.75+fbm(W.xz*.05)*4.;float band=vn(vec2(st,2.)),fine=vn(vec2(st*5.5,7.)),cr=smoothstep(.0,.055,abs(fbm(vec2(W.x+W.z,W.y*.45)*.9)-.47));a=mix(a,a.gbr*vec3(.8,1.05,1.),.25*vn(vec2(st*.6,31.)));float up=smoothstep(.55,.85,N.y);a*=mix(vec3(.62,.55,.55),vec3(1.16,1.06,.98),band)*(.66+.5*fine)*(.4+1.1*s2)*(.62+.38*cr);float wet=smoothstep(1.6,.1,W.y-uSea);a*=1.-wet*.55;spec=.08+wet*.5;rough=mix(.95,.35,wet);n=normalize(n+vec3(s2-.45,(fine-.5)*1.3,s1-.45)*vec3(1.2,.75,1.2));a=mix(a,a*1.15,up);}
 else{vec2 u=T;u.x+=.5*mod(floor(u.y*1.6),2.);vec2 f=vec2(fract(u.x*.8),fract(u.y*1.6));float j=smoothstep(.0,.07,f.x)*smoothstep(1.,.93,f.x)*smoothstep(0.,.09,f.y)*smoothstep(1.,.91,f.y);float id=h21(floor(vec2(u.x*.8,u.y*1.6)));a*=(.35+.65*j)*(.78+.3*id)*(.65+.7*s2);float wet=smoothstep(1.4,.1,W.y-uSea);a*=1.-wet*.5;n=normalize(n+(vec3(s2,s1,s2)-.5)*.5);}}
else if(m==4){float g=fbm(W.xz*.35),k=vn(W.xz*5.),d=smoothstep(.5,.68,fbm(W.xz*.13+3.)+(.86-N.y)*1.2);float k3=vn(W.xz*17.);a=mix(a*(.42+.5*g+.3*k+.32*k3),uGnd*(.8+.6*k),d*.8);n=normalize(n+vec3(vn(W.xz*3.)-.5,0,k-.5)*.45);spec=.03;}
else if(m==5){float pl=T.x*3.1,f=fract(pl),j=smoothstep(0.,.06,f)*smoothstep(1.,.94,f),id=h21(vec2(floor(pl),3.)),g=fbm(vec2(T.x*2.+id*9.,T.y*1.1)*vec2(9.,1.4));a*=(.3+.7*j)*(.7+.35*id)*(.68+.5*g);float tr=smoothstep(.5,.2,abs(abs(T.y)-.95));a*=1.-tr*.22;n=normalize(n+vec3((g-.5)*.2,0,0));spec=.1;}
else if(m==6){rough=.08;spec=1.;a*=.5;}
else if(m==7){em=1.;}
else if(m==8){float k=vn(W.xy*4.5+W.z*3.),k2=vn(W.zy*11.+W.x*7.);a*=(.35+.8*k)*(.55+.8*k2);a*=.5+.6*clamp(T.x,0.,1.);n=normalize(n+vec3(vn(W.zy*7.)-.5,k2-.35,vn(W.xy*7.+9.)-.5)*1.5);spec=.03;}
else if(m==10){rough=.22;spec=.8;}
else if(m==12){float e=2.5;vec2 q=W.xy*vec2(.035,.05)+W.z*.013;float g=fbm(q),gx=fbm(q+vec2(.06,0.)),gy=fbm(q+vec2(0.,.06));n=normalize(vec3((g-gx)*9.,.45+(g-gy)*7.,.75));float tr=smoothstep(.42,.6,fbm(q*2.6)+(.5-T.y)*.35);a=mix(uGnd*vec3(.75,.7,.75),a,tr)*(.65+.7*g);spec=0.;}
else if(m==11){float g=fbm(W.xz*2.2),k=vn(W.xz*14.);a*=.75+.3*g+.2*k;spec=.05;}
if(uSnow>0.&&m!=7&&m!=6){float s=smoothstep(.45,.8,N.y+(fbm(W.xz*1.3)-.5)*.5)*uSnow;if(m==1||m==2||m==5||m==10)s*=.55;a=mix(a,vec3(.86,.9,.97),s);spec=mix(spec,.2,s);}
float nl=max(dot(n,uSun),0.),sh=nl>0.?shade(normalize(N)):0.;if(m==8)nl=nl*.75+.18*max(0.,dot(-v,uSun)+.4);vec3 hv=normalize(uSun+v);float pw=mix(140.,6.,rough),sp=pow(max(dot(n,hv),0.),pw)*spec*(.4+pw*.012);
vec3 r=reflect(-v,n);float fr=pow(1.-max(dot(n,v),0.),4.);vec3 env=mix(uGnd*uAmb*1.3,mix(uHor,uZen,clamp(r.y,0.,1.)),smoothstep(-.12,.2,r.y));
vec3 amb=mix(uGnd*.55*(uAmb+uSunC*.12),uAmb,n.y*.5+.5);float ao=mix(1.,clamp((W.y-uSea+3.)/9.,.45,1.),step(abs(float(m)-3.),.1));
vec3 c=a*(uSunC*nl*sh+amb*ao)*(1.-metal*.4)+uSunC*sp*sh*mix(vec3(1),a*2.,metal)+env*(fr*.55+metal*.25)*spec*(1.-rough)*ao;
for(int i=0;i<uLampN;i++){vec3 l=uLamp[i].xyz-W;float d2=dot(l,l);l/=sqrt(d2);c+=a*uLampC*uLamp[i].w*max(dot(n,l)*.8+.2,0.)/(1.+d2*.16);}
if(em>.5)c=C*1.75;c+=C*G*2.6;c=fogged(c,W);o=vec4(tone(c),1.);}`;
const SKYV = `#version 300 es
precision highp float;out vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p;gl_Position=vec4(p,.99999,1.);}`;
const SKYF = COMMON + `in vec2 u;out vec4 o;uniform mat4 uIVP;uniform float uFlip;void main(){vec4 a=uIVP*vec4(u,1,1),b=uIVP*vec4(u,-1,1);vec3 d=normalize(a.xyz/a.w-b.xyz/b.w);if(uFlip>.5)d.y=-d.y;d.y=max(d.y,.0);vec3 c=skyAt(normalize(d),1.);c=mix(uFogC,c,smoothstep(0.,.16,d.y));o=vec4(tone(c),1.);}`;
const WATV = `#version 300 es
precision highp float;layout(location=0)in vec3 p;uniform mat4 uVP;out vec3 W;out vec4 Q;void main(){W=p;Q=uVP*vec4(p,1.);gl_Position=Q;}`;
const WATF = COMMON + `in vec3 W;in vec4 Q;out vec4 o;uniform sampler2D uRef;uniform sampler2DShadow uShadow;uniform mat4 uSH;uniform vec4 uRing[10];uniform vec3 uDeepC;uniform float uRough;
float hgt(vec2 p){float t=uTime;return vn(p*.5+vec2(t*.22,t*.55))*.6+vn(p*1.3+vec2(-t*.4,t*.8))*.3+vn(p*3.1+vec2(t*.6,t*1.2))*.13;}
void main(){vec2 p=W.xz*vec2(1.,.62);float e=.09,h=hgt(p),dist=length(uEye-W);vec2 g=vec2(hgt(p+vec2(e,0))-h,hgt(p+vec2(0,e))-h)/e*uRough/(1.+dist*.004);float foam=0.;
for(int i=0;i<10;i++){float age=uRing[i].z;if(age<=0.)continue;vec2 d=W.xz-uRing[i].xy;float l=length(d),r=age*4.2,w=exp(-pow((l-r)*1.1,2.))*uRing[i].w*exp(-age*1.1);g+=d/(l+.01)*w*sin((l-r)*5.)*1.6;foam+=w*.5+exp(-l*l*.35)*uRing[i].w*exp(-age*1.6)*.7;}
vec3 n=normalize(vec3(-g.x,1.,-g.y)),v=normalize(uEye-W);float f=.03+.97*pow(1.-max(dot(n,v),0.),4.5);vec2 s=Q.xy/Q.w*.5+.5;s+=n.xz*vec2(.055,.09);vec3 r=texture(uRef,clamp(s,.002,.998)).rgb;r=pow(r,vec3(2.2));r=r/(1.02-r*.9)*.62/uExp*1.3;
vec4 q=uSH*vec4(W,1.);q.xyz=q.xyz*.5+.5;float sh=(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)?texture(uShadow,vec3(q.xy,q.z-.002)):1.;
vec3 deep=uDeepC*(uAmb*1.2+uSunC*.35*sh);vec3 c=mix(deep,r,clamp(f*1.15+.12,0.,1.));vec3 hv=normalize(uSun+v);c+=uSunC*pow(max(dot(n,hv),0.),380.)*7.*sh;
float st=smoothstep(.62,.8,fbm(vec2(W.x*.55,W.z*.12-uTime*.35)));c+=vec3(.5)*(uAmb+uSunC*.3)*(st*.10+foam);c=fogged(c,W);o=vec4(tone(c),1.);}`;
const DEPV = `#version 300 es
layout(location=0)in vec3 p;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(p,1.);}`;
const DEPF = `#version 300 es
precision mediump float;void main(){}`;
const PARV = `#version 300 es
precision highp float;layout(location=0)in vec4 p;layout(location=1)in vec4 c;uniform mat4 uVP;uniform float uPx;out vec4 C;void main(){gl_Position=uVP*vec4(p.xyz,1.);gl_PointSize=clamp(p.w*uPx/gl_Position.w,1.,220.);C=c;}`;
const PARF = COMMON + `in vec4 C;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float hard=step(1.,C.a);float a=hard>.5?1.-smoothstep(.6,1.,r):(1.-r)*(1.-r)*C.a;o=vec4(tone(C.rgb*(uAmb*1.1+uSunC*.5)),a);}`;
const POST = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D uA,uB;uniform vec2 uD;uniform float uMode,uTime,uTint;
void main(){vec2 s=u*.5+.5;if(uMode<.5){vec3 c=texture(uA,s).rgb;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(.8,1.,l),1.);return;}
if(uMode<1.5){vec3 c=texture(uA,s).rgb*.227;float w[4]=float[4](.194,.121,.054,.016);for(int i=0;i<4;i++){vec2 d=uD*(float(i)*1.5+1.4);c+=(texture(uA,s+d).rgb+texture(uA,s-d).rgb)*w[i];}o=vec4(c,1.);return;}
vec3 c=texture(uA,s).rgb,b=texture(uB,s).rgb;c=1.-(1.-c)*(1.-b*.6);float v=dot(u*vec2(.62,.7),u*vec2(.62,.7));c*=1.-v*.42;c=mix(c,c*c*(3.-2.*c),.32);c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2))+uTime)*43758.5)-.5)*.014;o=vec4(c,1.);}`;

// Noise is worked out once into a picture that repeats: plain in red, four layers in green
function noise() { const N = 512, d = new Float32Array(N * N * 4), h = (x, y, s) => { const q = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return q - Math.floor(q); }, v = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g), a = (i, j) => h(i % p, j % p, s); return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - w) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * w; }; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, u = x / N, w = y / N; d[o] = v(u * 64, w * 64, 64, 1); d[o + 1] = v(u * 32, w * 32, 32, 2) * 0.5 + v(u * 64, w * 64, 64, 3) * 0.25 + v(u * 128, w * 128, 128, 4) * 0.125 + v(u * 256, w * 256, 256, 5) * 0.0625; } const all = [d]; for (let n = N / 2; n >= 1; n /= 2) { const p = all[all.length - 1], q = new Float32Array(n * n * 4), w = n * 2; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 2; c++) q[(y * n + x) * 4 + c] = (p[(y * 2 * w + x * 2) * 4 + c] + p[(y * 2 * w + x * 2 + 1) * 4 + c] + p[((y * 2 + 1) * w + x * 2) * 4 + c] + p[((y * 2 + 1) * w + x * 2 + 1) * 4 + c]) / 4; all.push(q); } return all; }
let baked = null;
export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const P = { main: prog(VS, FS), sky: prog(SKYV, SKYF), water: prog(WATV, WATF), depth: prog(DEPV, DEPF), part: prog(PARV, PARF), post: prog(SKYV, POST) };
  const tex = (w, h, f = gl.RGBA8, s = gl.RGBA, t = gl.UNSIGNED_BYTE, fl = gl.LINEAR) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, s, t, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, fl], [gl.TEXTURE_MAG_FILTER, fl], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
  const target = (w, h, depth) => { const t = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let r = null; if (depth) { r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); } return { t, f, r, w, h }; };
  const drop = q => { if (!q) return; if (q.t) gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); if (q.r) gl.deleteRenderbuffer(q.r); if (q.c) gl.deleteRenderbuffer(q.c); };
  const SZ = 2048, shT = tex(SZ, SZ, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shT, 0); gl.drawBuffers([gl.NONE]);
  const nT = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, nT); (baked || (baked = noise())).forEach((d, i) => gl.texImage2D(gl.TEXTURE_2D, i, gl.RGBA16F, 512 >> i, 512 >> i, 0, gl.RGBA, gl.FLOAT, d)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.activeTexture(gl.TEXTURE0);
  // shadows of things that never move are drawn once and copied
  const still = gl.createFramebuffer(), stT = tex(SZ, SZ, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, still); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, stT, 0); gl.drawBuffers([gl.NONE]); let stKey = null;
  const none = gl.createVertexArray(); let R = null, w = 0, h = 0;
  const size = (W, H) => { W = Math.max(8, W | 0); H = Math.max(8, H | 0); if (R && W === w && H === h) return; if (R) for (const k in R) drop(R[k]); w = W; h = H; canvas.width = w; canvas.height = h; const ms = { f: gl.createFramebuffer(), c: gl.createRenderbuffer(), r: gl.createRenderbuffer() }, n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); gl.bindRenderbuffer(gl.RENDERBUFFER, ms.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.c); gl.bindRenderbuffer(gl.RENDERBUFFER, ms.r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ms.r);
    R = { ms, full: target(w, h), ref: target(w * 0.42 | 0, h * 0.42 | 0, true), a: target(w >> 2, h >> 2), b: target(w >> 2, h >> 2) }; };
  // Meshes: 12 numbers a corner: place, direction, colour, material, texture place
  const mesh = (data, dyn) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); [[3, 0], [3, 12], [3, 24], [1, 36], [2, 40]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, o); }); gl.bindVertexArray(null); return { v, b, n: data ? data.length / 12 : 0, dyn }; };
  const fill = (m, data, len) => { gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, len), gl.DYNAMIC_DRAW); m.n = len / 12; };
  const pv = gl.createVertexArray(), pb = gl.createBuffer(); gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pb); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
  const wv = gl.createVertexArray(), wb = gl.createBuffer(); gl.bindVertexArray(wv); gl.bindBuffer(gl.ARRAY_BUFFER, wb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); let seaY = null;
  const common = (u, E, eye, t, clip) => { if (u.uN) gl.uniform1i(u.uN, 2); gl.uniform3fv(u.uEye, eye); for (const [k, v] of [['uSun', E.sun], ['uSunC', E.sunC], ['uAmb', E.amb], ['uGnd', E.gnd], ['uZen', E.zen], ['uHor', E.hor], ['uFogC', E.fogC]]) if (u[k]) gl.uniform3fv(u[k], v); for (const [k, v] of [['uFog', E.fog], ['uTime', t], ['uSea', E.sea], ['uSnow', E.snow || 0], ['uExp', E.exp], ['uCloud', E.cloud], ['uNight', E.night || 0], ['uGlowSun', E.glow ?? 1], ['uNear', E.near || 0], ['uWind', E.wind || 0], ['uClip', clip ? 1 : 0]]) if (u[k]) gl.uniform1f(u[k], v); };
  function frame(o) {
    const { E, meshes, cam, t, parts, lamps, rings, box } = o; if (gl.isContextLost()) return;
    const V = look(cam.eye, cam.at), PR = persp(cam.fov, w / h, 1, 900), VP = mul(PR, V); if (cam.shift) { VP[0] += cam.shift[0] * VP[3]; VP[4] += cam.shift[0] * VP[7]; VP[8] += cam.shift[0] * VP[11]; VP[12] += cam.shift[0] * VP[15]; VP[1] += cam.shift[1] * VP[3]; VP[5] += cam.shift[1] * VP[7]; VP[9] += cam.shift[1] * VP[11]; VP[13] += cam.shift[1] * VP[15]; }
    const c = box.at, L = look([c[0] + E.sun[0] * 120, c[1] + E.sun[1] * 120, c[2] + E.sun[2] * 120], c), SH = mul(ortho(box.r, box.r * 0.8, 10, 260), L);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    const cast = list => { for (const m of list) if (m.n) { gl.bindVertexArray(m.v); gl.drawArrays(gl.TRIANGLES, 0, m.n); } }; gl.viewport(0, 0, SZ, SZ); gl.useProgram(P.depth.p); gl.uniformMatrix4fv(P.depth.u.uVP, false, SH); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); const fx = meshes.find(m => !m.dyn); if (stKey !== fx) { stKey = fx; gl.bindFramebuffer(gl.FRAMEBUFFER, still); gl.clear(gl.DEPTH_BUFFER_BIT); cast(meshes.filter(m => !m.dyn)); } gl.bindFramebuffer(gl.READ_FRAMEBUFFER, still); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, shF); gl.blitFramebuffer(0, 0, SZ, SZ, 0, 0, SZ, SZ, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); cast(meshes.filter(m => m.dyn)); gl.disable(gl.POLYGON_OFFSET_FILL);
    const lampA = new Float32Array(24); lamps.slice(0, 6).forEach((l, i) => lampA.set(l, i * 4));
    const world = (vp, eye, clip) => { gl.useProgram(P.main.p); const u = P.main.u; common(u, E, eye, t, clip); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uSH, false, SH); gl.uniform4fv(u.uLamp, lampA); gl.uniform1i(u.uLampN, Math.min(6, lamps.length)); gl.uniform3fv(u.uLampC, E.lampC || [1.6, 1, 0.5]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shT); gl.uniform1i(u.uShadow, 0); for (const m of meshes) if (m.n) { gl.bindVertexArray(m.v); gl.drawArrays(gl.TRIANGLES, 0, m.n); }
      gl.useProgram(P.sky.p); common(P.sky.u, E, eye, t); gl.uniformMatrix4fv(P.sky.u.uIVP, false, inv(vp)); gl.uniform1f(P.sky.u.uFlip, 0); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    // the scene upside down, for the water
    if (E.water !== false) { const s = E.sea, F = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * s, 0, 1]), vp2 = mul(VP, F); gl.bindFramebuffer(gl.FRAMEBUFFER, R.ref.f); gl.viewport(0, 0, R.ref.w, R.ref.h); gl.clear(gl.DEPTH_BUFFER_BIT); world(vp2, [cam.eye[0], 2 * s - cam.eye[1], cam.eye[2]], true); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.ms.f); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); world(VP, cam.eye, false);
    { const u = P.water.u; gl.useProgram(P.water.p); common(u, E, cam.eye, t); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uSH, false, SH); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.ref.t); gl.uniform1i(u.uRef, 1); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uShadow, 0); gl.uniform3fv(u.uDeepC, E.deep); gl.uniform1f(u.uRough, E.rough || 0.5); const ra = new Float32Array(40); rings.slice(-10).forEach((q, i) => ra.set(q, i * 4)); gl.uniform4fv(u.uRing, ra); if (seaY !== E.sea) { seaY = E.sea; const a = 420, y = seaY; gl.bindBuffer(gl.ARRAY_BUFFER, wb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-a, y, 240, a, y, 240, a, y, -a, -a, y, 240, a, y, -a, -a, y, -a]), gl.STATIC_DRAW); } gl.bindVertexArray(wv); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    if (parts.n) { gl.useProgram(P.part.p); common(P.part.u, E, cam.eye, t); gl.uniformMatrix4fv(P.part.u.uVP, false, VP); gl.uniform1f(P.part.u.uPx, h / Math.tan(cam.fov / 2)); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, parts.a.subarray(0, parts.n * 8), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, parts.n); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.full.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST);
    const u = P.post.u, pass = (to, a, b, mode, d) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : w, to ? to.h : h); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b || a); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.uniform1f(u.uMode, mode); gl.uniform2fv(u.uD, d || [0, 0]); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    gl.useProgram(P.post.p); gl.bindVertexArray(none); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1f(u.uTime, t % 10); pass(R.a, R.full.t, null, 0); pass(R.b, R.a.t, null, 1, [1 / R.a.w, 0]); pass(R.a, R.b.t, null, 1, [0, 1 / R.a.h]); pass(R.b, R.a.t, null, 1, [2.4 / R.a.w, 0]); pass(R.a, R.b.t, null, 1, [0, 2.4 / R.a.h]); pass(null, R.full.t, R.a.t, 2);
    return VP;
  }
  return { gl, size, mesh, fill, frame, free: m => { gl.deleteBuffer(m.b); gl.deleteVertexArray(m.v); }, get w() { return w; }, get h() { return h; } };
}
