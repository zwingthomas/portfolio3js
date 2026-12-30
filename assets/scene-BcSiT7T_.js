import{V as De,G as rt,a as k,C as Zt,S as Nt,D as $t,aG as at,aT as gt,B as oe,ad as J,I as Gt}from"./three.module-DVZo9Dxk.js";import{l as C,c as Mt,T as M,s as Le}from"./kit-CNFHtIS_.js";const Vt=12,Ce=8,Ot=Vt*Ce,wt=[2.7,3.42,4.14],it=.36,Q=.54,ge=.85,Ne=.21,V=1.16,yt=.42,Y=1.37,Ge=.3,ke=.118,Ve=[5.05,5.8,6.55],We=[18,22,26],qe=[7,9,11],je=[.2,.18,.16],we=[.62,.44,.28],kt=14,ye=5.45,Be=3.86,Me=3.6,Se=2.5,He=3,xe=6.4,Ae=2.2,j=3.4,Wt=1.8,ae=3.2,Fe=j+Wt+.8,Te=.3,be=2.2,Ee=.4,Oe=1,Ke=.9,ze=.55,te=.6,Re=Ot-ae-5,Xe=Re-8.5,ee=1.7,Qe=.55,Ye=.04,Et=.1;function q(d,F=0,g=0){let S=Math.imul(d|0,374761393)+Math.imul(F|0,668265263)+Math.imul(g|0,1274126177)+2654435769|0;return S=Math.imul(S^S>>>13,1274126177),S=Math.imul(S^S>>>16,2246822507),((S^S>>>15)>>>0)/4294967296}const I=d=>{const F=Mt(d);return F*F*(3-2*F)},Je=`
  uniform float uScale;
  uniform float uRef;
  uniform float uNear;
  uniform float uFar;
  uniform float uFloor;
  uniform float uGrow;
  uniform float uFlash;
  uniform float uSwell;
  uniform float uOpacity;
  attribute float aSize;
  attribute float aAlpha;
  attribute float aShape;
  attribute float aTint;
  attribute float aAt;
  attribute float aFlash;
  varying float vAlpha;
  varying float vPx;
  varying float vShape;
  varying float vTint;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float shown = smoothstep(aAt, aAt + 0.06, uGrow);
    float pop = shown * (1.0 + 0.5 * sin(shown * 3.14159265));
    float flash = uFlash * aFlash;
    float px = aSize * uScale * (uRef / dist) * pop * (1.0 + 0.35 * flash) * mix(1.0, uSwell, aFlash);
    float depth = mix(uFloor, 1.0, 1.0 - smoothstep(uNear, uFar, dist));
    vec2 onStage = abs(gl_Position.xy / gl_Position.w);
    float inside = 1.0 - smoothstep(0.86, 1.0, max(onStage.x, onStage.y));
    vAlpha = aAlpha * shown * depth * uOpacity * min(1.0, px * px * 0.5) * inside;
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vShape = aShape;
    vTint = clamp(aTint + flash, 0.0, 1.0);
  }
`,Ze=`
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uStroke;
  varying float vAlpha;
  varying float vPx;
  varying float vShape;
  varying float vTint;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float soft = 2.0 / vPx;
    float disc = 1.0 - smoothstep(1.0 - soft, 1.0, r);
    float inner = 1.0 - 2.0 * uStroke / vPx;
    float ring = disc * smoothstep(inner - soft, inner, r);
    float alpha = mix(disc, ring, vShape) * vAlpha;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(uColor, uColor2, vTint), alpha);
    #include <colorspace_fragment>
  }
`,$e=`
  uniform vec2 uResolution;
  uniform float uWidth;
  uniform float uNear;
  uniform float uFar;
  uniform float uFloor;
  attribute vec3 aOther;
  attribute vec2 aSide;
  attribute float aT;
  attribute float aAlpha;
  attribute float aFlash;
  varying float vEdge;
  varying float vT;
  varying float vAlpha;
  varying float vFlash;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 here = projectionMatrix * mv;
    vec4 there = projectionMatrix * (modelViewMatrix * vec4(aOther, 1.0));
    vec2 onStage = abs(here.xy / here.w);
    float inside = 1.0 - smoothstep(0.86, 1.0, max(onStage.x, onStage.y));
    vec2 along = (there.xy / there.w - here.xy / here.w) * uResolution;
    float span = length(along);
    along = span > 0.0001 ? along / span : vec2(1.0, 0.0);
    float reach = uWidth + 1.5;
    vec2 across = vec2(-along.y, along.x) * aSide.x * aSide.y * reach;
    here.xy += across / uResolution * here.w;
    gl_Position = here;
    vEdge = aSide.x * reach * 0.5;
    vT = aT;
    vAlpha = aAlpha * mix(uFloor, 1.0, 1.0 - smoothstep(uNear, uFar, -mv.z)) * inside;
    vFlash = aFlash;
  }
`,ta=`
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uWidth;
  uniform float uOpacity;
  uniform float uGrow;
  uniform float uFlash;
  varying float vEdge;
  varying float vT;
  varying float vAlpha;
  varying float vFlash;
  void main() {
    float cover = 1.0 - smoothstep(uWidth * 0.5 - 0.5, uWidth * 0.5 + 0.5, abs(vEdge));
    float shown = 1.0 - smoothstep(uGrow - 0.02, uGrow, vT);
    float flash = clamp(uFlash * vFlash, 0.0, 1.0);
    float alpha = uOpacity * vAlpha * cover * shown * (1.0 + 0.6 * flash);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(mix(uColor, uColor2, flash), min(1.0, alpha));
    #include <colorspace_fragment>
  }
`,ea=`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,aa=`
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float pool = 1.0 - smoothstep(0.0, 1.0, r);
    float core = exp(-r * r * 20.0);
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float alpha = uOpacity * (0.5 * pool * pool + core) + grain / 255.0;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
    #include <colorspace_fragment>
  }
`,oa=`
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,sa=`
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uOpacity;
  uniform float uFlash;
  void main() {
    gl_FragColor = vec4(mix(uColor, uColor2, uFlash), uOpacity * (1.0 + uFlash));
    #include <colorspace_fragment>
  }
`,na=["aSize","aAlpha","aShape","aTint","aAt","aFlash"];function lt(){const d={position:[],aSize:[],aAlpha:[],aShape:[],aTint:[],aAt:[],aFlash:[]};return{dot(F,g,S,{size:h=2,alpha:u=1,shape:w=0,tint:b=0,at:f=-1,flash:Z=0}={}){d.position.push(F,g,S),d.aSize.push(h),d.aAlpha.push(u),d.aShape.push(w),d.aTint.push(b),d.aAt.push(f),d.aFlash.push(Z)},build(){const F=new oe;return F.setAttribute("position",new J(new Float32Array(d.position),3)),na.forEach(g=>{F.setAttribute(g,new J(new Float32Array(d[g]),1))}),F}}}const N=(d,F,g=0)=>[Math.sin(F)*d,g,Math.cos(F)*d];function ot(){const d={position:[],aOther:[],aSide:[],aT:[],aAlpha:[],aFlash:[]},F=[];let g=0;const S={segment(h,u,{at:w=-1,to:b=w,alpha:f=1,flash:Z=0}={}){const B=g*4;d.position.push(h[0],h[1],h[2],h[0],h[1],h[2],u[0],u[1],u[2],u[0],u[1],u[2]),d.aOther.push(u[0],u[1],u[2],u[0],u[1],u[2],h[0],h[1],h[2],h[0],h[1],h[2]),d.aSide.push(1,1,-1,1,1,-1,-1,-1),d.aT.push(w,w,b,b),d.aAlpha.push(f,f,f,f),d.aFlash.push(Z,Z,Z,Z),F.push(B,B+1,B+2,B+2,B+1,B+3),g+=1},circle(h,u,w={}){for(let b=0;b<u;b+=1)S.segment(N(h,b/u*M),N(h,(b+1)/u*M),w)},star(h,u,w,b={}){for(let f=0;f<u;f+=1)S.segment(N(h,f/u*M),N(h,(f+w)/u*M),b)},build(){const h=new oe;return h.setAttribute("position",new J(new Float32Array(d.position),3)),h.setAttribute("aOther",new J(new Float32Array(d.aOther),3)),h.setAttribute("aSide",new J(new Float32Array(d.aSide),2)),["aT","aAlpha","aFlash"].forEach(u=>{h.setAttribute(u,new J(new Float32Array(d[u]),1))}),h.setIndex(F),h}};return S}function _e(d,F,g,S){const h=d.attributes.position.array,u=d.attributes.aOther.array,w=F*12;for(let b=0;b<2;b+=1){const f=w+b*3;h[f]=g.x,h[f+1]=g.y,h[f+2]=g.z,u[f]=S.x,u[f+1]=S.y,u[f+2]=S.z,h[f+6]=S.x,h[f+7]=S.y,h[f+8]=S.z,u[f+6]=g.x,u[f+7]=g.y,u[f+8]=g.z}}function la(d){const{scene:F,camera:g,pointer:S,color:h,params:u}=d,w=u&&u.parts||10,b=u&&u.roles||11,f=u&&u.cycles||13,Z=Math.min(f,u&&u.always||3),B=w>6?3:2,W=h("--ds-accent","#5436d6"),qt=h("--ds-edge","#8a80bd"),se=h("--ds-spark","#e8561f"),$=h("--ds-hub","#3c2990"),ne=new De(1,1),re=[],ie=[],ct=(t,{tint:o=se,stroke:e=.95,floor:n=.4}={})=>{const s=new Nt({uniforms:{uColor:{value:t},uColor2:{value:o},uStroke:{value:e},uScale:{value:1},uRef:{value:20},uNear:{value:19},uFar:{value:25},uFloor:{value:n},uGrow:{value:9},uFlash:{value:0},uSwell:{value:1},uOpacity:{value:1}},vertexShader:Je,fragmentShader:Ze,transparent:!0,depthTest:!1,depthWrite:!1});return s.userData.stroke=e,re.push(s),s},ft=(t,{tint:o=$,width:e=.9,opacity:n=1,floor:s=.4}={})=>{const r=new Nt({uniforms:{uColor:{value:t},uColor2:{value:o},uResolution:{value:ne},uWidth:{value:e},uOpacity:{value:n},uGrow:{value:9},uFlash:{value:0},uNear:{value:19},uFar:{value:25},uFloor:{value:s}},vertexShader:$e,fragmentShader:ta,transparent:!0,depthTest:!1,depthWrite:!1,side:$t});return r.userData.width=e,ie.push(r),r},le=(t,o)=>{const e=new Nt({uniforms:{uColor:{value:t},uColor2:{value:$},uOpacity:{value:o},uFlash:{value:0}},vertexShader:oa,fragmentShader:sa,transparent:!0,depthTest:!1,depthWrite:!1,side:$t});return e.userData.opacity=o,e},T=(t,o,e=0)=>(o.frustumCulled=!1,o.renderOrder=e,t.add(o),o),jt=new rt,D=new rt;jt.add(D),F.add(jt);const Ue=T(D,new k(new Zt(ye*1.06,96),new Nt({uniforms:{uColor:{value:W},uOpacity:{value:.085}},vertexShader:ea,fragmentShader:aa,transparent:!0,depthTest:!1,depthWrite:!1,side:$t})),-5);Ue.rotation.x=-Math.PI/2;{const t=lt();wt.forEach(o=>{const e=Math.round(M*o/.1);for(let n=0;n<e;n+=1){const[s,r,l]=N(o,n/e*M);t.dot(s,r,l,{size:1.15,alpha:.7})}}),T(D,new at(t.build(),ct(qt,{floor:.36})),0)}const dt=[],Bt=[],Ht=(()=>{const t=lt();Ve.forEach((e,n)=>{const s=We[n];for(let r=0;r<s;r+=1){const[l,,i]=N(e+(q(n,r,3)-.5)*.34,(r+.5+n*.37+(q(n,r,4)-.5)*.5)/s*M),a=je[n],p=q(n,r,9)*M;for(let v=0;v<w;v+=1){const c=p+v/w*M;t.dot(l+Math.sin(c)*a,0,i+Math.cos(c)*a,{size:1.25,alpha:we[n]})}Bt.push(dt.length-r+r*qe[n]%s),dt.push({x:l,z:i,ring:a,alpha:we[n],level:0})}});const o=t.build();return["aSize","aAlpha","aTint"].forEach(e=>o.attributes[e].setUsage(gt)),o})(),zt=(()=>{const t=ot();dt.forEach(({x:e,z:n,ring:s,alpha:r})=>{for(let l=0;l<kt;l+=1){const i=l/kt*M,a=(l+1)/kt*M;t.segment([e+Math.sin(i)*s,0,n+Math.cos(i)*s],[e+Math.sin(a)*s,0,n+Math.cos(a)*s],{alpha:r*.5})}});const o=t.build();return["aAlpha","aFlash"].forEach(e=>o.attributes[e].setUsage(gt)),o})();T(D,new at(Ht,ct(qt,{tint:W,floor:.34})),1);{const t=ft(qt,{tint:W,width:.7,floor:.34});t.uniforms.uFlash.value=1,T(D,new k(zt,t),0)}let Kt=!1;const ce=t=>{const{alpha:o,level:e}=dt[t],n=Ht.attributes;for(let l=t*w;l<(t+1)*w;l+=1)n.aSize.array[l]=C(1.25,2.3,e),n.aAlpha.array[l]=C(o,1,e),n.aTint.array[l]=e;const s=zt.attributes,r=kt*4;for(let l=t*r;l<(t+1)*r;l+=1)s.aAlpha.array[l]=C(o*.5,.82,e),s.aFlash.array[l]=e;Kt=!0},_t=[];{const t=lt();for(let s=0;s<w;s+=1){const[r,l,i]=N(1,s/w*M);t.dot(r,l,i,{size:2.7})}const o=t.build(),e=ot();e.circle(1,40),e.star(1,w,B,{alpha:.4});const n=e.build();for(let s=0;s<4;s+=1){const r=new rt,l=ct($,{tint:W,floor:1}),i=ft($,{tint:W,width:.95,floor:1});T(r,new at(o,l),7),T(r,new k(n,i),7),r.visible=!1,D.add(r),_t.push({group:r,dotsMaterial:l,linesMaterial:i,target:-1,start:0})}}let Ct=0,ue=0;const he=t=>{const o=Bt[Ct%Bt.length];Ct+=1;const e=t?null:_t.find(n=>n.target<0);e?(e.target=o,e.start=ue):(dt[o].level=1,ce(o))},fe=t=>Math.max(0,Math.floor(t&&t.added||0));for(;Ct<fe(u);)he(!0);const Xt=ct($,{floor:1}),de=ft($,{width:1.05,opacity:.92,floor:1}),pe=ft(W,{width:.6,opacity:.46,floor:1}),pt=new rt;D.add(pt);{const t=lt();for(let s=0;s<w;s+=1){const[r,l,i]=N(Q,s/w*M);t.dot(r,l,i,{size:Me,flash:1})}t.dot(0,0,0,{size:4.4}),T(pt,new at(t.build(),Xt),4);const o=ot();o.circle(Q,64),T(pt,new k(o.build(),de),3);const e=ot();e.star(Q,w,B),T(pt,new k(e.build(),pe),3);const n=T(pt,new k(new Zt(Q,48),le(W,.1)),1);n.rotation.x=-Math.PI/2}const St=new rt;St.position.y=Ne,D.add(St);{const t=lt();for(let e=0;e<b;e+=1){const[n,s,r]=N(ge,e/b*M);t.dot(n,s,r,{size:2.5})}T(St,new at(t.build(),Xt),4);const o=ot();o.circle(ge,72,{alpha:.7}),T(St,new k(o.build(),ft(W,{width:.7,opacity:.92,floor:1})),3)}const xt=Array.from({length:Z},(t,o)=>Math.round(o*f/Z)%f),At=new rt;At.position.y=yt,D.add(At);const Ft=(()=>{const t=lt();for(let e=0;e<f;e+=1){if(xt.includes(e))continue;const[n,s,r]=N(V,e/f*M);t.dot(n,s,r,{size:He})}xt.forEach(e=>{const[n,s,r]=N(V,e/f*M);t.dot(n,s,r,{size:xe,shape:1}),t.dot(n,s,r,{size:Ae})});const o=t.build();return["aSize","aTint"].forEach(e=>o.attributes[e].setUsage(gt)),o})();T(At,new at(Ft,ct($,{stroke:1.05,floor:1})),4);{const t=ot();t.circle(V,96),T(At,new k(t.build(),de),3)}const Tt=(()=>{const t=ot();for(let e=0;e<f*2;e+=1)t.segment([0,0,0],[0,0,1]);const o=t.build();return o.attributes.position.setUsage(gt),o.attributes.aOther.setUsage(gt),o})();T(D,new k(Tt,pe),2);const Qt=[];for(let t=0;t<Vt;t+=1){const o=wt[t%wt.length],e=o-it-Ge,n=o-it,s=t/Vt*M,r=.5+.17*(o-V),l=W.clone(),i=ct(l,{tint:$,floor:.52}),a=ft(l,{width:.95,opacity:1,floor:.52}),p=le(l,.085),v=A=>(A-Y)/(n-Y),c=new rt;c.rotation.y=s,D.add(c);const m=ot(),x=8;for(let A=0;A<x;A+=1){const O=C(Y,n,A/x),G=C(Y,n,(A+1)/x);m.segment([0,0,O],[0,0,G],{at:A/x,to:(A+1)/x,alpha:.58})}for(let A=0;A<5;A+=1){const O=Y+.1+A*.085;m.segment([-.05,0,O],[.05,0,O],{at:v(O),alpha:.7})}T(c,new k(m.build(),a),1);const R=lt();{const O=[];let G=0;for(let y=0;y<=64;y+=1){const _=y/64,et=[C(o,V,_),C(.02,yt,_)+4*r*_*(1-_)];y>0&&(G+=Math.hypot(et[0]-O[y-1][0],et[1]-O[y-1][1])),O.push([et[0],et[1],G])}const X=Math.round(G/.098);let tt=1;for(let y=1;y<X;y+=1){const _=y/X*G;for(;tt<64&&O[tt][2]<_;)tt+=1;const[et,mt,Dt]=O[tt],[bt,L,Lt]=O[tt-1],nt=(_-Lt)/(Dt-Lt||1);R.dot(0,C(L,mt,nt),C(bt,et,nt),{size:1.4,alpha:.7,at:1.05+.7*y/X})}}R.dot(0,0,e,{size:5.4,shape:1,at:1.5}),T(c,new at(R.build(),i),2);const E=new rt;E.position.z=o,c.add(E);const z=lt();for(let A=0;A<w;A+=1){const[O,G,X]=N(it,A/w*M);z.dot(O,G,X,{size:Se,flash:1})}z.dot(0,0,0,{size:1.9,flash:1}),T(E,new at(z.build(),i),4);const U=ot();U.circle(it,44,{alpha:.9,flash:1}),U.star(it,w,B,{at:1.25,alpha:.36,flash:1}),T(E,new k(U.build(),a),3);const P=T(E,new k(new Zt(it,40),p),1);P.rotation.x=-Math.PI/2,Qt.push({index:t,reach:o,node:e,spokeTo:n,azimuth:s,sin:Math.sin(s),cos:Math.cos(s),arcUp:r,arcTime:1.05+.2*(o-wt[0]),born:t*5%Vt*Ce,period:6+q(t,3)*3.5,visit:13+q(t,4)*6,turn:(q(t,5)<.5?-1:1)*(.1+q(t,6)*.12),wheel:E,ink:l,dotsMaterial:i,linesMaterial:a,fillMaterial:p,generation:null,spin0:0,requests:[]})}function Pe(t,o){t.generation=o,t.spin0=(t.born+o*Ot)*Et-t.azimuth;const e=[],n=Fe+5+q(t.index,o,1)*t.visit;let s=Fe+q(t.index,o,2)*t.period*.8,r=-1/0;for(let l=0;s<Xe;l+=1){const i=s+Te,a=i+t.arcTime,p=a+be,v=p+Ee,c=v+(t.node-Y)/Oe,m=Math.max(0,Math.ceil((c+.4-n)/t.visit)),x=Math.max(Math.min(n+m*t.visit,Re),c+.4,r+Ke);r=x,e.push({asked:s,lifts:i,building:a,built:p,out:v,released:x,lands:x+ze,way:q(t.index,o,40+l)<.5?-1:1}),s+=t.period*(.75+.5*q(t.index,o,80+l))}t.requests=e}let ut=0,Rt=0;function ve(t,o,e,n){const s=t.requests[o];if(ut=0,e<s.asked||e>=s.lands+te)return 0;let r=0,l=t.reach,i=1;if(e<s.lifts)r=.02,i=I((e-s.asked)/Te);else if(e<s.building){const a=I((e-s.lifts)/t.arcTime);l=C(t.reach,V,a),r=C(.02,yt,a)+4*t.arcUp*a*(1-a),ut=2}else{if(e<s.built)return Rt=t.azimuth+s.way*M*I((e-s.building)/be),n.set(Math.sin(Rt)*V,yt,Math.cos(Rt)*V),ut=3,1;if(e<s.out){const a=I((e-s.built)/Ee);l=C(V,Y,a),r=yt*(1-a),ut=1}else if(e<s.released){let a=0;for(let c=Math.max(0,o-8);c<o;c+=1){const m=t.requests[c].released;a+=1-Le(m,m+.4,e)}const p=Y+(e-s.out)*Oe,v=t.node-a*ke;l=Math.min(p,v),ut=p<v?1:0}else e<s.lands?(l=C(t.node,t.reach,I((e-s.released)/ze)),ut=1):i=1-I((e-s.lands)/te)}return n.set(l*t.sin,r,l*t.cos),i}const st=640,H=new oe,ht={position:new Float32Array(st*3),aSize:new Float32Array(st),aAlpha:new Float32Array(st),aShape:new Float32Array(st)};Object.entries(ht).forEach(([t,o])=>{const e=new J(o,t==="position"?3:1);e.setUsage(gt),H.setAttribute(t,e)}),H.setAttribute("aTint",new J(new Float32Array(st),1)),H.setAttribute("aAt",new J(new Float32Array(st).fill(-1),1)),H.setAttribute("aFlash",new J(new Float32Array(st),1)),T(D,new at(H,ct(se,{tint:W,stroke:1,floor:.55})),6);let K=0;const Ut=(t,o,e,n=0)=>{K>=st||e<=.004||(ht.position[K*3]=t.x,ht.position[K*3+1]=t.y,ht.position[K*3+2]=t.z,ht.aSize[K]=o,ht.aAlpha[K]=e,ht.aShape[K]=n,K+=1)},vt=new Gt,me=new Gt,Yt=new Gt,Pt=new Gt,Jt=new Float32Array(48);let It=.5;function Ie(t,o){const e=Math.tan(g.fov*Math.PI/360),n=Math.sin(It),s=Math.cos(It),r=[],l=[],i=(c,m,x,R)=>{for(let E=0;E<R;E+=1){const[z,,U]=N(m,E/R*M);c.push(z,x*s-U*n,x*n+U*s)}};i(r,o,0,72),i(r,(wt[2]+V)/2,.2+wt[2]*.17+.5,36),i(l,o,0,48);let a=5,p=240,v=0;for(let c=0;c<28;c+=1){const m=(a+p)/2;let x=0,R=0;for(let z=0;z<3;z+=1){x=-1/0,R=1/0;for(let U=0;U<r.length;U+=3){const P=(r[U+1]-v)/(m-r[U+2]);P>x&&(x=P),P<R&&(R=P)}v+=(x+R)/2*m}let E=0;for(let z=0;z<l.length;z+=3)E=Math.max(E,Math.abs(l[z])/(m-l[z+2]));(x-R)/2<=e/1.04&&E<=e*t/1.035?p=m:a=m}return{distance:p,centre:v}}return{still:29,setParams(t){for(;Ct<fe(t);)he(d.reduced)},resize(t){g.fov=22,g.updateProjectionMatrix();const o=getComputedStyle(d.host).getPropertyValue("--ds-orbit-bleed").trim()==="1";It=Mt(Math.asin(Math.min(1,(o?.74:1)/t.aspect)),.5,.88);const{distance:e,centre:n}=Ie(t.aspect,o?Be:ye);g.position.set(0,n,e),g.near=Math.max(.1,e-14),g.far=e+14,g.lookAt(0,n,0),g.updateProjectionMatrix();const s=t.height/(2*Math.tan(g.fov*Math.PI/360)*e),r=Mt(s/52,.72,1.25);ne.set(t.width*t.dpr,t.height*t.dpr),re.forEach(l=>{const i=l.uniforms;i.uScale.value=t.dpr*r,i.uStroke.value=l.userData.stroke*t.dpr*Math.sqrt(r),i.uRef.value=e,i.uNear.value=e-1.2,i.uFar.value=e+4.4}),ie.forEach(l=>{const i=l.uniforms;i.uWidth.value=l.userData.width*t.dpr*Math.sqrt(r),i.uNear.value=e-1.2,i.uFar.value=e+4.4})},update(t){ue=t,D.rotation.y=.3+t*Ye+S.x*.3,jt.rotation.x=It-.07*Mt(-S.y);const o=t*.045;pt.rotation.y=t*Et,St.rotation.y=-t*.07,At.rotation.y=o;const e=.56+.4*Math.sin(t*.21);for(let i=0;i<f;i+=1){const a=o+i/f*M;Yt.set(Math.sin(a)*V,yt,Math.cos(a)*V),Pt.set(Math.sin(a+e)*Q,0,Math.cos(a+e)*Q),_e(Tt,i*2,Yt,Pt),Pt.set(Math.sin(a-e)*Q,0,Math.cos(a-e)*Q),_e(Tt,i*2+1,Yt,Pt)}Tt.attributes.position.needsUpdate=!0,Tt.attributes.aOther.needsUpdate=!0,K=0;let n=0,s=0;for(let i=0;i<Qt.length;i+=1){const a=Qt[i],p=(t-a.born)/Ot,v=Math.floor(p),c=(p-v)*Ot;v!==a.generation&&Pe(a,v);let m=9,x=1,R=0,E=1,z=a.reach,U=a.spin0+j*Et+(c-j)*a.turn,P=1-I((c-(Ot-ae))/ae);if(c<j+Wt){const y=I(c/j);E=C(Q/it,1,y),z=a.reach*y,m=c<j?Mt((z-it*E-Y)/(a.spokeTo-Y)):1+I((c-j)/Wt)*1.02,x=C(Me/Se,1,y),R=1-I((c-j*.6)/(Wt+j*.4)),P*=I(c/(j*.28)),s=Math.max(s,Math.exp(-c*1.5)),c<j&&(U=a.spin0+c*Et)}a.wheel.position.z=z,a.wheel.scale.setScalar(E),a.wheel.rotation.y=U;const A=a.requests;let O=0;for(let y=0;y<A.length;y+=1){const _=c-A[y].lands;_>=0&&_<1.5&&(O=Math.max(O,Math.exp(-_*4.4)))}a.ink.copy(W).lerp($,R);const G=O*.6,X=a.dotsMaterial.uniforms;X.uGrow.value=m,X.uSwell.value=x,X.uOpacity.value=P,X.uFlash.value=G;const tt=a.linesMaterial.uniforms;tt.uGrow.value=m,tt.uOpacity.value=P,tt.uFlash.value=G,a.fillMaterial.uniforms.uOpacity.value=a.fillMaterial.userData.opacity*P,a.fillMaterial.uniforms.uFlash.value=G;for(let y=0;y<A.length;y+=1){const _=A[y];if(c<_.asked||c>=_.lands+te)continue;const et=ve(a,y,c,vt)*P,mt=ut;if(mt===3&&n<Jt.length&&(Jt[n]=Rt,n+=1),Ut(vt,3.2,et),mt>0){const L=mt===1?2:4,Lt=mt===1?.05:.034;for(let nt=1;nt<=L;nt+=1)ve(a,y,c-nt*Lt,me)>0&&Ut(me,3.2*(1-nt/(L+1.6)),et*.55*(1-nt/(L+1)))}const Dt=c-_.asked;if(Dt<.5){const L=Dt/.5;vt.set(a.reach*a.sin,.02,a.reach*a.cos),Ut(vt,4+L*9,(1-L)*(1-L)*.8*P,1)}const bt=c-_.released;if(bt>=0&&bt<.45){const L=bt/.45;vt.set(a.node*a.sin,0,a.node*a.cos),Ut(vt,5.4+L*8,(1-L)*(1-L)*.9*P,1)}}}H.setDrawRange(0,K),H.attributes.position.needsUpdate=!0,H.attributes.aSize.needsUpdate=!0,H.attributes.aAlpha.needsUpdate=!0,H.attributes.aShape.needsUpdate=!0;for(let i=0;i<_t.length;i+=1){const a=_t[i];if(a.target<0)continue;const p=dt[a.target],v=t-a.start,c=I(v/ee),m=Mt((v-ee)/Qe);a.group.visible=!0,a.group.position.set(p.x*c,.1+4.6*c*(1-c),p.z*c),a.group.scale.setScalar(C(Q,p.ring,c)),a.group.rotation.y=t*Et+v*.7;const x=I(v/.25)*(1-m);a.dotsMaterial.uniforms.uOpacity.value=x,a.linesMaterial.uniforms.uOpacity.value=x,s=Math.max(s,Math.exp(-v*1.5)),v>=ee&&p.level<1&&(p.level=Math.max(p.level,I(m)),ce(a.target)),m>=1&&(a.target=-1,a.group.visible=!1)}Kt&&(Kt=!1,["aSize","aAlpha","aTint"].forEach(i=>{Ht.attributes[i].needsUpdate=!0}),zt.attributes.aAlpha.needsUpdate=!0,zt.attributes.aFlash.needsUpdate=!0),Xt.uniforms.uSwell.value=1+s*.22;const r=Ft.attributes.aTint.array,l=Ft.attributes.aSize.array;for(let i=0;i<xt.length;i+=1){const a=o+xt[i]/f*M;let p=0;for(let c=0;c<n;c+=1){let m=(Jt[c]-a)%M;m>Math.PI&&(m-=M),m<-Math.PI&&(m+=M),p=Math.max(p,Math.exp(-(m*m)/.05))}const v=f-xt.length+i*2;r[v]=p,l[v]=xe+p*1.6,r[v+1]=p,l[v+1]=Ae+p*.7}Ft.attributes.aTint.needsUpdate=!0,Ft.attributes.aSize.needsUpdate=!0}}}export{la as default};
//# sourceMappingURL=scene-BcSiT7T_.js.map
