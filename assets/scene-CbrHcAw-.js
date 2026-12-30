import{G as nt,I as st,a as vo,m as po,aG as Ht,B as Zt,ad as N,V as Jt,aE as Ot,aT as go}from"./three.module-DVZo9Dxk.js";import{f as it,g as zt,a as _t,c as Qt,T as I,h as ho,s as rt,i as yo}from"./kit-CNFHtIS_.js";import{V as F,u as Lt,p as wo}from"./Contact-D9eUngQ6.js";import"./index-BNTtOq3S.js";/* empty css              */import"./FloorShell-DyVzYXz2.js";import"./charts-7ONbAuXT.js";import"./hooks-CVkBO3Cx.js";import"./email-DfIuKMP7.js";import"./profile-DLp3U7ix.js";import"./Tabs-CNCi3bpK.js";const S=Math.PI/180,Ao=F.tilt*S,Mo=F.roll*S,xo=F.rest*S,Ro=F.sway*S,Fo=F.reach,So=.12,P=0,C=1,_=2,c=3,R=3,lt=2,z=96,W=96,to=11.5,T=.8,X=2.1,kt=.3,$t=1.9,bo=1.2,oo=2.6,eo=(n,i)=>[n[1]*i[2]-n[2]*i[1],n[2]*i[0]-n[0]*i[2],n[0]*i[1]-n[1]*i[0]],Eo=(n,i)=>n[0]*i[0]+n[1]*i[1]+n[2]*i[2],Co=n=>{const i=Math.hypot(n[0],n[1],n[2])||1;return[n[0]/i,n[1]/i,n[2]/i]},To=(n,i)=>[n[0]*i,n[1]*i,n[2]*i];function so(n){const i=Math.abs(n[1])<.9?[0,1,0]:[1,0,0],w=Co(eo(i,n));return[w,eo(n,w)]}function ao(){const n=[],i=[],w=[],L={line(l,f,A=1,m=0,h=m){n.push(l[0],l[1],l[2],f[0],f[1],f[2]),i.push(A,A),w.push(m,h)},path(l,f,A=1,m=0){let h=l(0);for(let y=1;y<=f;y+=1){const M=l(y/f);(!m||Math.floor((y-1)/m)%2===0)&&L.line(h,M,A,(y-1)/f,y/f),h=M}},ring(l,f,A=1,m=0,h=.022){const[y,M]=so(l),b=Math.cos(f),E=Math.sin(f),g=m?m*2:1,ut=Math.max(24,Math.round(I*E/h/g)*g);L.path(v=>{const x=Math.cos(v*I),k=Math.sin(v*I);return[b*l[0]+E*(x*y[0]+k*M[0]),b*l[1]+E*(x*y[1]+k*M[1]),b*l[2]+E*(x*y[2]+k*M[2])]},ut,A,m)},build(l){const f=new Ot(yo({positions:new Float32Array(n),alphas:new Float32Array(i),t:new Float32Array(w)}),it(l));return f.frustumCulled=!1,f}};return L}const Po=`
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uRef;
  uniform float uNear;
  uniform float uFar;
  uniform float uTwinkle;
  uniform vec3 uCenter[${c}];
  uniform float uRadius[${c}];
  uniform float uStrength[${c}];
  attribute float aSeed;
  varying float vAlpha;
  varying float vPx;
  varying float vMessage;
  varying float vReply;
  varying float vHome;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float message = 0.0;
    float reply = 0.0;
    float home = 0.0;
    for (int i = 0; i < ${c}; i++) {
      float angle = acos(clamp(dot(position, uCenter[i]), -1.0, 1.0));
      float d = (angle - uRadius[i]) / 0.042;
      float lit = uStrength[i] * exp(-d * d);
      if (i == ${P}) reply += lit; else message += lit;
      if (i == ${_}) home = exp(-angle * angle / 0.075);
    }
    vMessage = min(message, 1.0);
    vReply = min(reply, 1.0);
    vHome = home;
    float wave = max(vMessage, vReply);
    float depth = uRef / dist;
    float px = uSize * uPixelRatio * depth * depth * (1.0 + 0.4 * wave + 0.18 * vHome);
    float fade = 1.0 - smoothstep(uNear, uFar, dist);
    float twinkle = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 1.7) + aSeed * 40.0));
    vAlpha = fade * twinkle * min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
  }
`,Go=`
  uniform vec3 uColor;
  uniform vec3 uHome;
  uniform vec3 uReplyTint;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vPx;
  varying float vMessage;
  varying float vReply;
  varying float vHome;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float disc = 1.0 - smoothstep(1.0 - 2.0 / vPx, 1.0, r);
    float alpha = disc * vAlpha * uOpacity * (1.0 + 0.8 * vHome + 1.8 * max(vMessage, vReply));
    if (alpha < 0.003) discard;
    vec3 tint = mix(uColor, uHome, max(vHome * 0.8, vMessage));
    tint = mix(tint, uReplyTint, vReply);
    gl_FragColor = vec4(tint, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`,Ho=`
  varying vec2 vAt;
  void main() {
    vAt = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,zo=`
  uniform vec3 uColor;
  varying vec2 vAt;
  void main() {
    float r = length(vAt);
    float inside = 1.0 - smoothstep(0.994, 1.0, r);
    vec3 normal = vec3(vAt, sqrt(max(0.0, 1.0 - r * r)));
    float lit = max(0.0, dot(normal, normalize(vec3(-0.5, 0.58, 0.64))));
    // The edge is brighter on the side the light comes from.
    float side = 0.45 + 0.55 * max(0.0, dot(normalize(vAt + vec2(0.0001)), normalize(vec2(-0.5, 0.58))) * 0.5 + 0.5);
    float body = inside * (0.014 + 0.1 * pow(lit, 1.7));
    float limb = inside * 0.3 * pow(r, 13.0) * side;
    float halo = (1.0 - inside) * 0.3 * side * exp(-(r - 1.0) * 19.0) * (1.0 - smoothstep(1.05, 1.4, r));
    float level = body + limb + halo;
    if (level < 0.0015) discard;
    gl_FragColor = vec4(uColor, 1.0);
    #include <colorspace_fragment>
    // Scaled after the conversion: these are small steps of what the screen
    // shows, which is where a glow this faint has to be even.
    gl_FragColor.rgb *= level;
  }
`,_o=`
  uniform float uNear;
  uniform float uFar;
  uniform vec2 uPixel;
  uniform vec2 uShift;
  uniform float uHead[${R}];
  uniform float uGlow[${R}];
  uniform float uHot[${R}];
  attribute float aT;
  attribute float aLeg;
  varying float vT;
  varying float vHead;
  varying float vGlow;
  varying float vHot;
  varying float vReply;
  varying float vFade;
  void main() {
    int leg = int(aLeg + 0.5);
    vHead = uHead[leg];
    vGlow = uGlow[leg];
    vHot = uHot[leg];
    vReply = step(${lt}.0 - 0.5, aLeg);
    vT = aT;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.xy += uShift * uPixel * gl_Position.w;
    vFade = 1.0 - 0.8 * smoothstep(uNear, uFar, -mv.z);
  }
`,Lo=`
  uniform vec3 uRoute;
  uniform vec3 uMessage;
  uniform vec3 uAnswer;
  uniform vec3 uInk;
  uniform float uGain;
  varying float vT;
  varying float vHead;
  varying float vGlow;
  varying float vHot;
  varying float vReply;
  varying float vFade;
  void main() {
    float behind = vHead - vT;
    float light = behind >= 0.0 ? exp(-behind / mix(0.2, 0.34, vHot)) : 1.0 - smoothstep(0.0, 0.012, -behind);
    light *= step(-0.5, vHead);
    float dash = mix(1.0, step(0.42, fract(vT * 30.0)), vReply);
    vec3 rgb = mix(uRoute, uAnswer, vReply) * vGlow * dash;
    vec3 tint = mix(uMessage, uAnswer, vReply);
    rgb += mix(tint, uInk, max(vHot, light * light * light) * mix(1.0, 0.45, vReply)) * light;
    rgb *= uGain * vFade;
    if (max(max(rgb.r, rgb.g), rgb.b) < 0.004) discard;
    gl_FragColor = vec4(min(rgb, vec3(1.0)), 1.0);
    #include <colorspace_fragment>
  }
`,ko=`
  uniform float uNear;
  uniform float uFar;
  uniform vec3 uCenter[${c}];
  uniform vec3 uAcross[${c}];
  uniform vec3 uAlong[${c}];
  uniform float uRadius[${c}];
  uniform float uStrength[${c}];
  attribute float aAngle;
  attribute float aEnd;
  varying float vAlpha;
  varying float vReply;
  void main() {
    int end = int(aEnd + 0.5);
    float r = uRadius[end];
    vec3 p = cos(r) * uCenter[end] + sin(r) * (cos(aAngle) * uAcross[end] + sin(aAngle) * uAlong[end]);
    vec4 mv = modelViewMatrix * vec4(p * 1.003, 1.0);
    gl_Position = projectionMatrix * mv;
    vAlpha = uStrength[end] * (1.0 - 0.8 * smoothstep(uNear, uFar, -mv.z));
    vReply = 1.0 - step(0.5, aEnd);
  }
`,$o=`
  uniform vec3 uColor;
  uniform vec3 uAnswer;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vReply;
  void main() {
    float alpha = vAlpha * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(uColor, uAnswer, vReply), alpha);
    #include <colorspace_fragment>
  }
`,no=n=>n*n*(3-2*n);function qo(n){const{scene:i,camera:w,pointer:L,color:l,host:f}=n,A=l("--accent","#7fb5ff"),m=l("--accent-strong","#add0ff"),h=l("--post","#50d79d"),y=l("--muted","#94a2b4"),M=l("--ink","#e8edf4"),b=new nt,E=new nt,g=new nt;E.rotation.set(Ao,0,Mo,"ZXY"),b.add(E),E.add(g);const ut=[0,1,0],v=[F.stations.you,F.stations.relay,F.stations.inbox].map(t=>Lt(t.lat,t.lon)),x=v.map(t=>To(t,1+So)),k=v.map(t=>new st(...t)),Vt=v.map(t=>so(t)),ct=new Float32Array(c),q=new Float32Array(c),ft=new nt;i.add(ft),i.add(b);const Nt=new vo(new po(3,3),it({mode:"glow",vertexShader:Ho,fragmentShader:zo,uniforms:{uColor:{value:A}}}));Nt.frustumCulled=!1,ft.add(Nt);const It=[];for(let t=0;t<60;t+=1){const o=-88.5+t*3,e=Math.max(3,Math.round(122*Math.cos(o*S))),s=t%2?.5:0;for(let r=0;r<e;r+=1)It.push(...Lt(o,(r+s)/e*360))}const U=new Ht(zt({positions:new Float32Array(It)}),_t({color:y,size:1.9,opacity:.58,twinkle:.4,mode:"glow",vertexShader:Po,fragmentShader:Go,uniforms:{uCenter:{value:k},uRadius:{value:ct},uStrength:{value:q},uHome:{value:m},uReplyTint:{value:h}}}));U.frustumCulled=!1,g.add(U);const mt=ao();for(let t=-75;t<=75;t+=15)mt.ring(ut,(90-t)*S,t===0?2.1:1);for(let t=0;t<360;t+=15)mt.path(o=>Lt(-82.5+165*o,t),84,t%90===0?1.5:1);const Ut=mt.build({color:A,opacity:.17,mode:"glow"});g.add(Ut);const K=ao();v.forEach((t,o)=>{K.line(t,x[o],2.4),K.ring(t,3.2*S,1.5,0,.012)}),[13,26,39].forEach((t,o)=>K.ring(v[_],t*S,1.05-o*.22,2));const Dt=K.build({color:m,opacity:.36,mode:"glow"});g.add(Dt);const ro=[.13,.11,.23],vt=[[P,C],[C,_],[_,P]].map(([t,o],e)=>{const s=Math.acos(Qt(Eo(v[t],v[o]),-1,1));return{from:v[t],to:v[o],omega:s,sine:Math.sin(s),lift:ro[e]}}),dt=(t,o,e,s)=>{const r=Math.sin((1-o)*t.omega)/t.sine,u=Math.sin(o*t.omega)/t.sine,a=1+t.lift*Math.max(0,Math.sin(Math.PI*o))**.85;e[s]=(r*t.from[0]+u*t.to[0])*a,e[s+1]=(r*t.from[1]+u*t.to[1])*a,e[s+2]=(r*t.from[2]+u*t.to[2])*a},pt=R*z*2,gt=new Float32Array(pt*3),ht=new Float32Array(pt),yt=new Float32Array(pt);for(let t=0;t<R;t+=1)for(let o=0;o<z;o+=1){const e=(t*z+o)*2;dt(vt[t],o/z,gt,e*3),dt(vt[t],(o+1)/z,gt,e*3+3),ht[e]=o/z,ht[e+1]=(o+1)/z,yt[e]=t,yt[e+1]=t}const Z=new Zt;Z.setAttribute("position",new N(gt,3)),Z.setAttribute("aT",new N(ht,1)),Z.setAttribute("aLeg",new N(yt,1));const wt=new Float32Array(R).fill(-1),At=new Float32Array(R),Mt=new Float32Array(R),Bt=new Jt(.002,.002),io={uHead:{value:wt},uGlow:{value:At},uHot:{value:Mt},uRoute:{value:m},uMessage:{value:m},uAnswer:{value:h},uInk:{value:M},uPixel:{value:Bt}},lo=[[0,0,1],[1,0,.55],[0,1,.55]].map(([t,o,e])=>{const s=new Ot(Z,it({mode:"glow",vertexShader:_o,fragmentShader:Lo,uniforms:{...io,uShift:{value:new Jt(t,o)},uGain:{value:e}}}));return s.frustumCulled=!1,g.add(s),s}),xt=c*W*2,Rt=new Float32Array(xt),Ft=new Float32Array(xt);for(let t=0;t<c;t+=1)for(let o=0;o<W;o+=1){const e=(t*W+o)*2;Rt[e]=o/W*I,Rt[e+1]=(o+1)/W*I,Ft[e]=t,Ft[e+1]=t}const J=new Zt;J.setAttribute("position",new N(new Float32Array(xt*3),3)),J.setAttribute("aAngle",new N(Rt,1)),J.setAttribute("aEnd",new N(Ft,1));const St=new Ot(J,it({mode:"glow",color:m,opacity:.6,vertexShader:ko,fragmentShader:$o,uniforms:{uCenter:{value:k},uAcross:{value:Vt.map(([t])=>new st(...t))},uAlong:{value:Vt.map(([,t])=>new st(...t))},uRadius:{value:ct},uStrength:{value:q},uAnswer:{value:h}}}));St.frustumCulled=!1,g.add(St);const D=0,Q=R,bt=R+c,$=new Float32Array(bt*3),tt=new Float32Array(bt*3).fill(1),B=new Float32Array(bt),O=new Ht(zt({positions:$,colors:tt,sizes:B}),_t({size:1,soft:.78,opacity:1,mode:"glow"}));O.frustumCulled=!1,["position","aColor","aSize"].forEach(t=>O.geometry.attributes[t].setUsage(go)),g.add(O),v.forEach((t,o)=>$.set(t,(Q+o)*3));const ot=new Ht(zt({positions:new Float32Array([...v.flat(),...x.flat()]),sizes:new Float32Array([3.4,3,3.8,2.4,2.4,2.6])}),_t({color:M,size:1,opacity:1,mode:"glow"}));ot.frustumCulled=!1,g.add(ot);const Yt=(t,o,e=1)=>{tt[t*3]=o.r*e,tt[t*3+1]=o.g*e,tt[t*3+2]=o.b*e},G=new Float32Array(c),Y=new Float32Array(c),Et=(t,o,e,s)=>{if(o<0)return;const r=o/e;wt[t]=r<=1?no(r):1+(o-e)/.5,Mt[t]=s?1:0,At[t]+=.2*rt(0,.3,o)*(1-rt(e,e+1,o)),r<=1&&(dt(vt[t],no(r),$,(D+t)*3),B[D+t]=(s?12:8)*rt(0,.1,r),Yt(D+t,t===lt?h:s?M:m,1))},Ct=(t,o,e,s,r)=>{if(!(o<0)&&(G[t]=Math.max(G[t],Math.exp(-o/.4)),o<e)){const u=o/e;ct[t]=(1.2+s*(1-(1-u)**3))*S,q[t]=(1-u)**2*r}},jt=(t,o,e)=>{const s=T+X,r=s+kt,u=r+$t,a=u+bo,d=a+oo;return t>=T&&(G[P]=Math.max(G[P],Math.exp(-(t-T)/.45))),Et(0,t-T,X,e),Ct(C,t-s,.9,6,e?.8:.55),o===0?s:(Et(1,t-r,$t,e),Ct(_,t-u,e?1.8:1.5,e?24:17,e?1:.8),o===1?u:(Et(lt,t-a,oo,!1),Ct(P,t-d,1.3,13,.75),t>=d&&(Y[P]=Math.exp(-(t-d)/.5)),d))},Tt=["you","relay","inbox"].map(t=>f.querySelector(`[data-globe-tag="${t}"]`)),uo=Tt.map(t=>t?t.querySelector("i"):null),et=f.querySelector('[data-globe-tag="own"]'),V=new st,Pt=(t,o,e,s,r)=>{V.set(o,e,s),g.localToWorld(V);const u=rt(-.05,.3,V.z);V.project(w);const a=(V.x*.5+.5)*n.size.width,d=(-V.y*.5+.5)*n.size.height;t.style.transform=`translate3d(${a.toFixed(1)}px, ${d.toFixed(1)}px, 0)`;const j=r??(a<n.size.width/2?"right":"left");return t.dataset.side!==j&&(t.dataset.side=j),u},Wt=["left","right","right"],co=t=>{Tt.forEach((o,e)=>{if(!o||!o.firstElementChild)return;const s=o.firstElementChild.offsetWidth+22,r=[-1,1].map(d=>wo(x[e],F.rest+d*(F.sway+6)).x*t),u=e===P?"left":"right",a=u==="left"?Math.min(...r)>s-10:Math.max(...r)<t-s+10;Wt[e]=a?u:u==="left"?"right":"left"})},fo=(t,o)=>{const e=uo[t];e&&e.textContent!==o&&(e.textContent=o)};let p=null,at=null,Xt=n.params&&n.params.shot?n.params.shot.id:0,qt=0;const mo=(t,o)=>{const e=t.sent?1:0,s=T+X+(t.sent?kt+$t:0);p={start:n.reduced?o-s-.25:o+.9-T,last:e,lands:s,status:t.status||"",until:s+5.5}};let H=6;const Kt=[U.material,Ut.material,Dt.material,St.material,O.material,ot.material];return lo.forEach(t=>Kt.push(t.material)),{still:4.2,resize(t){H=ho(w,Fo,t.aspect,1),w.position.set(0,0,H),w.lookAt(0,0,0),w.updateMatrixWorld(),ft.scale.setScalar(1/Math.sqrt(1-1/(H*H)));const o=Math.max(.5,t.dpr/2);Bt.set(2*o/(t.width*t.dpr),2*o/(t.height*t.dpr));const e=Qt(Math.min(t.width,t.height)/520,.62,1.3);Kt.forEach(s=>{s.uniforms.uNear.value=H-1,s.uniforms.uFar.value=H+1.62,s.uniforms.uRef&&(s.uniforms.uRef.value=H,s.uniforms.uPixelRatio.value=t.dpr)}),U.material.uniforms.uSize.value=1.9*Math.max(.8,e),O.material.uniforms.uSize.value=Math.max(.7,e),ot.material.uniforms.uSize.value=Math.max(.8,e),co(t.width)},update(t){g.rotation.y=xo+Ro*Math.sin(t*I/52),b.rotation.set(L.y*.08,L.x*.13,0),b.updateMatrixWorld(!0),U.material.uniforms.uTime.value=t,at&&(mo(at,t),at=null),wt.fill(-1),Mt.fill(0),At.fill(.17),G.fill(0),Y.fill(0),q.fill(0),B.fill(0,0,Q);let o=-1;if(p){const a=t-p.start;jt(a,p.last,!0),a>=p.lands&&(o=a-p.lands),a>p.until&&(p=null,qt=t)}else{const a=t-qt;jt(a-Math.floor(a/to)*to,lt,!1)}const e=.5+.5*Math.sin(t*1.9),s=[11,9,17];for(let a=0;a<c;a+=1){B[Q+a]=s[a]+(a===_?4:2)*e+15*Math.max(G[a],Y[a]);const d=Y[a]>.01&&Y[a]>=G[a];Yt(Q+a,d?h:a===C?m:A,.95)}const r=O.geometry.attributes;r.position.needsUpdate=!0,r.aColor.needsUpdate=!0,r.aSize.needsUpdate=!0;const u=p?p.last===0?C:_:-1;for(let a=0;a<c;a+=1){fo(a,a===u&&o>=0?p.status:"");const d=Tt[a];d&&(d.style.opacity=Pt(d,x[a][0],x[a][1],x[a][2],Wt[a]).toFixed(2))}if(et){let a=0;if(p&&o<0){const d=t-p.start,j=p.last===1&&d>=T+X+kt?1:0;if(B[D+j]>0){const Gt=(D+j)*3;a=Pt(et,$[Gt],$[Gt+1],$[Gt+2])}else d>=T+X&&(a=Pt(et,v[C][0],v[C][1],v[C][2]))}et.style.opacity=a.toFixed(2)}},setParams(t){const o=t&&t.shot;!o||o.id===Xt||(Xt=o.id,at=o)}}}export{qo as default};
//# sourceMappingURL=scene-CbrHcAw-.js.map
