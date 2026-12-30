import{G as Yt,B as mo,ad as Xt,aG as vo,a as yo,m as xo,S as Mo,I as Rt,J as go}from"./three.module-DVZo9Dxk.js";import{L as wo,a as Po,b as To}from"./Line2-6rfM29Su.js";import{a as Eo,p as bo,b as St,e as Lo,d as Oo,s as Kt,T as lt}from"./kit-CNFHtIS_.js";const mt=Math.PI*(3-Math.sqrt(5)),m=.1,Ao=1.9,_t=3,$t=80,Ro=.8,Jt=.92,So=6,_o=12,kt=1e3,Io=34,Qt=24,vt=.17,Co=2.4,Zt=9,Do=2.6,st=5e3,to=11,Fo=650,No=32,zo=.56,Bo=2.6,Go=.2,It=55,Uo=13.6,yt=10.4,q=40,xt=.5,qo=.3,Wo=[{between:[1,0],along:.5},{between:[0,2],along:.35}],Z=64,oo=1.8,eo=36,Ho=.66,Vo=.11,jo=26,Yo=1.05,Xo=.24,Ko=6e3,ct=34,tt=14,no=.014,ao=.022,so=.028,io=.04,ro=1.4,co=6,lo=9,Ct=[[236,58,292,100,335],[252,74,282,100,205],[270,90,270,124,335],[252,74,282,124,205],[236,58,292,124,300],[252,74,300,100,270],[236,74,20,100,335]].map(d=>d.map(O=>O*Math.PI/180)),$o=`
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uRef;
  uniform float uReach;
  uniform float uCount;
  uniform float uBand;
  uniform float uLive;
  uniform float uLap;
  uniform float uPhase;
  uniform float uPlayed;
  uniform float uEvery;
  uniform float uRipple;
  uniform float uFar;
  uniform float uPatch;
  uniform float uVeil;
  attribute float aRank;
  varying float vTone;
  varying float vHot;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);

    // A commit is drawn once the first replay has reached it, and is lit for
    // a moment each time a replay's front passes.
    float behind = uPlayed - aRank;
    float born = smoothstep(0.0, 90.0, behind);
    float front = step(0.0, behind) * exp(-mod(behind, uEvery) / uRipple);

    // Older at the hub, paler and finer; every other thousand a shade deeper;
    // the last few hundred, on the rim, deepest of all.
    float age = aRank / uCount;
    float band = mod(floor(aRank / uBand), 2.0);
    float rim = smoothstep(uCount - 420.0, uCount, aRank);
    vTone = clamp(0.2 + 0.36 * age + 0.34 * band + 0.3 * rim + 0.5 * front, 0.0, 1.0);

    // The newest commits stand out, and flare as the light on the arcs lands.
    float live = aRank - (uCount - uLive);
    float isLive = step(0.0, live);
    float flare = isLive * pow(fract(live / max(1.0, uLive - 1.0) + uPhase - uTime * uLap), 7.0);
    vHot = max(max(flare, 0.55 * isLive), 0.3 * front);

    // Seen at full size a commit is a crisp dot. Seen small it is a soft patch.
    float crisp = uSize * (0.76 + 0.3 * age + 0.2 * band + 0.2 * rim + 0.45 * isLive + 1.5 * flare + 0.7 * front);
    float wide = uPatch * (0.92 + 0.3 * rim + 0.4 * front);
    float px = mix(crisp, wide, uFar) * uPixelRatio * (uRef / dist);
    float depth = clamp((dist - uRef) / uReach, -1.0, 1.0);
    // A dot smaller than a pixel fades out; it must not shimmer.
    vAlpha = born * (1.0 - 0.16 * smoothstep(-1.0, 1.0, depth)) * min(1.0, px * px) * mix(1.0, uVeil, uFar);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
  }
`,Jo=`
  uniform vec3 uPale;
  uniform vec3 uDeep;
  uniform vec3 uInk;
  uniform float uOpacity;
  uniform float uFar;
  varying float vTone;
  varying float vHot;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float disc = 1.0 - smoothstep(1.0 - 2.0 / vPx, 1.0, r);
    float alpha = mix(disc, exp(-r * r * 3.2), uFar) * vAlpha * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(mix(mix(uPale, uDeep, vTone), uInk, vHot), alpha);
    #include <colorspace_fragment>
  }
`,ko=`
  varying vec2 vAt;
  void main() {
    vAt = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,Qo=`
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform float uReach;
  uniform float uTurn;
  uniform float uBreath;
  uniform vec3 uPale;
  uniform vec3 uDeep;
  varying vec2 vAt;
  ${Lo}

  // How thick the haze is at p, after its middle has turned 'wound' radians
  // further than its edge. That drawing-out is what makes the arms.
  float haze(vec2 p, vec2 pull, float wound, float seed) {
    float a = wound / (0.45 + length(p));
    float c = cos(a);
    float s = sin(a);
    vec2 q = vec2(c * p.x + s * p.y, c * p.y - s * p.x);
    float soft = 0.62 * snoise(vec3(q * 1.3 + pull * 0.6, seed + 3.0)) + 0.3 * snoise(vec3(q * 2.9 + pull, seed + 7.0));
    float arms = pow(1.0 - abs(snoise(vec3(q * 2.0 + pull * 0.9, seed + 5.0))), 3.0);
    return 0.42 + 0.5 * soft + 0.42 * arms;
  }

  void main() {
    vec2 p = vAt * uReach;
    float out2 = dot(p, p);
    // No edge: the haze thins out for ever. Where it is too thin to see, the
    // sum is not done.
    float body = exp(-out2 * 1.5);
    if (body < 0.01) discard;

    // The whole cloud turns.
    float turned = uTime * uTurn * 0.4;
    float c = cos(turned);
    float s = sin(turned);
    p = vec2(c * p.x + s * p.y, c * p.y - s * p.x);

    // Two copies of the haze, each wound up for a while and then let go, faded
    // across one another. It keeps turning without ever winding into rings.
    float beat = uTime / uBreath;
    float one = fract(beat);
    float two = fract(beat + 0.5);
    float drift = uSeed + uTime * 0.012;
    vec2 pull = vec2(snoise(vec3(p * 1.1, drift)), snoise(vec3(p * 1.1 + 19.0, drift)));
    float thick = mix(
      haze(p, pull, (two - 0.5) * uBreath * uTurn, drift + 41.0),
      haze(p, pull, (one - 0.5) * uBreath * uTurn, drift),
      1.0 - abs(2.0 * one - 1.0)
    );

    // A round breath of haze under everything, so that it reads as a body,
    // and the arms on top of that.
    float density = body * (0.2 + max(0.0, thick));
    float alpha = smoothstep(0.015, 0.72, density) * uOpacity;
    gl_FragColor = vec4(mix(uPale, uDeep, smoothstep(0.3, 1.0, density)), alpha);
    #include <colorspace_fragment>
  }
`;function Zo(d){const O=(r,M)=>d[r]+d[M]+_o,g=O(0,1),h=O(0,2),X=O(1,2),A=(h*h-X*X+g*g)/(2*g),K=Math.sqrt(Math.max(0,h*h-A*A)),p=Math.cos(Jt),W=Math.sin(Jt),D=[[0,0],[p*g,W*g],[p*A+W*K,W*A-p*K]],z=(r,M)=>M*Math.max(...D.map((B,R)=>M*B[r]+d[R])),u=(z(0,-1)+z(0,1))/2,T=(z(1,-1)+z(1,1))/2;return D.map(([r,M])=>[r-u,M-T])}function te(d,O){const g=(d[0][0]+d[1][0]+d[2][0])/3,h=(d[0][1]+d[1][1]+d[2][1])/3,X=u=>Math.atan2(d[u][1]-h,d[u][0]-g),A=[0,1,2].sort((u,T)=>X(u)-X(T)),K=A.map((u,T)=>{const r=A[(T+1)%3],M=d[r][0]-d[u][0],B=d[r][1]-d[u][1],R=Math.hypot(M,B),H=M/R,F=B/R,f=(O[u]-O[r])/R,G=Math.sqrt(Math.max(0,1-f*f));return Math.atan2(f*F-G*H,f*H+G*F)}),p=[],W=[];A.forEach((u,T)=>{const r=K[(T+2)%3];let M=K[T];for(;M<r;)M+=lt;const[B,R]=d[u],H=Math.max(8,Math.ceil((M-r)*O[u]/1.2));for(let S=0;S<=H;S+=1){const nt=r+(M-r)*S/H;p.push(B+Math.cos(nt)*O[u],R+Math.sin(nt)*O[u])}const F=A[(T+1)%3],f=p[p.length-2],G=p[p.length-1],V=d[F][0]+Math.cos(M)*O[F],ot=d[F][1]+Math.sin(M)*O[F];W.push({from:u,to:F,start:[f,G],end:[V,ot],out:[Math.cos(M),Math.sin(M)]});const et=Math.max(1,Math.ceil(Math.hypot(V-f,ot-G)/1.2));for(let S=1;S<et;S+=1)p.push(f+(V-f)*S/et,G+(ot-G)*S/et)});const D=p.length/2,z=new Float32Array(D+1);for(let u=0;u<D;u+=1){const T=(u+1)%D;z[u+1]=z[u]+Math.hypot(p[T*2]-p[u*2],p[T*2+1]-p[u*2+1])}return{points:p,count:D,lengths:z,total:z[D],runs:W}}function ae(d){const{scene:O,camera:g,size:h,pointer:X,color:A,params:K,host:p,invalidate:W}=d,D=K.counts,u=D.map(t=>Math.sqrt(t)).map(t=>t+So),T=Zo(u),r=te(T,u),M=A("--page","#f6f8fb"),B=A("--accent","#2357d6"),R=A("--accent-ink","#1c47b2"),H=A("--ink","#14181d"),F=M.clone().lerp(B,.62),f=new Yt;O.add(f);const G=D.map((t,o)=>{const n=new Float32Array(t*3),a=new Float32Array(t),c=x=>Math.max(0,t-x)/kt*Co*m;for(let x=0;x<t;x+=1){const C=Math.sqrt(x+.5)*m;n[x*3]=Math.cos(x*mt)*C,n[x*3+1]=Math.sin(x*mt)*C,n[x*3+2]=c(x+.5),a[x]=x}const s=new mo;s.setAttribute("position",new Xt(n,3)),s.setAttribute("aRank",new Xt(a,1));const e=Math.min(Io,t),i=Do/e,l=o*.37,y=new vo(s,Eo({vertexShader:$o,fragmentShader:Jo,uniforms:{uReach:{value:10},uCount:{value:t},uBand:{value:kt},uLive:{value:e},uLap:{value:i},uPhase:{value:l},uPlayed:{value:0},uEvery:{value:st*to},uRipple:{value:Fo},uFar:{value:0},uPatch:{value:8},uVeil:{value:Go},uPale:{value:F},uDeep:{value:R},uInk:{value:H}}}));y.frustumCulled=!1,y.renderOrder=1;const w=new Yt;w.position.set(T[o][0]*m,T[o][1]*m,0),w.add(y),f.add(w);let L=null;if(e>1){const x=t-e,C=[];for(let E=0;E<e-1;E+=1){const P=(x+E)*3,b=P+3;for(let I=0;I<Qt;I+=1){const J=I/Qt,j=n[P]+(n[b]-n[P])*J,Y=n[P+1]+(n[b+1]-n[P+1])*J;C.push(j,Y,c((j*j+Y*Y)/(m*m)))}}const $=(t-1)*3;C.push(n[$],n[$+1],n[$+2]);const v=bo(C),_=new Float32Array(v.t.length);for(let E=0;E<_.length;E+=1){const P=v.t[E]*(e-1);_[E]=.35+.65*Math.sin(Math.PI*(P-Math.floor(P))),v.t[E]+=l}L=St({positions:v.positions,t:v.t,alphas:_,color:B,pulseColor:H,opacity:vt,pulse:1-vt,frequency:1,speed:i,sharp:7}),L.renderOrder=2,w.add(L)}let Q=null;if(o===0){const x=new Float32Array(It*q*6),C=new Float32Array(It*q*2),$=(v,_,E)=>{x[E]=v*m,x[E+1]=_*m,x[E+2]=c(v*v+_*_)+.02};for(let v=0;v<It;v+=1){const _=Math.sqrt(v+.5)*Uo,E=Math.cos(v*mt)*_,P=Math.sin(v*mt)*_;for(let b=0;b<q;b+=1){const I=b/q*lt,J=(b+1)/q*lt,j=(v*q+b)*6;$(E+Math.cos(I)*yt,P+Math.sin(I)*yt,j),$(E+Math.cos(J)*yt,P+Math.sin(J)*yt,j+3),C[(v*q+b)*2]=b/q+v*.618,C[(v*q+b)*2+1]=(b+1)/q+v*.618}}Q=St({positions:x,t:C,color:R,pulseColor:H,opacity:xt,pulse:1-xt,frequency:1,speed:qo,sharp:5}),Q.renderOrder=2,w.add(Q)}return{spin:w,cloud:y,arcs:L,loops:Q,count:t,reach:u[o]}}),V=Wo.map((t,o)=>{const n=r.runs.find(L=>L.from===t.between[0]&&L.to===t.between[1]),a=n.start[0]+(n.end[0]-n.start[0])*t.along+n.out[0]*eo,c=n.start[1]+(n.end[1]-n.start[1])*t.along+n.out[1]*eo,s=new yo(new xo(2,2),new Mo({uniforms:{uTime:{value:0},uSeed:{value:3.7+o*17.3},uOpacity:{value:0},uReach:{value:oo},uTurn:{value:Vo},uBreath:{value:jo},uPale:{value:F},uDeep:{value:R}},vertexShader:ko,fragmentShader:Qo,transparent:!0,depthTest:!1,depthWrite:!1}));s.position.set(a*m,c*m,0),s.scale.setScalar(Z*oo*m),s.frustumCulled=!1,s.renderOrder=-2,f.add(s);const e=(()=>{let L=97+o*131;return()=>(L=L*16807%2147483647,L/2147483647)})(),i=new Float32Array(ct*tt*6),l=new Float32Array(ct*tt*2),y=new Float32Array(ct*tt*2);for(let L=0;L<ct;L+=1){const Q=Z*(.18+.86*Math.sqrt((L+.5)/ct)),x=e()*lt,C=.5+e()*.9,$=1+.08+e()*.14,v=(.45+.55*e())*Math.exp(-((Q/Z)**2)*.7),_=e(),E=P=>{const b=x+C*P,I=Q*(1+($-1)*P);return[Math.cos(b)*I*m,Math.sin(b)*I*m]};for(let P=0;P<tt;P+=1){const b=P/tt,I=(P+1)/tt,J=E(b),j=E(I),Y=L*tt+P;i.set([J[0],J[1],0,j[0],j[1],0],Y*6),l[Y*2]=b+_,l[Y*2+1]=I+_,y[Y*2]=v*Math.sin(Math.PI*b),y[Y*2+1]=v*Math.sin(Math.PI*I)}}const w=St({positions:i,t:l,alphas:y,color:B,pulseColor:R,opacity:0,pulse:0,frequency:1,speed:.085+o*.02,sharp:2.4});return w.position.set(a*m,c*m,.01),w.renderOrder=-1,f.add(w),{fog:s,wisps:w,centre:[a,c],lit:0}}),ot=[];for(let t=0;t<=r.count;t+=1){const o=t%r.count*2;ot.push(r.points[o]*m,r.points[o+1]*m,0)}const et=new wo;et.setPositions(ot);const S=new Po(et,new To({color:M.clone().lerp(R,.62),linewidth:1.4,depthTest:!1,depthWrite:!1}));S.frustumCulled=!1,S.renderOrder=0,f.add(S);const nt=Math.max(6,Math.round(r.total/No)),Mt=new Float32Array(nt*3),at=Oo({positions:Mt,color:R,size:3.2});at.renderOrder=3,f.add(at);function uo(t){for(let o=0;o<nt;o+=1){const n=(o/nt*r.total+Zt*t)%r.total;let a=0,c=r.count;for(;c-a>1;){const l=a+c>>1;r.lengths[l]<=n?a=l:c=l}const s=(a+1)%r.count,e=r.lengths[a+1]-r.lengths[a]||1,i=(n-r.lengths[a])/e;Mt[o*3]=(r.points[a*2]+(r.points[s*2]-r.points[a*2])*i)*m,Mt[o*3+1]=(r.points[a*2+1]+(r.points[s*2+1]-r.points[a*2+1])*i)*m}at.geometry.attributes.position.needsUpdate=!0}const it=[...T.map((t,o)=>({centre:t,out:u[o]+lo})),...V.map(t=>({centre:t.centre,out:Z*.78+lo}))],ut=it.map((t,o)=>p.querySelector(`.lobby-stage-tag[data-wheel="${o}"]`)),U=it.map(()=>({x:0,y:0,width:0,height:0})),Dt=it.map(()=>({x:NaN,y:NaN}));let gt=Ct[0];const wt=new Rt,Pt={x:0,y:0},N={x:0,y:0};function Tt(){ut.forEach((t,o)=>{U[o].width=t?t.offsetWidth:0,U[o].height=t?t.offsetHeight:0})}function ht(t,o,n){return wt.set(t*m,o*m,0).applyMatrix4(f.matrixWorld).project(g),n.x=(wt.x*.5+.5)*h.width,n.y=(.5-wt.y*.5)*h.height,n}function Et(){U.forEach((t,o)=>{if(!t.width)return;const[n,a]=it[o].centre,{out:c}=it[o];ht(n,a,Pt),ht(n+Math.cos(gt[o])*c,a+Math.sin(gt[o])*c,N);let s=N.x-Pt.x,e=N.y-Pt.y;const i=Math.hypot(s,e)||1;s/=i,e/=i;const l=Math.min(t.width/2/Math.max(.001,Math.abs(s)),t.height/2/Math.max(.001,Math.abs(e)));t.x=N.x+s*l-t.width/2,t.y=N.y+e*l-t.height/2})}const bt=new go,k=new Rt,ft=new Rt,Lt={x:0,y:0};let Ot=-1,At=0;function ho(t){const o=p.getBoundingClientRect();if(!o.width||!o.height)return null;const n=(t.clientX-o.left)/o.width*2-1,a=1-(t.clientY-o.top)/o.height*2;bt.copy(f.matrixWorld).invert(),k.set(n,a,-1).unproject(g).applyMatrix4(bt),ft.set(n,a,1).unproject(g).applyMatrix4(bt);const c=k.z/(k.z-ft.z||1);return Lt.x=(k.x+(ft.x-k.x)*c)/m,Lt.y=(k.y+(ft.y-k.y)*c)/m,Lt}function Ft(t){const o=ho(t);let n=-1,a=Z*Yo;return o&&V.forEach((c,s)=>{const e=Math.hypot(o.x-c.centre[0],o.y-c.centre[1]);e<a&&(a=e,n=s)}),n}function rt(t){t!==Ot&&(Ot=t,V.forEach((o,n)=>{const a=ut[T.length+n];a&&a.toggleAttribute("data-shown",n===t)}),W())}function Nt(t){const o=t.target;return pt&&o instanceof Node&&(o.contains(p)||p.contains(o))}function zt(t){t.pointerType!=="touch"&&rt(Nt(t)?Ft(t):-1)}function Bt(t){t.pointerType!=="touch"&&rt(-1)}function Gt(t){if(t.pointerType!=="touch")return;window.clearTimeout(At);const o=Nt(t)?Ft(t):-1;rt(o),o>=0&&(At=window.setTimeout(()=>rt(-1),Ko))}window.addEventListener("pointermove",zt,{passive:!0}),window.addEventListener("pointerdown",Gt,{passive:!0}),document.documentElement.addEventListener("pointerleave",Bt,{passive:!0});function Ut(t,o,n){f.rotation.set(-.8+Math.sin(t*.17)*no+n*so,o*io,Math.sin(t*.12)*ao),f.updateMatrixWorld(!0)}const qt=[[-.8,0,0]];[-1,1].forEach(t=>[-1,1].forEach(o=>[-1,1].forEach(n=>{qt.push([-.8+t*(no+so*ro),n*io*ro,o*ao])})));function Wt(t){g.position.set(0,0,t),g.updateMatrixWorld(!0);const o={left:1/0,right:-1/0,top:1/0,bottom:-1/0};return qt.forEach(([n,a,c])=>{f.rotation.set(n,a,c),f.updateMatrixWorld(!0);const s=()=>{o.left=Math.min(o.left,N.x),o.right=Math.max(o.right,N.x),o.top=Math.min(o.top,N.y),o.bottom=Math.max(o.bottom,N.y)};for(let e=0;e<r.count;e+=6)ht(r.points[e*2],r.points[e*2+1],N),s();V.forEach(e=>{for(let i=0;i<16;i+=1){const l=i/16*lt;ht(e.centre[0]+Math.cos(l)*Z,e.centre[1]+Math.sin(l)*Z,N),s()}}),Et(),U.forEach(e=>{e.width&&(o.left=Math.min(o.left,e.x),o.right=Math.max(o.right,e.x+e.width),o.top=Math.min(o.top,e.y),o.bottom=Math.max(o.bottom,e.y+e.height))})}),o}let dt=3,pt=!!K.inside;function fo(){if(h.width<2||d.reduced&&pt)return 0;const t=p.getBoundingClientRect().width/h.width;return 1-Kt(2.1,2.9,dt*h.dpr*t)}function Ht(t){const o=_t*Math.PI/360;gt=t,f.position.set(0,0,0);let n=120;for(let a=0;a<3;a+=1){let c=20,s=120/Math.tan(o);for(let l=0;l<18;l+=1){const y=(c+s)/2,w=Wt(y);w.right-w.left<=h.width-co*2&&w.bottom-w.top<=h.height-co*2?s=y:c=y}n=s;const e=Wt(n),i=2*n*Math.tan(o)/h.height;f.position.x+=(h.width/2-(e.left+e.right)/2)*i,f.position.y-=(h.height/2-(e.top+e.bottom)/2)*i}return n}function po(){Ut(0,0,0),Et();let t=0;for(let o=0;o<U.length;o+=1)for(let n=o+1;n<U.length;n+=1){const a=U[o],c=U[n];if(!a.width||!c.width)continue;const s=Math.min(a.x+a.width,c.x+c.width)-Math.max(a.x,c.x)+6,e=Math.min(a.y+a.height,c.y+c.height)-Math.max(a.y,c.y)+6;s>0&&e>0&&(t+=s*e)}return t}function Vt(){const t=_t*Math.PI/360;let o=Ct[0],n=1/0;Ct.forEach(i=>{const y=Ht(i)+po()*1e3;y<n-.01&&(n=y,o=i)});const a=Ht(o);g.position.set(0,0,a),g.near=Math.max(.1,a-$t),g.far=a+$t,g.updateProjectionMatrix(),g.updateMatrixWorld(!0);const c=2*a*Math.tan(t)/h.height;dt=Ao*m/c;const s=Math.max(dt*zo,2/h.dpr),e=Math.sin(Ro)*m*Math.max(...T.map(([,i],l)=>Math.abs(i)+u[l]));G.forEach(i=>{const l=i.cloud.material.uniforms;l.uSize.value=s,l.uPatch.value=dt*Bo,l.uPixelRatio.value=h.dpr,l.uRef.value=a,l.uReach.value=e}),at.material.uniforms.uSize.value=Math.max(2.6,s*2.3),at.material.uniforms.uPixelRatio.value=h.dpr,at.material.uniforms.uRef.value=a,S.material.linewidth=Math.max(1,Math.min(1.6,s*.8)),Dt.forEach(i=>{i.x=NaN})}let jt=!1;return Tt(),document.fonts&&document.fonts.ready&&document.fonts.ready.then(()=>{jt||(Tt(),Vt(),W())}),{still:16,setParams(t){pt=!!t.inside,pt||rt(-1)},resize(){g.fov=_t,g.updateProjectionMatrix(),Tt(),Vt()},update(t,o=0){Ut(t,X.x,X.y);const n=st*to,a=t*st<n?t*st:n+t*st%n,c=fo(),s=Math.min(1,h.dpr/2);G.forEach(e=>{e.spin.rotation.z=Zt*t/e.reach,e.cloud.material.uniforms.uTime.value=t,e.cloud.material.uniforms.uPlayed.value=a,e.cloud.material.uniforms.uFar.value=c;const i=Math.min(1,Math.max(0,(t*st-e.count)/2500));e.arcs&&(e.arcs.material.uniforms.uTime.value=t,e.arcs.material.uniforms.uOpacity.value=vt*s*i,e.arcs.material.uniforms.uPulse.value=(1-vt)*(.6+.4*s)*i),e.loops&&(e.loops.material.uniforms.uTime.value=t,e.loops.material.uniforms.uOpacity.value=xt*s*i,e.loops.material.uniforms.uPulse.value=(1-xt)*(.6+.4*s)*i)}),V.forEach((e,i)=>{const l=Kt(.4+i*.7,3.4+i*.7,t),y=i===Ot?1:0;e.lit=d.reduced?y:e.lit+(y-e.lit)*(1-Math.exp(-o*9)),e.fog.material.uniforms.uTime.value=t,e.fog.material.uniforms.uOpacity.value=Math.min(1,Ho*l*(1+Xo*e.lit)),e.wisps.rotation.z=t*.04+i*2,e.wisps.material.uniforms.uTime.value=t,e.wisps.material.uniforms.uOpacity.value=.07*s*l,e.wisps.material.uniforms.uPulse.value=.6*(.6+.4*s)*l}),uo(t),f.updateMatrixWorld(!0),Et(),ut.forEach((e,i)=>{if(!e)return;const l=Dt[i],y=Math.round(U[i].x*h.dpr),w=Math.round(U[i].y*h.dpr);y===l.x&&w===l.y||(l.x=y,l.y=w,e.style.transform=`translate(${y/h.dpr}px, ${w/h.dpr}px)`)}),"placed"in p.dataset||(p.dataset.placed="")},dispose(){jt=!0,window.clearTimeout(At),window.removeEventListener("pointermove",zt),window.removeEventListener("pointerdown",Gt),document.documentElement.removeEventListener("pointerleave",Bt),delete p.dataset.placed,ut.forEach(t=>{t&&(t.style.transform="",t.removeAttribute("data-shown"))})}}}export{ae as default};
//# sourceMappingURL=scene-BDqYaqfk.js.map
