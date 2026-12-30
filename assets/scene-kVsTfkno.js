import{G as Xt,ad as N,aG as Mo,a as Z,n as Eo,I as Po,D as Oo,m as Co,g as ko,o as bo}from"./three.module-DVZo9Dxk.js";import{r as Fo,d as ro,a as Lo,b as dt,c as j,s as b}from"./kit-CNFHtIS_.js";const L=72,B=76,V=.05,yt=L*V,q=B*V,To=2.2,F=-4.7,R=To/2,A=2.45,U=F,D=R+yt,H=A-q-.5,M=H-.64,Y=(M+H)/2,Go=7,z={x0:F-.16,x1:D+.52,y0:M-.6,y1:A+.5},mt=20,vt=.9,wt=8.6,xt=1.3,Ht=vt+wt+.3+.35+xt,fo=Ht+.05,gt=fo+.75,so=18.1,io=3.2,Wt=gt+2.6,lo=.95;function zo(){const f=new Map,m=(e,s,i,r=1)=>{e<0||e>=L||s<0||s>=B||f.set(s*L+e,{col:e,row:s,tone:i,size:r})},a=(e,s,i,r,x,E)=>{for(let C=i;C<=r;C+=1)for(let S=e;S<=s;S+=1)m(S,C,x,E)};[2,4,6].forEach(e=>m(e,2,"pale",.9)),a(3,5,7,9,"yellow"),a(8,20,8,9,"bone"),[[42,46],[49,53],[56,60],[63,68]].forEach(([e,s])=>a(e,s,8,8,"pale",.8));for(let e=13;e<=35;e+=1)for(let s=3;s<=68;s+=1){const i=(s-3)/65,r=(e-13)/22,x=Math.exp(-((i-.77)**2+(r-.45)**2)/.15);m(s,e,"dim",.34+.3*x)}for(let e=16;e<=33;e+=1){const i=7-2*((e-16)/17);for(let r=Math.ceil(53-i);r<=Math.floor(53+i);r+=1)m(r,e,e<=19?"bone":"yellow",e<=19?1:.95)}return a(7,36,17,19,"bone"),a(7,30,21,23,"bone"),a(7,33,26,26,"pale",.8),a(7,26,28,28,"pale",.8),a(7,19,30,32,"orange"),a(3,22,39,40,"bone"),[26,32,22,36,28,25].forEach((e,s)=>{const i=44+s*4;a(3,4,i,i+1,"orange"),a(7,7+e,i,i+1,"pale",.86);for(let r=7+e+3;r<=56;r+=2)m(r,i+1,"dim",.55);a(60,68,i,i+1,"bone",.9)}),a(3,16,71,72,"pale",.72),a(26,36,71,72,"pale",.72),a(46,54,71,72,"pale",.72),[61,64,67].forEach(e=>a(e,e+1,71,72,"pale",.9)),[...f.values()]}const Dt=[[0,0,L,0],[L,0,L,B],[L,B,0,B],[0,B,0,0],[0,5,L,5]],co=[[14,1.3,58,1.3],[58,1.3,58,3.7],[58,3.7,14,3.7],[14,3.7,14,1.3],[3,11.5,69,11.5],[3,13,69,13],[69,13,69,36],[69,36,3,36],[3,36,3,13],[3,68.5,69,68.5]],uo=(f,m,a)=>[f+m*V,A-a*V,0];function po(f,m){const a=[];return f.forEach(([e,s,i,r])=>a.push(...uo(m,e,s),...uo(m,i,r))),new Float32Array(a)}const Ro=`
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uScan;
  uniform float uScanOn;
  uniform float uGlint;
  uniform vec3 uSpark;
  attribute vec3 aColor;
  attribute float aSize;
  attribute vec2 aCell;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float away = aCell.y - uScan;
    float lit = uScanOn * exp(-away * away / 0.0011);
    float glint = exp(-pow(aCell.x + aCell.y - uGlint, 2.0) / 0.008);
    float hot = clamp(lit + glint, 0.0, 1.0);
    float px = uSize * aSize * uPixelRatio * (1.0 + 0.6 * hot);
    vAlpha = min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = mix(aColor, uSpark, hot * 0.8);
  }
`,mo=`
  uniform float uClock;
  uniform float uFlight;
  uniform float uLift;
  uniform float uGone;
  attribute float aSeed;
  attribute vec3 aFrom;
  attribute float aLaunch;
  vec3 crossing(out float p, out float arc) {
    p = clamp((uClock - aLaunch) / uFlight, 0.0, 1.0);
    float eased = p * p * (3.0 - 2.0 * p);
    arc = sin(3.14159265 * p);
    vec3 spot = mix(aFrom, position, eased);
    spot.z += arc * uLift * (0.5 + aSeed);
    spot.y += arc * 0.32 * (aSeed - 0.5);
    return spot;
  }
`,_o=`
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uGlint;
  uniform vec3 uSpark;
  attribute vec3 aColor;
  attribute float aSize;
  attribute vec2 aCell;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  ${mo}
  void main() {
    float p;
    float arc;
    vec4 mv = modelViewMatrix * vec4(crossing(p, arc), 1.0);
    gl_Position = projectionMatrix * mv;
    float glint = exp(-pow(aCell.x + aCell.y - uGlint, 2.0) / 0.008);
    float hot = clamp(arc + glint, 0.0, 1.0);
    float px = uSize * aSize * uPixelRatio * (1.0 + 0.7 * arc + 0.6 * glint);
    vAlpha = step(0.0005, p) * (1.0 - uGone) * min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = mix(aColor, uSpark, hot * 0.85);
  }
`,Io=`
  uniform float uSize;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  ${mo}
  void main() {
    float p;
    float arc;
    vec4 mv = modelViewMatrix * vec4(crossing(p, arc), 1.0);
    gl_Position = projectionMatrix * mv;
    float px = uSize * uPixelRatio * (0.7 + 0.6 * aSeed);
    vAlpha = arc * arc * (1.0 - uGone);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = vec3(1.0);
  }
`;function Xo(f){const a=Go*2;return Array.from({length:a+1},(e,s)=>[f+(s%2?.036:-.036),M+(H-M)*s/a])}function ht(f,m=0,a=0){const e=new ko;return f.forEach(([s,i],r)=>r?e.lineTo(s-m,i-a):e.moveTo(s-m,i-a)),e.closePath(),new bo(e)}function Bt(f,m=.07,a=.06){const e=[];for(let s=0;s<f.length-1;s+=1){const[i,r]=f[s],[x,E]=f[s+1],C=Math.hypot(x-i,E-r);for(let S=0;S<C;S+=m+a){const J=S/C,tt=Math.min(1,(S+m)/C);e.push(i+(x-i)*J,r+(E-r)*J,0,i+(x-i)*tt,r+(E-r)*tt,0)}}return new Float32Array(e)}function Bo(f){const{scene:m,camera:a,host:e,size:s,pointer:i,color:r}=f,x={pale:r("--s7-fig-pale","#9db7df"),dim:r("--s7-fig-dim","#6379c4"),bone:r("--s7-fig-bone","#f4ead6"),yellow:r("--s7-fig-yellow","#f2b930"),orange:r("--s7-fig-orange","#e87437")},E=r("--s7-fig-spark","#ffe08a"),C=r("--s7-fig-sheet","#18205c"),S=r("--s7-fig-paper","#f8f1e2"),J=r("--s7-fig-shade","#10163c"),tt=r("--s7-fig-print","#1b1014"),g=new Xt;m.add(g);const K=(t,o=1)=>new Eo({color:t,transparent:!0,opacity:o,depthTest:!1,depthWrite:!1,side:Oo}),St=.9,ot=(t,o=0)=>{const n=new Z(new Co(yt,q),K(C,St-.22*o));if(n.position.set(t+yt/2+.1*o,A-q/2+.1*o,-.42*o),n.renderOrder=-2*o,g.add(n),!o)return{mesh:n};const c=dt({positions:po(Dt.slice(0,4),t),color:x.bone,opacity:.5-.14*o,mode:"ink"});return c.position.set(.1*o,.1*o,-.42*o),c.renderOrder=-2*o+1,g.add(c),{mesh:n,edge:c,back:o}};[2,1].forEach(t=>ot(F,t));const ho=[2,1].map(t=>ot(R,t));ot(F);const At=ot(R).mesh,Vt=zo(),_=Vt.length,Mt=new Float32Array(_*3),$t=new Float32Array(_*3),Et=new Float32Array(_*3),Pt=new Float32Array(_),Ot=new Float32Array(_*2),Nt=new Float32Array(_),et=new Float32Array(_),yo=Fo(77);Vt.forEach((t,o)=>{const n=(t.col+.5)*V,c=A-(t.row+.5)*V;Mt.set([F+n,c,0],o*3),$t.set([R+n,c,0],o*3);const l=x[t.tone];Et.set([l.r,l.g,l.b],o*3),Pt[o]=t.size;const y=(t.col+.5)/L,w=(t.row+.5)/B;Ot.set([y,w],o*2),et[o]=yo(),Nt[o]=vt+w*wt+y*.3+et[o]*.35});const T=ro({positions:Mt,colors:Et,sizes:Pt,seeds:et,size:2,mode:"ink",vertexShader:Ro,uniforms:{uGlint:{value:-9},uSpark:{value:E},uScan:{value:-1},uScanOn:{value:0}}});T.geometry.setAttribute("aCell",new N(Ot,2)),T.renderOrder=3,g.add(T);const P=ro({positions:$t,colors:Et,sizes:Pt,seeds:et,size:2,mode:"ink",vertexShader:_o,uniforms:{uGlint:{value:-9},uSpark:{value:E},uClock:{value:0},uFlight:{value:xt},uLift:{value:lo},uGone:{value:0}}});P.geometry.setAttribute("aCell",new N(Ot,2)),P.geometry.setAttribute("aFrom",new N(Mt,3)),P.geometry.setAttribute("aLaunch",new N(Nt,1)),P.renderOrder=4,g.add(P);const $=new Mo(P.geometry,Lo({color:E,size:9,soft:1,opacity:.3,mode:"glow",vertexShader:Io,uniforms:{uClock:{value:0},uFlight:{value:xt},uLift:{value:lo},uGone:{value:0}}}));$.frustumCulled=!1,$.renderOrder=5,g.add($);const at=(t,o,n,c)=>{const l=dt({positions:po(t,o),color:n,opacity:c,mode:"ink"});return l.renderOrder=2,g.add(l),l};at(Dt,F,x.bone,.85),at(co,F,x.pale,.5);const vo=at(Dt,R,x.bone,.3),wo=at(co,R,x.pale,0),jt=t=>{const o=t-.1,n=t+yt+.1,c=dt({positions:new Float32Array([-.014,0,.014].flatMap(l=>[o,l,0,n,l,0])),color:E,opacity:0,mode:"ink"});return c.renderOrder=5,g.add(c),c},Ut=jt(F),Yt=jt(R),qt=new Xt,I=new Xt;g.add(qt,I);const Ct=new Z(void 0,K(J,.5)),kt=new Z(void 0,K(S)),nt=new Z(void 0,K(J,.5)),rt=new Z(void 0,K(S)),bt=()=>dt({positions:new Float32Array(6),color:tt,opacity:.3,mode:"ink"}),Ft=bt(),st=bt(),it=bt();[Ct,nt].forEach(t=>{t.position.set(.05,-.07,0),t.renderOrder=0}),[kt,rt].forEach(t=>{t.renderOrder=1}),[Ft,st,it].forEach(t=>{t.renderOrder=2}),qt.add(Ct,kt,Ft,it),I.add(nt,rt,st);const O={paidX:0,keptX:0,keptWidth:1};let Lt=.7777;function lt(t,o){t.geometry&&t.geometry.dispose(),t.geometry=o}function Jt(){const t=U+(D-U)*j(Lt,.02,.98),o=Xo(t),n=[[U,M],...o,[U,H]],c=[...o,[D,H],[D,M]];O.paidX=(U+t)/2,O.keptX=(t+D)/2,O.keptWidth=D-t,lt(kt,ht(n)),lt(Ct,ht(n)),lt(rt,ht(c,O.keptX,Y)),lt(nt,ht(c,O.keptX,Y));const l=.11,y=(u,h,d)=>h-u>.2?[...Bt([[u-d,H-l],[h-d,H-l]]),...Bt([[u-d,M+l],[h-d,M+l]])]:[],w=(u,h)=>{u.geometry.setAttribute("position",new N(new Float32Array(h.length?h:6),3));const d=(v,p)=>new N(new Float32Array(Math.max(h.length,6)/3*v).fill(p),v);u.geometry.setAttribute("aColor",d(3,1)),u.geometry.setAttribute("aAlpha",d(1,1)),u.geometry.setAttribute("aT",d(1,0))};w(Ft,y(U+l,t-l-.04,0)),w(st,y(t+l+.04,D-l,O.keptX).map((u,h)=>h%3===1?u-Y:u)),w(it,[...Bt(o,.035,.03)])}Jt();const Tt=new Po,Gt=[...e.querySelectorAll("[data-at]")].map(t=>({node:t,written:"",faded:"",width:0,height:0}));let Kt=1;const ct=2,xo=.16+.23,zt=.14,go={source:()=>({x:F,y:A+zt,pin:"translate(0, -100%)",held:0}),copy:()=>({x:R,y:A+zt,pin:"translate(0, -100%)",held:0}),pay:()=>({x:O.paidX,y:Y,pin:"translate(-50%, -50%)",held:.5}),"pay-word":()=>({x:O.paidX,y:M-.16,pin:"translate(-50%, 0)",held:.5}),keep:()=>({on:I,x:0,y:0,pin:"translate(-50%, -50%)",held:.5,turn:!0}),"keep-word":()=>({on:I,x:0,y:M-Y-.16,pin:"translate(-50%, 0)",held:.5,turn:!0})};let ut=!1,Rt=null,_t=!1;const So=()=>{ut=!1},Qt=()=>{Gt.forEach(t=>{t.width=t.node.offsetWidth||0,t.height=t.node.offsetHeight||0}),ut=!0};typeof document<"u"&&document.fonts&&document.fonts.ready&&document.fonts.ready.then(()=>{ut=!1,_t=!0});function Ao(){ut||Qt(),Gt.forEach(t=>{const o=go[t.node.dataset.at];if(!o)return;const n=o();Tt.set(n.x,n.y,0).applyMatrix4((n.on||g).matrixWorld).project(a);const c=t.width*n.held+ct,l=s.width-t.width*(1-n.held)-ct,y=(Tt.x*.5+.5)*s.width,w=Math.round((l>=c?Math.min(l,Math.max(c,y)):y)*2)/2,u=Math.round((-Tt.y*.5+.5)*s.height*2)/2,h=n.turn?` rotate(${(-I.rotation.z*57.2958).toFixed(1)}deg)`:"",d=`translate3d(${w}px, ${u}px, 0) ${n.pin}${h}`;d!==t.written&&(t.written=d,t.node.style.transform=d);const v=n.on?Kt.toFixed(2):"";v!==t.faded&&(t.faded=v,t.node.style.opacity=v==="1.00"?"":v)})}let G=f.params||{},It=io,k=null,pt=0;const Zt=t=>(t%mt+mt)%mt,to=t=>f.reduced?Wt:k===null?Zt(t+It):k;function oo(t){const o=G;G=t||{};const n=j((G.share??7777)/1e4,0,1);n!==Lt&&(Lt=n,So(),Jt(),!f.reduced&&o!==G&&(k===null?It=gt-.25-pt:k=Wt)),G.paused&&k===null?k=to(pt):!G.paused&&k!==null&&(It=k-pt,k=null)}oo(G);const eo={still:Zt(Wt-io),resize(t){Rt=t,_t=!1,Qt(),a.fov=20,a.updateProjectionMatrix();const o=z.x1-z.x0,n=Math.tan(a.fov*Math.PI/360),c=p=>Gt.reduce((X,Q)=>p(Q.node.dataset.at)?Math.max(X,Q.height):X,0),l=c(p=>p.endsWith("-word")),y=c(p=>p==="source"||p==="copy");let w=z.y0,u=z.y1,h=0,d=1;for(let p=0;p<2;p+=1){const X=u-w;h=Math.max(X/2/n,o/2/(n*t.aspect))*1.02,d=t.height/(2*n*h),p===0&&(w=Math.min(z.y0,M-xo-(l+ct)/d),u=Math.max(z.y1,A+zt+(y+ct)/d))}a.position.set((z.x0+z.x1)/2,(w+u)/2,h),a.lookAt(a.position.x,a.position.y,0),a.updateMatrixWorld();const v=Math.max(1.1,V*d*.74);[T,P,$].forEach(p=>{p.material.uniforms.uPixelRatio.value=t.dpr}),T.material.uniforms.uSize.value=v,P.material.uniforms.uSize.value=v,$.material.uniforms.uSize.value=v*4.2},update(t){_t&&Rt&&eo.resize(Rt),pt=t;const o=to(t),n=(o-vt)/wt,c=b(0,.02,n)*(1-b(.985,1.005,n));T.material.uniforms.uScan.value=n,T.material.uniforms.uScanOn.value=c,Ut.position.y=A-j(n)*q,Ut.material.uniforms.uOpacity.value=.95*c;const l=(o-vt-xt-.4)/wt;Yt.position.y=A-j(l)*q,Yt.material.uniforms.uOpacity.value=.5*b(0,.02,l)*(1-b(.985,1.005,l));const y=b(so,mt-.25,o);[P,$].forEach(W=>{W.material.uniforms.uClock.value=o,W.material.uniforms.uGone.value=y});const w=j(l+.03);At.scale.y=Math.max(w,1e-4),At.position.y=A-q*w/2,At.material.opacity=St*(1-y);const u=b(Ht-1.2,Ht,o);wo.material.uniforms.uOpacity.value=.5*u*(1-y),vo.material.uniforms.uOpacity.value=.3+.55*u*(1-y),ho.forEach(W=>{W.mesh.material.opacity=(St-.22*W.back)*u*(1-y),W.edge.material.uniforms.uOpacity.value=(.5-.14*W.back)*u*(1-y)});const h=(o-fo)/1.15,d=h>0&&h<1?-.25+h*2.5:-9;T.material.uniforms.uGlint.value=d,P.material.uniforms.uGlint.value=d;const v=o-gt,p=v>0?1-Math.exp(-v*2.6):0,X=j(v/(so-gt)),Q=Math.min(1,1.7/O.keptWidth);I.position.set(O.keptX+.3*p+.12*X,Y-.15*p-.08*X,.3*p),I.rotation.set(.1*p,-.32*p*Q,-.105*p*Q);const ft=(1-y)*b(.05,.85,o);Kt=ft,rt.material.opacity=ft,nt.material.opacity=.5*ft,st.material.uniforms.uOpacity.value=.3*ft,it.material.uniforms.uOpacity.value=.5*(1-b(0,.5,v))*b(.05,.85,o);const ao=f.reduced?0:1,no=G.quiet?0:1;g.rotation.set(ao*(.035*Math.sin(t*.31+1)+no*i.y*.05),ao*(.085*Math.sin(t*.23)+no*i.x*.1),0),g.updateMatrixWorld(!0),Ao()},setParams:oo};return eo}export{Bo as default};
//# sourceMappingURL=scene-kVsTfkno.js.map
