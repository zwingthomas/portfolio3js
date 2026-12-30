import{G as se,B as ae,ad as wt,a as dt,S as ht,D as ie,V as le,I as Zt}from"./three.module-DVZo9Dxk.js";import{G as ce,e as fe,d as Ct,b as ue,c as _t,l as q,s as qt,r as xt,T as Pt}from"./kit-CNFHtIS_.js";const Rt=50,yt=2.05,vt=12500,de=.66,he=.982,ve=.27,mt=9,pt=5200,me=Pt/(60*15),pe=32,ge=0,$t=.022,It=19,ye=.85,jt=46,we=78,Qt=1.1,zt=13,xe=15,Y=10,be=8,Z=Math.SQRT1_2,Jt=[null,[1,0],[-1,0],[0,1],[0,-1],[Z,Z],[-Z,Z],[Z,-Z],[-Z,-Z]],gt={transparent:!0,depthTest:!1,depthWrite:!1,side:ie,...ce},Me=`
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uLength;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vT;
  void main() {
    if (vT > uLength) discard;
    float fade = 1.0 - vT / max(uLength, 0.0001);
    float alpha = uOpacity * vAlpha * fade * fade;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor * uColor, alpha);
    #include <colorspace_fragment>
  }
`,Ae=`
  uniform vec2 uViewport;
  uniform float uScale;
  uniform float uTime;
  attribute vec2 aCorner;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aKind;
  attribute float aOn;
  attribute float aSeed;
  varying vec2 vAt;
  varying vec3 vColor;
  varying float vKind;
  varying float vOn;
  varying float vPx;
  varying float vBreath;
  void main() {
    vec4 centre = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    float px = aSize * uScale * (1.0 + 0.14 * aOn);
    centre.xy += aCorner * px / uViewport * centre.w;
    gl_Position = centre;
    vAt = aCorner;
    vColor = aColor;
    vKind = aKind;
    vOn = aOn;
    vPx = px;
    vBreath = 0.5 + 0.5 * sin(uTime * (0.55 + aSeed * 0.5) + aSeed * 30.0);
  }
`,Se=`
  uniform float uScale;
  varying vec2 vAt;
  varying vec3 vColor;
  varying float vKind;
  varying float vOn;
  varying float vPx;
  varying float vBreath;
  void main() {
    vec2 at = vAt * vPx * 0.5;            // pixels from the middle
    float r = length(at);
    float unit = uScale;                   // one design pixel
    float core = exp(-r * r / (7.5 * unit * unit));
    float glow = exp(-r / (vPx * 0.1)) * (0.62 + 0.12 * vBreath + 0.3 * vOn);
    float thin = 1.0 * unit * unit;
    float reach = vPx * 0.2;
    float rays = exp(-at.y * at.y / thin) * exp(-abs(at.x) / reach) + exp(-at.x * at.x / thin) * exp(-abs(at.y) / reach);
    rays *= vKind * (0.8 + 0.2 * vBreath + 0.3 * vOn);
    float ringAt = vPx * 0.21;
    float ring = (1.0 - smoothstep(0.0, 1.1 * unit, abs(r - ringAt))) * vOn * 0.75;
    float fade = 1.0 - smoothstep(0.8, 1.0, max(abs(vAt.x), abs(vAt.y)));
    float alpha = (core + glow + rays + ring) * fade;
    if (alpha < 0.003) discard;
    vec3 tint = mix(vColor, vec3(1.0), clamp(core * 0.85 + rays * 0.25, 0.0, 1.0));
    gl_FragColor = vec4(tint, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`,te=`
  uniform vec2 uViewport;
  uniform float uWidth;
  uniform float uGap;
  uniform float uFeather;
  attribute vec3 aOther;
  attribute float aSide;
  attribute float aEnd;
  attribute float aOn;
  attribute float aSeed;
  varying float vAcross;
  varying float vHalf;
  varying float vT;
  varying float vOn;
  varying float vSeed;
  void main() {
    vec4 here = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec4 there = projectionMatrix * modelViewMatrix * vec4(aOther, 1.0);
    vec2 a = here.xy / here.w * uViewport * 0.5;
    vec2 b = there.xy / there.w * uViewport * 0.5;
    vec2 toward = b - a;
    float span = max(length(toward), 0.0001);
    toward /= span;
    vec2 along = toward * (aEnd < 0.5 ? 1.0 : -1.0);
    vec2 normal = vec2(-along.y, along.x);
    float halfWidth = uWidth * (1.0 + 0.7 * aOn) * 0.5 + uFeather;
    a += toward * min(uGap, span * 0.4) + normal * aSide * halfWidth;
    gl_Position = vec4(a / (uViewport * 0.5) * here.w, here.z, here.w);
    vAcross = aSide * halfWidth;
    vHalf = halfWidth;
    vT = aEnd;
    vOn = aOn;
    vSeed = aSeed;
  }
`,Oe=`
  uniform vec3 uFrom;
  uniform vec3 uTo;
  uniform float uOpacity;
  uniform float uPulse;
  uniform float uTime;
  uniform float uFeather;
  varying float vAcross;
  varying float vHalf;
  varying float vT;
  varying float vOn;
  varying float vSeed;
  void main() {
    float edge = 1.0 - smoothstep(vHalf - uFeather, vHalf, abs(vAcross));
    // A soft glint that travels from the note to the work, and fades at each end.
    float at = fract(uTime * 0.075 + vSeed);
    float along = vT - at;
    float head = exp(-along * along * 70.0) * smoothstep(0.0, 0.12, at) * (1.0 - smoothstep(0.88, 1.0, at));
    float alpha = edge * (uOpacity * (1.0 + 1.5 * vOn) + uPulse * head);
    if (alpha < 0.003) discard;
    vec3 tint = mix(mix(uFrom, uTo, smoothstep(0.05, 0.95, vT)), vec3(1.0), head * 0.35);
    gl_FragColor = vec4(tint, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`,Ee=`
  attribute vec2 aAt;
  varying vec2 vAt;
  void main() {
    vAt = aAt;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,Te=`
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vAt;
  ${fe}
  void main() {
    float width = 0.19 + 0.06 * sin(vAt.x * 2.3 + 1.1);
    float band = exp(-vAt.y * vAt.y / (2.0 * width * width));
    float cloud = 0.6 + 0.4 * snoise(vec3(vAt.x * 1.5, vAt.y * 3.6, 3.0));
    float lane = 0.72 + 0.28 * snoise(vec3(vAt.x * 4.1 + 9.0, vAt.y * 8.5, 7.0));
    // A grain finer than the screen's steps of brightness, so the glow does
    // not fall into bands.
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float alpha = band * cloud * lane * uOpacity + grain / 255.0;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
    #include <colorspace_fragment>
  }
`,Fe=`
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uFeather;
  varying float vAcross;
  varying float vHalf;
  varying float vT;
  void main() {
    float edge = 1.0 - smoothstep(vHalf - uFeather, vHalf, abs(vAcross));
    float alpha = edge * vT * vT * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColor, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;function Ce(){const S=xt(2026),C=new Float32Array(vt*3),E=new Float32Array(vt*3),l=new Float32Array(vt),h={positions:[],colors:[],alphas:[],t:[]},T=[],V=ve/mt;for(let y=0;y<vt;y+=1){const _=yt*Math.sqrt(S()),R=S()*Pt,u=S(),g=S(),v=.4+.6*u**2.2,M=[q(.7,1,g),q(.8,.97,g),q(1,.93,g)];if(C.set([Math.cos(R)*_,Math.sin(R)*_,-1],y*3),E.set([M[0]*v,M[1]*v,M[2]*v],y*3),l[y]=1.2+.75*u**3+2.1*u**14,u>he&&T.push(Math.cos(R)*_,Math.sin(R)*_,-1,l[y]*6.5),!(u<de))for(let X=0;X<mt;X+=1){const tt=R-X*V,H=R-(X+1)*V;h.positions.push(Math.cos(tt)*_,Math.sin(tt)*_,-1,Math.cos(H)*_,Math.sin(H)*_,-1),h.colors.push(...M,...M),h.alphas.push(v,v),h.t.push(X/mt,(X+1)/mt)}}const N=T.length/4,P=new Float32Array(N*3),B=new Float32Array(N);for(let y=0;y<N;y+=1)P.set(T.slice(y*4,y*4+3),y*3),B[y]=T[y*4+3];return{positions:C,colors:E,sizes:l,arcs:h,bloomPositions:P,bloomSizes:B}}function _e(){const S=xt(77),C=()=>Math.sqrt(-2*Math.log(1-S()*.9999))*Math.cos(Pt*S()),E=.62,l=.74,h=Math.cos(E),T=Math.sin(E),V=(u,g,v,M)=>{u[g*3]=h*v-T*(l+M),u[g*3+1]=T*v+h*(l+M),u[g*3+2]=-1},N=new Float32Array(pt*3),P=new Float32Array(pt*3),B=new Float32Array(pt);for(let u=0;u<pt;u+=1){const g=(S()*2-1)*yt,v=.2+.07*Math.sin(g*2.3+1.1);V(N,u,g,C()*v);const M=.16+.3*S()**2;P.set([.74*M,.82*M,M],u*3),B[u]=.8+.45*S()}const y=.7,_=new Float32Array(12),R=new Float32Array(8);return[[-2.05,-.7],[yt,-.7],[-2.05,y],[yt,y]].forEach(([u,g],v)=>{V(_,v,u,g),R.set([u,g],v*2)}),{positions:N,colors:P,sizes:B,glow:_,at:R}}function Lt(S,C){const E=new ae;for(const[h,T]of C)E.setAttribute(h,new wt(new Float32Array(S*4*T),T));const l=new Uint16Array(S*6);for(let h=0;h<S;h+=1)l.set([h*4,h*4+1,h*4+2,h*4+2,h*4+1,h*4+3],h*6);return E.setIndex(new wt(l,1)),E}const ee=[[-1,-1],[1,-1],[-1,1],[1,1]];function Le({scene:S,camera:C,host:E,size:l,pointer:h,color:T,params:V,invalidate:N}){const P=T("--rf-starlight","#e4e9f6"),B=T("--rf-lamp","#f0b566"),y=T("--rf-cool","#b9c9f2"),_=T("--rf-haze","#4d62a3"),R=E.closest(".rf-hero")||E.parentElement,u=R?R.querySelector("[data-sky-window]"):null,g=new se;S.add(g);const v=Ce(),M=_e(),X=new ae;X.setAttribute("position",new wt(M.glow,3)),X.setAttribute("aAt",new wt(M.at,2)),X.setIndex([0,1,2,2,1,3]);const tt=new dt(X,new ht({uniforms:{uColor:{value:_},uOpacity:{value:.2}},vertexShader:Ee,fragmentShader:Te,...gt}));tt.frustumCulled=!1;const H=Ct({positions:M.positions,colors:M.colors,sizes:M.sizes,color:P,size:1,attenuate:0,twinkle:.35,mode:"glow"}),bt=ue({positions:new Float32Array(v.arcs.positions),colors:new Float32Array(v.arcs.colors),alphas:new Float32Array(v.arcs.alphas),t:new Float32Array(v.arcs.t),color:P,opacity:.2,mode:"glow",fragmentShader:Me,uniforms:{uLength:{value:0}}}),nt=Ct({positions:v.positions,colors:v.colors,sizes:v.sizes,color:P,size:1,attenuate:0,twinkle:.5,mode:"glow"}),rt=Ct({positions:v.bloomPositions,sizes:v.bloomSizes,color:P,size:1,attenuate:0,soft:1,twinkle:.4,opacity:.2,mode:"glow"});g.add(tt,H,bt,rt,nt);const Mt=Lt(1,[["position",3],["aOther",3],["aSide",1],["aEnd",1],["aOn",1],["aSeed",1]]);for(let t=0;t<4;t+=1)Mt.attributes.aSide.setX(t,t%2?1:-1),Mt.attributes.aEnd.setX(t,t<2?0:1);const st=new le(1,1),it=new ht({uniforms:{uViewport:{value:st},uWidth:{value:1.5},uGap:{value:0},uFeather:{value:1},uColor:{value:P},uOpacity:{value:0}},vertexShader:te,fragmentShader:Fe,...gt}),Q=new dt(Mt,it);Q.frustumCulled=!1,Q.visible=!1,S.add(Q);const At=new ht({uniforms:{uViewport:{value:st},uScale:{value:1},uTime:{value:0}},vertexShader:Ae,fragmentShader:Se,...gt}),et=new ht({uniforms:{uViewport:{value:st},uWidth:{value:Qt},uGap:{value:zt},uFeather:{value:1},uFrom:{value:B},uTo:{value:y},uOpacity:{value:.5},uPulse:{value:.5},uTime:{value:0}},vertexShader:te,fragmentShader:Oe,...gt});let z=null,G=null,k=null,I=[],$=[],K=[],Xt=[],Gt=0;const w={x:0,y:0,pushed:0},J={top:0,bottom:1};let j=null,Vt=!!V.held,Wt=!!V.inside;const L={x:0,y:0,radius:1,unit:1};function Nt(t){G&&(g.remove(G,k),G.geometry.dispose(),k.geometry.dispose()),Ht(),z=t;const a=z?z.stars:[],r=z?z.lines:[],o=new Map(a.map((e,f)=>[e.id,f])),s=xt(a.length*31+5),i=Lt(a.length,[["position",3],["aCorner",2],["aColor",3],["aSize",1],["aKind",1],["aOn",1],["aSeed",1]]);I=a.map((e,f)=>{const d=e.kind==="fixed",m=d?y:B,n=s();for(let x=0;x<4;x+=1){const b=f*4+x;i.attributes.aCorner.setXY(b,ee[x][0],ee[x][1]),i.attributes.aColor.setXYZ(b,m.r,m.g,m.b),i.attributes.aSize.setX(b,d?we:e.newest?jt*1.12:jt),i.attributes.aKind.setX(b,d?1:0),i.attributes.aSeed.setX(b,n)}return{star:e,local:new Zt,on:0,wanted:0,x:0,y:0}}),G=new dt(i,At),G.frustumCulled=!1,$=r.filter(e=>o.has(e.from)&&o.has(e.to)).map(e=>({from:o.get(e.from),to:o.get(e.to),on:0,wanted:0}));const c=Lt($.length,[["position",3],["aOther",3],["aSide",1],["aEnd",1],["aOn",1],["aSeed",1]]);$.forEach((e,f)=>{const d=s();for(let m=0;m<4;m+=1){const n=f*4+m;c.attributes.aSide.setX(n,m%2?1:-1),c.attributes.aEnd.setX(n,m<2?0:1),c.attributes.aSeed.setX(n,d)}}),k=new dt(c,et),k.frustumCulled=!1,g.add(k,G);const A=E.parentElement?E.parentElement.querySelectorAll("[data-star]"):[];K=[],A.forEach(e=>{const f=o.get(e.dataset.star);f!==void 0&&K.push({node:e,tag:e.querySelector(".rf-star-label"),index:f,width:0,height:0,last:"",lastTag:"",side:0,dx:0,dy:0,placed:!1,named:e.hasAttribute("data-named"),crowded:!1,lifted:!1})}),Xt=[...K].sort((e,f)=>+(a[f.index].kind==="fixed")-+(a[e.index].kind==="fixed")),St(),lt(),Ot(!0)}function lt(){for(const t of K)t.width=t.tag?t.tag.offsetWidth:0,t.height=t.tag?t.tag.offsetHeight:0}function St(){const t=l.height/2/Math.tan(Rt*Math.PI/360);let a=0,r=0,o=l.width,s=l.height;if(u&&u.offsetWidth>0&&u.offsetHeight>0){o=u.offsetWidth,s=u.offsetHeight;for(let e=u;e&&e!==R;e=e.offsetParent)a+=e.offsetLeft,r+=e.offsetTop}if(L.x=a+o/2,L.y=r+s/2,J.top=Math.max(Y,r-4),J.bottom=Math.min(l.height-Y,r+s+14),L.radius=Math.max(60,Math.min(o/2-24,s/2-20,330)),L.unit=L.radius/t,C.fov=Rt,C.rotation.set(0,0,0),C.setViewOffset(l.width,l.height,l.width/2-L.x,l.height/2-L.y,l.width,l.height),st.set(l.width,l.height),!G)return;const i=G.geometry.attributes.position;I.forEach((e,f)=>{e.local.set(e.star.x*L.unit,e.star.y*L.unit,-1);for(let d=0;d<4;d+=1)i.setXYZ(f*4+d,e.local.x,e.local.y,-1)}),i.needsUpdate=!0;const c=k.geometry.attributes.position,A=k.geometry.attributes.aOther;$.forEach((e,f)=>{const d=I[e.from].local,m=I[e.to].local;for(let n=0;n<4;n+=1){const x=n<2?d:m,b=n<2?m:d;c.setXYZ(f*4+n,x.x,x.y,-1),A.setXYZ(f*4+n,b.x,b.y,-1)}}),c.needsUpdate=!0,A.needsUpdate=!0}function Ot(t){const a=j===null?-1:I.findIndex(r=>r.star.id===j);I.forEach((r,o)=>{r.wanted=o===a?1:0}),$.forEach(r=>{r.wanted=r.from===a||r.to===a?1:0}),t&&kt(0)}function kt(t){if(!G)return;const a=t>0?1-Math.exp(-t*9):1;let r=!1;I.forEach((o,s)=>{if(o.on!==o.wanted){o.on+=(o.wanted-o.on)*a,Math.abs(o.wanted-o.on)<.004&&(o.on=o.wanted);for(let i=0;i<4;i+=1)G.geometry.attributes.aOn.setX(s*4+i,o.on);r=!0}}),r&&(G.geometry.attributes.aOn.needsUpdate=!0),r=!1,$.forEach((o,s)=>{if(o.on!==o.wanted){o.on+=(o.wanted-o.on)*a,Math.abs(o.wanted-o.on)<.004&&(o.on=o.wanted);for(let i=0;i<4;i+=1)k.geometry.attributes.aOn.setX(s*4+i,o.on);r=!0}}),r&&(k.geometry.attributes.aOn.needsUpdate=!0)}function Et(t,a,r,o,s){let i,c;if(r===0){i=a.x-L.x,c=a.y-L.y;const m=Math.hypot(i,c);m<6?(i=1,c=0):(i/=m,c/=m)}else[i,c]=Jt[r];const A=t.width/2*o,e=t.height/2*o,d=(xe+(a.star.kind==="fixed"?5:0))*o+Math.min(A/Math.max(Math.abs(i),1e-4),e/Math.max(Math.abs(c),1e-4));return s.x=_t(a.x+i*d,Y+A,Math.max(Y+A,l.width-Y-A)),s.y=_t(a.y+c*d,Y+e,Math.max(Y+e,l.height-Y-e)),s.pushed=Math.abs(s.x-(a.x+i*d))+Math.abs(s.y-(a.y+c*d)),s}const oe=(t,a,r)=>Math.min(t.x+t.w,a.x+a.w)-Math.max(t.x-t.w,a.x-a.w)>-r&&Math.min(t.y+t.h,a.y+a.h)-Math.max(t.y-t.h,a.y-a.h)>-r;function Bt(){for(const t of K)!t.named||t.lifted===t.crowded||(t.lifted=t.crowded,t.crowded?t.node.removeAttribute("data-named"):t.node.setAttribute("data-named","true"))}function Ht(){for(const t of K)t.crowded=!1;Bt()}function ne(t){const a=l.width<640,r=[],o=[];for(const s of $){const i=I[s.from],c=I[s.to];for(let A=1;A<8;A+=1)o.push(i.x+(c.x-i.x)*A/8,i.y+(c.y-i.y)*A/8)}for(const s of Xt){const i=I[s.index],c=i.star,A=c.id===j||c.named&&(c.kind==="fixed"||!a||c.newest);if(!s.tag||!A){s.side=0,s.crowded=!1;continue}const e=s.width/2*t,f=s.height/2*t;let d=s.side,m=1/0,n=1/0;for(let O=0;O<Jt.length;O+=1){Et(s,i,O,t,w);let F=(O===0?0:.3)+w.pushed*.08;w.y-f<J.top&&(F+=(J.top-(w.y-f))*.06),w.y+f>J.bottom&&(F+=(w.y+f-J.bottom)*.06);for(const p of r){const D=Math.min(w.x+e,p.x+p.w)-Math.max(w.x-e,p.x-p.w),ot=Math.min(w.y+f,p.y+p.h)-Math.max(w.y-f,p.y-p.h);D>0&&ot>0&&(F+=3+D*ot/600)}for(const p of I){const D=(p===i?9:12)*t;Math.abs(p.x-w.x)<e+D&&Math.abs(p.y-w.y)<f+D&&(F+=p===i?4:1.5)}for(let p=0;p<o.length;p+=2)Math.abs(o[p]-w.x)<e&&Math.abs(o[p+1]-w.y)<f&&(F+=.45);O===s.side&&(n=F),F<m&&(m=F,d=O)}d!==s.side&&m<n-.5&&(s.side=d),Et(s,i,s.side,t,w);const x={x:w.x,y:w.y,w:e,h:f,label:s},b=c.id===j,W=r.filter(O=>oe(x,O,s.lifted&&!b?be:0));if(s.crowded=W.length>0&&!b,!s.crowded){for(const O of W)O.label.crowded=!0,r.splice(r.indexOf(O),1);r.push(x)}}Bt()}Nt(V.chart||null),j=V.focus??null,Ot(!0);let Tt=!1;document.fonts&&document.fonts.ready&&document.fonts.ready.then(()=>{Tt||(lt(),N())});const ct=u?new ResizeObserver(()=>{Tt||(St(),lt(),N())}):null;ct&&ct.observe(u);let Kt=ge,at=1;const Ft=new Zt;return{still:60,resize(){const t=l.dpr;for(const a of[H,rt,nt])a.material.uniforms.uPixelRatio.value=t;St(),lt()},setParams(t){Wt=!!t.inside,Vt=!!t.held,(t.chart||null)!==z&&Nt(t.chart||null);const a=t.focus??null;a!==j&&(j=a,Ot(!1))},update(t,a){const r=Wt||l.width<2?1:_t(E.getBoundingClientRect().width/l.width,.2,1),o=r**-.72,s=l.dpr>=2?1:.62;at=a>0?at+((Vt?0:1)-at)*(1-Math.exp(-a*3.5)):at,Kt+=a*me*at,g.rotation.z=Kt,C.rotation.set(-h.y*$t*.7,-h.x*$t,0),C.updateMatrixWorld(),g.updateMatrixWorld(!0),kt(a),nt.material.uniforms.uTime.value=t,nt.material.uniforms.uSize.value=o,rt.material.uniforms.uTime.value=t,rt.material.uniforms.uSize.value=o,H.material.uniforms.uTime.value=t,H.material.uniforms.uSize.value=o,H.material.uniforms.uOpacity.value=q(.6,1,qt(.4,1,r)),bt.material.uniforms.uLength.value=qt(.6,.6+pe,t),bt.material.uniforms.uOpacity.value=.27*s*Math.min(2.4,r**-.85),At.uniforms.uTime.value=t,At.uniforms.uScale.value=r**-.6,et.uniforms.uTime.value=t,et.uniforms.uWidth.value=Qt*r**-.85,et.uniforms.uGap.value=zt*r**-.6,et.uniforms.uFeather.value=1/(l.dpr*r);const i=Math.floor(t/It),c=xt(i*7919+11),A=i*It+2+c()*(It-4),e=(t-A)/ye,f=c()>.3&&a>0&&e>0&&e<1;if(Q.visible=f,f){const n=q(.12,.88,c())*l.width,x=q(.06,.34,c())*l.height,b=q(.3,.85,c())*(c()>.5?1:-1),W=q(150,300,c())*Math.min(1,l.width/900),O=Math.cos(b)*Math.sign(b),F=Math.abs(Math.sin(b)),p=1-(1-e)**2,D=Math.max(0,p-.42),ot=l.height/2/Math.tan(Rt*Math.PI/360),Dt=(U,ft,ut,re)=>ut.setXYZ(re,(U-L.x)/ot,-(ft-L.y)/ot,-1),Ut=Q.geometry.attributes.position,Yt=Q.geometry.attributes.aOther;for(let U=0;U<4;U+=1){const ft=U<2?D:p,ut=U<2?p:D;Dt(n+O*W*ft,x+F*W*ft,Ut,U),Dt(n+O*W*ut,x+F*W*ut,Yt,U)}Ut.needsUpdate=!0,Yt.needsUpdate=!0,it.uniforms.uOpacity.value=.85*Math.sin(Math.PI*e)**.7,it.uniforms.uWidth.value=1.5*r**-.85,it.uniforms.uFeather.value=1/(l.dpr*r)}for(const n of I)Ft.copy(n.local).applyMatrix4(g.matrixWorld).project(C),n.x=(Ft.x*.5+.5)*l.width,n.y=(-Ft.y*.5+.5)*l.height;const d=r**-.55;Gt+=1,(a===0||Gt%6===1)&&ne(d);const m=a>0?1-Math.exp(-a*9):1;for(const n of K){const x=I[n.index],b=`translate3d(${x.x.toFixed(1)}px, ${x.y.toFixed(1)}px, 0) scale(${d.toFixed(3)})`;if(b!==n.last&&(n.node.style.transform=b,n.last=b),!n.tag)continue;Et(n,x,n.side,d,w);const W=(w.x-x.x)/d-n.width/2,O=(w.y-x.y)/d-n.height/2;n.placed?(n.dx+=(W-n.dx)*m,n.dy+=(O-n.dy)*m):(n.dx=W,n.dy=O,n.placed=!0);const F=`translate(${n.dx.toFixed(1)}px, ${n.dy.toFixed(1)}px)`;F!==n.lastTag&&(n.tag.style.transform=F,n.lastTag=F)}},dispose(){Tt=!0,ct&&ct.disconnect(),Ht();for(const t of K)t.node.style.transform="",t.tag&&(t.tag.style.transform="")}}}export{Le as default};
//# sourceMappingURL=scene-DGhWnT30.js.map
