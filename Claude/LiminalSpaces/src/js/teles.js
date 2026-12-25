// Boutique aux televiseurs : piece construite dans le code. Au fond, un mur de teles empilees ; celles qui sont allumees dessinent un signe infini.
const { sin, cos, min, max, hypot, PI } = Math;
const half = v => { if (v<=6e-5) return 0; const e=Math.floor(Math.log2(v)); return (e+15)<<10 | Math.min(1023,Math.round((v/2**e-1)*1024)); };
const norm = a => { const l=hypot(...a)||1; return a.map(v=>v/l); }, cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], sub = (a,b) => a.map((v,i)=>v-b[i]);
// accumulateur de facettes au format des lieux (48 octets par sommet)
export class Mesh {
  constructor() { this.v=[]; this.i=[]; }
  // quadrilatere a, b, c, d dans le sens direct vu de face ; decoupe en nu x nv pour porter la lumiere
  quad(a,b,c,d,o) { const nu=o.nu||1, nv=o.nv||1, s=this.v.length, g=norm(cross(sub(b,a),sub(d,a))), n=o.n||g, inv=g[0]*n[0]+g[1]*n[1]+g[2]*n[2]<0, t=norm(sub(b,a)), U=o.uv||[0,0,hypot(...sub(b,a))*(o.k||1),hypot(...sub(d,a))*(o.k||1)];
    for (let j=0;j<=nv;j++) for (let i=0;i<=nu;i++) { const x=i/nu,y=j/nv; this.v.push({ p:[0,1,2].map(q=>(a[q]*(1-x)+b[q]*x)*(1-y)+(d[q]*(1-x)+c[q]*x)*y), n, t, uv:[U[0]+U[2]*x,U[1]+U[3]*y], c:o.c||[180,180,180], l:o.l??21, k:o.kind||0, tv:o.tv??-1, ao:o.ao??1,em:o.em }); }
    for (let j=0;j<nv;j++) for (let i=0;i<nu;i++) { const q=s+j*(nu+1)+i; if (inv) this.i.push(q,q+nu+2,q+1,q,q+nu+1,q+nu+2); else this.i.push(q,q+1,q+nu+2,q,q+nu+2,q+nu+1); } }
  // tronc de pyramide : face avant [x0,x1,y0,y1] en z0, face arriere reduite de k en z1 (z1 < z0)
  hull(P,[x0,x1,y0,y1],z0,z1,k,o,back=true) { const mx=(x0+x1)/2,my=y0+(y1-y0)*.45, f=(x,y,z,s)=>P([mx+(x-mx)*s,my+(y-my)*s,z]); const A=f(x0,y0,z0,1),B=f(x1,y0,z0,1),C=f(x1,y1,z0,1),D=f(x0,y1,z0,1),a=f(x0,y0,z1,k),b=f(x1,y0,z1,k),c=f(x1,y1,z1,k),d=f(x0,y1,z1,k);
    this.quad(B,b,c,C,o); this.quad(a,A,D,d,o); this.quad(D,C,c,d,o); this.quad(a,b,B,A,o); if (back) this.quad(b,a,d,c,o); }
  box(P,[x0,x1,y0,y1],z0,z1,o) { this.hull(P,[x0,x1,y0,y1],z0,z1,1,o); this.quad(P([x0,y0,z0]),P([x1,y0,z0]),P([x1,y1,z0]),P([x0,y1,z0]),o); }
  // tige a section ronde de a vers b, normales lisses
  tube(a,b,r,o,n=6,r2=r) { const d=norm(sub(b,a)), u=norm(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])), w=cross(d,u), s=this.v.length, l=hypot(...sub(b,a)); for (const [c,q,y] of [[a,r,0],[b,r2,l]]) for (let i=0;i<=n;i++) { const t=i/n*2*PI, m=[0,1,2].map(k=>u[k]*cos(t)+w[k]*sin(t)); this.v.push({ p:c.map((v,k)=>v+m[k]*q),n:m,t:d,uv:[i/n*r*6,y],c:o.c,l:o.l??21,k:o.kind||0,tv:-1,ao:o.ao??1,em:o.em }); } for (let i=0;i<n;i++) { const e=s+i,f=e+n+1; this.i.push(e,e+1,f+1,e,f+1,f); } }
  disque(c,n,r,o,N=20) { const u=norm(cross(n,[0,1,0])), w=cross(n,u), p=t=>[0,1,2].map(k=>c[k]+(u[k]*cos(t)+w[k]*sin(t))*r); for (let i=0;i<N;i+=2) this.quad(c,p(i/N*2*PI),p((i+1)/N*2*PI),p((i+2)/N*2*PI),{ ...o,n }); }
  // E : lumiere recue par un sommet, [r,v,b] ; allumee : etat d'une tele
  bytes(E,on=()=>true) { const V=new DataView(new ArrayBuffer(this.v.length*48)); this.v.forEach((v,q)=>{ const o=q*48, scr=v.k===1, lit=scr&&on(v.tv); for (let i=0;i<3;i++) { V.setFloat32(o+i*4,v.p[i],true); V.setInt8(o+12+i,Math.round(v.n[i]*127)); V.setInt8(o+16+i,Math.round(v.t[i]*127)); } V.setFloat32(o+20,v.uv[0],true); V.setFloat32(o+24,v.uv[1],true); (scr&&!lit?[30,33,35,0]:[...v.c,lit||v.em?255:0]).forEach((c,i)=>V.setUint8(o+32+i,c)); const e=lit?[.40,.46,.60]:v.em||E(v); for (let i=0;i<3;i++) V.setUint16(o+36+i*2,half(e[i]),true); V.setUint16(o+42,half(v.ao),true); V.setUint8(o+44,v.l); V.setUint8(o+45,scr?(lit?1:4):v.k); }); return V.buffer; }
  get ib() { return new Uint32Array(this.i); }
}
const id = p => p;
// barre basse du rideau metallique (se pose a la hauteur d'ouverture) et encadrement du nouveau passage du bassin
export function extras() {
  const bar=new Mesh(); bar.box(p=>[-3.555+p[2],p[1],10.5-p[0]],[-3,3,0,.085],.02,-.03,{ c:[128,128,125],l:12 });
  const fr=new Mesh(), Q=p=>[5.5-p[2],p[1],6+p[0]], o={ c:[180,180,180],l:9 }; for (const r of [[-.59,-.5,0,2.19],[.5,.59,0,2.19],[-.5,.5,2.1,2.19]]) fr.box(Q,r,.03,0,o);
  return [[bar,[.07,.055,.045]],[fr,[.13,.15,.12]]].map(([m,e])=>({ vb:m.bytes(()=>e), ib:m.ib }));
}
const W=3.6, H=3.05, D=8.4;
export class Teles {
  constructor() {
    let s=20231994; const R=()=>(s=s*16807%2147483647)/2147483647, rnd=(a,b)=>a+(b-a)*R(), pick=a=>a[R()*a.length|0]; const m=this.m=new Mesh(), tv=this.tv=[]; this.cols=[];
    // piece
    const wall={ c:[150,146,138],l:15,k:.5 }, seg=(a,b,o)=>({ ...o,nu:a,nv:b }); m.quad([-W,0,0],[-W,0,D],[-W,H,D],[-W,H,0],seg(26,10,{ ...wall,n:[1,0,0] })); m.quad([W,0,D],[W,0,0],[W,H,0],[W,H,D],seg(26,10,{ ...wall,n:[-1,0,0] })); m.quad([W,0,D],[W,H,D],[-W,H,D],[-W,0,D],seg(10,22,{ ...wall,n:[0,0,-1] }));
    m.quad([-W,0,0],[W,0,0],[W,0,D],[-W,0,D],seg(26,30,{ c:[150,148,142],l:4,k:.6,n:[0,1,0] })); m.quad([-W,H,0],[W,H,0],[W,H,D],[-W,H,D],seg(22,26,{ c:[130,128,120],l:6,k:.8,n:[0,-1,0] }));
    const F={ ...wall,n:[0,0,1] }; for (const [a,b,c,d,u,v] of [[W,3,0,H,2,10],[-3,-W,0,H,2,10],[3,-3,2.6,H,18,2]]) m.quad([a,c,0],[b,c,0],[b,d,0],[a,d,0],seg(u,v,F)); // face interieure de la devanture
    m.quad([3,0,0],[3,0,-.15],[3,2.6,-.15],[3,2.6,0],{ ...wall,n:[-1,0,0] }); m.quad([-3,0,-.15],[-3,0,0],[-3,2.6,0],[-3,2.6,-.15],{ ...wall,n:[1,0,0] }); m.quad([-3,2.6,0],[3,2.6,0],[3,2.6,-.15],[-3,2.6,-.15],{ ...wall,n:[0,-1,0] }); m.quad([-3,0,-.15],[3,0,-.15],[3,0,0],[-3,0,0],{ c:[150,148,142],l:4,k:.6,n:[0,1,0] });
    // courbe de l'infini, au centre du mur du fond
    const curve=[]; for (let i=0;i<240;i++) { const t=i/240*2*PI; curve.push([2.62*sin(t),1.47+.86*sin(2*t)]); } const near=(x,y)=>min(...curve.map(c=>hypot(c[0]-x,c[1]-y)));
    const styles=[{ c:[205,190,170],l:2 },{ c:[120,112,104],l:2 },{ c:[52,51,50],l:21 },{ c:[96,95,92],l:21 },{ c:[150,146,136],l:21 },{ c:[122,44,34],l:21 },{ c:[168,150,96],l:21 }];
    // pose une tele : (x,y,z) milieu du bas de la facade, orientation, roulis, largeur
    const put=(x,y,z,yaw,roll,w,on,libre=false)=>{ const h=w*rnd(.74,.86), d=w*rnd(.62,.8), cy=cos(yaw), sy=sin(yaw), cr=cos(roll), sr=sin(roll), k=tv.length, st=pick(styles), lip=w*.035; const P=p=>{ const a=p[0]*cr-p[1]*sr, b=p[0]*sr+p[1]*cr; return [x+a*cy+p[2]*sy,y+b+Math.abs(sr)*w/2,z-a*sy+p[2]*cy]; };
      const side=w>.34&&R()<.6, o={ c:st.c.map(v=>v*rnd(.9,1.05)|0),l:st.l,k:1.6,tv:k,ao:.9 }, bz={ c:st.l===2?[58,56,54]:o.c.map(v=>v*.8|0),l:21,tv:k }; const X0=-w/2+w*.06, X1=side?w*.27:w/2-w*.06, Y0=side?h*.09:h*.2, Y1=h-h*.08;
      const ch=w*.022; m.hull(P,[-w/2,w/2,0,h],-ch,-d*.42,1,o,false); m.hull(P,[-w/2+ch,w/2-ch,ch,h-ch],0,-ch,1,{ ...bz,c:bz.c.map(v=>v*1.12|0) },false); m.hull(P,[-w/2+w*.03,w/2-w*.03,h*.03,h*.97],-d*.42,-d,.62,{ ...o,c:[60,58,55],l:21 });
      const q=(a,b,c,e,O)=>m.quad(P(a),P(b),P(c),P(e),O), A=[-w/2+ch,ch,0],B=[w/2-ch,ch,0],C=[w/2-ch,h-ch,0],E=[-w/2+ch,h-ch,0],a=[X0,Y0,0],b=[X1,Y0,0],c=[X1,Y1,0],e=[X0,Y1,0]; q(A,B,b,a,bz); q(B,C,c,b,bz); q(C,E,e,c,bz); q(E,A,a,e,bz); const g=.02*w, i=v=>[v[0]+(v[0]<(X0+X1)/2?lip:-lip),v[1]+(v[1]<(Y0+Y1)/2?lip:-lip),-g]; const dk={ c:[30,30,30],l:21,tv:k }; q(a,b,i(b),i(a),dk); q(b,c,i(c),i(b),dk); q(c,e,i(e),i(c),dk); q(e,a,i(a),i(e),dk);
      // dalle bombee
      const s0=m.v.length, n=6, ia=i(a), ic=i(c), f=(u,v)=>[ia[0]+(ic[0]-ia[0])*u,ia[1]+(ic[1]-ia[1])*v,-g+w*.045*(1-(2*u-1)**2)*(1-(2*v-1)**2)]; for (let j=0;j<=n;j++) for (let l=0;l<=n;l++) { const u=l/n,v=j/n,p=P(f(u,v)),n0=norm(cross(sub(P(f(u+.02,v)),P(f(u-.02,v))),sub(P(f(u,v+.02)),P(f(u,v-.02))))); m.v.push({ p,n:n0,t:norm(sub(P(f(u+.02,v)),p)),uv:[u,v],c:[172+k*7%17,174+k*5%13,181],l:15,k:1,tv:k,ao:1 }); } for (let j=0;j<n;j++) for (let l=0;l<n;l++) { const z0=s0+j*(n+1)+l; m.i.push(z0,z0+1,z0+n+2,z0,z0+n+2,z0+n+1); }
      // coins arrondis du masque, plaque de marque, puis pour les postes accessibles : ouies, pieds et parfois une antenne
      const rc=w*.055, nf=[sy,0,cy]; for (const [cx,sx] of [[ia[0],1],[ic[0],-1]]) for (const [cz,sv] of [[ia[1],1],[ic[1],-1]]) { const t=(u,v)=>P([cx+sx*u*rc,cz+sv*v*rc,-g+w*.004]); m.quad(t(0,0),t(1,0),t(.27,.27),t(0,1),{ ...dk,n:nf }); }
      m.box(P,side?[w*.33,w*.44,h*.90,h*.925]:[X0+w*.02,X0+w*.13,h*.085,h*.115],w*.006,0,{ c:[150,138,112],l:12,tv:k });
      if (libre) { const N=[12,12,12], sl={ c:N,l:21,tv:k }; for (let l=0;l<7;l++) { const zz=-d*(.12+l*.038); m.quad(P([-w*.30,h+.0015,zz]),P([w*.30,h+.0015,zz]),P([w*.30,h+.0015,zz-d*.016]),P([-w*.30,h+.0015,zz-d*.016]),sl); }
        if (k%3===0 && roll===0) { const b=P([0,h,-d*.22]); m.tube(b,[b[0],b[1]+w*.045,b[2]],w*.055,{ c:[40,40,40],l:21 },10,w*.03); for (const s of [-1,1]) m.tube([b[0],b[1]+w*.035,b[2]],P([s*w*(.42+k%5*.05),h+w*(.62-k%4*.06),-d*.22]),w*.007,{ c:[176,176,178],l:12 },5,w*.004); } }
      const kn=(kx,ky,r)=>m.box(P,[kx-r,kx+r,ky-r,ky+r],w*.03,0,{ c:[170,168,160],l:12,tv:k }); if (side) { kn(w*.385,h*.80,w*.045); kn(w*.385,h*.62,w*.045); for (let l=0;l<4;l++) m.box(P,[w*.32,w*.45,h*(.16+l*.07),h*(.18+l*.07)],.004,0,{ c:[24,24,24],l:21,tv:k }); } else for (let l=0;l<4;l++) kn(w*(.2+l*.06),h*.10,w*.014);
      const ce=P([(X0+X1)/2,(Y0+Y1)/2,0]); tv.push({ p:ce,n:[sy,0,cy],a:(X1-X0)*(Y1-Y0),on,on0:on }); return h; };
    // mur du fond : chaque tele se pose sur le point le plus bas de la pile
    const N=132, sky=new Float32Array(N), cell=2*(W-.05)/N; for (let guard=0;guard<2000;guard++) { const w=rnd(.19,.36)*(R()<.12?1.4:1), n=Math.ceil(w/cell); let bi=-1,by=9; for (let i=0;i+n<=N;i++) { let y=0; for (let j=i;j<i+n;j++) y=max(y,sky[j]); if (y<by-.004||(y<by+.004&&R()<.3)) { by=y; bi=i; } } if (by+w*.8>2.95) { if (w<.21) break; continue; }
      const x=-(W-.05)+(bi+n/2)*cell, cx=-x; const on=near(cx,by+w*.42)<.125+.15*w; const h=put(cx,by,7.05+rnd(-.09,.09),PI+rnd(-.13,.13),rnd(-.028,.028),w*.97,on); for (let j=bi;j<bi+n;j++) sky[j]=by+h+.012; }
    this.cols.push([-W,6.85,W,6.85,0,3]);
    // piles eteintes le long des murs, et quelques postes oublies au sol
    for (const sd of [-1,1]) for (let z=1.5;z<6.2;) { if (sd<0 && z>2.0 && z<4.6) { z=4.68; continue; } /* place du comptoir */ const w=rnd(.4,.72); let y=0; const c=1+(R()*3|0); for (let j=0;j<c;j++) { const u=w*rnd(.75,1); y+=put(sd*(W-.62+rnd(-.05,.05)),y,z+w/2+rnd(-.05,.05),-sd*(PI/2+rnd(-.25,.25)),0,u,false,j===c-1)+.01; } this.cols.push([sd*(W-.56),z-.05,sd*(W-.56),z+w+.05,0,2]); z+=w+rnd(.05,.5); }
    for (const [x,z,a,w] of [[-1.7,5.3,2.5,.5],[1.9,4.6,3.7,.62],[.9,6.0,3.3,.42],[-2.2,3.1,1.9,.46]]) { put(x,0,z,a,R()<.3?.12:0,w,false,true); const r=w*.5; this.cols.push([x-r,z-r,x+r,z+r,0,.5],[x-r,z+r,x+r,z-r,0,.5]); }
  }
  // lumiere des ecrans allumes sur chaque sommet
  light() { const L=this.tv.filter(t=>t.on); return this.m.bytes(v=>{ let e=.011; const p=v.p, n=v.n; for (const t of L) { const x=t.p[0]-p[0],y=t.p[1]-p[1],z=t.p[2]-p[2],q=x*x+y*y+z*z+.03,d=Math.sqrt(q),a=(x*n[0]+y*n[1]+z*n[2])/d,b=-(x*t.n[0]+z*t.n[2])/d; if (a>0&&b>0) e+=a*b*t.a/q*.75; } return [e*.80,e*.92,e*1.18]; },k=>this.tv[k].on); }
  // le comptoir des boutiques, range contre le mur de droite pour laisser voir le mur de teles ; eclaire par les ecrans
  comptoir({ vb,ib }) { const d=vb.slice(0), D=new DataView(d.buffer), n=d.length/48; for (let v=0;v<n;v++) { const o=v*48, g=(k,s)=>s?D.getInt8(o+k):D.getFloat32(o+k,true); const x=g(0)+1.5, z=g(8)-6; D.setFloat32(o,-3.27+z,true); D.setFloat32(o+8,3.6-x,true); for (const k of [12,16]) { const a=g(k,1), b=g(k+2,1); D.setInt8(o+k,b); D.setInt8(o+k+2,-a); } } this.co={ d,D,n,ib }; this.cols.push([-2.97,2.7,-2.97,4.5,0,.95],[-3.6,2.7,-2.97,2.7,0,.95],[-3.6,4.5,-2.97,4.5,0,.95]); return this.lumiereComptoir(); }
  lumiereComptoir() { const { d,D,n }=this.co, L=this.tv.filter(t=>t.on); for (let v=0;v<n;v++) { const o=v*48, p=[0,4,8].map(k=>D.getFloat32(o+k,true)), N=[12,13,14].map(k=>D.getInt8(o+k)/127), ao=D.getUint16(o+42,true)/15360; let e=.011; for (const t of L) { const x=t.p[0]-p[0],y=t.p[1]-p[1],z=t.p[2]-p[2],q=x*x+y*y+z*z+.03,r=Math.sqrt(q),a=(x*N[0]+y*N[1]+z*N[2])/r,b=-(x*t.n[0]+z*t.n[2])/r; if (a>0&&b>0) e+=a*b*t.a/q*.75; } e*=.45+.55*min(1,ao); [.80,.92,1.18].forEach((k,i)=>D.setUint16(o+36+i*2,half(e*k),true)); } return d; }
  cell(base) { return { ...base, sup:null, name:'mTele', haze:[.018,.022,.032], hazeD:.012, refl:0, wb:[.96,1,1.06], probe:[0,1.5,3.6], lo:[-W,0,-.15], hi:[W,H,D], range:1, grp:{ main:[0,this.m.i.length] }, doors:{}, spots:{}, floors:[[-W,0,W,D,0,0,1],[-3,-.15,3,0,0,0,1]], portals:[{ name:'front',p:[0,0,-.15],yaw:PI,w:6,h:.12,kind:'free',cut:false }], cols:[[-W,0,-3,0,0,H],[3,0,W,0,0,H],[W,0,W,D,0,H],[W,D,-W,D,0,H],[-W,D,-W,0,0,H],[3,.02,3,-.45,0,2.6],[-3,.02,-3,-.45,0,2.6],...this.cols] }; }
  // la tele visee : la plus proche du centre de l'image, a portee de main
  pick(e,yaw,pitch) { const f=[-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)]; let best=-1,s=.93; this.tv.forEach((t,i)=>{ const v=sub(t.p,e), d=hypot(...v); if (d>2) return; const c=(v[0]*f[0]+v[1]*f[1]+v[2]*f[2])/d; if (c>s) { s=c; best=i; } }); return best; }
  reset() { let ch=false; for (const t of this.tv) if (t.on!==t.on0) { t.on=t.on0; ch=true; } return ch; }
}
