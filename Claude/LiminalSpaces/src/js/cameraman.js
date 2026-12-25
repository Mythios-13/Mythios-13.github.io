// Apres « Fin de bande » (G.bande), les roles sont inverses : le joueur est la silhouette, et c'est le cameraman qu'on apercoit.
// Il surgit dans le champ, marche deux secondes, puis l'image se dechire autour de lui et il n'est plus la.
import { app, inv, through } from './engine.js';
const { sin, cos, hypot, PI, abs, max, min, random, floor } = Math;
const DUREE=2, FONDU=.35, VITESSE=1.1, PAS=.634, ID={ c:1,s:0,x:0,y:0,z:0 };
const h1=v=>{ const x=sin(v*127.1)*43758.5453; return x-floor(x); };
export class Cameraman {
  constructor(o) { Object.assign(this,o); this.a=null; this.t=25; }
  reset() { if (this.a) this.a.x.npc=null; this.a=null; this.t=25; }
  // murs, meubles et passages fermes d'un lieu : [x0,z0,x1,z1,bas,haut]
  murs(x) { const c=this.eng.cells[x.type], L=x.sansCols?c.cols.filter((_,i)=>!x.sansCols.includes(i)):[...c.cols]; for (const q of c.portals) if (!this.eng.isOpen(x,q)||(x.doors[q.name]&&x.doors[q.name].open<.55)) { const a=cos(q.yaw)*q.w/2, b=-sin(q.yaw)*q.w/2; L.push([q.p[0]-a,q.p[2]-b,q.p[0]+a,q.p[2]+b,q.p[1],q.p[1]+q.h]); } return L; }
  // vrai si rien ne coupe la ligne a-b
  libre(L,a,b) { const dx=b[0]-a[0], dz=b[2]-a[2]; for (const s of L) { const ex=s[2]-s[0], ez=s[3]-s[1], D=dx*ez-dz*ex; if (abs(D)<1e-9) continue; const u=s[0]-a[0], v=s[1]-a[2], t=(u*ez-v*ex)/D, k=(u*dz-v*dx)/D; if (t>0&&t<1&&k>-.01&&k<1.01) { const y=a[1]+(b[1]-a[1])*t; if (y>s[4]&&y<s[5]) return false; } } return true; }
  // cherche un endroit dans le champ, bien visible, avec de quoi marcher
  chercher() { const { G,eng }=this, e=G.cam.eye, yaw=G.cam.yaw, ici=G.inst; const lieux=[{ x:ici,M:ID,L:this.murs(ici) }]; for (const q of eng.cells[ici.type].portals) if (eng.isOpen(ici,q)) { const [x,n]=ici.links[q.name]; if (x!==ici && !/^e(Out|Home)$/.test(x.type)) lieux.push({ x,q,M:through(q,eng.cells[x.type].pi[n]),L:this.murs(x) }); }
    const champ=(w,m)=>{ const a=w[0]-e[0], b=w[2]-e[2]; return (-a*sin(yaw)-b*cos(yaw))/(hypot(a,b)||1)>m; }; let best=null, bs=-1e9;
    const t0=performance.now(); for (let i=0;i<260&&performance.now()-t0<6;i++) { const d=4+random()*11, an=yaw+(random()-.5)*.8, w=[e[0]-sin(an)*d,0,e[2]-cos(an)*d];
      for (const l of lieux) { const c=eng.cells[l.x.type], T=inv(l.M), g=app(T,G.pos), oe=app(T,e), p=app(T,[w[0],G.pos[1],w[2]]), tl=this.taille(l.x,p);
        const sol=q=>{ const y=this.floorAt(c,q[0],q[2],g[1]+.3,l.x); return y>-1e8&&abs(y-g[1])<1.3&&!(c.water&&y<c.water.y-.02)?y:null; }; const y=sol(p); if (y===null||tl<.35) continue; p[1]=y;
        const place=q=>{ const r=[...q]; this.collide(l.x,r,.34*tl,true,tl); return hypot(r[0]-q[0],r[2]-q[2])<.004; }; if (!place(p)) continue;
        const vu=q=>{ const W=app(l.M,[q[0],q[1]+1.25*tl,q[2]]); if (!champ(W,.87)) return false; if (l.q) { const n=l.q, nx=sin(n.yaw), nz=cos(n.yaw), A=(e[0]-n.p[0])*nx+(e[2]-n.p[2])*nz, B=(W[0]-n.p[0])*nx+(W[2]-n.p[2])*nz; if (A>=0||B<=0) return false; const t=A/(A-B), X=e[0]+(W[0]-e[0])*t-n.p[0], Z=e[2]+(W[2]-e[2])*t-n.p[2]; if (abs(X*nz-Z*nx)>n.w/2-.12) return false; } return this.libre(lieux[0].L,e,W)&&(l===lieux[0]||this.libre(l.L,oe,[q[0],q[1]+1.25*tl,q[2]])); }; if (!vu(p)) continue;
        const a0=random()*PI*2; for (let k=0;k<8;k++) { const a=a0+k*PI/4, D=[sin(a),cos(a)], L=VITESSE*DUREE*tl, fin=[p[0]+D[0]*L,p[1],p[2]+D[1]*L]; let ok=true; for (let j=1;j<=8&&ok;j++) { const q=[p[0]+D[0]*L*j/8,p[1],p[2]+D[1]*L*j/8], yy=sol(q); ok=yy!==null&&abs(yy-p[1])<.06&&place(q); } if (!ok||!vu(fin)) continue;
          const r=[p[0]-oe[0],p[2]-oe[2]], n=hypot(...r)||1, travers=abs(D[0]*r[1]-D[1]*r[0])/n, df=hypot(fin[0]-oe[0],fin[2]-oe[2]); if (df<3) continue; const s=travers*.8+random()*.5-abs(d-6.5)*.07; if (s>bs) { bs=s; best={ x:l.x,M:l.M,p:[...p],D }; } } } }
    return best; }
  // v : vitesse ; a l'arret, il filme dans la direction D
  poser(x,p,D,v=VITESSE,duree=DUREE,M=null) { this.reset(); const s=this.taille(x,p); this.a=x.npc={ x,p:[...p],D,v,s,duree,t:0,ph:random()*PI*2,yaw:Math.atan2(-D[0],-D[1]),E:this.eng.clarte(x.type),g:1,vis:false,seed:0,M }; this.son(.5); }
  son(k) { const [pan,d]=this.pan(this.a.x===this.G.inst?this.a.p:this.monde()||this.a.p); this.snd.accroc(pan,k/(1+d*.05)); }
  monde() { const a=this.a; return a.M?app(a.M,a.p):null; }
  update(dt) { const G=this.G, a=this.a; if (!G.bande) return;
    if (!a) { if (!G.calm || G.ordi || /^e(Out|Home)$/.test(G.inst.type) || !G.cam) return; this.t-=dt; if (this.t<0) { const b=this.chercher(); if (b) { this.poser(b.x,b.p,b.D,VITESSE,DUREE,b.M); this.t=45+random()*60; } else this.t=.4; } return; }
    a.t+=dt; const f=a.duree; if (a.t<f) { const l=a.v*a.s*dt; a.p[0]+=a.D[0]*l; a.p[2]+=a.D[1]*l; const y=this.floorAt(this.eng.cells[a.x.type],a.p[0],a.p[2],a.p[1],a.x); if (y>-1e8) a.p[1]+=(y-a.p[1])*min(1,dt*10); const n=floor(a.ph/PI); a.ph+=a.v*dt/PAS*PI; if (a.v && floor(a.ph/PI)>n) { const w=a.x===G.inst?a.p:this.monde(); if (w) { const [pan,d]=this.pan(w); this.snd.pasLoin(this.eng.cells[a.x.type].step,pan,1/(1+d*.16)); } }
      const w=a.x===G.inst?a.p:this.monde(); if (w && a.t<f-.45 && hypot(w[0]-G.pos[0],w[2]-G.pos[2])<2.1*a.s) a.t=f-.45; }
    if (!a.fin && a.t>f-.45) { a.fin=1; this.son(1); } const k=floor(a.t*24); a.seed=floor(a.t*16);
    a.g=a.t<.3?1-a.t/.3*.75:a.t<f-.45?(h1(floor(a.t*7))>.8?.55:.2):a.t<f?.35+.65*(a.t-f+.45)/.45:max(0,1-(a.t-f)/FONDU);
    a.vis=a.t>.08&&a.t<f&&!(a.t<.3&&h1(k)<.4)&&!(a.t>f-.4&&h1(k+9)<(a.t-f+.4)*1.7); if (a.t>f+FONDU) { a.x.npc=null; this.a=null; } }
}
