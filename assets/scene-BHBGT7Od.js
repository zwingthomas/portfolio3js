import{G as Ue,I as _t,V as $e,B as je,ad as q,aG as Ke,S as Xe,aV as qe,aE as Ye}from"./three.module-DVZo9Dxk.js";import{L as pt,a as mt,c as Je,d as Qe,b as Ze}from"./Line2-6rfM29Su.js";import{T as m,b as ve,d as to,c as W,s as b,r as be,f as eo}from"./kit-CNFHtIS_.js";import{G as Lt,W as ge}from"./Traxii-AEAH9VhT.js";import"./index-BNTtOq3S.js";import"./FloorShell-DyVzYXz2.js";import"./Tabs-CNCi3bpK.js";import"./tabState-DT-39Qkc.js";import"./charts-7ONbAuXT.js";import"./hooks-CVkBO3Cx.js";import"./gallery-B2tgEYnc.js";import"./Code-CHQ3M2EI.js";import"./email-DfIuKMP7.js";const p=55,oo=21,Y=160,ao=.35,gt=.062,Wt=.84,H=m*(oo/p),ye=.045,Q=50/360,Ee=104/360,Oe=200/360,M=328/360,xe=[Q,Ee,Oe,M];function zt(u){const r=Math.sin(Math.PI*W(u/M))**1.5;return gt+(ao-gt)*r}function J(u,r,l,w=0){const A=r*m,V=zt(r)+w,_=1+V*Math.cos(l);return u.set(_*Math.sin(A),Wt*V*Math.sin(l),_*Math.cos(A))}const Fe=`
  uniform float uTwist;
  vec3 onCurve(vec3 at) {
    float theta = at.y + uTwist;
    float ring = 1.0 + at.z * cos(theta);
    return vec3(ring * sin(at.x), ${Wt.toFixed(3)} * at.z * sin(theta), ring * cos(at.x));
  }
`,no=`
  uniform float uNear;
  uniform float uFar;
  uniform float uFloor;
  uniform vec2 uNudge;
  attribute float aAlpha;
  attribute float aT;
  varying float vWeight;
  varying float vDepth;
  varying float vT;
  varying float vLap;
  ${Fe}
  void main() {
    vec4 mv = modelViewMatrix * vec4(onCurve(position), 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.xy += uNudge * gl_Position.w;
    vDepth = mix(1.0, uFloor, smoothstep(uNear, uFar, -mv.z));
    vWeight = aAlpha;
    vT = aT;
    vLap = position.x / ${m.toFixed(6)};
  }
`,so=`
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulse;
  uniform float uFrequency;
  uniform float uSpeed;
  uniform float uDrawn;
  uniform float uRide;
  uniform float uCore;
  varying float vWeight;
  varying float vDepth;
  varying float vT;
  varying float vLap;
  void main() {
    float there = 1.0 - smoothstep(uDrawn - 0.0004, uDrawn, vT);
    float pen = smoothstep(uDrawn - 0.03, uDrawn, vT) * step(uDrawn, 1.5);
    float behind = fract(vT * uFrequency - uTime * uSpeed);
    float trail = mix(pow(behind, 13.0), pow(behind, 80.0), uCore);
    trail *= uRide * smoothstep(${(Q-.02).toFixed(4)}, ${(Q+.02).toFixed(4)}, vLap);
    float fresh = max(trail, pow(pen, 1.0 + 5.0 * uCore));
    float alpha = (uOpacity * vWeight + uPulse * fresh) * vDepth * there;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColor, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`,ro=`
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uNear;
  uniform float uFar;
  uniform float uFloor;
  attribute vec3 aColor;
  attribute float aSize;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  ${Fe}
  void main() {
    vec4 mv = modelViewMatrix * vec4(onCurve(position), 1.0);
    gl_Position = projectionMatrix * mv;
    float px = uSize * aSize * uPixelRatio;
    vAlpha = mix(1.0, uFloor, smoothstep(uNear, uFar, -mv.z)) * min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = aColor;
  }
`,x=12,R=16,Dt=.4,vt=.9,io=10.5,Me=72,lo=.014,It=u=>u+Dt*Math.sin(m*u)/m;function we(u){let r=u;for(let l=0;l<24;l+=1)r-=(It(r)-u)/(1+Dt*Math.cos(m*r));return r}function co(){const u=be(7),r=Array.from({length:ge.total},(l,w)=>w<ge.landed);for(let l=r.length-1;l>0;l-=1){const w=Math.floor(u()*(l+1));[r[l],r[w]]=[r[w],r[l]]}return r}const uo=`
  uniform float uPixelRatio;
  uniform float uHalo;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  attribute float aOpen;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vOpen;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vPx = aSize * uPixelRatio;
    vAlpha = aAlpha * step(0.01, aSize);
    vOpen = aOpen;
    vColor = aColor;
    gl_PointSize = vPx + 2.0 * uHalo * uPixelRatio + 2.0;
  }
`,fo=`
  uniform vec3 uPaper;
  uniform float uPixelRatio;
  uniform float uHalo;
  uniform float uStroke;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vOpen;
  varying float vPx;
  void main() {
    float halo = uHalo * uPixelRatio;
    float d = length(gl_PointCoord - 0.5) * (vPx + 2.0 * halo + 2.0);
    float edge = vPx * 0.5;
    float disc = 1.0 - smoothstep(edge - 0.6, edge + 0.6, d);
    float stroke = uStroke * uPixelRatio;
    float ring = disc * smoothstep(edge - stroke - 0.6, edge - stroke + 0.6, d);
    float inked = mix(disc, ring, vOpen);
    float cleared = 1.0 - smoothstep(edge + halo - 1.2, edge + halo, d);
    float alpha = max(inked, cleared * 0.92) * vAlpha;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(uPaper, vColor, inked), alpha);
    #include <colorspace_fragment>
  }
`,Ne=.35,Re=2.9,ho=2.2,Ae=Ne+Re,Se=17,Pe=27*Math.PI/180,kt=24,Te=.9,Ce=u=>u.flatMap(r=>[r.x,r.y,r.z]);function bo(u){const{scene:r,camera:l,host:w,size:A,pointer:V,color:_}=u,P=_("--tx-ink","#1e1a13"),_e=_("--tx-rest","#8f8674"),Le=_("--tx-page","#fffdf7"),Z=_("--tx-orbit-landed","#1c6b2a");let tt=u.params||{};const S=new Ue;r.add(S);const f=new _t,Gt=new _t,yt=p*Y*2,Ht=new Float32Array(yt*3),Vt=new Float32Array(yt),Bt=new Float32Array(yt),ke=be(7),ze=Array.from({length:Y+1},(t,e)=>we(e/Y));for(let t=0,e=0;t<p;t+=1){const o=.6+.4*ke();for(let n=0;n<Y;n+=1)for(let a=0;a<2;a+=1,e+=1){const i=(n+a)/Y;Ht.set([i*m,H*(t+i),zt(i)],e*3),Vt[e]=(t+ze[n+a])/p,Bt[e]=o}}const Ut={color:P,frequency:x,speed:x/(R*p),mode:"ink",vertexShader:no,fragmentShader:so},$t=t=>({uTwist:{value:0},uFloor:{value:.36},uNudge:{value:new $e},uDrawn:{value:0},uRide:{value:0},uCore:{value:t}}),B=ve({positions:Ht,t:Vt,alphas:Bt,...Ut,opacity:.36,pulse:.62,uniforms:$t(0)});B.renderOrder=1,S.add(B);const jt=(t,e)=>{const o=new Ye(B.geometry,eo({...Ut,opacity:0,pulse:e,uniforms:$t(t)}));return o.frustumCulled=!1,o.renderOrder=1,S.add(o),o},et=jt(0,.5),xt=jt(1,.7),Kt=[B,et,xt],Xt=new Float32Array(xe.length*p*3);xe.forEach((t,e)=>{for(let o=0;o<p;o+=1)Xt.set([t*m,H*(o+t),zt(t)],(e*p+o)*3)});const E=to({positions:Xt,color:P,size:1.7,opacity:0,mode:"ink",vertexShader:ro,uniforms:{uTwist:{value:0},uFloor:{value:.36}}});E.renderOrder=2,S.add(E);const Mt=[],wt=120;for(let t=0;t<wt;t+=2){const e=t/wt*m,o=(t+1)/wt*m;Mt.push(Math.sin(e),0,Math.cos(e),Math.sin(o),0,Math.cos(o))}Mt.push(-.07,0,0,.07,0,0,0,0,-.07,0,0,.07);const At=ve({positions:new Float32Array(Mt),color:_e,opacity:.55,mode:"ink"});At.renderOrder=0,S.add(At);const qt=[],U=(t,e,o,n,a=P,i=3)=>{e.setPositions(o);const c=new t(e,new Ze({color:a,linewidth:n,transparent:!0,opacity:1,depthTest:!1,depthWrite:!1}));return c.frustumCulled=!1,c.renderOrder=i,S.add(c),qt.push({line:c,width:n}),c},Yt=t=>{const e=t.geometry.attributes.instanceStart.data,o=e.array.length/6,n=(a,i)=>{e.array[a]=i.x,e.array[a+1]=i.y,e.array[a+2]=i.z};return{set(a,i){a<o&&n(a*6,i),a>0&&n((a-1)*6+3,i)},show(a){t.geometry.instanceCount=Math.max(0,Math.min(o,a)),t.visible=a>0,e.needsUpdate=!0}}},St=9,Jt=U(mt,new pt,[0,0,1,St,0,1],1.1),Qt=Yt(Jt),Ie=U(mt,new pt,[0,-.1,1,0,.1,1],1.15),ot=.125,Pt=72,at=(t,e)=>{const o=M*m,n=1+e*Math.cos(t);return new _t(n*Math.sin(o),e*Math.sin(t),n*Math.cos(o))},nt=U(mt,new pt,Ce(Array.from({length:Pt+1},(t,e)=>at(e/Pt*m,ot))),1.5),st=U(Qe,new Je,Ce(Lt.flatMap((t,e)=>{const o=(e+.5)/Lt.length*m;return[at(o,ot*1.22),at(o,ot*1.62)]})),1.15),We=[0,1].map(()=>{const t=U(mt,new pt,new Float32Array(kt*3),1.7,Z,4);return t.visible=!1,{line:t,points:Yt(t)}}),$=x+Me,j=$+1,L=new je,rt=new Float32Array(j*3),it=new Float32Array(j*3),lt=new Float32Array(j),Zt=new Float32Array(j),te=new Float32Array(j);L.setAttribute("position",new q(rt,3)),L.setAttribute("aColor",new q(it,3)),L.setAttribute("aSize",new q(lt,1)),L.setAttribute("aAlpha",new q(Zt,1)),L.setAttribute("aOpen",new q(te,1));const De=Object.values(L.attributes),D=new Ke(L,new Xe({uniforms:{uPaper:{value:Le},uPixelRatio:{value:A.dpr},uHalo:{value:1.6},uStroke:{value:1.15}},vertexShader:uo,fragmentShader:fo,transparent:!0,depthTest:!1,depthWrite:!1,blending:qe}));D.frustumCulled=!1,D.renderOrder=5,S.add(D);function Tt(t,e,o,n,a,i){const c=t*3;rt[c]=e.x,rt[c+1]=e.y,rt[c+2]=e.z,it[c]=P.r+(Z.r-P.r)*o,it[c+1]=P.g+(Z.g-P.g)*o,it[c+2]=P.b+(Z.b-P.b)*o,lt[t]=n,Zt[t]=a,te[t]=i}const ct=co(),Ct=t=>ct[(t%ct.length+ct.length)%ct.length],Ge=we(M),ee=m*(1+Dt)/R;let bt=3.9,Et=.36,k=2.4,oe=.01,ut=.05,ae=30,Ot=0;function ne(t){const e=(Me-2)*R/x;ut=Math.max(io*t**.5*oe*x/R,k/e),ae=vt+Math.max(0,k-ee*vt)/ut}function He(t){if(Math.abs(t-Ot)<.01)return;Ot=t;const e=t-1;B.material.uniforms.uOpacity.value=Math.min(.95,Et*(1+1.5*e)),et.material.uniforms.uOpacity.value=Math.min(.8,Et*1.6*W(e)),D.material.uniforms.uHalo.value=1.6*t,D.material.uniforms.uStroke.value=1.15*t,At.material.uniforms.uOpacity.value=Math.min(.9,.55*t),qt.forEach(o=>{o.line.material.linewidth=o.width*t}),ne(t)}const se=[...w.querySelectorAll("[data-at]")].map(t=>({node:t,x:NaN,y:NaN}));let K=!1;const ft={"step-0":()=>f.set(1.16,.1,.5),"step-1":()=>J(f,Ee,0,.13),"step-2":()=>J(f,Oe,Math.PI/2,.16),"step-3":()=>f.copy(at(-.35,ot*2.3)),"step-4":()=>f.set(.02,-.2,1),log:()=>f.set(k*.86,K?.11:-.12,1)},Ft=t=>se.find(e=>e.node.dataset.at===t);function Nt(t){return t().project(l),{x:(f.x*.5+.5)*A.width,y:(-f.y*.5+.5)*A.height}}const re=14;function ie(){const t=Ft("step-4"),e=Ft("log");if(!t||!e)return;K=!1;let o=0;const n=Nt(ft["step-4"]),a=Nt(ft.log),i=parseFloat(getComputedStyle(t.node).fontSize)||11,c=Math.max(t.node.offsetHeight,e.node.offsetHeight),h=n.x-1.2*i,v=re-(a.x-e.node.offsetWidth-(h+t.node.offsetWidth)),F=Math.abs(n.y-a.y)<c+6;if(e.node.offsetWidth>0&&v>0&&F){const y=Ft("step-3");let N=1/0;if(y&&y.node.offsetWidth>0){const T=Nt(ft["step-3"]);Math.abs(T.y-(n.y+t.node.offsetHeight/2))<c+4&&(N=Math.max(0,h-T.x-re))}o=Math.min(v,N),K=o<v-.5,K&&(o=0)}t.node.style.setProperty("--tx-tag-shift",`${Math.round(o)}px`),e.node.toggleAttribute("data-over",K),e.x=NaN}function Ve(){se.forEach(t=>{const e=ft[t.node.dataset.at];if(!e)return;e().applyMatrix4(S.matrixWorld).project(l);const o=Math.round((f.x*.5+.5)*A.width*2)/2,n=Math.round((-f.y*.5+.5)*A.height*2)/2;o===t.x&&n===t.y||(t.x=o,t.y=n,t.node.style.transform=`translate3d(${o}px, ${n}px, 0)`)})}document.fonts&&document.fonts.ready&&document.fonts.ready.then(()=>{w.isConnected&&(ie(),u.invalidate())});let Rt=0,O=null;return{still:45,setParams(t){tt=t||{}},resize(t){const{width:e,height:o}=t;l.fov=Se;const n=Math.min(o*.53,e*.262),a=o/(2*Math.tan(Se*Math.PI/360)*n);l.position.set(0,Math.sin(Pe)*a,Math.cos(Pe)*a),l.lookAt(0,0,0);const i=n*1.5,c=o*.47;l.setViewOffset(e,o,e/2-i,o/2-c,e,o),l.updateMatrixWorld(),[...Kt,E].forEach(y=>{y.material.uniforms.uNear.value=a-1.05,y.material.uniforms.uFar.value=a+1.25}),et.material.uniforms.uNudge.value.set(1.2/(e*t.dpr),1.6/(o*t.dpr)),xt.material.uniforms.uNudge.value.set(-1.2/(e*t.dpr),-1.6/(o*t.dpr)),E.material.uniforms.uPixelRatio.value=t.dpr,D.material.uniforms.uPixelRatio.value=t.dpr;const h=W(t.dpr-1);Et=.25+.13*h,et.material.uniforms.uPulse.value=.22+.3*h,xt.material.uniforms.uPulse.value=.3+.4*h,E.material.uniforms.uSize.value=2.1-.4*h,bt=4.4-.5*h,Ot=0;let v=0,F=St;for(let y=0;y<22;y+=1){const N=(v+F)/2;Gt.set(N,0,1).project(l),(Gt.x*.5+.5)*e<e-6?v=N:F=N}k=v,oe=k/Math.max(1,e-i),ne(1),ie()},update(t){tt.paused&&O===null&&(O=t-Rt),!tt.paused&&O!==null&&(Rt=t-O,O=null);const e=O===null?t-Rt:O,n=(1/(u.reduced&&tt.active?1:W(w.getBoundingClientRect().width/Math.max(1,A.width),.2,1)))**.85;He(n);const a=W((e-Ne)/Re),i=a>=1,c=a**ho,h=b(Ae-.15,Ae+.6,e),v=e*ye;Kt.forEach(s=>{const{uniforms:g}=s.material;g.uTime.value=e,g.uTwist.value=v,g.uDrawn.value=i?2:c,g.uRide.value=h}),E.material.uniforms.uTwist.value=v,E.material.uniforms.uOpacity.value=.9*b(.35,.85,a),E.material.uniforms.uSize.value=(2.1-.4*W(A.dpr-1))*n**.8,nt.geometry.instanceCount=Math.round(Pt*b(.55,.8,a)),nt.visible=nt.geometry.instanceCount>0,st.geometry.instanceCount=Math.round(Lt.length*b(.8,.92,a)),st.visible=st.geometry.instanceCount>0,Ie.material.opacity=b(.6,.75,a);const F=b(.72,1,a);if(Jt.material.opacity=.9*W(F*4),Qt.set(1,f.set(St*F**2,0,1)),Qt.show(F>0?1:0),O===null){const s=u.reduced?0:1;S.rotation.set(s*(.03*Math.sin(e*.17+1)+V.y*.05),s*(.06*Math.sin(e*.11)+V.x*.1),0)}S.updateMatrixWorld();const y=bt*n,N=(bt+.3)*n**.7;let T=x,dt=1/0,le=null,ce=null;for(let s=0;s<x;s+=1){const g=e/R+s*p/x,d=Math.floor(g),z=g-d,C=It(z),I=b(M,M+lo,C),G=Ct((d+1)*x-s*p);J(f,C,H*(d+C)+v),Tt(s,f,G?I:0,y*b(Q-.014,Q+.014,C),h,G?0:I),dt=Math.min(dt,(z-Ge+1)%1*R),G&&C>M&&(le={pass:d,head:C,alpha:h});const fe=z*R;fe<Te&&Ct(d*x-s*p)&&(ce={pass:d-1,head:1,alpha:h*(1-fe/Te)});for(let ht=0;T<$;ht+=1){const X=(z+ht)*R;if(X>ae)break;const de=ut*X+(ee-ut)*vt*(1-Math.exp(-X/vt)),he=H*(d-ht)+(e-X)*ye,pe=Math.exp(-X/.45);f.set(de,Wt*gt*Math.sin(he)*pe,1+gt*Math.cos(he)*pe);const Be=(1-b(k*.8,k*.98,de))*h,me=Ct((d-ht)*x-s*p);Tt(T,f,me?1:0,N,Be,me?0:1),T+=1}}for(;T<$;T+=1)lt[T]=0;if(a>0&&!i){const s=c*p,g=Math.min(p-1,Math.floor(s)),d=It(s-g);J(f,d,H*(g+d)+v),Tt($,f,0,y*1.1,1,0)}else lt[$]=0;De.forEach(s=>{s.needsUpdate=!0}),[le,ce].forEach((s,g)=>{const d=We[g];if(!s||s.alpha<=.01){d.line.visible=!1;return}const z=Math.min(1,s.head),C=Math.max(1,Math.ceil((z-M)/(1-M)*(kt-1)));for(let I=0;I<=C;I+=1){const G=Math.min(z,M+(1-M)*I/(kt-1));d.points.set(I,J(f,G,H*(s.pass+G)+v))}d.points.show(C),d.line.material.opacity=s.alpha});const ue=h*Math.exp(-dt/.32);nt.material.linewidth=(1.5+.9*ue)*n,st.material.linewidth=(1.15+.9*ue)*n,Ve()}}}export{bo as default};
//# sourceMappingURL=scene-BHBGT7Od.js.map
