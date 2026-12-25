// Outils de sculpture : champs de distance (formes molles), pieces dures biseautees, tours et tubes.
// Execute par construire.mjs, jamais dans le navigateur. Repere d'un modele : sol en y=0, face vers +z.
import { polygonise } from '../js/mannequins.js';
export const { sin, cos, min, max, abs, hypot, sqrt, PI, atan2, exp, floor } = Math;
export const clamp=(v,a,b)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t, sst=(a,b,v)=>{ v=clamp((v-a)/(b-a),0,1); return v*v*(3-2*v); };
export const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>{ const l=hypot(...a)||1; return a.map(v=>v/l); }, lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
export const alea=s=>()=>(s=s*16807%2147483647)/2147483647;
// champs : boite arrondie, cylindre arrondi (axe x, y ou z), unions et differences douces
export const bx=(c,h,r)=>(x,y,z)=>{ x=abs(x-c[0])-h[0]+r; y=abs(y-c[1])-h[1]+r; z=abs(z-c[2])-h[2]+r; const a=max(x,0),b=max(y,0),d=max(z,0); return sqrt(a*a+b*b+d*d)+min(max(x,y,z),0)-r; };
export const cyl=(c,ax,R,h,r=.004)=>(x,y,z)=>{ x-=c[0]; y-=c[1]; z-=c[2]; const a=ax===0?x:ax===1?y:z, q=ax===0?hypot(y,z):ax===1?hypot(x,z):hypot(x,y); const u=q-R+r, v=abs(a)-h+r; return hypot(max(u,0),max(v,0))+min(max(u,v),0)-r; };
export const smin=(a,b,k)=>{ const h=max(k-abs(a-b),0)/k; return min(a,b)-h*h*k*.25; }, smax=(a,b,k)=>-smin(-a,-b,k);
export const union=(k,...f)=>k?(x,y,z)=>{ let d=f[0](x,y,z); for (let i=1;i<f.length;i++) d=smin(d,f[i](x,y,z),k); return d; }:(x,y,z)=>{ let d=1e9; for (const g of f) d=min(d,g(x,y,z)); return d; };
export const moins=(k,a,...f)=>(x,y,z)=>{ let d=a(x,y,z); for (const g of f) d=k?smax(d,-g(x,y,z),k):max(d,-g(x,y,z)); return d; };

export class Modele {
  constructor() { this.v=[]; this.i=[]; this.occ=[]; }
  // m : { l couche, c couleur, k genre, s emplacement de teinte (0 aucun, 1 et 2 : couleur donnee par la pose), e echelle du motif, em lueur }
  sommet(p,n,uv,m) { this.v.push({ p,n,uv,c:m.c||[180,180,180],l:m.l??21,k:m.k||((m.l??21)===21&&!m.em?6:0),s:m.s||0,em:m.em||0,ao:m.ao??1 }); return this.v.length-1; }
  // forme molle ; m peut etre une fonction (x,y,z,nx,ny,nz) -> matiere. Motif projete selon la face dominante de chaque triangle.
  mou(f,lo,hi,h,m,occ=true) { if (h>.009) h*=1.25; lo=lo.map(v=>v-h*1.6); hi=hi.map(v=>v+h*1.6); if (occ) this.occ.push({ f,lo:lo.map(v=>v-.12),hi:hi.map(v=>v+.12) }); const o={ v:[],i:[] }; polygonise(f,lo,hi,h,o,()=>[]); const carte=new Map();
    for (let t=0;t<o.i.length;t+=3) { const T=[o.i[t],o.i[t+1],o.i[t+2]], n=[0,1,2].map(k=>abs(o.v[T[0]][3+k]+o.v[T[1]][3+k]+o.v[T[2]][3+k])), ax=n[1]>n[0]&&n[1]>n[2]?1:n[0]>n[2]?0:2; for (const q of T) { const k=q*3+ax; if (!carte.has(k)) { const a=o.v[q], M=typeof m==='function'?m(...a):m, e=M.e??1.2; const uv=ax===1?[a[0]*e,-a[2]*e]:ax===0?[a[2]*e,a[1]*e]:[a[0]*e,a[1]*e]; carte.set(k,this.sommet([a[0],a[1],a[2]],[a[3],a[4],a[5]],uv,M)); } this.i.push(carte.get(k)); } } return this; }
  // boite dure aux aretes arrondies (b = [x0,x1,y0,y1,z0,z1]) ; T deplace les points, tourne aussi les normales
  bloc(b,r,m,T=p=>p) { const c=[(b[0]+b[1])/2,(b[2]+b[3])/2,(b[4]+b[5])/2], h=[(b[1]-b[0])/2,(b[3]-b[2])/2,(b[5]-b[4])/2]; r=min(r,...h.map(v=>v*.98)); const o=T([0,0,0]), N=n=>norm(sub(T(n),o)), e=m.e??1.2, g=max(...h), K=m.q||(g<.03||r<.0015?1:g<.3?2:3); // chaque face garde un ourlet arrondi
    for (let ax=0;ax<3;ax++) for (const s of [-1,1]) { const u=(ax+1)%3, w=(ax+2)%3, L=[]; const pas=hh=>{ const a=[]; for (let i=0;i<=K;i++) a.push([-hh+r,-1+i/K]); for (let i=0;i<=K;i++) a.push([hh-r,i/K]); return a; }; const A=pas(h[u]), B=pas(h[w]);
      for (const [bo,bi] of B) for (const [ao,ai] of A) { const d=[0,0,0]; d[ax]=s; d[u]=Math.tan(ai*PI/4); d[w]=Math.tan(bi*PI/4); const n=norm(d), p=[0,0,0]; p[ax]=c[ax]+s*(h[ax]-r)+n[ax]*r; p[u]=c[u]+ao+n[u]*r; p[w]=c[w]+bo+n[w]*r; const uv=ax===1?[p[0]*e,-p[2]*e]:ax===0?[p[2]*e,p[1]*e]:[p[0]*e,p[1]*e]; L.push(this.sommet(T(p),N(n),m.uv?m.uv(p):uv,m)); }
      const W=A.length; for (let j=0;j<B.length-1;j++) for (let i=0;i<W-1;i++) { const a=L[j*W+i],q=L[j*W+i+1],x=L[(j+1)*W+i],y=L[(j+1)*W+i+1]; if (s>0) this.i.push(a,q,y,a,y,x); else this.i.push(a,y,q,a,x,y); } }
    if (T.fixe!==false) this.occ.push({ f:bx(c,h,r),lo:c.map((v,k)=>v-h[k]-.12),hi:c.map((v,k)=>v+h[k]+.12),T }); return this; }
  // tour : profil [rayon, y] de bas en haut ; angle vif quand l'ecart entre segments depasse 35 degres
  tour(P,m,{ n=32,T=p=>p,ferme=true }={}) { const o=T([0,0,0]), N=v=>norm(sub(T(v),o)), e=m.e??1.2; const nr=[]; for (let j=0;j<P.length-1;j++) { const d=[P[j+1][0]-P[j][0],P[j+1][1]-P[j][1]], l=hypot(...d)||1; nr.push([d[1]/l,-d[0]/l]); } let s=0;
    for (let j=0;j<P.length-1;j++) { const lisse=(a,b)=>a&&b&&a[0]*b[0]+a[1]*b[1]>.82?norm([a[0]+b[0],a[1]+b[1]]):null; const na=lisse(nr[j-1],nr[j])||nr[j], nb=lisse(nr[j],nr[j+1])||nr[j], l=hypot(P[j+1][0]-P[j][0],P[j+1][1]-P[j][1]), L=[]; for (const [q,nn,ss] of [[P[j],na,s],[P[j+1],nb,s+l]]) for (let i=0;i<=n;i++) { const a=i/n*2*PI; L.push(this.sommet(T([sin(a)*q[0],q[1],cos(a)*q[0]]),N([sin(a)*nn[0],nn[1],cos(a)*nn[0]]),[i/n*max(q[0],.05)*6*e,ss*e],m)); } for (let i=0;i<n;i++) this.i.push(L[i],L[i+1],L[n+2+i],L[i],L[n+2+i],L[n+1+i]); s+=l; }
    return this; }
  // tube le long d'une ligne ; r constant ou fonction de t
  tube(pts,r,m,n=8,bouts=false) { const R=typeof r==='function'?r:()=>r, e=m.e??1.2, L=[]; let u=null, s=0; pts.forEach((p,j)=>{ const d=norm(sub(pts[min(j+1,pts.length-1)],pts[max(j-1,0)])); if (!u) u=norm(cross(d,abs(d[1])>.9?[1,0,0]:[0,1,0])); u=norm(add(u,d,-(u[0]*d[0]+u[1]*d[1]+u[2]*d[2]))); const w=cross(d,u), q=R(j/(pts.length-1)); if (j) s+=hypot(...sub(p,pts[j-1])); for (let i=0;i<=n;i++) { const a=i/n*2*PI, k=u.map((v,t)=>v*cos(a)+w[t]*sin(a)); L.push(this.sommet(add(p,k,q),k,[i/n*q*6.3*e,s*e],m)); } });
    for (let j=0;j<pts.length-1;j++) for (let i=0;i<n;i++) { const a=j*(n+1)+i,b=a+n+1; this.i.push(L[a],L[a+1],L[b+1],L[a],L[b+1],L[b]); } if (bouts) for (const [j,sg] of [[0,-1],[pts.length-1,1]]) { const d=norm(sub(pts[min(j+1,pts.length-1)],pts[max(j-1,0)])).map(v=>v*sg), c=this.sommet(pts[j],d,[0,0],m), B=[]; for (let i=0;i<=n;i++) B.push(this.sommet(this.v[L[j*(n+1)+i]].p,d,[0,0],m)); for (let i=0;i<n;i++) sg>0?this.i.push(c,B[i],B[i+1]):this.i.push(c,B[i+1],B[i]); } return this; }
  // profil plein tire en x de x0 a x1 : haut(z) et bas(z) aux abscisses zs
  profil(zs,haut,bas,x0,x1,m) { const e=m.e??1.2, H=zs.map(haut), B=zs.map((z,i)=>min(bas(z),H[i]-1e-4)), n=zs.length; for (const [x,s] of [[x0,-1],[x1,1]]) { const L=zs.map((z,i)=>[this.sommet([x,B[i],z],[s,0,0],[z*e,B[i]*e],m),this.sommet([x,H[i],z],[s,0,0],[z*e,H[i]*e],m)]); for (let i=0;i<n-1;i++) { const [a,b]=L[i],[c,d]=L[i+1]; if (s<0) this.i.push(a,c,d,a,d,b); else this.i.push(a,d,c,a,b,d); } }
    for (const [Y,s] of [[H,1],[B,-1]]) { const L=zs.map((z,i)=>{ const p=max(0,i-1),q=min(n-1,i+1), N=norm([0,(zs[q]-zs[p])*s,-(Y[q]-Y[p])*s]); return [this.sommet([x0,Y[i],z],N,[x0*e,z*e],m),this.sommet([x1,Y[i],z],N,[x1*e,z*e],m)]; }); for (let i=0;i<n-1;i++) { const [a,b]=L[i],[c,d]=L[i+1]; if (s>0) this.i.push(a,c,d,a,d,b); else this.i.push(a,d,c,a,b,d); } }
    for (const [i,s] of [[0,-1],[n-1,1]]) { const P=[[x0,B[i]],[x1,B[i]],[x1,H[i]],[x0,H[i]]].map(([x,y])=>[x,y,zs[i]]); this.plaque(s>0?P:P.reverse(),m); } return this; }
  // polygone convexe plat, vu de face quand ses points tournent dans le sens direct
  plaque(P,m,uv) { const n=norm(cross(sub(P[1],P[0]),sub(P[2],P[0]))), L=P.map((p,i)=>this.sommet(p,n,uv?uv[i]:[p[0]*(m.e??1.2),(p[1]+p[2])*(m.e??1.2)],m)); for (let i=1;i<P.length-1;i++) this.i.push(L[0],L[i],L[i+1]); return this; }
  // occlusion : le modele sur lui-meme et le sol
  fin(sol=true) { const O=this.occ, F=(p)=>{ let d=sol?p[1]:1; for (const o of O) { if (o.T) continue; if (p[0]<o.lo[0]||p[1]<o.lo[1]||p[2]<o.lo[2]||p[0]>o.hi[0]||p[1]>o.hi[1]||p[2]>o.hi[2]) continue; d=min(d,o.f(...p)); } return d; };
    for (const o of O) if (o.T) { const z=o.T([0,0,0]); if (hypot(...z)<1e-9 && hypot(...sub(o.T([1,0,0]),[1,0,0]))<1e-9) o.T=null; }
    for (const v of this.v) { let a=0; for (let i=1;i<=5;i++) { const d=i*.020+.004; a+=max(0,d-max(0,F(add(v.p,v.n,d))))/d*[.30,.24,.18,.14,.10][i-1]; } v.ao=v.ao*clamp(1-a*.80,.10,1); } return this; }
  // 20 octets par sommet : position (16 bits dans la boite), normale, occlusion, couleur, couche, genre, teinte et lueur, motif
  octets() { const lo=[9e9,9e9,9e9], hi=[-9e9,-9e9,-9e9]; for (const v of this.v) v.p.forEach((x,i)=>{ lo[i]=min(lo[i],x); hi[i]=max(hi[i],x); }); const n=this.v.length, m=this.i.length, B=Buffer.alloc(n*20+m*4); this.v.forEach((v,k)=>{ const o=k*20; v.p.forEach((x,i)=>B.writeUInt16LE(Math.round((x-lo[i])/((hi[i]-lo[i])||1)*65535),o+i*2)); v.n.forEach((x,i)=>B.writeInt8(clamp(Math.round(x*127),-127,127),o+6+i)); B[o+9]=Math.round(v.ao*255); v.c.forEach((x,i)=>B[o+10+i]=clamp(Math.round(x),0,255)); B[o+13]=v.l; B[o+14]=v.k; B[o+15]=v.s|(v.em?128:0); v.uv.forEach((x,i)=>B.writeInt16LE(clamp(Math.round((x-(i?0:0))*2048),-32768,32767),o+16+i*2)); }); this.i.forEach((x,k)=>B.writeUInt32LE(x,n*20+k*4)); return { n,m,lo,hi,b:B }; }
}
