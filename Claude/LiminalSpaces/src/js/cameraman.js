// Apres « Fin de bande » (G.bande), les roles sont inverses : le joueur est la silhouette, et c'est le cameraman qu'on apercoit.
// Il surgit dans le champ, marche deux secondes, puis l'image se dechire autour de lui et il n'est plus la.
// Tant qu'on avance vers lui, il reste. Approche une fois dans chacun des quatre lieux, il pose la camera et la rend : troisieme fin.
// Par moments, les teles allumees montrent le joueur, donc la silhouette, vu par lui (direct, vue).
import { app, inv, through } from './engine.js';
import { ORDER, NAMES } from './world.js';
const { sin, cos, hypot, PI, abs, max, min, random, floor } = Math;
const DUREE=2, FONDU=.35, VITESSE=1.1, PAS=.634, ID={ c:1,s:0,x:0,y:0,z:0 };
const h1=v=>{ const x=sin(v*127.1)*43758.5453; return x-floor(x); };
export class Cameraman {
  constructor(o) { Object.assign(this,o); this.a=this.di=null; this.t=25; this.td=5; }
  reset() { if (this.a) { this.a.x.npc=null; if (this.a.dernier) this.G.approches.delete(this.a.env); } this.a=null; this.t=25; if (this.di) this.di.x.direct=0; this.di=null; this.td=5; }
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
  poser(x,p,D,v=VITESSE,duree=DUREE,M=null) { if (this.a) this.a.x.npc=null; const s=this.taille(x,p); this.a=x.npc={ x,p:[...p],D,v,s,duree,t:0,ph:random()*PI*2,yaw:Math.atan2(-D[0],-D[1]),E:this.eng.clarte(x.type),g:1,vis:false,seed:0,M,k:v?1:0,etat:'marche',tb:0 }; this.son(.5); }
  son(k) { const [pan,d]=this.pan(this.a.x===this.G.inst?this.a.p:this.monde()||this.a.p); this.snd.accroc(pan,k/(1+d*.05)); }
  monde() { const a=this.a; return a.M?app(a.M,a.p):null; }
  // position du joueur dans le lieu du cameraman
  joueur() { const a=this.a, G=this.G; return a.x===G.inst?G.pos:a.M?app(inv(a.M),G.pos):null; }
  tourner(j,r) { const a=this.a, v=Math.atan2(-(j[0]-a.p[0]),-(j[2]-a.p[2])); a.yaw+=((v-a.yaw+3*PI)%(2*PI)+2*PI)%(2*PI)*r-PI*r; }
  update(dt) { const G=this.G, a=this.a; if (!G.bande) return; this.direct(dt);
    if (!a) { if (!G.calm || G.ordi || /^e(Out|Home)$/.test(G.inst.type) || !G.cam) return; this.t-=dt; if (this.t<0) { const b=this.chercher(); if (b) { this.poser(b.x,b.p,b.D,VITESSE,DUREE,b.M); this.t=G.approches.has(this.eng.cells[b.x.type].env)?45+random()*60:28+random()*32; } else this.t=.4; } return; }
    if (G.state!=='play') return; a.t+=dt; a.tb+=dt; const j=this.joueur(), d=j?hypot(j[0]-a.p[0],j[2]-a.p[2]):1e9, n=floor(a.t*24); a.seed=floor(a.t*16); this[a.etat](a,dt,j,d,n); }
  passer(etat) { this.a.etat=etat; this.a.tb=0; }
  avancer(a,dt) { const l=a.v*a.k*a.s*dt; a.p[0]+=a.D[0]*l; a.p[2]+=a.D[1]*l; const y=this.floorAt(this.eng.cells[a.x.type],a.p[0],a.p[2],a.p[1],a.x); if (y>-1e8) a.p[1]+=(y-a.p[1])*min(1,dt*10); const n=floor(a.ph/PI); a.ph+=a.v*a.k*dt/PAS*PI; if (floor(a.ph/PI)>n) { const w=a.x===this.G.inst?a.p:this.monde(); if (w) { const [pan,d]=this.pan(w); this.snd.pasLoin(this.eng.cells[a.x.type].step,pan,1/(1+d*.16)); } } }
  // il marche ; si on vient vers lui, il s'arrete, se tourne et attend
  marche(a,dt,j,d,n) { const G=this.G; a.k+=((a.v&&a.t<DUREE-.2?1:0)-a.k)*min(1,dt*7); this.avancer(a,dt); const w=a.x===G.inst?a.p:this.monde(); if (w && a.t>.3) { const dx=w[0]-G.pos[0], dz=w[2]-G.pos[2], l=hypot(dx,dz)||1, va=(G.vel[0]*dx+G.vel[1]*dz)/l/(G.te||1); if (va>1.2 && a.t<9 && a.t>a.duree-.7 && a.t<a.duree-.45) a.duree=a.t+.7; }
    if (j && a.k<.4) this.tourner(j,min(1,dt*4)); const f=a.duree; if (!a.fin && a.t>.3 && d<1.9*a.s && abs(j[1]-a.p[1])<1) { this.atteint(a); return; }
    if (!a.fin && a.t>f-.45) { a.fin=1; this.son(1); }
    a.g=a.t<.3?1-a.t/.3*.75:a.t<f-.45?(h1(floor(a.t*7))>.8?.55:.2):a.t<f?.35+.65*(a.t-f+.45)/.45:max(0,1-(a.t-f)/FONDU);
    a.vis=a.t>.08&&a.t<f&&!(a.t<.3&&h1(n)<.4)&&!(a.t>f-.4&&h1(n+9)<(a.t-f+.4)*1.7); if (a.t>f+FONDU) this.partir(!a.vu2); }
  partir(indice) { this.a.x.npc=null; this.a=null; if (indice && !this.dit && !this.G.approches.size) { this.dit=1; this.say('Il ne reste que si tu marches vers lui.',6); } }
  atteint(a) { const G=this.G, env=this.eng.cells[a.x.type].env; a.vu2=1; a.dernier=false; if (ORDER.includes(env) && !G.approches.has(env)) { G.approches.add(env); const n=G.approches.size; a.env=env; if (n===4) { a.dernier=true; this.say(''); } else { G.noter(); this.say(n===3?`Il t’a vu. Il ne manque plus que : ${NAMES[ORDER.find(s=>!G.approches.has(s))]}.`:`Il t’a vu. ${n} lieu${n>1?'x':''} sur 4.`,6); } } this.passer('face'); }
  face(a,dt,j,d,n) { a.k+=(0-a.k)*min(1,dt*9); if (j) this.tourner(j,min(1,dt*8)); a.vis=true; a.g=h1(floor(a.t*7))>.8?.45:.12; if (a.tb>1.3) { this.son(1); if (a.dernier) this.passer('bascule'); else { a.v=a.k=0; a.t=1; a.duree=1.45; a.fin=1; this.passer('marche'); } } }
  // l'image lache ; quand elle revient, la camera est au sol et il n'a plus rien dans les mains
  bascule(a,dt,j,d,n) { a.g=a.tb<.25?.4+a.tb*2.4:a.tb<.7?1:max(0,1-(a.tb-.7)/.5); if (!a.nu && a.tb>.45) { this.eng.preparer(); a.nu=true; const J=j||[a.p[0]-sin(a.yaw),0,a.p[2]-cos(a.yaw)], b=Math.atan2(J[0]-a.p[0],J[2]-a.p[2]); for (const e of [0,.5,-.5,1,-1,1.6,-1.6,2.4,-2.4,PI]) { const p=[a.p[0]+sin(b+e)*.55,a.p[1],a.p[2]+cos(b+e)*.55], q=[...p]; this.collide(a.x,q,.16,true); a.cam={ p,yaw:b+e }; if (hypot(q[0]-p[0],q[2]-p[2])<.005) break; } this.snd.sting(); } a.vis=!(a.tb>.2&&a.tb<.8&&h1(n)<.45); if (a.tb>1.2) this.passer('scene'); }
  scene(a,dt,j,d) { const G=this.G; a.vis=true; a.g=a.tb%5.3>5.15?.4:0; if (j) this.tourner(j,min(1,dt*1.6)); this.ecarter(a,j,d); a.perdu=(a.vu||0)<(this.eng.frame||0)-3?(a.perdu||0)+dt:0; if (a.perdu>25) { G.approches.delete(a.env); this.t=8; this.partir(); } } // laisse la : il reviendra
  ecarter(a,j,d) { if (a.x!==this.G.inst || d>.62 || d<1e-4) return; const p=this.G.pos, q=[a.p[0]+(p[0]-a.p[0])/d*.62,p[1],a.p[2]+(p[2]-a.p[2])/d*.62]; this.collide(a.x,q,.27); p[0]=q[0]; p[2]=q[2]; }
  cible(test) { const a=this.a; if (a?.etat==='scene' && a.x===this.G.inst) test(a.cam.p,1.8,{ camera:1, pr:1, cs:.5 }); }
  // le compteur repart de zero ; a sa place, une ombre se leve
  prendre() { const G=this.G, a=this.a; a.cam=null; G.time0=G.time; this.snd.tape(); this.bande(); if (G.approches.size===4) this.passer('prise'); }
  prise(a,dt,j,d,n) { const G=this.G, t=a.tb; if (j) this.tourner(j,min(1,dt*3)); this.ecarter(a,j,d); a.g=t<.9?0:t<1.5?(t-.9)/.6:max(0,1-(t-1.5)/.5); if (!a.son && t>.9) { a.son=1; this.son(1); } a.vis=t<1.5&&!(t>1&&h1(n)<(t-1)*1.6); if (!a.ombre && t>1.45) { a.ombre=1; if (!a.x.variants.includes('fig')) a.x.variants.push('fig'); a.x.ombre={ vie:.25,but:1,pos:[...a.p] }; this.snd.sting(); } G.flash=t>4?-min(1.6,(t-4)*1.25):0; if (t>5.4) { a.x.npc=null; this.a=null; this.finir(); } }
  // ---------- teles : quelques secondes de direct, filmees depuis un endroit ou il n'y a personne quand on se retourne
  direct(dt) { const G=this.G, x=G.inst, c=this.eng.cells[x.type], ok=!x.live && !x.tvOff && (c.spots?.tv || x.type==='mTele'); let o=this.di; if (o && (!ok || o.x!==x)) { o.x.direct=0; o=this.di=null; this.td=5; } if (!ok) { this.td=max(this.td,4); return; } if (G.state!=='play') return;
    if (!o) { this.td-=dt; if (this.td<0) { const p=this.poste(x); if (!p) { this.td=1.5; return; } const E=this.eng.clarte(x.type), e=(E[0]+E[1]+E[2])/3; x.directK=min(7,.13/max(.004,e*max(.05,x.gain??1))); this.di={ x,p,t:0,d:3.6+random()*2.6 }; if (c.spots?.tv) { const [pan,d]=this.pan(c.spots.tv); this.snd.accroc(pan,.6/(1+d*.2)); } else this.snd.accroc(0,.5); } return; }
    o.t+=dt; x.direct=max(0,min(1,o.t/.35,(o.d-o.t)/.35)); if (o.t>o.d) { x.direct=0; this.di=null; this.td=9+random()*14; } }
  poste(x) { const G=this.G, c=this.eng.cells[x.type], L=this.murs(x); let best=null, bs=-9; for (let i=0;i<70;i++) { const a=random()*PI*2, r=1.4+random()*2.8, p=[G.pos[0]+sin(a)*r,G.pos[1],G.pos[2]+cos(a)*r], y=this.floorAt(c,p[0],p[2],p[1]+.3,x), q=[...p]; if (abs(y-p[1])>.5) continue; this.collide(x,q,.2,true); if (hypot(q[0]-p[0],q[2]-p[2])>.004 || !this.libre(L,[p[0],p[1]+1.6,p[2]],[G.pos[0],G.pos[1]+1.2,G.pos[2]])) continue; const dv=-sin(a)*sin(G.yaw)-cos(a)*cos(G.yaw), s=min(r,3)*.5-max(0,dv+.2)*2+random()*.3; if (s>bs) { bs=s; best=p; } } return best; }
  vue(cam) { const o=this.di, G=this.G; if (!o || o.x!==G.inst) return null; const t=G.time, dx=G.pos[0]-o.p[0], dz=G.pos[2]-o.p[2], d=hypot(dx,dz)||1; return { inst:o.x, eye:[o.p[0]+sin(t*1.3)*.012,o.p[1]+1.6+sin(t*2.1)*.008,o.p[2]], yaw:Math.atan2(-dx,-dz)+sin(t*.9)*.03, pitch:Math.atan2(-.55,d)+sin(t*1.7)*.012, fov:.98, me:{ p:[...G.pos] } }; }
}
