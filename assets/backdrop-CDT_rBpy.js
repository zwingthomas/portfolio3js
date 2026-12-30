import{I as dt,V as Yt,B as zt,ad as C,K as Se,Q as K,G as Fe,Z as Te,aG as bt,S as Y,D as be,a as Mt}from"./three.module-DVZo9Dxk.js";import{c as ot,r as Me,T as X,l as G,G as Re,s as te}from"./kit-CNFHtIS_.js";import{G as et,w as J,a as lt,s as ee,R as Ee,b as oe,S as ze,c as Pe,r as _t,F as Zt,d as Qt,h as Ce,e as He}from"./Factory-f83ek2H-.js";import"./index-BNTtOq3S.js";import"./FloorShell-DyVzYXz2.js";import"./Tabs-CNCi3bpK.js";import"./tabState-DT-39Qkc.js";import"./charts-7ONbAuXT.js";import"./hooks-CVkBO3Cx.js";import"./gallery-B2tgEYnc.js";import"./Code-CHQ3M2EI.js";const _e=Math.PI*2,kt=(t,e=0,o=1)=>Math.max(e,Math.min(o,t)),st=(t,e,o)=>{const a=kt((o-t)/(e-t));return a*a*(3-2*a)},ke=10,We=720,L=22,ae=.6,ne=2.7,Pt=-2.9,Ge=80,re=t=>Math.max(t,We)/ke;function ie(t){let e=t*2654435761>>>0||1;return()=>(e^=e<<13,e>>>=0,e^=e>>>17,e^=e<<5,e>>>=0,e/4294967296)}const se=[-1.6,-7.2,.9],Be=[.9,.56,1];function Oe(t){const e=ie(t+11),o=t%3,a=t%2===0?1:-1,n={k:t,x:a*(.3+.34*e()),y:Pt-t*ne+(e()-.5)*.5,z:se[o]+(e()-.5)*1.4,radius:3.1+1.1*e()+(o===1?1.2:0),elevation:.46+.22*e(),spin:e()*_e,mirror:e()<.5,dim:Be[o]*(.9+.1*e()),phase:e(),sway:.05+.05*e()};return t===0&&(n.x=.5,n.y=Pt,n.z=-1.2,n.radius=3.4,n.elevation=.54,n.spin=0,n.mirror=!1,n.dim=1),n}const le=t=>L/(L-t);function vt({width:t,frameHeight:e,viewHeight:o=e,scrollTop:a=0}){const n=re(t),i=e/n,r=0-ae*a/n;return{px:n,top:r,axis:r-i/2,fov:2*Math.atan(i/(2*L))*180/Math.PI,frame:i,tall:o/n,half:t/n/2}}function Le(t,e){const o=le(t.z);return{down:e.frame/2-(t.y-e.axis)*o,reach:t.radius*o*.9}}function Ne(t,e,o=.4){const a=Le(t,e);return a.down+a.reach>-o&&a.down-a.reach<e.tall+o}function $e({width:t,frameHeight:e,viewHeight:o=e,pageHeight:a=o}){const n=re(t),r=ae*Math.max(0,a-Math.min(o,e))/n+Math.max(o,e)/n+1.5;return kt(Math.ceil((r+Pt)/(ne*le(se[1])))+2,2,Ge)}const w=24,j=34,tt=.9,Ie=.85,P={first:1.2,second:8.6,third:16,again:20.4,leave:28.5,gone:30.5},ce=t=>t*t*t*(t*(t*6-15)+10);function Ue(t,e=!1){const o=(t%j+j)%j,a={from:0,to:0,part:0,heat:0,tone:0,life:st(0,1,o)*(1-st(P.leave,P.gone,o)),moving:!1,lunging:!1,seated:!1},n=s=>(a.from=s,a.to=s,a),i=(s,l,f)=>{const v=(o-s)/tt;return v<0||v>=1?!1:(a.from=l,a.to=f,a.part=ce(v),a.heat=st(0,.16,v)*(1-st(.78,1,v)),a.moving=!0,!0)},r=e?P.again:P.third;if(o<P.first)return n(0);if(i(P.first,0,1))return a;if(o<P.second)return n(1);if(i(P.second,1,2))return a;if(e){const s=(o-P.third)/tt;if(s>=0&&s<1){const l=Math.pow(Math.sin(Math.PI*s),.8);return a.from=2,a.to=3,a.part=l,a.heat=l,a.tone=st(.05,.3,l),a.moving=!0,a.lunging=!0,a}}return o<r?n(2):i(r,2,4)?a:(a.seated=!0,n(4))}function Ve(t=!1,e=.5){const o=t?P.again:P.third,a=[{at:P.first+.92*tt,gate:0,station:1,tone:0,size:.7},{at:P.second+.92*tt,gate:1,station:2,tone:0,size:.7},{at:o+kt(e)*tt,gate:2,station:3,tone:0,size:1}];return t&&a.push({at:P.third+.5*tt,gate:-1,station:3,tone:1,size:.95}),a}const Xe=Math.round(w/5);function De(t){const e=ie(t.k*131+7),o=i=>{for(let r=i.length-1;r>0;r-=1){const s=Math.floor(e()*(r+1));[i[r],i[s]]=[i[s],i[r]]}return i},a=o(Array.from({length:w},(i,r)=>((r+e()*.8)/w+t.phase)*j)),n=new Array(w).fill(!1);for(const i of o(Array.from({length:w},(r,s)=>s)).slice(0,Xe))n[i]=!0;return{starts:a,again:n}}const Rt=(t,e)=>1-te(.76,Pe,Math.hypot(t,e)),Ct=.62,B=200,V=300;function je(t){let e=Math.cos(t)*.9,o=Math.sin(t)*.9;const a=Math.cos(Ct),n=Math.sin(Ct),i=[e,o];for(let r=0;r<8e3&&_t(e,o)>et[2];r+=1){const[s,l]=ee(e,o);let f=-(a*s-n*l),v=-(a*l+n*s);const c=Math.hypot(f,v)||1;f/=c,v/=c,e+=f*.0025,o+=v*.0025,i.push(e,o)}return i}const qe=(t,e)=>Math.atan2(e-Zt.v,t-Zt.u),Ke=t=>t-X*Math.round(t/X);function Ye(t){const e=t.length/2,o=new Float32Array(e);for(let c=1;c<e;c+=1)o[c]=o[c-1]+Math.hypot(t[c*2]-t[c*2-2],t[c*2+1]-t[c*2-1]);const a=o[e-1],n=new Float32Array(B*3),i=new Float32Array(B),r=new Float32Array(B);let s=0;for(let c=0;c<B;c+=1){const g=c/(B-1)*a;for(;s<e-2&&o[s+1]<g;)s+=1;const S=o[s+1]-o[s]||1,F=ot((g-o[s])/S),T=G(t[s*2],t[s*2+2],F),z=G(t[s*2+1],t[s*2+3],F);n.set(J(T,z,.012),c*3),i[c]=_t(T,z),r[c]=G(.3,1,1-te(.62,.9,Math.hypot(T,z)))}const l=c=>{for(let g=1;g<B;g+=1)if(i[g]<=c){const S=(i[g-1]-c)/(i[g-1]-i[g]||1);return(g-1+ot(S))/(B-1)}return 1},f=[0,l(et[0]),l(et[1]),l(et[2]),1];let v=.5;for(let c=0;c<=80;c+=1)if(G(f[2],f[4],ce(c/80))>=f[3]-1e-5){v=c/80;break}return{points:n,fades:r,stations:f,through:v}}function Ze(t){const e=[];for(let l=0;l<w;l+=1)e.push(je(-2.2+l/w*X+(t()-.5)*.07));const o=e.map(l=>qe(l[l.length-2],l[l.length-1])),a=o.map((l,f)=>f).sort((l,f)=>o[l]-o[f]);let n=0,i=0;a.forEach((l,f)=>{const v=o[l]+Ct*.9-f/w*X;n+=Math.cos(v),i+=Math.sin(v)});const r=Math.atan2(i,n),s=new Float32Array(w);return a.forEach((l,f)=>{s[l]=r+f/w*X}),e.map((l,f)=>{const v=l.slice(),c=o[f],g=Ke(s[f]-c);for(let S=1;S<=40;S+=1){const F=S/40;v.push(...lt(G(et[2],ze,F),c+g*(1-(1-F)*(1-F))))}return Ye(v)})}function Jt(t,e,o){const a=ot(e)*(B-1),n=Math.min(B-2,Math.floor(a)),i=a-n,r=t.points;return o.set(G(r[n*3],r[n*3+3],i),G(r[n*3+1],r[n*3+4],i),G(r[n*3+2],r[n*3+5],i)),o}function Et({a:t,b:e,s:o,fade:a,who:n,seed:i}){const r=new Se;return r.setAttribute("position",new C(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3)),r.setIndex([0,1,2,0,2,3]),r.setAttribute("iA",new K(new Float32Array(t),3)),r.setAttribute("iB",new K(new Float32Array(e),3)),r.setAttribute("iS",new K(new Float32Array(o),2)),r.setAttribute("iFade",new K(new Float32Array(a),2)),r.setAttribute("iWho",new K(new Float32Array(n),1)),i&&r.setAttribute("iSeed",new K(new Float32Array(i),1)),r.instanceCount=n.length,r}function Qe(t){const e=Me(12138),o=Math.round(t*.62),a=[],n=[],i=[],r=[],s=[],l=new dt(-.5,.62,.6).normalize(),f=Ee/oe,v=new dt;for(let p=0;p<=o;p+=1)for(let H=0;H<=t;H+=1){const b=-1+2*H/t,u=-1+2*p/o,y=Rt(b,u);if(y<=.01)continue;const[M,q]=ee(b,u);v.set(-M*f,1,-q*f).normalize();const _=ot(v.dot(l));a.push(...J(b,u)),i.push(v.x,v.y,v.z),n.push(.24+.76*Math.pow(_,1.5),y,_t(b,u)),r.push(.84+.3*_),s.push(e())}const c=new zt;c.setAttribute("position",new C(new Float32Array(a),3)),c.setAttribute("aColor",new C(new Float32Array(n),3)),c.setAttribute("aNormal",new C(new Float32Array(i),3)),c.setAttribute("aSize",new C(new Float32Array(r),1)),c.setAttribute("aSeed",new C(new Float32Array(s),1));const g={a:[],b:[],s:[],fade:[],who:[]};for(let p=1;p*Qt<Ce(1.5);p+=1){const H=He(p*Qt),b=p%4===0?1:.5;let u=lt(H,0);for(let y=1;y<=V;y+=1){const M=lt(H,y/V*X),q=Rt(u[0],u[1]),_=Rt(M[0],M[1]);(q>.01||_>.01)&&(g.a.push(...J(u[0],u[1],.004)),g.b.push(...J(M[0],M[1],.004)),g.s.push((y-1)/V,y/V),g.fade.push(b*q,b*_),g.who.push(0)),u=M}}const S={a:[],b:[],s:[],fade:[],who:[]};et.forEach((p,H)=>{let b=lt(p,0);for(let u=1;u<=V;u+=1){const y=lt(p,u/V*X);S.a.push(...J(b[0],b[1],.02)),S.b.push(...J(y[0],y[1],.02)),S.s.push((u-1)/V,u/V),S.fade.push(1,1),S.who.push(H),b=y}});const F=Ze(e),T=B-1,z={a:[],b:[],s:[],fade:[],who:[],seed:[]};return F.forEach((p,H)=>{const b=e();for(let u=0;u<T;u+=1)z.a.push(p.points[u*3],p.points[u*3+1],p.points[u*3+2]),z.b.push(p.points[u*3+3],p.points[u*3+4],p.points[u*3+5]),z.s.push(u/T,(u+1)/T),z.fade.push(p.fades[u],p.fades[u+1]),z.who.push(H),z.seed.push(b)}),{paths:F,dots:c,count:a.length/3,contours:Et(g),gates:Et(S),traces:Et(z)}}const Ht=3,pt=`
  uniform vec2 uBox;
  uniform vec2 uGrain;
  uniform vec3 uHole[${Ht}];
  uniform vec4 uField;
  vec2 toPx(vec4 clip) {
    return (clip.xy / clip.w * vec2(0.5, -0.5) + 0.5) * uBox;
  }
  vec4 toClip(vec2 px, vec4 like) {
    return vec4((px / uBox - 0.5) * vec2(2.0, -2.0) * like.w, like.z, like.w);
  }
  vec2 part(vec2 px, out float shove) {
    shove = 0.0;
    for (int i = 0; i < ${Ht}; i += 1) {
      float radius = uHole[i].z;
      if (radius > 0.5) {
        vec2 away = px - uHole[i].xy;
        float r = length(away);
        float reach = (sqrt(r * r + radius * radius) - r) * (1.0 - smoothstep(1.5 * radius, 4.0 * radius, r));
        px += (r > 0.001 ? away / r : vec2(0.0, -1.0)) * reach;
        shove = max(shove, reach / radius);
      }
    }
    return px;
  }
  // The far side of a field is a little fainter than the near side.
  float haze(float dist) {
    return 1.0 - smoothstep(uField.w + uField.z, uField.w + 13.0 * uField.z, dist);
  }
`,Wt=`
  varying vec2 vHalf;
  float sprite(float across) {
    vHalf = max(vec2(across) * uGrain * 0.5, vec2(0.5));
    return 2.0 * max(vHalf.x, vHalf.y) + 2.0;
  }
`,Gt=`
  varying vec2 vHalf;
  vec2 onDisc() {
    float side = 2.0 * max(vHalf.x, vHalf.y) + 2.0;
    return (gl_PointCoord - 0.5) * side / vHalf;
  }
`,Je=`
  ${pt}
  ${Wt}
  uniform float uTime;
  uniform float uSize;
  uniform float uTwinkle;
  uniform float uBand;
  uniform vec3 uBase;
  uniform vec3 uTouch;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aNormal;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 clip = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float facing = dot(normalize(normalMatrix * aNormal), normalize(-mv.xyz));
    float weight = clamp(facing / 0.46, 0.2, 1.3);
    // The level set, drawn in from the rim to the minimum every nine seconds.
    float sweep = fract(uTime / 9.0 + uField.x);
    float level = 1.3 * (1.0 - sweep);
    float lift = smoothstep(0.0, 0.12, sweep) * (1.0 - smoothstep(0.7, 0.98, sweep));
    float band = exp(-pow((aColor.z - level) / uBand, 2.0)) * lift;
    float shove;
    vec2 px = part(toPx(clip), shove);
    gl_Position = toClip(px, clip);
    float moved = min(1.0, shove * 1.5);
    float across = uSize * aSize * (${L.toFixed(1)} / dist) * mix(1.0, uField.z, 0.35) * (1.0 + band * 0.16 + moved * 0.3);
    float twinkle = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (0.5 + aSeed * 1.3) + aSeed * 40.0));
    // A dot smaller than a pixel fades out; it must not shimmer.
    float grain = across * min(uGrain.x, uGrain.y);
    vAlpha = haze(dist) * twinkle * min(1.0, grain * grain) * aColor.y * weight * (aColor.x + band * 0.36 + moved * 0.3) * uField.y;
    gl_PointSize = sprite(across);
    vColor = mix(mix(uBase, vec3(1.0), band * 0.4), uTouch, moved * 0.6);
  }
`,to=`
  ${Gt}
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(onDisc());
    float inner = max(0.0, 1.0 - 1.0 / min(vHalf.x, vHalf.y));
    float alpha = (1.0 - smoothstep(inner, 1.0, r)) * vAlpha;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor, alpha);
    #include <colorspace_fragment>
  }
`,Bt=`
  ${pt}
  uniform float uWidth;
  attribute vec3 iA;
  attribute vec3 iB;
  attribute vec2 iS;
  attribute vec2 iFade;
  attribute float iWho;
  varying float vAcross;
  varying float vWide;
  varying float vS;
  varying float vFade;
  vec4 placeSegment(float width) {
    vec4 a = projectionMatrix * modelViewMatrix * vec4(iA, 1.0);
    vec4 b = projectionMatrix * modelViewMatrix * vec4(iB, 1.0);
    float shoveA;
    float shoveB;
    vec2 sa = part(toPx(a), shoveA);
    vec2 sb = part(toPx(b), shoveB);
    vec2 along = sb - sa;
    float span = length(along);
    along = span > 0.0001 ? along / span : vec2(1.0, 0.0);
    vec2 normal = vec2(-along.y, along.x);
    vWide = width * 0.5;
    // Room either side for the edge to soften in: one pixel of the canvas,
    // which is more than a CSS pixel where the canvas is stretched.
    float reach = vWide + max(1.0, 1.0 / min(uGrain.x, uGrain.y));
    vec4 here = mix(a, b, position.x);
    vec2 px = mix(sa, sb, position.x) + normal * position.y * reach;
    vAcross = position.y * reach;
    vS = mix(iS.x, iS.y, position.x);
    vFade = mix(iFade.x, iFade.y, position.x) * haze(here.w) * uField.y;
    return toClip(px, here);
  }
`,Ot=`
  varying float vAcross;
  varying float vWide;
  float cover() {
    float w = max(fwidth(vAcross), 0.0001);
    return clamp((min(vWide, vAcross + 0.5 * w) - max(-vWide, vAcross - 0.5 * w)) / w, 0.0, 1.0);
  }
`,eo=`
  ${Bt}
  void main() {
    gl_Position = placeSegment(uWidth);
  }
`,oo=`
  ${Ot}
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vFade;
  void main() {
    float alpha = uOpacity * cover() * vFade;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColor, alpha);
    #include <colorspace_fragment>
  }
`,ao=`
  ${Bt}
  uniform float uHead[RUNS];
  uniform float uReach[RUNS];
  uniform float uHeat[RUNS];
  uniform float uTone[RUNS];
  uniform float uLife[RUNS];
  attribute float iSeed;
  varying float vHead;
  varying float vReach;
  varying float vHeat;
  varying float vTone;
  varying float vLife;
  varying float vSeed;
  void main() {
    int who = int(iWho + 0.5);
    vHead = uHead[who];
    vReach = uReach[who];
    vHeat = uHeat[who];
    vTone = uTone[who];
    vLife = uLife[who];
    vSeed = iSeed;
    gl_Position = placeSegment(uWidth);
  }
`,no=`
  ${Ot}
  uniform vec3 uPlan;
  uniform vec3 uCool;
  uniform vec3 uHot;
  uniform vec3 uWarn;
  uniform float uTime;
  varying float vS;
  varying float vFade;
  varying float vHead;
  varying float vReach;
  varying float vHeat;
  varying float vTone;
  varying float vLife;
  varying float vSeed;
  void main() {
    // Travelled: a solid line. Still ahead: the plan, dotted.
    float travelled = (1.0 - smoothstep(vReach - 0.003, vReach + 0.003, vS)) * vLife;
    float plan = step(0.5, fract(vS * 110.0)) * 0.5 * (1.0 - travelled);
    // The comet behind a run that is moving.
    float behind = vHead - vS;
    float comet = behind >= 0.0 ? exp(-behind * 17.0) * vHeat * vLife : 0.0;
    // Beads of light that keep running down a finished stretch.
    float bead = pow(fract(vS * 3.0 - uTime * 0.14 + vSeed), 16.0) * travelled * 0.55;
    float lit = travelled * 0.34 + bead + comet;
    float alpha = (plan + lit) * cover() * vFade;
    if (alpha < 0.003) discard;
    vec3 colour = mix(uPlan, uCool, clamp(lit * 4.0, 0.0, 1.0));
    colour = mix(colour, mix(uHot, uWarn, vTone), clamp(comet, 0.0, 1.0));
    gl_FragColor = vec4(colour, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`,ro=`
  ${Bt}
  uniform float uStrength[3];
  uniform float uThick[3];
  uniform float uFlash[3];
  varying float vStrength;
  varying float vFlash;
  void main() {
    int who = int(iWho + 0.5);
    vStrength = uStrength[who];
    vFlash = uFlash[who];
    gl_Position = placeSegment(uWidth * uThick[who]);
  }
`,io=`
  ${Ot}
  uniform vec3 uColor;
  uniform float uTime;
  varying float vS;
  varying float vFade;
  varying float vStrength;
  varying float vFlash;
  void main() {
    // One highlight that walks slowly round each gate.
    float walk = pow(fract(vS - uTime * 0.05), 7.0);
    float alpha = (vStrength * (1.0 + walk * 1.8) + vFlash) * cover() * vFade;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColor, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`,so=`
  ${pt}
  ${Wt}
  uniform float uSize;
  attribute float aTone;
  attribute float aScale;
  attribute float aAlpha;
  varying float vTone;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 clip = projectionMatrix * mv;
    float shove;
    gl_Position = toClip(part(toPx(clip), shove), clip);
    gl_PointSize = aAlpha > 0.003 ? sprite(uSize * aScale * (${L.toFixed(1)} / max(0.0001, -mv.z)) * mix(1.0, uField.z, 0.5)) : 0.0;
    vTone = aTone;
    vAlpha = aAlpha * uField.y;
  }
`,lo=`
  ${Gt}
  uniform vec3 uAccent;
  uniform vec3 uWarn;
  varying float vTone;
  varying float vAlpha;
  void main() {
    float r = length(onDisc());
    float core = 1.0 - smoothstep(0.17, 0.27, r);
    float halo = exp(-r * r * 6.0) * 0.4;
    float alpha = (core + halo) * (1.0 - smoothstep(0.86, 1.0, r)) * vAlpha;
    if (alpha < 0.003) discard;
    vec3 colour = mix(mix(uAccent, uWarn, vTone), vec3(1.0), core * 0.45);
    gl_FragColor = vec4(colour, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`,co=`
  ${pt}
  ${Wt}
  attribute float aAge;
  attribute float aTone;
  attribute float aScale;
  varying float vAge;
  varying float vTone;
  varying float vAcrossPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 clip = projectionMatrix * mv;
    float shove;
    gl_Position = toClip(part(toPx(clip), shove), clip);
    float grown = 1.0 - pow(1.0 - max(aAge, 0.0), 3.0);
    vAcrossPx = mix(8.0, 50.0, grown) * aScale * (${L.toFixed(1)} / max(0.0001, -mv.z)) * mix(1.0, uField.z, 0.5);
    gl_PointSize = aAge < 0.0 ? 0.0 : sprite(vAcrossPx);
    vAge = aAge;
    vTone = aTone;
  }
`,uo=`
  ${Gt}
  uniform vec3 uAccent;
  uniform vec3 uWarn;
  uniform float uSquash;
  uniform vec4 uField;
  varying float vAge;
  varying float vTone;
  varying float vAcrossPx;
  void main() {
    vec2 p = onDisc();
    p.y /= uSquash;
    float r = length(p);
    // Distance from the ring in CSS pixels, measured on screen.
    float lean = mix(uSquash, 1.0, abs(p.x) / max(r, 0.0001));
    float off = abs(r - 0.92) * lean * vAcrossPx * 0.5;
    float line = 1.0 - smoothstep(0.35, 1.0, off);
    float alpha = line * pow(1.0 - vAge, 1.5) * 0.9 * uField.y;
    if (vAge < 0.0 || alpha < 0.003) discard;
    gl_FragColor = vec4(mix(uAccent, uWarn, vTone), alpha);
    #include <colorspace_fragment>
  }
`,Z={transparent:!0,depthTest:!1,depthWrite:!1,side:be,...Re},Q=8;function Fo(t){const{scene:e,camera:o,canvas:a,size:n,pointer:i,color:r}=t;let s=t.params?t.params.scroller:null;const l=r("--fx-accent","#c9f55e"),f=r("--status-warning","#fbb315"),v=r("--fx-muted","#a6b0bc"),c=r("--fx-dim","#8792a0"),g=l.clone().lerp(r("#ffffff"),.5),S=Math.round(ot(6.8*vt({width:n.width,frameHeight:n.height}).px/8,50,140)),F=Qe(S),T={uBox:{value:new Yt(1,1)},uGrain:{value:new Yt(1,1)},uHole:{value:Array.from({length:Ht},()=>new dt)},uTime:{value:0}},z={value:2.4},p={value:1.15},H={value:.6},b={value:.42},u={value:15},y=[],M=new dt;function q(h){const d=Oe(h),k=De(d),E=d.radius/oe,W=new Fe;W.scale.set(d.mirror?-E:E,E,E),W.rotation.set(d.elevation,d.spin,0),W.visible=!1;const N={value:new Te(d.phase,d.dim,E,L-d.z)},R={...T,uField:N},m=new bt(F.dots,new Y({uniforms:{...R,uSize:z,uTwinkle:{value:.2},uBand:{value:.042},uBase:{value:v},uTouch:{value:l}},vertexShader:Je,fragmentShader:to,...Z})),$=new Mt(F.contours,new Y({uniforms:{...R,uWidth:H,uColor:{value:c},uOpacity:b},vertexShader:eo,fragmentShader:oo,...Z})),D=new Float32Array(3),mt=new Mt(F.gates,new Y({uniforms:{...R,uWidth:p,uColor:{value:l},uStrength:{value:new Float32Array([.25,.35,.75])},uThick:{value:new Float32Array([1,1,1.4])},uFlash:{value:D}},vertexShader:ro,fragmentShader:io,...Z})),It=new Float32Array(w),Ut=new Float32Array(w),Vt=new Float32Array(w),Xt=new Float32Array(w),Dt=new Float32Array(w),pe=new Mt(F.traces,new Y({uniforms:{...R,uWidth:p,uPlan:{value:v},uCool:{value:l},uHot:{value:g},uWarn:{value:f},uHead:{value:It},uReach:{value:Ut},uHeat:{value:Vt},uTone:{value:Xt},uLife:{value:Dt}},defines:{RUNS:w},vertexShader:ao,fragmentShader:no,...Z})),nt=new zt,gt=new C(new Float32Array(w*3),3),wt=new C(new Float32Array(w),1),At=new C(new Float32Array(w),1),yt=new C(new Float32Array(w),1);nt.setAttribute("position",gt),nt.setAttribute("aTone",wt),nt.setAttribute("aScale",At),nt.setAttribute("aAlpha",yt);const me=new bt(nt,new Y({uniforms:{...R,uSize:u,uAccent:{value:l},uWarn:{value:f}},vertexShader:so,fragmentShader:lo,...Z})),rt=new zt,xt=new C(new Float32Array(Q*3),3),ft=new C(new Float32Array(Q).fill(-1),1),St=new C(new Float32Array(Q),1),Ft=new C(new Float32Array(Q),1);rt.setAttribute("position",xt),rt.setAttribute("aAge",ft),rt.setAttribute("aTone",St),rt.setAttribute("aScale",Ft);const ge=new bt(rt,new Y({uniforms:{...R,uSquash:{value:Math.sin(d.elevation)},uAccent:{value:l},uWarn:{value:f}},vertexShader:co,fragmentShader:uo,...Z}));for(const I of[m,$,mt,pe,me,ge])I.frustumCulled=!1,W.add(I);e.add(W);const we=F.paths.map((I,O)=>Ve(k.again[O],I.through));function Ae(I){D.fill(0);let O=0;for(let A=0;A<w;A+=1){const it=F.paths[A],jt=I+k.starts[A],x=Ue(jt,k.again[A]),qt=it.stations[x.from],Tt=G(qt,it.stations[x.to],x.part);It[A]=Tt,Ut[A]=x.lunging?qt:Tt,Vt[A]=x.heat,Xt[A]=x.tone,Dt[A]=x.life,Jt(it,Tt,M),gt.setXYZ(A,M.x,M.y+.02,M.z),wt.setX(A,x.tone);const Kt=x.seated?.8:x.from===0?.66:.92;At.setX(A,x.moving?G(Kt,x.lunging?1.3:1.45,x.heat):Kt);const ye=x.seated?.84+.16*Math.sin(I*1.3+A*1.7):x.from===0&&!x.moving?.55:.9;yt.setX(A,(x.moving?1:ye)*x.life);const xe=(jt%j+j)%j;for(const U of we[A]){const ht=(xe-U.at)/Ie;ht<0||ht>=1||(U.gate>=0&&(D[U.gate]=Math.max(D[U.gate],Math.pow(1-ht,2.4)*(U.gate===2?.6:.34))),!(O>=Q)&&(Jt(it,it.stations[U.station],M),xt.setXYZ(O,M.x,M.y+.03,M.z),ft.setX(O,ht),St.setX(O,U.tone),Ft.setX(O,U.size),O+=1))}}for(let A=O;A<Q;A+=1)ft.setX(A,-1);gt.needsUpdate=!0,wt.needsUpdate=!0,At.needsUpdate=!0,yt.needsUpdate=!0,xt.needsUpdate=!0,ft.needsUpdate=!0,St.needsUpdate=!0,Ft.needsUpdate=!0,W.rotation.y=d.spin+d.sway*Math.sin(I*.09+d.phase*X)}return{spec:d,group:W,animate:Ae}}let _=vt({width:n.width,frameHeight:n.height});function ue(h){const d=h.boxWidth||h.width,k=h.boxHeight||h.height;_=vt({width:h.width,frameHeight:h.height,viewHeight:k}),o.fov=_.fov,o.near=1,o.far=L+60,o.setViewOffset(h.width,h.height,0,0,d,k),T.uBox.value.set(d,k),T.uGrain.value.set(h.width*h.dpr/d,h.height*h.dpr/k),ct=h.dpr<1.5;for(const E of y)E.group.position.set(E.spec.x*_.half,E.spec.y,E.spec.z)}let ct=!1,ut=1,Lt=-1;function fe(h){if(t.reduced)return 1;if(Math.abs(h-Lt)>.12){Lt=h;const d=ot(a.getBoundingClientRect().width/Math.max(1,T.uBox.value.x),.25,1);ut=Math.abs(d-ut)<.004?d:G(ut,d,.5)}return 1/ut}const Nt=[56,44,30],he=[22,8,4.5],$t=Nt.map(()=>({x:0,y:0}));let at=0;function ve(h,d){const k=T.uBox.value,E=(i.targetX+1)/2*k.x,W=(i.targetY+1)/2*k.y,N=i.active&&!t.reduced;if(at<.02&&N)for(const m of $t)m.x=E,m.y=W;at+=((N?1:0)-at)*(1-Math.exp(-h*(N?7:3.5)));let R={x:E,y:W};$t.forEach((m,$)=>{const D=1-Math.exp(-h*he[$]);m.x+=(R.x-m.x)*D,m.y+=(R.y-m.y)*D,R=m;const mt=at<.01?0:Nt[$]*at*Math.pow(d,.7);T.uHole.value[$].set(m.x,m.y,mt)})}function de(h,d=0){const k=s?s.scrollTop:0,E=s?s.scrollHeight:n.height,W=T.uBox.value;_=vt({width:n.width,frameHeight:n.height,viewHeight:W.y,scrollTop:k}),o.position.set(0,_.axis,L);const N=$e({width:n.width,frameHeight:n.height,viewHeight:W.y,pageHeight:E});for(;y.length<N;){const m=q(y.length);m.group.position.set(m.spec.x*_.half,m.spec.y,m.spec.z),y.push(m)}for(const m of y){const $=m.spec.k<N&&Ne(m.spec,_);m.group.visible=$,$&&m.animate(h)}const R=fe(h);ve(d,R),p.value=1.15*Math.pow(R,.85),H.value=(ct?1:.6)*Math.pow(R,.85),b.value=ct?.3:.42,u.value=15*Math.pow(R,.6),z.value=(ct?2.9:2.4)*Math.pow(R,.3),T.uTime.value=h}return{still:12,resize:ue,update:de,setParams(h){s=h?h.scroller:null}}}export{Qe as buildGround,Fo as default};
//# sourceMappingURL=backdrop-CDT_rBpy.js.map
