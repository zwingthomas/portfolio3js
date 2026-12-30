import{G as bt,ad as Qt,aG as to,I as j}from"./three.module-DVZo9Dxk.js";import{b as q,d as ot,g as oo,a as so,s as Ft,c as Ut}from"./kit-CNFHtIS_.js";import{M as ao,p as N,h as y,F as Y,a as V,R as v,B as Gt,S as eo,T as no,t as et,b as T,O as Ht,A as st,d as ro,c as nt}from"./Archive-B2gyvG_J.js";import"./index-BNTtOq3S.js";import"./FloorShell-DyVzYXz2.js";import"./hooks-CVkBO3Cx.js";import"./charts-7ONbAuXT.js";const rt=[0,31,59,90,120,151,181,212,243,273,304,334].map(a=>a/365),at=.3,B=16,io=.07,co=2.15,jt=1.85,I=2.1,xt=.38,qt=8,Et=1.35,_t=1.1,Ot=(I-xt-.12)/Math.ceil(Math.max(...Gt)/qt),vt=T+Ht,b={above:.5,left:v+1.85,right:v+.8,letters:I+.42},lo=.82,Ct=36,Nt=46,Dt=15,It=13,uo=`
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uRef;
  uniform float uNear;
  uniform float uFar;
  uniform float uFrequency;
  uniform float uSpeed;
  uniform float uSharp;
  uniform float uSwell;
  attribute float aSize;
  attribute float aSeed;
  attribute float aT;
  varying float vAlpha;
  varying float vPx;
  varying float vHead;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float head = pow(fract(aT * uFrequency - uTime * uSpeed), uSharp);
    float px = uSize * aSize * (1.0 + uSwell * head) * uPixelRatio * uRef / dist;
    float fade = 1.0 - smoothstep(uNear, uFar, dist);
    vAlpha = fade * aSeed * min(1.0, px * px);
    vPx = max(px, 1.0);
    vHead = head;
    gl_PointSize = vPx + 1.0;
  }
`,fo=`
  uniform vec3 uColor;
  uniform vec3 uPulseColor;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vPx;
  varying float vHead;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float disc = 1.0 - smoothstep(1.0 - 2.0 / vPx, 1.0, r);
    float alpha = disc * vAlpha * mix(uOpacity, 1.0, vHead);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(mix(uColor, uPulseColor, vHead), alpha);
    #include <colorspace_fragment>
  }
`,Lt=`
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uStroke;
  uniform float uCore;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float edge = 2.0 / vPx;
    float stroke = uStroke * 2.0 / vPx;
    float ring = (1.0 - smoothstep(1.0 - edge, 1.0, r)) * smoothstep(1.0 - stroke - edge, 1.0 - stroke, r);
    float core = 1.0 - smoothstep(uCore - edge, uCore, r);
    float alpha = max(ring, core) * vAlpha * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor * uColor, alpha);
    #include <colorspace_fragment>
  }
`;function po(){const a=[],c=[];for(let s=0;s<=T;s+=1){const p=y(s);for(let o=0;o<120;o+=1){const e=o/120*nt,f=(o+1)/120*nt;a.push(Math.sin(e)*v,p,Math.cos(e)*v,Math.sin(f)*v,p,Math.cos(f)*v),c.push(.8,.8)}}const u=16;rt.forEach((s,p)=>{const o=V(s),e=Math.sin(o)*v,f=Math.cos(o)*v,d=p%3===0?1:.5;for(let r=0;r<u;r+=1){const w=y(r/u*T),F=y((r+1)/u*T);a.push(e,w,f,e,F,f),c.push(d,d)}});const i=y(vt+.35);for(let s=0;s<u;s+=1){const p=y(0)+(i-y(0))*s/u,o=y(0)+(i-y(0))*(s+1)/u;a.push(0,p,0,0,o,0),c.push(1.6,1.6)}return{positions:new Float32Array(a),alphas:new Float32Array(c)}}function ho(){const a=Math.round(ro(Y+vt)),c=new Float32Array((a+1)*3),x=new Float32Array(a+1),u=new Float32Array(a+1),i=new Float32Array(a+1),s={x:0,y:0,z:0},p=new Set;for(let o=Y;o<=Y+T;o+=1)for(let e=0;e<12;e+=1)p.add(Math.round((Date.UTC(o,e,1)-Date.UTC(Y,0,1))/864e5));for(let o=0;o<=a;o+=1){const e=et(o);N(e,s),c[o*3]=s.x,c[o*3+1]=s.y,c[o*3+2]=s.z,x[o]=p.has(o)?1.75:1,u[o]=1-Ut((e-T)/Ht),i[o]=e}return{positions:c,sizes:x,alphas:u,t:i}}const mo=a=>.11+.086*Math.sqrt(a);function yo(){const a=new Float32Array(st.length*6),c=new Float32Array(st.length*3),x=new Float32Array(st.length),u={x:0,y:0,z:0},i={x:0,y:0,z:0};return st.forEach((s,p)=>{const o=et(s.day);N(o,u),N(o,i),i.y+=mo(s.count),a.set([u.x,u.y,u.z,i.x,i.y,i.z],p*6),c.set([i.x,i.y,i.z],p*3),x[p]=.9+Math.min(1,s.count/30)*.45}),{positions:a,tips:c,sizes:x}}const xo=.16;function vo(){const a=[],c=[];let u=0;const i={x:0,y:0,z:0},s={x:0,y:0,z:0},p=(f,d)=>{const r=1-f,w=2*r*f*xo*.5;return d.x=r*r*i.x+w*(i.x+s.x)+f*f*s.x,d.y=i.y+(s.y-i.y)*f,d.z=r*r*i.z+w*(i.z+s.z)+f*f*s.z,d},o={x:0,y:0,z:0},e={x:0,y:0,z:0};for(const f of eo){const d=no.find(r=>r.key===f);if(d)for(let r=1;r<d.members.length;r+=1){const w=d.members[r-1],F=d.members[r];if(w.start!==F.start){N(et(w.start),i),N(et(F.start),s);for(let g=0;g<28;g+=1){const D=g/28,W=(g+1)/28;p(D,o),p(W,e),a.push(o.x,o.y,o.z,e.x,e.y,e.z),c.push(u*.37+D,u*.37+W)}u+=1}}}return{positions:new Float32Array(a),t:new Float32Array(c)}}const Bt=a=>V((rt[a]+(rt[a+1]??1))/2%1);function go(){const a=y(0)-jt,c=[];Gt.forEach((s,p)=>{const o=s>0?Math.max(1,Math.round(s/qt)):0,e=Bt(p);for(let f=0;f<o;f+=1){const d=xt+f*Ot;c.push(Math.sin(e)*d,a,Math.cos(e)*d)}});const x=[],u=[],i=120;for(const[s,p]of[[I,1],[xt-Ot,.7]])for(let o=0;o<i;o+=1){const e=o/i*nt,f=(o+1)/i*nt;x.push(Math.sin(e)*s,a,Math.cos(e)*s,Math.sin(f)*s,a,Math.cos(f)*s),u.push(p,p)}return rt.forEach((s,p)=>{const o=V(s),e=I-(p%3===0?.3:.13);x.push(Math.sin(o)*e,a,Math.cos(o)*e,Math.sin(o)*I,a,Math.cos(o)*I),u.push(1.5,1.5)}),x.push(0,y(0),0,0,a,0),u.push(.9,.9),{dots:new Float32Array(c),positions:new Float32Array(x),alphas:new Float32Array(u),y:a}}function ko({scene:a,camera:c,host:x,size:u,pointer:i,color:s,params:p}){const o=s("--ar-graphite","#262b27"),e=s("--ar-ink","#1f3d8a"),f=s("--ar-red","#c0432b"),d=new bt,r=new bt;d.add(r),a.add(d);const w=po(),F=q({positions:w.positions,alphas:w.alphas,color:o,opacity:.12,mode:"ink"});r.add(F);const g=-3.7600000000000002,D=[g,y(0),0,g,y(T),0];for(let t=0;t<=T;t+=1)D.push(g,y(t),0,g+.22,y(t),0);for(let t=0;t<T;t+=1)D.push(g,y(t+.5),0,g+.1,y(t+.5),0);const W=q({positions:new Float32Array(D),color:o,opacity:.6,mode:"ink"});d.add(W);const K=go(),gt=q({positions:K.positions,alphas:K.alphas,color:o,opacity:.3,mode:"ink"}),it=ot({positions:K.dots,color:e,size:2.1,opacity:.9,mode:"ink"});r.add(gt,it);const Mt=vo(),ct=q({positions:Mt.positions,t:Mt.t,color:o,pulseColor:e,opacity:.3,pulse:.6,frequency:1,speed:.14,sharp:10,mode:"ink"});r.add(ct);const X=ho(),At=oo({positions:X.positions,sizes:X.sizes,seeds:X.alphas});At.setAttribute("aT",new Qt(X.t,1));const Yt=so({color:o,size:1.5,opacity:.56,mode:"ink",vertexShader:uo,fragmentShader:fo,uniforms:{uPulseColor:{value:f},uFrequency:{value:.24},uSpeed:{value:.036},uSharp:{value:90},uSwell:{value:1.3}}}),L=new to(At,Yt);L.frustumCulled=!1,r.add(L);const lt=yo(),St=q({positions:lt.positions,color:e,opacity:.8,mode:"ink"}),$=ot({positions:lt.tips,sizes:lt.sizes,color:e,size:2.5,twinkle:.3,opacity:.95,mode:"ink"});r.add(St,$);const z=ao,U=new Float32Array(z.length*3),Vt=new Float32Array(z.length).fill(1),Z={x:0,y:0,z:0};z.forEach((t,n)=>{N(t.turns,Z),U.set([Z.x,Z.y,Z.z],n*3)});const G=ot({positions:U,sizes:Vt,color:f,size:10.5,opacity:1,mode:"ink",fragmentShader:Lt,uniforms:{uStroke:{value:Et*(window.devicePixelRatio||1)},uCore:{value:.26}}});r.add(G);const wt=24,E=ot({positions:new Float32Array(3),color:f,size:wt,opacity:0,mode:"ink",fragmentShader:Lt,uniforms:{uStroke:{value:_t*(window.devicePixelRatio||1)},uCore:{value:0}}});r.add(E);const Wt=[F,gt,it,ct,L,St,$,G,E],Kt=[[it,2.1],[L,1.5],[$,2.5],[G,10.5]],ut=t=>[...x.querySelectorAll(t)],zt=ut("[data-year]").map(t=>({node:t,at:new j(g-.16,y(Number(t.dataset.year)-Y),0),last:""})),Xt=ut("[data-month]").map(t=>{const n=Bt(Number(t.dataset.month));return{node:t,angle:n,at:new j(Math.sin(n)*b.letters,K.y,Math.cos(n)*b.letters),last:"",shown:-1}}),ft=ut("[data-mark]").map(t=>{const n=Number(t.dataset.mark),m=N(z[n].turns,new j);return{node:t,index:n,at:m,angle:V(z[n].turns),axis:new j(0,m.y,0),last:"",shown:-1,tier:z[n].tier}}),J=new j,A={x:0,y:0},pt={x:0,y:0},_={year:Ct,numeral:Nt,step:It};function $t(){const t=(n,m)=>n.reduce((l,h)=>Math.max(l,h.node[m]||0),0);_.year=Math.max(Ct,t(zt,"offsetWidth")+10),_.step=Math.max(It,t(ft,"offsetHeight")-3),_.numeral=Math.max(Nt,Dt+_.step+t(ft,"offsetWidth")/2+3)}let dt=null,ht=!1;typeof document<"u"&&document.fonts&&document.fonts.ready&&document.fonts.ready.then(()=>{ht=!0});function mt(t,n,m,l){const h=`translate3d(${n.toFixed(1)}px, ${m.toFixed(1)}px, 0)`;if(h!==t.last&&(t.node.style.transform=h,t.last=h),l!==void 0){const R=Math.round(l*50)/50;R!==t.shown&&(t.node.style.opacity=String(R),t.shown=R)}}function Q(t,n,m){return J.copy(t).applyMatrix4(n.matrixWorld),J.project(c),m.x=(J.x*.5+.5)*u.width,m.y=(-J.y*.5+.5)*u.height,m}let k=co,M=null,H=0;function Rt(t){const n=t&&t.focus,m=n?z.findIndex(h=>h.ids.includes(n)):-1;M=m>=0?m:null,M!==null&&(E.geometry.attributes.position.setXYZ(0,U[M*3],U[M*3+1],U[M*3+2]),E.geometry.attributes.position.needsUpdate=!0);const l=G.geometry.attributes.aSize;for(let h=0;h<z.length;h+=1)l.setX(h,h===M?1.3:1);l.needsUpdate=!0,x.querySelectorAll("[data-mark]").forEach(h=>{Number(h.dataset.mark)===M?h.dataset.on="true":delete h.dataset.on})}Rt(p);function Zt(t){const n=.42-V(z[t].turns);return k+Math.atan2(Math.sin(n-k),Math.cos(n-k))}const Tt={still:12,resize(t){dt=t,ht=!1,$t(),c.position.set(0,Math.sin(at)*B,Math.cos(at)*B),c.lookAt(0,0,0),c.updateMatrixWorld();const n=Math.cos(at),m=Math.sin(at),l=(y(vt)+b.above)*n+v*m,h=(y(0)-jt)*n-(b.letters+.25)*m,R=(l-h)/2;let O=b.left,C=b.right,P=Math.max(R,(O+C)/2/t.aspect)*1.03;for(let S=0;S<3;S+=1){const tt=t.height/(2*P);O=Math.max(b.left,v+lo+_.year/tt),C=Math.max(b.right,v+_.numeral/tt),P=Math.max(R,(O+C)/2/t.aspect)*1.03}const kt=(C-O)/2,Pt=(l+h)/2;c.projectionMatrix.makeOrthographic(kt-P*t.aspect,kt+P*t.aspect,Pt+P,Pt-P,c.near,c.far),c.projectionMatrixInverse.copy(c.projectionMatrix).invert();const yt=t.dpr||window.devicePixelRatio||1;for(const S of Wt)S.material.uniforms.uNear.value=B-v*.4,S.material.uniforms.uFar.value=B+v*2.6,S.material.uniforms.uRef&&(S.material.uniforms.uRef.value=B),S.material.uniforms.uPixelRatio&&(S.material.uniforms.uPixelRatio.value=yt);G.material.uniforms.uStroke.value=Et*yt,E.material.uniforms.uStroke.value=_t*yt;const Jt=Ut(t.height/640,.74,1.12);for(const[S,tt]of Kt)S.material.uniforms.uSize.value=tt*Jt},update(t,n){if(ht&&dt&&Tt.resize(dt),M!==null){const l=Zt(M);k=n>0?k+(l-k)*(1-Math.exp(-n*3.2)):l}else n>0&&(k+=n*io);H=n>0?H+((M!==null?1:0)-H)*(1-Math.exp(-n*6)):M!==null?1:0,r.rotation.y=k+i.x*.3,d.rotation.x=i.y*.045,d.updateMatrixWorld(!0),L.material.uniforms.uTime.value=t,ct.material.uniforms.uTime.value=t,$.material.uniforms.uTime.value=t,E.material.uniforms.uOpacity.value=H*.9,E.material.uniforms.uSize.value=wt+Math.sin(t*2.4)*2.5*H;for(const l of zt)Q(l.at,d,A),mt(l,A.x,A.y);const m=r.rotation.y;for(const l of Xt)Q(l.at,r,A),mt(l,A.x,A.y,Ft(-.8,-.45,Math.cos(l.angle+m)));for(const l of ft){Q(l.at,r,A),Q(l.axis,r,pt);const h=A.x-pt.x,R=A.y-pt.y,O=Math.hypot(h,R)||1,C=Dt+l.tier*_.step,P=l.index===M?1:Ft(-.2,.02,Math.cos(l.angle+m));mt(l,A.x+h/O*C,A.y+R/O*C,P)}},setParams:Rt};return Tt}export{ko as default};
//# sourceMappingURL=scene-An9t6eNF.js.map
