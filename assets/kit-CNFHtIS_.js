import{S as d,f as y,aE as C,aG as w,B as h,a_ as s,a$ as b,aV as z,ad as p}from"./three.module-DVZo9Dxk.js";const k=Math.PI*2,A=(e,a=0,t=1)=>Math.max(a,Math.min(t,e)),B=(e,a,t)=>e+(a-e)*t,j=(e,a,t)=>{const n=A((t-e)/(a-e));return n*n*(3-2*n)};function S(e=1){let a=e>>>0;return()=>{a=a+1831565813>>>0;let t=a;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}}function q(e,a,t,n=1.08){const o=e.fov*Math.PI/360,r=a/Math.sin(o),l=a/Math.sin(Math.atan(Math.tan(o)*t));return Math.max(r,l)*n}const _=`
  gl_FragColor = vec4(
    gl_FragColor.rgb * gl_FragColor.a,
    gl_FragColor.a * max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b))
  );
`;function T(e){const a=e.lastIndexOf("}");return a<0?e:`${e.slice(0,a)}${_}${e.slice(a)}`}function F(e){e.fragmentShader=T(e.fragmentShader)}const P=Object.freeze({blending:b,blendSrc:s,blendDst:s,blendSrcAlpha:s,blendDstAlpha:s,onBeforeCompile:F});function g(e){return e==="glow"?P:{blending:z}}const M=`
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uRef;
  uniform float uAttenuate;
  uniform float uNear;
  uniform float uFar;
  uniform float uTwinkle;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float px = uSize * aSize * uPixelRatio * mix(1.0, uRef / dist, uAttenuate);
    float fade = 1.0 - smoothstep(uNear, uFar, dist);
    float twinkle = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 1.7) + aSeed * 40.0));
    // A dot smaller than a pixel fades out; it must not shimmer.
    vAlpha = fade * twinkle * min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = aColor;
  }
`,O=`
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSoft;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float disc = 1.0 - smoothstep(1.0 - 2.0 / vPx, 1.0, r);
    float halo = exp(-r * r * 3.2);
    float alpha = mix(disc, halo, uSoft) * vAlpha * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor * uColor, alpha);
    #include <colorspace_fragment>
  }
`;function u(e,a,t,n){if(e)return new p(e instanceof Float32Array?e:new Float32Array(e),a);const o=new Float32Array(t*a);if(typeof n=="function")for(let r=0;r<o.length;r+=1)o[r]=n(r);else o.fill(n);return new p(o,a)}function N({color:e=new y(1,1,1),size:a=3,ref:t=10,attenuate:n=1,near:o=1e5,far:r=100001,soft:l=0,twinkle:i=0,opacity:c=1,mode:v="ink",vertexShader:f=M,fragmentShader:m=O,uniforms:x={}}={}){return new d({uniforms:{uTime:{value:0},uColor:{value:e},uSize:{value:a},uPixelRatio:{value:window.devicePixelRatio||1},uRef:{value:t},uAttenuate:{value:n},uNear:{value:o},uFar:{value:r},uSoft:{value:l},uTwinkle:{value:i},uOpacity:{value:c},...x},vertexShader:f,fragmentShader:m,transparent:!0,depthTest:!1,depthWrite:!1,...g(v)})}function E({positions:e,colors:a,sizes:t,seeds:n}){const o=e.length/3,r=S(o+7),l=new h;return l.setAttribute("position",u(e,3,o,0)),l.setAttribute("aColor",u(a,3,o,1)),l.setAttribute("aSize",u(t,1,o,1)),l.setAttribute("aSeed",u(n,1,o,()=>r())),l}function V({positions:e,colors:a,sizes:t,seeds:n,...o}){const r=new w(E({positions:e,colors:a,sizes:t,seeds:n}),N(o));return r.frustumCulled=!1,r}const R=`
  uniform float uNear;
  uniform float uFar;
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aT;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vT;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vAlpha = aAlpha * (1.0 - smoothstep(uNear, uFar, -mv.z));
    vColor = aColor;
    vT = aT;
  }
`,G=`
  uniform vec3 uColor;
  uniform vec3 uPulseColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulse;
  uniform float uFrequency;
  uniform float uSpeed;
  uniform float uSharp;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vT;
  void main() {
    // A bright head that moves toward larger aT, with a tail behind it.
    float head = pow(fract(vT * uFrequency - uTime * uSpeed), uSharp);
    float alpha = (uOpacity + uPulse * head) * vAlpha;
    if (alpha < 0.003) discard;
    vec3 tint = mix(vColor * uColor, uPulseColor, clamp(head * uPulse / max(0.0001, uOpacity + uPulse), 0.0, 1.0));
    gl_FragColor = vec4(tint, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;function L({color:e=new y(1,1,1),pulseColor:a,opacity:t=.4,pulse:n=0,frequency:o=1,speed:r=.2,sharp:l=6,near:i=1e5,far:c=100001,mode:v="ink",vertexShader:f=R,fragmentShader:m=G,uniforms:x={}}={}){return new d({uniforms:{uTime:{value:0},uColor:{value:e},uPulseColor:{value:a||e},uOpacity:{value:t},uPulse:{value:n},uFrequency:{value:o},uSpeed:{value:r},uSharp:{value:l},uNear:{value:i},uFar:{value:c},...x},vertexShader:f,fragmentShader:m,transparent:!0,depthTest:!1,depthWrite:!1,...g(v)})}function D({positions:e,colors:a,alphas:t,t:n}){const o=e.length/3,r=new h;return r.setAttribute("position",u(e,3,o,0)),r.setAttribute("aColor",u(a,3,o,1)),r.setAttribute("aAlpha",u(t,1,o,1)),r.setAttribute("aT",u(n,1,o,0)),r}function $({positions:e,colors:a,alphas:t,t:n,...o}){const r=new C(D({positions:e,colors:a,alphas:t,t:n}),L(o));return r.frustumCulled=!1,r}function W(e,{closed:a=!1,length:t=1}={}){const n=e.length/3,o=a?n:n-1,r=new Float32Array(o*6),l=new Float32Array(o*2);for(let i=0;i<o;i+=1){const c=i*3,v=(i+1)%n*3;r.set([e[c],e[c+1],e[c+2],e[v],e[v+1],e[v+2]],i*6),l[i*2]=i/o*t,l[i*2+1]=(i+1)/o*t}return{positions:r,t:l}}const X=`
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`;export{P as G,k as T,N as a,$ as b,A as c,V as d,X as e,L as f,E as g,q as h,D as i,B as l,W as p,S as r,j as s};
//# sourceMappingURL=kit-CNFHtIS_.js.map
