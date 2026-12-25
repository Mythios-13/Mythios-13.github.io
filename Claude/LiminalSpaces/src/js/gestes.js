// Ce que le joueur peut toucher en plus des portes et des cassettes : lumieres, tableaux, ascenseurs, matelas, miroir, chasse d'eau,
// bouee, echelles, fontaine, ordinateurs. L'etat est porte par chaque lieu (inst) et repart a zero avec le monde.
import { CADRES, MIROIR, FONTAINE, ORDIS } from './objets.js';
import { Ordi } from './ordi.js';
import { apparition } from './world.js';
const { sin, cos, hypot, PI, abs, min, max, random, asin } = Math;
const alea=(a,b)=>a+(b-a)*random(), clamp=(v,a,b)=>max(a,min(b,v)), doux=t=>t*t*(3-2*t);
// matrices 4x4 en colonnes
const mul=(a,b)=>{ const o=new Float32Array(16); for (let i=0;i<4;i++) for (let j=0;j<4;j++) { let s=0; for (let k=0;k<4;k++) s+=a[k*4+j]*b[i*4+k]; o[i*4+j]=s; } return o; };
const tr=(x,y,z)=>new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]);
const autour=([x,y,z],an,p)=>{ const c=cos(an), s=sin(an), k=1-c, R=new Float32Array([c+x*x*k,y*x*k+z*s,z*x*k-y*s,0, x*y*k-z*s,c+y*y*k,z*y*k+x*s,0, x*z*k+y*s,y*z*k-x*s,c+z*z*k,0, 0,0,0,1]); return mul(tr(...p),mul(R,tr(-p[0],-p[1],-p[2]))); };
const INTER=[-.36,1.2,0], BOUTONS=[0,1.12,0], CHASSE=[-2.75,.7,2.35], ECHELLES=[1,-1], BASE=[-2,0,1.1];
export class Gestes {
  // o : { G, snd, collide, floorAt, pan(p) -> [cote, distance], ripple(x,z,force), fig(), quitter() }
  constructor(o) { Object.assign(this,o); this.ordi=new Ordi(k=>this.programme(k),k=>this.snd.clavier(k)); }
  get I() { return this.G.I; }
  reset() { this.ordi.reset(); this.poste=null; this.zoom=0; this.miT=0; this.miOmbre=0; this.monte=null; this.G.ordi=null; }
  cadres(x) { const v=this.G.eng.cells[x.type]; const L=CADRES[x.type]||(v.cadre?CADRES.hRoomA:null); return L&&L.map(d=>{ const s=v.cadre||{ dx:0,dz:0 }, b=d.b; return { ...d, x0:[(b[0]+b[3])/2+s.dx,(b[1]+b[4])/2,(b[2]+b[5])/2+s.dz], hh:(b[4]-b[1])/2-.01, lg:max(b[3]-b[0],b[5]-b[2])/2 }; }); }
  // ---------- choix de la cible, dans la meme liste que les portes
  cibles(test) { const G=this.G, x=G.inst, c=G.eng.cells[x.type], I=this.I;
    if (c.lampe) test(INTER,1.3,{ lampe:1, pr:.15, cs:.8 });
    if (c.miroir) test(CHASSE,1.15,{ chasse:1, pr:.2, cs:.75 });
    for (const d of this.cadres(x)||[]) if (!(x.tab?.[d.nom]?.n>=3) && G.pitch>-.3) test(d.x0,/hSalon|hRoom/.test(x.type)?2.6:1.75,{ cadre:d, cs:.88, pr:x.type==='hTee'&&G.pitch>-.12?.7:0 });
    if (x===I.lobby) test(BOUTONS,1.4,{ lift:1, cs:.8 });
    if (c.mobiles?.some(m=>m.nom==='matelas') && !x.matelas) test([1.75,.7,clamp(G.pos[2],2.5,3.9)],1.5,{ matelas:1, cs:.7 });
    if (x===I.pHall && x.variants.includes('buoy')) { const b=this.bouee(x); test([b.x,G.pos[1],b.z],1.9,{ bouee:b, cs:.7 }); if (G.wet && !this.monte) for (const s of ECHELLES) test([9.4,G.pos[1],s*4.75],1.1,{ echelle:s, cs:.5 }); }
    if (x===I.mAtr) test(FONTAINE.bouton,1.5,{ fontaine:1, cs:.8, pr:.1 });
    (ORDIS[x.type]||[]).forEach((o,k)=>{ if ((G.pos[2]-o.p[2])*o.s>0) test([o.p[0],1,o.p[2]],1.7,{ ordi:k, cs:.8, pr:.1 }); }); }
  label(t) { const x=this.G.inst; return t.lampe ? ((x.lumTo??1)?'E  ÉTEINDRE LA LUMIÈRE':'E  ALLUMER LA LUMIÈRE') : t.chasse ? 'E  TIRER LA CHASSE' : t.cadre ? 'E  TOUCHER LE TABLEAU' : t.lift ? (this.I.lobby.lift?'ASCENSEUR EN ROUTE':'E  APPELER L’ASCENSEUR') : t.matelas ? 'E  FAIRE TOMBER LE MATELAS' : t.bouee ? 'E  POUSSER LA BOUÉE' : t.echelle ? 'E  SORTIR DE L’EAU' : t.fontaine ? (x.jets?'E  ARRÊTER LA FONTAINE':'E  ALLUMER LA FONTAINE') : t.ordi!==undefined ? 'E  UTILISER L’ORDINATEUR' : null; }
  // renvoie vrai si la cible etait pour nous
  agir(t) { const G=this.G, x=G.inst, snd=this.snd;
    if (t.lampe) { x.lumTo=(x.lumTo??1)?0:1; snd.inter(this.pan(INTER)[0]); }
    else if (t.chasse) { if (!(x.chasse>G.time)) { x.chasse=G.time+6; snd.chasse(this.pan(CHASSE)[0]); } }
    else if (t.cadre) this.pousser(x,t.cadre);
    else if (t.lift) { if (!x.lift) { const s=random()<.5?-1:1; x.lift={ t:0, x:s*2.2, k:0 }; snd.ascenseur(this.pan([s*2.2,0,0])[0]); } }
    else if (t.matelas) { x.matelas={ a:0, v:.35 }; snd.froisse(this.pan([1.7,0,3.2])[0]); }
    else if (t.bouee) { const b=t.bouee, dx=b.x-G.pos[0], dz=b.z-G.pos[2], l=hypot(dx,dz)||1, f=[-sin(G.yaw),-cos(G.yaw)]; b.vx+=(dx/l+f[0])*.75; b.vz+=(dz/l+f[1])*.75; b.va+=alea(-.8,.8); snd.eau(.5,this.pan([b.x,0,b.z])[0]); this.ripple(b.x,b.z,1.2); }
    else if (t.echelle) this.grimper(t.echelle);
    else if (t.fontaine) { x.jets=!x.jets; x.niveau??=0; snd.inter(this.pan(FONTAINE.bouton)[0]); }
    else if (t.ordi!==undefined) this.allumer(x,ORDIS[x.type][t.ordi]);
    else return false; return true; }
  // sans cible, dans l'eau : une gerbe devant soi, au niveau de la surface
  eclabousser() { const G=this.G, W=G.eng.cells[G.inst.type].water; if (!W || !G.wet || (this.plouf>G.time)) return; this.plouf=G.time+.28; const f=[-sin(G.yaw),-cos(G.yaw)], l=max(.8,(G.pos[1]+1.62-W.y)*1.7), p=[G.pos[0]+f[0]*l,W.y,G.pos[2]+f[1]*l]; this.collide(G.inst,p,.1); this.gerbe(G.inst,p,f,1); this.ripple(p[0],p[2],1.5); this.snd.eau(1,0); if (random()<.6) G.lens.speck(); }
  gerbe(x,p,f,k) { const g=x.gain??1; for (let i=0;i<95*k;i++) { const a=random()*2*PI, r=random(), v=alea(.4,1.5)*k; this.G.eng.parts.add(x,{ p:[p[0]+cos(a)*r*.18,p[1],p[2]+sin(a)*r*.18], v:[cos(a)*v*.75+f[0]*alea(.2,1.6),alea(1.2,3.7)*(1-r*.35)*k,sin(a)*v*.75+f[1]*alea(.2,1.6)], d:1.3, s:alea(.004,.014), l:.022, c:[.42*g,.50*g,.49*g,.42], sol:[p[1]-.02,0] }); } }
  // ---------- tableaux
  pousser(x,d) { const T=x.tab||(x.tab={}), e=T[d.nom]||(T[d.nom]={ n:0, a:0, va:0, to:0, t:0, y:0, vy:0 }); x.mob||={}; e.n++; e.d=d; const s=e.to?-Math.sign(e.to):(random()<.5?-1:1); e.to=s*(e.n===1?alea(.08,.14):alea(.22,.32)); const [p]=this.pan(d.x0); if (e.n>=3) { e.chute=true; this.snd.cadre('lache',p); } else this.snd.cadre('frotte',p); }
  tableaux(x,dt) { for (const k in x.tab) { const e=x.tab[k], d=e.d; if (e.fini) continue; const n=d.n, t=[n[2],0,-n[0]], sol=d.h+.012; e.va+=((e.to-e.a)*70-e.va*(e.chute?9:6))*dt; e.a+=e.va*dt; const [cx,cy,cz]=d.x0; let M;
      if (!e.chute) { M=autour(n,e.a,[cx,cy+d.hh,cz]); if (abs(e.va)<.001&&abs(e.a-e.to)<.0005) e.va=0; }
      else { const lev=abs(sin(e.a))*d.lg+cos(e.a)*d.hh, bas=cy-sol-lev; e.vy+=9.8*dt; e.y+=e.vy*dt; if (e.y>bas) { if (!e.choc) { e.choc=1; this.snd.cadre('tombe',this.pan(d.x0)[0]); e.to=Math.sign(e.a||1)*.035; } e.y=bas; e.vy*=-.22; if (abs(e.vy)<.25) e.vy=0; } if (e.choc) { e.t+=dt; if (e.t>1.6) e.fini=true; }
        const s=min(1,e.y/max(.05,bas)), h=d.hh*2, ec=min(.13,h*.3)*s, la=asin(min(.9,ec/h)); // le bas s'ecarte du mur, le haut y reste appuye
        const R=autour(n,e.a,[cx,cy,cz]), pied=[cx,cy-d.hh,cz]; M=mul(tr(n[0]*ec,-e.y,n[2]*ec),mul(autour([-t[0],0,-t[2]],la*(n[2]*-t[0]+n[0]*t[2]>0?1:-1),pied),R)); }
      x.mob[k]=M; } }
  // ---------- ascenseur : il monte, il sonne, la porte force et n'ouvre pas
  ascenseur(x,dt) { const e=x.lift; if (!e) return; e.t+=dt; x.eclat=1; if (e.t>13) { x.lift=null; return; } const t=e.t-6.6; if (t<0||t>4.6) return; e.k-=dt; const P=this.G.eng.parts;
    if (e.k<0) { e.k=alea(.16,.62); e.f=alea(.07,.15); e.y=alea(.25,2.0); const pn=this.pan([e.x,0,0]); this.snd.etincelle(pn[0],1/(1+pn[1]*.2)); for (let i=0,N=alea(26,60)|0;i<N;i++) { const a=alea(-1.25,1.25), v=alea(.8,4.2); P.add(x,{ p:[e.x+alea(-.006,.006),e.y+alea(-.05,.05),-.07], v:[sin(a)*v,alea(-1.2,2.6),cos(a)*v*.8], d:alea(.25,1.1), s:alea(.0016,.0034), l:.03, c:[16,9.5,3.8,0], froid:1, g:8, sol:[.012,.42] }); } }
    if (e.f>0) { e.f-=dt; x.eclat=1+random()*.7; for (let i=0;i<4;i++) P.add(x,{ p:[e.x,clamp(e.y+alea(-.55,.55),.05,2.1),-.075], v:[0,.01,0], d:.05, s:alea(.02,.07), l:0, g:0, c:[5,6.2,8.5,0] }); P.add(x,{ p:[e.x,e.y,.16], v:[0,.01,0], d:.05, s:.24, l:0, g:0, c:[.05,.06,.09,0] }); } }
  // ---------- matelas : pivote sur son arete basse
  tomber(x,dt) { const e=x.matelas; if (!e||e.fini) return; const P=[1.77,.02,3.2]; e.v+=(1.1+6*sin(e.a))*dt; e.a+=e.v*dt; const F=PI/2; if (e.a>=F) { if (!e.n) { this.snd.matelas(this.pan(P)[0]); if (this.G.inst===x) this.G.shake=.35; } e.n=(e.n||0)+1; e.a=F; e.v*=-.16; if (e.n>3) { e.v=0; e.fini=true; } } x.mob||={}; x.mob.matelas=autour([0,0,1],e.a,P); if (!x.sansCols) { x.sansCols=[12,13,14,15]; x.sols=[[.37,2.25,1.77,4.15,.2,.2,1]]; } x.mob.matelas.E=[.125,.092,.055]; x.mob.matelas.k=min(1,e.a/.7); x.trace=[2.25,4.15,1.4,min(1,e.a/1.2)]; if (e.fini) x.ombres=[[1.07,3.2,1.0,1.2,1,0,.5]]; }
  // ---------- bouee
  bouee(x) { return x.bouee||(x.bouee={ x:BASE[0], z:BASE[2], vx:0, vz:0, a:0, va:0, M:null }); }
  flotter(x,dt) { const b=this.bouee(x), G=this.G, f=Math.exp(-dt*.55); b.vx*=f; b.vz*=f; b.va*=Math.exp(-dt*.7); b.vx+=sin(G.time*.13)*.004*dt; b.x+=b.vx*dt; b.z+=b.vz*dt; b.a+=b.va*dt;
    if (G.inst===x && G.wet) { const dx=b.x-G.pos[0], dz=b.z-G.pos[2], d=hypot(dx,dz)||1, o=.78-d; if (o>0) { b.x+=dx/d*o; b.z+=dz/d*o; const v=max(0,(G.vel[0]*dx+G.vel[1]*dz)/d); b.vx=max(abs(b.vx),v*.8)*dx/d; b.vz=max(abs(b.vz),v*.8)*dz/d; b.va+=(random()-.5)*.1; } }
    if (b.x<-9||b.x>9.5) { b.x=clamp(b.x,-9,9.5); b.vx*=-.5; } if (abs(b.z)>4.1) { b.z=clamp(b.z,-4.1,4.1); b.vz*=-.5; }
    const v=min(1,hypot(b.vx,b.vz)), y=sin(G.time*1.3)*.008; const M=mul(tr(b.x,y,b.z),mul(autour([0,1,0],b.a,[0,0,0]),mul(autour([1,0,0],sin(G.time*1.1)*.02+v*.03,[0,0,0]),tr(-BASE[0],0,-BASE[2])))); b.M=M; }
  // ---------- echelle de la piscine : on y monte en s'y avancant, ou avec l'action
  grimper(s) { const G=this.G; this.monte={ t:0, s, de:[...G.pos] }; G.vel=[0,0]; this.snd.eau(.7,0); this.k=0; }
  echelle(dt) { const G=this.G, x=G.inst, m=this.monte;
    if (!m) { if (x!==this.I.pHall || !G.wet || G.state!=='play') return false; for (const s of ECHELLES) if (abs(G.pos[0]-9.4)<.5 && G.pos[2]*s>4.1 && G.veut && G.veut[1]*s>1) { this.grimper(s); return true; } return false; }
    m.t+=dt/2.1; const t=min(1,m.t), a=doux(clamp(t/.72,0,1)), b=doux(clamp((t-.66)/.34,0,1)), z0=m.s*4.27; const z=m.de[2]+(z0-m.de[2])*doux(clamp(t/.2,0,1))+(m.s*5.25-z0)*b; const x0=m.de[0]+(9.4-m.de[0])*doux(clamp(t/.25,0,1)); G.pos=[x0,m.de[1]*(1-a),z]; G.y=G.pos[1]; G.vel=[0,0]; const e=(t/.72*5)|0; if (e>this.k && t<.72) { this.k=e; this.snd.barreau(); if (e<4) this.ripple(x0,z,1.4); } if (t>.4&&t<.9&&random()<dt*30) this.G.eng.parts.add(x,{ p:[x0+alea(-.25,.25),G.pos[1]+alea(.1,.9),z-m.s*.1], v:[0,-.4,0], d:.8, s:.005, l:.03, c:[.4,.48,.47,.4], sol:[-.05,0] }); if (t>=1) { this.monte=null; G.wet=false; } return true; }
  // ---------- fontaine
  fontaine(x,dt) { const F=FONTAINE, on=!!x.jets; if (x.niveau===undefined) return; x.debit=clamp((x.debit||0)+(on?dt/1.4:-dt/.7),0,1); x.niveau=clamp(x.niveau+(on&&x.debit>.5?dt/16:on?0:-dt/22),0,1); const q=x.debit, y=F.y0+(F.y1-F.y0)*x.niveau; x.vas=clamp((x.vas||0)+(on?dt/1.6:-dt/9),0,1);
    x.bassins=[]; if (x.niveau>.003) x.bassins.push([F.x,y,F.z,F.r,x.vas>.9?q:0]); if (x.vas>.01) x.bassins.push([F.x,1.085+.075*x.vas,F.z,F.vasque,0]); if (!x.bassins.length) { x.bassins=null; if (!on) { x.niveau=undefined; return; } }
    if (q<=0 || (x.seen||0)<(this.G.eng.frame||0)-3) return; const P=this.G.eng.parts, g=x.gain??1, c=[.30*g,.33*g,.35*g,.34]; const N=(r)=>{ const n=r*dt; return (n|0)+(random()<n%1?1:0); };
    for (let i=N(420*q);i--;) { const a=random()*2*PI, v=random()*.34; P.add(x,{ p:[F.x,1.17+random()*.06,F.z], v:[cos(a)*v,(4.1+random()*.5)*(.35+.65*q),sin(a)*v], d:1.3, s:alea(.006,.017), l:.03, c, sol:[1.15,random()<.12?.25:0] }); }
    if (x.vas>.9) for (let i=N(1150*q);i--;) { const a=random()*2*PI, w=sin(a*9)*.5+sin(a*23+1)*.5; if (w<random()*1.1-.75) continue; P.add(x,{ p:[F.x+cos(a)*.845,1.16-random()*.05,F.z+sin(a)*.845], v:[cos(a)*alea(.18,.34),-.1,sin(a)*alea(.18,.34)], d:.9, s:alea(.006,.015), l:.05, c, sol:[y,random()<.10?.22:0] }); } }
  // volume et position du bruit d'eau de la fontaine
  bruit() { const G=this.G, x=this.I.mAtr; if (G.inst!==x || !x.debit) return null; const [p,d]=this.pan([FONTAINE.x,0,FONTAINE.z]); return [x.debit*.34/(1+d*.22),p]; }
  // ---------- miroir : le reflet du joueur ; apres trente secondes, une seconde de silhouette. Apres « Fin de bande », c'est l'inverse.
  miroir(dt) { const G=this.G, x=G.inst, c=G.eng.cells[x.type]; this.reflet=null; if (!c.miroir) { this.miT=0; return; } x.mob||={}; if (G.pos[0]>.4) { this.miT=0; return; } const s=G.syaw??G.yaw, f=[-sin(s),-cos(s)], dx=MIROIR.x-G.pos[0], dz=MIROIR.z-G.pos[2], d=hypot(dx,dz)||1; const devant=G.pos[0]<-2.2 && d<2 && (dx*f[0]+dz*f[1])/d>.7;
    if (this.miOmbre>0) { this.miOmbre-=dt; if (this.miOmbre<=0) this.snd.zap(); } else if (G.state==='play') { this.miT=devant?this.miT+dt:max(0,this.miT-dt*4); if (this.miT>=30) { this.miT=0; this.miOmbre=1; this.snd.sting(); } }
    this.reflet={ p:[G.pos[0]-f[0]*.30,G.pos[1],G.pos[2]-f[1]*.30], yaw:s, ombre:!!G.bande!==(this.miOmbre>0) }; }
  // ---------- ordinateur
  allumer(x,o) { const G=this.G; this.poste=o; G.ordi=x; G.vel=[0,0]; G.keys={}; G.zoomTo=false; this.ordi.on=true; this.ordi.sale=true; this.snd.clavier('allume'); this.saisie?.(true); }
  quitter() { const G=this.G; if (!G.ordi) return; G.ordi=null; G.keys={}; this.ordi.on=false; this.ordi.s=''; this.ordi.sale=true; this.saisie?.(false); }
  touche(k) { if (k==='Escape' || this.ordi.touche(k)==='quitter') this.quitter(); }
  programme(k) { const I=this.I, G=this.G; if (k==='on'||k==='off') { for (const x of I.off) x.lumTo=k==='on'?1:0; this.snd.power(); return [k==='on'?'Éclairage : MARCHE':'Éclairage : ARRÊT']; } if (k==='tel') { G.answered=null; G.rg=0; return ['Appel du poste 14…']; } if (k==='ombre') { this.fin=G.time+1.5; return ['Il est derrière toi.']; } return ['']; }
  surgir() { // a quelques metres, dans la piece, en vue directe si possible
    const G=this.G, x=G.inst; let best=null, bs=-1; for (let i=0;i<260;i++) { const p=[alea(-3.6,3.6),0,alea(-3.6,3.6)], q=[...p], d=hypot(p[0]-G.pos[0],p[2]-G.pos[2]); if (d<3||d>6.5) continue; this.collide(x,q,.4,true); if (hypot(q[0]-p[0],q[2]-p[2])>.01) continue; let libre=1; for (let k=1;k<12&&libre;k++) { const r=[G.pos[0]+(p[0]-G.pos[0])*k/12,0,G.pos[2]+(p[2]-G.pos[2])*k/12], s=[...r]; this.collide(x,s,.08,true); if (hypot(s[0]-r[0],s[2]-r[2])>.005) libre=0; } const n=libre*10-abs(d-4.6); if (n>bs) { bs=n; best=p; } } if (best && G.bande) { const dx=G.pos[0]-best[0], dz=G.pos[2]-best[2], d=hypot(dx,dz)||1; G.film.poser(x,best,[dx/d,dz/d],0,2.6); } else if (best) apparition(this.I,x,best); return best; }
  // ---------- a chaque image
  update(dt) { const G=this.G, I=this.I; for (const x of I.all) { if (x.tab) this.tableaux(x,dt); if (x.matelas) this.tomber(x,dt); } this.ascenseur(I.lobby,dt); this.flotter(I.pHall,dt); this.fontaine(I.mAtr,dt); this.miroir(dt);
    if (this.fin && G.time>this.fin) { this.fin=0; this.quitter(); if (G.eng.cells[G.inst.type].env==='office') { this.surgir(); G.event('power'); I.out={ x:G.inst, t:G.time+.45 }; } }
    this.zoom+=((G.ordi?1:0)-this.zoom)*(1-Math.exp(-dt*5)); if (this.zoom<.002) this.zoom=0; if (this.ordi.dessiner(G.time)) G.eng.setTerm(this.ordi.c); G.eng.parts.update(I.all,dt); }
  // camera : glisse jusqu'a l'ecran
  camera(cam) { cam.miroir=this.reflet; const k=this.zoom&&this.poste?doux(this.zoom):0; if (!k) return; const { p,s }=this.poste, D=.33, e=[p[0],p[1],p[2]+s*D], m=(a,b)=>a+(b-a)*k; let y=s>0?0:PI; y=cam.yaw+(((y-cam.yaw)%(2*PI)+3*PI)%(2*PI)-PI)*k; cam.eye=cam.eye.map((v,i)=>m(v,e[i])); cam.yaw=y; cam.pitch=m(cam.pitch,0); cam.roll*=1-k*.8; cam.fov=m(cam.fov,42*PI/180); }
}
