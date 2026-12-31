/* dent-live.js : a photographed car door you can press back into shape. No library.
   The picture is a Cycles render of the same car as the films. Only the dent is live: for every pixel of the door we know
   where it sits (a small polynomial) and how high up the light wall it looks, so a dent simply makes it look somewhere else.
   What the paint shows for each height on that wall was measured from the renders and kept in a strip (lut.png).
   mount(el, {on:{say, straight, press, done, reset}, still, fx, tall, tip, label}) -> {enter, leave, press, reset, state, destroy} */
import { DATA } from './door.js';

const NX = 11, NZ = 9, DX = .05, DZ = .04, SX = .0425, SZ = .034;   // the grid of bumps that makes the dent, metres on the door
const C0 = [1.93, .615], DEPTH = .0068, LEN = NX * NZ, WALL = -3.3;
const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp int;
out vec4 o;
uniform sampler2D uP,uL,uN;uniform vec2 uRes;uniform vec4 uFit;uniform vec3 uEye;uniform vec4 uBox;uniform vec4 uSc;
uniform float c[${LEN}];uniform float k[63];
uniform vec4 uTool;uniform vec2 uSweep;uniform float uAmt;
float hs(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 L(float h,float s){float x=(h-(${DATA.h0.toFixed(3)}))/${(DATA.h1 - DATA.h0).toFixed(3)},r=clamp(log2(max(s,.0001)/${DATA.s0.toFixed(4)})+1.,0.,${(DATA.rows - 1).toFixed(1)});
  float a=floor(r),n=${DATA.rows.toFixed(1)};return mix(texture(uL,vec2(x,(a+.5)/n)).rgb,texture(uL,vec2(x,(min(a+1.,n-1.)+.5)/n)).rgb,r-a);}
void dent(vec2 q,out vec3 d){
  d=vec3(0);if(abs(q.x)>.41||abs(q.y)>.29)return;
  float gx[${NX}],dx[${NX}];
  for(int i=0;i<${NX};i++){float u=(q.x-float(i-5)*${DX})/${SX};gx[i]=exp(-.5*u*u);dx[i]=-u*gx[i]/${SX};}
  for(int j=0;j<${NZ};j++){float v=(q.y-float(j-4)*${DZ.toFixed(2)})/${SZ},g=exp(-.5*v*v),a=0.,b=0.;
    for(int i=0;i<${NX};i++){float m=c[j*${NX}+i];a+=m*gx[i];b+=m*dx[i];}
    d+=vec3(a,b,-a*v/${SZ})*g;}
  vec2 m=q-uTool.xy;float r2=dot(m,m),e=uTool.z*exp(-r2/(2.*.016*.016));d+=vec3(e,-m*e/(.016*.016));
}
vec2 slope(vec3 p){float x=(p.x-2.)/.55,z=(clamp((p.z-${DATA.nr[0]})/${(DATA.nr[1] - DATA.nr[0]).toFixed(4)},0.,1.)*${(DATA.nz - 1).toFixed(1)}+.5)/${DATA.nz.toFixed(1)};vec4 e=vec4(1.,x,x*x,x*x*x);return vec2(dot(texture(uN,vec2(z,.25)),e),dot(texture(uN,vec2(z,.75)),e));}
float look(vec3 p,vec3 d,vec2 s){vec3 n=normalize(vec3(-s.x,-1.,-s.y)),r=reflect(d,n);return p.z+r.z*(${WALL.toFixed(1)}-p.y)/min(r.y,-.05);}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y),uv=(px-uFit.xy)/uFit.zw;
  vec3 col=texture(uP,uv).rgb;vec2 w=vec2(uv.x,1.-uv.y);float ch=0.;
  if(uAmt>0.&&w.x>uBox.x&&w.x<uBox.y&&w.y>uBox.z&&w.y<uBox.w){
    vec2 t=(w-uSc.xy)*uSc.zw;float v[3];for(int q=0;q<3;q++)v[q]=0.;
    int n=0;float a=1.;for(int i=0;i<=5;i++){float b=a;for(int j=0;j<=5-i;j++){for(int q=0;q<3;q++)v[q]+=k[q*21+n]*b;b*=t.y;n++;}a*=t.x;}
    vec3 p=vec3(v[0],v[1],v[2]),d=normalize(p-uEye),D;vec2 s0=slope(p),q=p.xz-vec2(${C0});
    dent(q,D);dent(q-d.xz/d.y*D.x,D);
    float m=smoothstep(1.475,1.53,p.x)*(1.-smoothstep(2.47,2.54,p.x))*smoothstep(.29,.36,p.z)*(1.-smoothstep(.735,.772,p.z))*uAmt;
    float h0=look(p,d,s0),h1=look(p,d,s0+D.yz*m);
    vec3 A=L(h0,length(vec2(dFdx(h0),dFdy(h0)))*.5),B=L(h1,length(vec2(dFdx(h1),dFdy(h1)))*.5);
    ch=smoothstep(.015,.09,abs(h1-h0));col=mix(clamp(col+B-A,0.,1.),B,ch);
  }
  if(uSweep.y>0.){float g=exp(-pow((uv.x-uSweep.x)/.085,2.));col*=1.-.42*uSweep.y+(1.5*uSweep.y)*g;col+=pow(col,vec3(2.))*g*uSweep.y*.5;}
  o=vec4(clamp(col,0.,1.)+(hs(gl_FragCoord.xy)-.5)*(.004+.010*ch),1.);
}`;

const CSS = `
.dl{position:absolute;inset:0;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;outline:0}
.dl canvas,.dl>img{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .28s}
.dl>img{object-fit:cover}
.dl.on canvas,.dl.before>img{opacity:1}
.dl.act{cursor:pointer}
.dl-rod{position:absolute;left:0;top:0;background:0 0/100% 100% no-repeat;opacity:0;pointer-events:none;mix-blend-mode:screen;transition:opacity .15s;filter:brightness(1.5) saturate(1.25);-webkit-mask-image:radial-gradient(circle 170px at var(--rx) var(--ry),#000 45%,transparent);mask-image:radial-gradient(circle 170px at var(--rx) var(--ry),#000 45%,transparent)}
.dl.act.on:not(.done) .dl-rod{opacity:.42}
.dl.act.on.push .dl-rod{opacity:1;transition-duration:.08s}
.dl-ring{position:absolute;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;pointer-events:none;opacity:0;transition:opacity .12s}
.dl-ring i,.dl-ring b{position:absolute;inset:0;border-radius:50%;border:2px solid #ec3a2f}
.dl-ring i{transform:scale(var(--k,1));background:rgba(236,58,47,.10)}
.dl-ring b{opacity:0}
.dl.ask .dl-ring b{animation:dl-ask 1.7s cubic-bezier(.16,1,.3,1) infinite}
@keyframes dl-ask{0%{transform:scale(1);opacity:.9}80%,100%{transform:scale(3);opacity:0}}
.dl.act .dl-ring{opacity:1}.dl.done .dl-ring{opacity:0}
.dl:focus-visible .dl-ring i{outline:2px solid #fff;outline-offset:5px}
@media(prefers-reduced-motion:reduce){.dl *{transition-duration:.01s!important;animation:none!important}}
`;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t * t * t * (t * (6 * t - 15) + 10);
const gx = i => (i - (NX - 1) / 2) * DX, gz = j => (j - (NZ - 1) / 2) * DZ;

/* the dent sheet on the CPU: same maths as the shader, used for the springs and the reading */
const sheet = (() => {
  const shape = (x, z) => { const k = Math.cos(.25), s = Math.sin(.25), a = (x * k + z * s) / .082, b = (z * k - x * s) / .064, t = Math.atan2(b, a), q = (a * a + b * b) * (1 + .10 * Math.cos(2 * t + .6) + .09 * Math.cos(3 * t - 1.1)); return -DEPTH * (Math.exp(-.5 * q) - .07 * Math.exp(-2 * (Math.sqrt(q) - 2.3) ** 2)); };
  const at = (c, x, z) => { let v = 0; for (let j = 0; j < NZ; j++) { let r = 0; for (let i = 0; i < NX; i++) r += c[j * NX + i] * Math.exp(-.5 * ((x - gx(i)) / SX) ** 2); v += r * Math.exp(-.5 * ((z - gz(j)) / SZ) ** 2); } return v; };
  const U = [], V = []; for (let x = -.24; x < .241; x += .024) U.push(x); for (let z = -.16; z < .161; z += .02) V.push(z);
  const tab = (P, n, g, s) => P.map(p => { const a = [], d = []; for (let i = 0; i < n; i++) { const u = (p - g(i)) / s, e = Math.exp(-.5 * u * u); a.push(e); d.push(-u * e / s); } return [a, d]; }), TU = tab(U, NX, gx, SX), TV = tab(V, NZ, gz, SZ);
  const read = c => { /* total slope, and where the metal is still furthest from home */
    let rough = 0, best = 0, bx = 0, bz = 0; const w = U.length, row = new Float64Array(NZ * w * 2);
    U.forEach((_, m) => { for (let j = 0; j < NZ; j++) { let a = 0, b = 0; for (let i = 0; i < NX; i++) { const k = c[j * NX + i]; a += k * TU[m][0][i]; b += k * TU[m][1][i]; } row[(j * w + m) * 2] = a; row[(j * w + m) * 2 + 1] = b; } });
    V.forEach((z, l) => U.forEach((x, m) => { let h = 0, p = 0, q = 0; for (let j = 0; j < NZ; j++) { const o = (j * w + m) * 2; h += row[o] * TV[l][0][j]; p += row[o + 1] * TV[l][0][j]; q += row[o] * TV[l][1][j]; } rough += p * p + q * q; if (Math.abs(h) > best) { best = Math.abs(h); bx = x; bz = z; } }));
    return { rough: Math.sqrt(rough), best, x: bx, z: bz };
  };
  let c = new Float64Array(LEN); for (let k = 0; k < 80; k++) { const n = c.slice(); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) n[j * NX + i] += .3 * (shape(gx(i), gz(j)) - at(c, gx(i), gz(j))); c = n; }
  const R0 = read(c).rough, PEAK = Math.max(...c.map(Math.abs));
  /* one push of the tool: the metal near the tip comes most of the way, its neighbours a little */
  const push = (c, x, z, n) => c.map((v, k) => { const w = Math.exp(-((gx(k % NX) - x) ** 2 + (gz(k / NX | 0) - z) ** 2) / (2 * (.056 + .003 * n) ** 2)); return v - Math.sign(v) * Math.min(Math.abs(v), w * (.36 * Math.abs(v) + .04 * PEAK)); });
  const lean = (c, x, z, e) => c.map((v, k) => { const w = Math.exp(-((gx(k % NX) - x) ** 2 + (gz(k / NX | 0) - z) ** 2) / (2 * .06 ** 2)); return v * (1 - w * e * .5); });
  return { c0: c, at, read, push, lean, straight: c => clamp(1 - read(c).rough / R0, 0, 1) };
})();

export function mount(el, opt = {}) {
  const doc = el.ownerDocument, on = Object.assign({ say() {}, straight() {}, press() {}, done() {}, reset() {} }, opt.on), base = new URL('./', import.meta.url).href;
  if (!doc.getElementById('dl-css')) { const s = doc.createElement('style'); s.id = 'dl-css'; s.textContent = CSS; doc.head.append(s); }
  const root = doc.createElement('div'); root.className = 'dl'; root.tabIndex = -1; root.setAttribute('role', 'button'); root.innerHTML = '<canvas aria-hidden="true"></canvas><i class="dl-rod" aria-hidden="true"></i><span class="dl-ring"><b></b><i></i></span><span class="dl-tip" aria-hidden="true">' + (opt.tip || '') + '</span>'; el.append(root);
  const cv = root.firstChild, rod = cv.nextSibling, ring = rod.nextSibling, tip = ring.nextSibling, RM = matchMedia('(prefers-reduced-motion:reduce)'); let calm = RM.matches || !!opt.still;
  const FLAT = new Float64Array(LEN);

  /* ---------- state */
  let goal = FLAT.slice(), now = new Float32Array(LEN), vel = new Float32Array(LEN), pace = 1, active = false, dead = false, done = false, touched = false, presses = 0, straight = 0, shown = 0, told = false;
  let tool = { x: 0, z: 0, vx: 0, vz: 0, gx: 0, gz: 0, h: 0, vh: 0, gh: 0 }, squash = 1, vsq = 0, held = false, hover = false, sweep = -1, clock = 0, kick = -9, demo = null, guide = { x: 0, z: 0 };
  const later = [], after = (s, f) => later.push([clock + s, f]);

  /* ---------- the picture: same crop as the film underneath */
  let W = 0, H = 0, set = null, fit = [0, 0, 1, 1], q = 1;
  const aim = () => { set = DATA[(opt.tall ? opt.tall() : W < H) ? 'm' : 'd']; const [iw, ih] = set.size, s = Math.max(W / iw, H / ih); fit = [(W - iw * s) * (opt.fx ? opt.fx() : .5), (H - ih * s) / 2, iw * s, ih * s]; };
  const poly = (o, x, y) => { let v = 0, n = o * 21, a = 1; for (let i = 0; i <= 5; i++) { let b = a; for (let j = 0; j <= 5 - i; j++) { v += set.k[n++] * b; b *= y; } a *= x; } return v; };
  const door = (u, v) => { const x = (u - set.sc[0]) * set.sc[2], y = (v - set.sc[1]) * set.sc[3]; return [poly(0, x, y) - C0[0], poly(2, x, y) - C0[1]]; };
  const pick = (cx, cy) => { const b = root.getBoundingClientRect(), u = clamp((cx - b.left - fit[0]) / fit[2], set.box[0], set.box[1]), v = clamp(1 - (cy - b.top - fit[1]) / fit[3], set.box[2], set.box[3]); return door(u, v); };
  const place = (x, z) => { let [u, v] = set.at; for (let i = 0; i < 7; i++) { const e = .004, p = door(u, v), a = door(u + e, v), b = door(u, v + e), A = (a[0] - p[0]) / e, B = (b[0] - p[0]) / e, C = (a[1] - p[1]) / e, D = (b[1] - p[1]) / e, k = A * D - B * C || 1e-6, dx = x - p[0], dz = z - p[1]; u += (D * dx - B * dz) / k; v += (A * dz - C * dx) / k; } return [fit[0] + u * fit[2], fit[1] + (1 - v) * fit[3]]; };
  const inside = (x, z) => [clamp(x, -.34, .46), clamp(z, -.22, .12)];

  /* ---------- GL */
  let gl, prog, loc = {}, lost = false, texP = {}, ready = false, flat = null; const UNI = ['uP', 'uL', 'uN', 'uRes', 'uFit', 'uEye', 'uBox', 'uSc', 'c', 'k', 'uTool', 'uSweep', 'uAmt'];
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = base + src; });
  const setup = async () => {
    gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep }); if (!gl) return false;
    prog = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(prog, h); }
    gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog); const par = gl.getExtension('KHR_parallel_shader_compile'); if (par) for (let i = 0; i < 200 && !gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR); i++) await new Promise(r => setTimeout(r, 16)); /* never hold up a frame */ if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn('dent-live', gl.getAttachedShaders(prog).map(s => gl.getShaderInfoLog(s)).join('\n')); return false; }
    UNI.forEach(u => loc[u] = gl.getUniformLocation(prog, u)); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    texP = {}; const lut = await load('lut.png'), t = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, lut); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, DATA.nz, 2, 0, gl.RGBA, gl.FLOAT, new Float32Array(DATA.n)); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return true;
  };
  const plate = async () => { const s = set; if (texP[s.src]) return texP[s.src]; const im = await load(s.src), t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return texP[s.src] = t; };
  const size = () => { const r = Math.max(1, clamp(devicePixelRatio || 1, 1, 2) * q), w = Math.round(W * r), h = Math.round(H * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  const draw = () => {
    if (!ready || lost || !W || !texP[set.src]) return; size(); const r = cv.width / W; gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(prog); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texP[set.src]);
    gl.uniform1i(loc.uP, 0); gl.uniform1i(loc.uL, 1); gl.uniform1i(loc.uN, 2); gl.uniform2f(loc.uRes, cv.width, cv.height); gl.uniform4f(loc.uFit, ...fit.map(v => v * r)); gl.uniform3fv(loc.uEye, set.eye); gl.uniform4fv(loc.uBox, set.box); gl.uniform4fv(loc.uSc, set.sc); gl.uniform1fv(loc.k, set.k);
    gl.uniform1fv(loc.c, now); gl.uniform4f(loc.uTool, tool.x, tool.z, tool.h * .001, 0); gl.uniform1f(loc.uAmt, 1); gl.uniform2f(loc.uSweep, sweep < 0 ? 0 : -.15 + 1.3 * ease(sweep), sweep < 0 ? 0 : Math.min(1, 6 * sweep, 3.5 * (1 - sweep))); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (active) root.classList.add('on');
  };
  const mark = () => { if (!set) return; const p = place(tool.x, tool.z); ring.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; ring.style.setProperty('--k', squash.toFixed(3)); const t = place(0, .118); tip.style.transform = `translate(${clamp(t[0] - tip.offsetWidth / 2, 8, W - tip.offsetWidth - 8).toFixed(1)}px,${(t[1] - tip.offsetHeight - 26).toFixed(1)}px)`;
    /* the real tool, seen faintly through the skin: it turns on the frame it leans on, and knocks */
    const r = set.rod; if (!r) return; const k = fit[2] / set.size[0], L = r.l * k, a = Math.atan2(p[0] - place(0, 0)[0], L) * .9; rod.style.cssText = `--rx:${r.x * k}px;--ry:${r.y * k}px;width:${r.w * k}px;height:${r.h * k}px;transform-origin:${r.x * k}px ${r.y * k}px;background-image:url(${base}${r.src});transform:translate(${(p[0] - r.x * k).toFixed(1)}px,${(p[1] - r.y * k + (1 - squash) * 14).toFixed(1)}px) rotate(${a.toFixed(4)}rad)`; };

  /* ---------- pressing */
  const measure = () => { straight = sheet.straight(goal); guide = sheet.read(goal); };
  const say = (k, n) => on.say(k, n), read = v => v >= 1 ? 1 : Math.min(.94, v / .72 * .93);
  const press = (x, z, mine) => {
    if (done || !active) return; if (flat) { finish(); return; } [x, z] = inside(x, z); tool.gx = x; tool.gz = z; kick = clock; squash = Math.min(squash, .62); vsq = 0; if (!calm) { root.classList.add('push'); after(.2, () => root.classList.remove('push')); }
    const before = straight; let next = sheet.push(goal, x, z, presses); const far = Math.abs(sheet.at(goal, x, z)) < .0006 && sheet.straight(next) - before < .012;
    tool.vh += calm ? 0 : far ? 30 : 95; /* the tip knocks, the metal answers */
    if (mine) { if (!touched) { touched = true; presses = 0; root.classList.remove('ask'); } if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(far ? 6 : 14); }
    if (far) { if (mine) say('off'); return; }
    if (mine) presses++; if (presses > 3) { const k = 1 - Math.min(.5, (presses - 3) * .12); next = next.map(v => v * k); } /* help grows press by press, so the finish is earned */ goal = next; pace = 1; if (mine) ease1 = { x, z, left: .9, wait: .22 }; measure(); on.press(before, straight, mine);
    if (straight > .68 || presses > 8) return finish();
    if (mine) { const r = read(straight); say(r > .66 ? 'near' : r > .44 ? 'half' : presses > 2 ? 'side' : 'go'); } /* the words agree with the number on screen */ if (calm) settle();
  };
  const finish = () => { ease1 = null; goal = FLAT.slice(); straight = 1; done = true; told = false; pace = 1.05; root.classList.add('done'); root.classList.remove('ask', 'before'); if (calm || flat) settle(); tell(); };
  const tell = () => { if (told) return; told = true; say('done', Math.max(1, presses)); on.done(presses); if (!calm && !flat) after(.16, () => { if (done && active) sweep = 0; }); };
  const reset = () => { demo = null; later.length = 0; done = told = false; touched = true; presses = 0; goal = sheet.c0.slice(); measure(); pace = .62; sweep = -1; tool.vh = calm ? 0 : -60; tool.gx = guide.x; tool.gz = guide.z; root.classList.remove('done'); root.classList.add('ask'); on.reset(); if (flat) root.classList.add('before'); say('start'); if (calm || flat) settle(); wake(); };
  /* the demonstration did no work: the metal sinks back and the reading returns to 0, so every percent is the visitor's own */
  const undo = () => { if (touched || done) return; goal = sheet.c0.slice(); presses = 0; measure(); pace = .62; };
  /* holding on: after the knock the metal keeps giving a little under the tip, for as long as about one more push is worth, then waits for a new press */
  let ease1 = null; const lean = dt => { if (!ease1 || !held || done || !active) return; if ((ease1.wait -= dt) > 0) return; const e = Math.min(dt / 1.5, ease1.left); if (e <= 0) { ease1 = null; return; } ease1.left -= e; goal = sheet.lean(goal, ease1.x, ease1.z, e); measure(); if (straight > .68) finish(); };
  const settle = () => { now.set(goal); vel.fill(0); shown = straight; tool.x = tool.gx; tool.z = tool.gz; tool.h = 0; squash = 1; on.straight(read(shown), prof()); draw(); mark(); };
  const prof = () => { const y = []; for (let i = 0; i <= 48; i++) y.push(sheet.at(now, (i / 48 - .5) * .5, .004) / DEPTH); return y; };

  /* ---------- the scene arrives: the metal is knocked in again, then one push shows how it goes */
  let kept = null, out = -9, from = 0, from2 = 0, peak = 1; const enter = () => { if (active || dead) return; active = true; if (touched && kept) goal = kept; root.tabIndex = 0; if (opt.label) root.setAttribute('aria-label', opt.label()); root.classList.add('act'); if (!touched && !done) { goal = sheet.c0.slice(); measure(); shown = 0; pace = .7; tool.x = tool.gx = guide.x; tool.z = tool.gz = guide.z; root.classList.add('ask'); say('start'); if (flat) root.classList.add('before'); if (calm || flat) settle(); else { tool.vh = -70; if (demo === null) { demo = true; later.length = 0; after(1.5, () => { if (demo === true) { tool.gx = -.03; tool.gz = .012; } }); after(1.9, () => { if (demo === true) press(-.03, .012, false); }); after(2.75, () => { if (demo === true) undo(); }); after(3.5, () => { if (demo === true) { demo = 'over'; say('turn'); } }); } } } else if (calm) settle(); wake(); };
  const leave = () => { if (!active) return; active = false; root.tabIndex = -1; stop(); ease1 = null; held = hover = false; root.classList.remove('act', 'ask'); if (demo === true) demo = null; later.length = 0; kept = goal; from = from2 = read(shown); peak = 1e-9; for (const v of now) peak = Math.max(peak, Math.abs(v)); goal = FLAT.slice(); pace = .75; out = clock; sweep = -1; if (calm || flat || !ready) gone(); };
  /* scrolled on: the metal springs straight, then the film underneath takes over with the same clean door */
  const gone = () => { root.classList.remove('on', 'before'); now.fill(0); vel.fill(0); if (!calm) on.straight(1, prof()); };

  const step = dt => {
    clock += dt; lean(dt); for (let i = later.length; i--;) if (later[i][0] <= clock) { const f = later[i][1]; later.splice(i, 1); f(); }
    /* every bump has its own spring: a quick lift, a small ring, then still. Steel, not jelly. */
    const w = 44 * pace, k = w * w, z = 2 * (done ? .2 : .32) * w / Math.sqrt(pace), n = Math.ceil(dt * 240), h = dt / n;
    for (let s = 0; s < n; s++) {
      for (let i = 0; i < LEN; i++) { vel[i] += ((goal[i] - now[i]) * k - vel[i] * z) * h; now[i] += vel[i] * h; }
      tool.vh += ((tool.gh - tool.h) * 3600 - tool.vh * 38) * h; tool.h += tool.vh * h; vsq += (((held ? .72 : 1) - squash) * 700 - vsq * 24) * h; squash += vsq * h;
      tool.vx += ((tool.gx - tool.x) * 420 - tool.vx * 36) * h; tool.x += tool.vx * h; tool.vz += ((tool.gz - tool.z) * 420 - tool.vz * 36) * h; tool.z += tool.vz * h;
    }
    if (!held && !hover && !done && clock - kick > 1.1 && demo !== true) { tool.gx = guide.x; tool.gz = guide.z; } tool.gh = held && !done ? .35 : 0;
    if (active) shown += (straight - shown) * (1 - Math.exp(-dt * (done ? 11 : 7))); if (Math.abs(straight - shown) < (done ? .012 : .004)) shown = straight; 
    if (sweep >= 0) { sweep += dt / 1.7; if (sweep >= 1) sweep = -1; }
  };
  /* a slow phone gets fewer pixels, never below one per point. A steady 30 (battery saver) is a cap, not a struggle. */
  let raf = 0, last = 0, slow = 16, fr = 0, trial = 0, lock = false;
  const tune = ms => { if (ms > 200 || lock) return; slow = slow * .94 + ms * .06; if (++fr < 70) return; const r = clamp(devicePixelRatio || 1, 1, 2); if (trial) { if (slow > trial * .9) { q = Math.min(1, q / .8); lock = true; } trial = 0; fr = 0; } else if (slow > 23 && q * r > 1.02) { trial = slow; q = Math.max(1 / r, q * .8); fr = 0; } else if (slow < 13 && q < 1 && fr > 400) { q = Math.min(1, q / .8); fr = 0; } };
  const loop = t => { raf = 0; if (!active && clock - out > .5) gone(); if (dead || (!active && clock - out > .5) || doc.hidden || lost || flat) return; const ms = last ? t - last : 16; last = t; step(Math.min(ms, 50) / 1000); draw(); mark(); if (active) on.straight(read(shown), prof()); else { /* on the way out the number runs home with the metal */ let m = 0; for (const v of now) m = Math.max(m, Math.abs(v)); from2 = Math.max(from2, 1 - (1 - from) * Math.min(1, m / peak)); on.straight(from2, prof()); } tune(ms); if (!calm) raf = requestAnimationFrame(loop); };
  const wake = () => { if (!raf && active && !dead && !doc.hidden && !lost && !flat) { last = 0; if (calm) settle(); else raf = requestAnimationFrame(loop); } };

  /* ---------- fingers, mouse, keys. The push starts with the press itself. A finger has to rest for a moment first, so the page still scrolls under a moving one. */
  const off = [], lis = (n, t, f, o) => { n.addEventListener(t, f, o); off.push(() => n.removeEventListener(t, f, o)); }, mine = () => { if (demo === true) { demo = 'over'; later.length = 0; undo(); } else if (demo === null) demo = 'over'; };
  lis(root, 'pointermove', e => { if (e.pointerType !== 'mouse' || calm || !active || !set || done) return; if (demo === true && !hover) { hover = true; return; } hover = true; [tool.gx, tool.gz] = inside(...pick(e.clientX, e.clientY)); });
  lis(root, 'pointerleave', () => { hover = held = false; }); let wait = 0, did = false, x0 = 0, y0 = 0; const stop = () => { clearTimeout(wait); wait = 0; }, hit = (x, y) => { stop(); if (done || !active || !set) return; mine(); did = true; held = true; hover = false; press(...pick(x, y), true); };
  lis(root, 'pointerdown', e => { did = false; if (e.button || !e.isPrimary || done || !active || !set) return; x0 = e.clientX; y0 = e.clientY; if (e.pointerType === 'mouse') return hit(x0, y0); mine(); [tool.gx, tool.gz] = inside(...pick(x0, y0)); kick = clock; stop(); wait = setTimeout(hit, 80, x0, y0); });
  lis(root, 'pointermove', e => { if (wait && Math.hypot(e.clientX - x0, e.clientY - y0) > 7) stop(); }, { passive: true });
  for (const t of ['pointerup', 'pointercancel']) lis(root, t, e => { if (t === 'pointercancel') stop(); held = false; }); /* a quick tap ends before the wait does: the click that follows makes the push */
  lis(root, 'contextmenu', e => { if (active && e.pointerType !== 'mouse') e.preventDefault(); });
  lis(root, 'click', e => { stop(); if (did) { did = false; return; } if (!active || !set) return; mine(); press(...pick(e.clientX, e.clientY), true); });
  lis(root, 'keydown', e => { const k = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, .03], ArrowDown: [0, -.03] }[e.key]; if (!active || e.target !== root) return; if (k && !done) { e.preventDefault(); mine(); hover = true; kick = clock; [tool.gx, tool.gz] = inside(tool.gx + k[0], tool.gz + k[1]); if (calm) settle(); } else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); mine(); if (done) reset(); else press(tool.gx, tool.gz, true); } });
  lis(root, 'blur', () => { hover = false; }); lis(cv, 'webglcontextlost', e => { e.preventDefault(); lost = true; ready = false; root.classList.remove('on'); }); lis(cv, 'webglcontextrestored', () => { lost = false; go(); }); lis(doc, 'visibilitychange', wake); lis(RM, 'change', () => { calm = RM.matches || !!opt.still; calm ? settle() : wake(); });

  const useStills = async () => { try { flat = await load(((opt.tall ? opt.tall() : root.clientWidth < root.clientHeight) ? DATA.m : DATA.d).before); flat.alt = ''; flat.style.objectPosition = (opt.fx ? opt.fx() * 100 : 50) + '% 50%'; root.prepend(flat); if (active && !done) root.classList.add('before'); } catch (e) { /* the film frame stays */ } };
  const go = async () => { try { if (!(await setup())) return useStills(); await plate(); ready = true; calm ? settle() : (draw(), wake()); } catch (e) { useStills(); } };
  const ro = new ResizeObserver(() => { const w = root.clientWidth, h = root.clientHeight; if (!w || !h || (w === W && h === H)) return; const first = !W, was = set; W = w; H = h; aim(); if (first) go(); else if (ready && set !== was) plate().then(() => { draw(); mark(); }); else { draw(); mark(); } }); ro.observe(root);
  measure();
  return { root, enter, leave, reset, press: (x = 0, z = 0) => { mine(); press(x, z, true); }, state: () => ({ straight, shown, presses, done, ready, q, ms: slow, flat: !!flat, active }), line: () => set && place(0, set.lineZ - C0[1]),
    pose(o = {}) { calm = true; active = true; touched = true; root.classList.add('act'); goal = sheet.c0.map(v => v * (o.dent ?? 1)); if (o.seq) o.seq.forEach(([x, z], i) => goal = sheet.push(goal, x, z, i)); measure(); if (o.sweep != null) sweep = o.sweep; settle(); },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); off.forEach(f => f()); if (gl) { const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } root.remove(); } };
}
