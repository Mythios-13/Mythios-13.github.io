import { Engine, QUALITY, app, inv, through } from './engine.js';
import { buildWorld, rules, ORDER, NAMES, TAPES } from './world.js';
import { Sound } from './audio.js';
import { Lens } from './lens.js';
import { Mannequins } from './mannequins.js';
import { Gestes } from './gestes.js';
const $ = s => document.querySelector(s); const canvas = $('#c');
const store = { get(){ try { return JSON.parse(localStorage.getItem('hors-saison')||'{}'); } catch { return {}; } }, set(v){ try { localStorage.setItem('hors-saison',JSON.stringify(v)); } catch {} } };
const opt = Object.assign({ ca:true, crt:true, gl:true, bob:true, osd:true, ratio:true, sens:1, vol:.8, q:null }, store.get());
const G = window.G = { pos:[0,0,0], yaw:0, pitch:0, vel:[0,0], keys:{}, state:'load', time:0, zoom:0, bobT:0, msg:null, opt };
let eng, I, mann, ges; const snd = G.snd = new Sound(), lens = G.lens = new Lens(); G.app = app;
const save = { get(){ try { return JSON.parse(localStorage.getItem('hors-saison-cassettes')||'[]'); } catch { return []; } }, set(){ try { localStorage.setItem('hors-saison-cassettes',JSON.stringify([...G.found])); } catch {} } };
G.fini = (()=>{ try { return !!localStorage.getItem('hors-saison-fini'); } catch { return false; } })();
// parties finies : comptees en quittant le quatrieme lieu, avant meme l'ecran de fin
G.parties = (()=>{ try { return Math.max(+localStorage.getItem('hors-saison-parties')||0, G.fini?1:0); } catch { return 0; } })(); G.fini ||= G.parties>0;
const compter = () => { if (G.compte) return; G.compte=true; G.parties++; G.fini=true; try { localStorage.setItem('hors-saison-parties',G.parties); localStorage.setItem('hors-saison-fini','1'); } catch {} };
G.found = new Set(save.get().filter(i => i>=0 && i<TAPES.length));
const fail = e => { console.error(e); $('#bar').hidden = true; $('#status').textContent = /WebGL|EXT_/.test(e.message) ? 'Ce navigateur ne peut pas afficher le jeu : WebGL 2 est désactivé ou absent.' : 'Le chargement a échoué. Recharge la page pour réessayer. (' + e.message + ')'; };
async function boot() {
  eng = G.eng = new Engine(canvas); if (!QUALITY[opt.q]) opt.q = /Apple/i.test(eng.gpu) ? 'm5' : 'rtx'; syncUI();
  await eng.load('dist/', p => { $('#fill').style.width = (p*100).toFixed(1)+'%'; $('#status').textContent = 'Rembobinage… '+Math.round(p*100)+' %'; }, opt.q);
  eng.cells.mShop.spots.tv=[3.35,.95,3.95]; eng.cells.mShop.tvGlow=.72; eng.cells.eHome.tvGlow=.5; mann=G.mann=eng.props=new Mannequins(eng,collide,propSound);
  ges=G.gestes=new Gestes({ G, snd, collide, floorAt, pan:panOf, ripple:onde }); ges.saisie=saisie;
  reset(); G.state = 'menu'; document.body.dataset.state = 'menu'; $('#status').textContent = ''; last = performance.now(); if (!window.NOLOOP) requestAnimationFrame(loop);
}
function reset(space='hotel') { I = G.I = buildWorld(G.found,G.parties); G.compte=false; ges.reset(); eng.setRideau(0); if (eng.tele.reset()) eng.teleUpdate(); G.done = new Set(); go(space); G.time0 = G.time; G.end = null; G.flash = 0; G.sub = null; G.wb = null; lens.d=[]; lens.film=lens.foam=0; }
function go(space) { const [x,p,y]=I.start[space]; G.inst=x; G.pos=[...p]; G.yaw=y; G.syaw=undefined; G.y=undefined; G.pitch=-.03; G.vel=[0,0]; G.crossed=null; I.fig=null; G.t0=G.time; G.wb=null; G.near=0; G.said=0; G.runLock=false; ges.quitter(); ges.zoom=0; ges.monte=null; ges.fin=0; }
G.reset = reset; G.go = go;
// ce qui se passe quand le monde bouge
G.event = (k,a) => { if (k==='slam') snd.slam(); if (k==='power') snd.power(); if (k==='figure') snd.sting(); if (k==='vanish') { snd.zap(); if (opt.gl) gl.ev={ t:.12, k:'tear', d:.5 }; } if (k==='traverse') { const n=G.done.size; if (n>=4) compter(); say(n<4?`${NAMES[a]} : ${n} lieu${n>1?'x':''} sur 4`:'', 4); syncUI(); } };
const say = (t,d=6) => { G.sub = t ? [t,G.time+d] : null; };
// ---------- deplacement
const RP = .27, EYE = 1.62;
function floorAt(c,x,z,y,inst) { let b = -1e9; for (const f of inst?.sols?[...c.floors,...inst.sols]:c.floors) if (x>=f[0]-.02 && x<=f[2]+.02 && z>=f[1]-.02 && z<=f[3]+.02) { const t = f[6] ? (z-f[1])/(f[3]-f[1]) : (x-f[0])/(f[2]-f[0]); const h = f[4]+(f[5]-f[4])*Math.max(0,Math.min(1,t)); if (h<=y+.45 && h>b) b = h; } return b; }
function collide(inst,p,R=RP,all=false) { const c = eng.cells[inst.type]; const segs = inst.sansCols ? c.cols.filter((_,i)=>!inst.sansCols.includes(i)) : [...c.cols]; for (const q of c.portals) if (all || !eng.isOpen(inst,q) || (q.kind==='rideau' && inst.rideau<.8) || (inst.doors[q.name] && inst.doors[q.name].open<.55)) { const a = Math.cos(q.yaw)*q.w/2, b = -Math.sin(q.yaw)*q.w/2, k = .07, nx = Math.sin(q.yaw)*k, nz = Math.cos(q.yaw)*k; segs.push([q.p[0]-a-nx,q.p[2]-b-nz,q.p[0]+a-nx,q.p[2]+b-nz,q.p[1],q.p[1]+q.h]); }
  for (let it=0;it<4;it++) for (const s of segs) { if (s[5]<p[1]+.45 || s[4]>p[1]+1.7) continue; const dx=s[2]-s[0], dz=s[3]-s[1], l2=dx*dx+dz*dz||1e-9; const t=Math.max(0,Math.min(1,((p[0]-s[0])*dx+(p[2]-s[1])*dz)/l2)); const ex=p[0]-s[0]-dx*t, ez=p[2]-s[1]-dz*t, d=Math.hypot(ex,ez); if (d<R && d>1e-6) { p[0]+=ex/d*(R-d); p[2]+=ez/d*(R-d); } } }
const WALK = 2.625, RUN = 5.55;
function move(dt) {
  const k = G.keys; let fx=(k.KeyD||k.ArrowRight?1:0)-(k.KeyA||k.ArrowLeft?1:0), fz=(k.KeyW||k.ArrowUp?1:0)-(k.KeyS||k.ArrowDown?1:0); if (G.stick) { fx+=G.stick[0]; fz-=G.stick[1]; } const l=Math.hypot(fx,fz); if (l>1) { fx/=l; fz/=l; }
  const c0=eng.cells[G.inst.type]; G.wet=c0.water && G.pos[1]<c0.water.y-.1; const run=G.runLock||k.ShiftLeft||k.ShiftRight; const sp=(run?RUN:WALK)*(G.wet?.62:1), s=Math.sin(G.yaw), c=Math.cos(G.yaw); const tx=(fx*c-fz*s)*sp, tz=(-fx*s-fz*c)*sp; G.veut=[tx,tz]; if (ges.echelle(dt)) return; const a=1-Math.exp(-dt*9); G.vel[0]+=(tx-G.vel[0])*a; G.vel[1]+=(tz-G.vel[1])*a;
  const n=Math.max(1,Math.ceil(Math.hypot(...G.vel)*dt/.09)); for (let i=0;i<n;i++) step(dt/n);
  G.stride=(G.stride||0)+Math.hypot(...G.vel)*dt; if (G.stride>(run?1.575:1.11)*(G.wet?.85:1)) { G.stride=0; snd.step(G.wet?'water':c0.step,run); if (G.wet) ripple(.8); }
}
const onde=(x,z,a)=>{ const R=G.rip||(G.rip=new Float32Array(16)); G.ri=((G.ri||0)+1)%4; R.set([x,z,G.time,a],G.ri*4); };
function ripple(a) { const R=G.rip||(G.rip=new Float32Array(16)); G.ri=((G.ri||0)+1)%4; R.set([G.pos[0],G.pos[2],G.time,a],G.ri*4); }
function step(dt) {
  const p0=[...G.pos], p=[G.pos[0]+G.vel[0]*dt,G.pos[1],G.pos[2]+G.vel[1]*dt]; mann.contact(G.inst,p,G.vel); collide(G.inst,p); const c=eng.cells[G.inst.type];
  for (const q of c.portals) { if (!eng.isOpen(G.inst,q)) continue; const nx=Math.sin(q.yaw), nz=Math.cos(q.yaw); const d0=(p0[0]-q.p[0])*nx+(p0[2]-q.p[2])*nz, d1=(p[0]-q.p[0])*nx+(p[2]-q.p[2])*nz; if (d0<=0 && d1>0) { const t=d0/(d0-d1); const lat=((p0[0]+(p[0]-p0[0])*t)-q.p[0])*nz-((p0[2]+(p[2]-p0[2])*t)-q.p[2])*nx; if (Math.abs(lat)>q.w/2 || p[1]<q.p[1]-.5 || p[1]>q.p[1]+q.h) continue;
      const [to,tn]=G.inst.links[q.name]; const T=inv(through(q,eng.cells[to.type].pi[tn])); const np=app(T,p), v=[G.vel[0]*T.c+G.vel[1]*T.s, -G.vel[0]*T.s+G.vel[1]*T.c]; G.crossed={ from:G.inst, p:q.name, to }; G.inst=to; G.pos=np; G.vel=v; const a=Math.atan2(T.s,T.c); G.yaw+=a; G.syaw=(G.syaw??G.yaw-a)+a; if (G.rip) for (let i=0;i<4;i++) { const w=app(T,[G.rip[i*4],0,G.rip[i*4+1]]); G.rip[i*4]=w[0]; G.rip[i*4+1]=w[2]; } G.y=(G.y??0)+T.y; if (q.cut) { lens.soak(); snd.under(); G.shake=.3; } return; } }
  const fl=(x,z,y)=>floorAt(c,x,z,y,G.inst), f=fl(p[0],p[2],p[1]); if (f>-1e8) { if (f<p[1]-.4 && c.water && f<c.water.y) { G.pos=p; snd.hit({ f:500,f2:1700,q:.6,v:.8,d:.8,a:.03,wet:1.2 }); ripple(2.2); lens.splash(1); } p[1]=f; G.pos=p; } else { const q=[p[0],p[1],p0[2]]; if (fl(q[0],q[2],q[1])>-1e8) G.pos=q; else { const r=[p0[0],p[1],p[2]]; if (fl(r[0],r[2],r[1])>-1e8) G.pos=r; } }
}
G.step = move;
// la silhouette marche vers le joueur ; elle passe les portails comme lui. Renvoie « atteint », « perdue » ou rien.
G.suivre = (f,dt) => { let x=f.x, o=x.ombre; if (!o) return; o.pos||=[...eng.cells[x.type].spots.fig]; const vu=(x.seen||0)>=(eng.frame||0)-3; let but=null; if (x===G.inst) but=G.pos; else if (vu && x.M) but=app(inv(x.M),G.cam.eye); if (!but) { f.lost=(f.lost||0)+dt; return f.lost>12?'perdue':undefined; }
  let dx=but[0]-o.pos[0], dz=but[2]-o.pos[2], d=Math.hypot(dx,dz)||1e-6; if (d<1.2) return 'atteint'; f.lost=0; const e=G.cam.eye; let v=1.5; if (vu && x.M) { const w=app(x.M,o.pos), a=w[0]-e[0], b=w[2]-e[2]; if ((-a*Math.sin(G.cam.yaw)-b*Math.cos(G.cam.yaw))/(Math.hypot(a,b)||1)>.75) v=.95; } // un peu plus vite quand on ne la regarde pas
  f.v=(f.v||0)+(v-(f.v||0))*Math.min(1,dt*1.2); const s=f.v*dt, p0=o.pos, p=[p0[0]+dx/d*s,p0[1],p0[2]+dz/d*s]; collide(x,p,.2); const c=eng.cells[x.type];
  for (const q of c.portals) { if (!eng.isOpen(x,q)) continue; const nx=Math.sin(q.yaw), nz=Math.cos(q.yaw), a=(p0[0]-q.p[0])*nx+(p0[2]-q.p[2])*nz, b=(p[0]-q.p[0])*nx+(p[2]-q.p[2])*nz; if (a<=0 && b>0 && Math.abs((p[0]-q.p[0])*nz-(p[2]-q.p[2])*nx)<=q.w/2 && Math.abs(p[1]-q.p[1])<1.5) { const [to,tn]=x.links[q.name], np=app(inv(through(q,eng.cells[to.type].pi[tn])),p); x.variants=x.variants.filter(v=>v!=='fig'); x.ombre=null; if (!to.variants.includes('fig')) to.variants.push('fig'); to.ombre=o; o.pos=np; f.x=to; return; } }
  const y=floorAt(c,p[0],p[2],p[1]); if (y>-1e8) { p[1]+=(y-p[1])*Math.min(1,dt*6); if (Math.hypot(p[0]-p0[0],p[2]-p0[2])<s*.25) { f.bloc=(f.bloc||0)+dt; if (f.bloc>6) return 'atteint'; } else f.bloc=0; o.pos=p; } else { f.bloc=(f.bloc||0)+dt; if (f.bloc>6) return 'atteint'; } };
// ---------- interactions
function target() { const c=eng.cells[G.inst.type]; const f=[-Math.sin(G.yaw),-Math.cos(G.yaw)]; let best=null; const test=(p,max,o)=>{ const dx=p[0]-G.pos[0], dz=p[2]-G.pos[2], d=Math.hypot(dx,dz); if (Math.abs(p[1]-G.pos[1])<2 && d<max && (d<.45 || (dx*f[0]+dz*f[1])/d>(o.cs||.72)) && (!best||d-(o.pr||0)<best.s)) best={ s:d-(o.pr||0), ...o }; };
  for (const q of c.portals) if (q.kind==='door' && !G.inst.hide?.[q.name]) test(q.p,1.5,{ q }); if (G.inst.variants.includes('tape')) test(c.spots.tape,1.7,{ tape:1, pr:.6, cs:.8 }); if (G.inst.props && G.pos[1]<1.2) for (const m of G.inst.props) if (!m.st) test([m.x,0,m.z],1.25,{ mann:m, cs:.8 }); if (c.spots.tv) test(c.spots.tv,1.75,{ tv:1, pr:.2, cs:.86 }); if (G.inst.rideau===0 && !G.inst.rideauTo) test([-3.57,0,Math.max(7.6,Math.min(13.4,G.pos[2]))],1.4,{ rideau:1, cs:.6 }); if (G.inst===I.tele) { const k=eng.tele.pick([G.pos[0],G.pos[1]+EYE,G.pos[2]],G.yaw,G.pitch); if (k>=0) return { tele:k }; } if (c.spots.phone) test(c.spots.phone,1.6,{ phone:1, pr:.4, cs:.8 }); ges.cibles(test); return best; }
const label = t => ges.label(t) || (t.tape ? 'E  PRENDRE LA CASSETTE' : t.phone ? 'E  DÉCROCHER' : t.mann ? 'E  POUSSER' : t.rideau ? 'E  LEVER LE RIDEAU' : t.tele!==undefined ? (eng.tele.tv[t.tele].on ? 'E  ÉTEINDRE LA TÉLÉ' : 'E  ALLUMER LA TÉLÉ') : t.tv ? (G.inst.tvOff ? 'E  ALLUMER LA TÉLÉ' : 'E  ÉTEINDRE LA TÉLÉ') : G.inst.doors[t.q.name]?.to ? 'E  FERMER' : 'E  OUVRIR');
const c0=()=>eng.cells[G.inst.type];
function act() { if (G.ordi) return; const t=target(); if (!t) { ges.eclabousser(); return; } if (ges.agir(t)) return;
  if (t.tape) { const i=G.inst.tape; G.inst.variants.splice(G.inst.variants.indexOf('tape'),1); G.found.add(i); save.set(); snd.tape(); say(TAPES[i][1],9); G.msg=[`CASSETTE ${G.found.size}/${TAPES.length}`,G.time+4]; if (opt.gl) gl.ev={ t:0, k:'band', d:1.6 }; syncUI(); return; }
  if (t.rideau) { G.inst.rideauTo=1; snd.rideau(); return; }
  if (t.tele!==undefined) { const v=eng.tele.tv[t.tele]; v.on=!v.on; eng.teleUpdate(); snd.tvSwitch(v.on,panOf(v.p)[0]); return; }
  if (t.mann) { mann.hit(G.inst,t.mann,G.pos); return; }
  if (t.tv) { G.inst.tvOff=!G.inst.tvOff; snd.tvSwitch(!G.inst.tvOff,panOf(c0().spots.tv)[0]); return; }
  if (t.phone) { if (G.answered && G.time-G.answered<70) { G.msg=['PAS DE TONALITÉ',G.time+1.6]; return; } G.answered=G.time; snd.breath(); G.msg=['ALLÔ ?',G.time+1.8]; setTimeout(()=>{ if (G.state==='play') say('« Ne raccroche pas. Tu es juste derrière toi. »',5); },3200); return; }
  const nm=t.q.name; let d=G.inst.doors[nm]; if (!G.inst.links[nm] || (nm==='back' && !d.used && Object.values(I.arrive).some(([x]) => x===G.inst))) { G.msg=['VERROUILLÉ',G.time+1.4]; G.shake=.35; snd.locked(); return; }
  if (nm==='exit' && !d.to) { const s=ORDER.find(k => I.exits[k][0]===G.inst); if (s) { const last=new Set([...G.done,s]).size===4; I.setExit(s, last ? (G.found.size===TAPES.length?'home':'out') : ORDER[(ORDER.indexOf(s)+1)%4]); d=G.inst.doors.exit; d.used=true; } }
  d.to=d.to?0:1; snd.doorOpen(d.to); }
G.act = act;
// ---------- sons positionnes
function panOf(p) { const dx=p[0]-G.pos[0], dz=p[2]-G.pos[2], d=Math.hypot(dx,dz)||1; return [(dx*Math.cos(G.yaw)-dz*Math.sin(G.yaw))/d*.85, d]; }
function propSound(k,m,v) { const [pan,d]=panOf([m.x,0,m.z]); snd.prop(k,pan,Math.min(1.4,v*.35)/(1+d*.22)); }
function sounds(dt) { const c=eng.cells[G.inst.type]; snd.space(c.tone); if (!snd.on) return; const tvp=c.spots.tv; let tv=0; if (G.inst===I.tele) tv=.3*eng.tele.tv.filter(v=>v.on).length/40/(1+Math.max(0,7-G.pos[2])*.35); if (tvp) tv=.13*(G.inst.tv??1)/(1+panOf(tvp)[1]*.9); snd.tv.gain.setTargetAtTime(tv,snd.ctx.currentTime,.2); { const w=I.wings[1]; let p=G.inst===I.tele?.30:0; if (G.inst===w && w.rideau>0) p=.10*w.rideau/(1+panOf([-3.6,0,10.5])[1]*.25); snd.popGain.gain.setTargetAtTime(p,snd.ctx.currentTime,.5); }
  snd.muzGain.gain.setTargetAtTime(G.inst===I.tele?0:G.inst===I.goodShop?.26:/mServ|mArr/.test(G.inst.type)?.03:.15,snd.ctx.currentTime,.4);
  { const F=c.fall; let v=0,pan=0; if (F) { const z=Math.max(F.z0,Math.min(F.z1,G.pos[2])); const [pn,d]=panOf([F.x,0,z]); pan=d<.6?0:pn; v=.62/(1+d*.42); if (d<1.15 && Math.random()<dt*(1.2-d)*22) lens.speck(); } else if (G.inst===I.pHall) { const [pn,d]=panOf(c.pi.e.p); pan=pn; v=.15/(1+d*.09); } const b=ges.bruit(); if (b) [v,pan]=b; snd.fall(v,pan); }
  if (c.env==='pool') { G.dr=(G.dr??1)-dt; if (G.dr<0) { G.dr=.4+Math.random()*3.2; snd.drip(Math.random()*1.6-.8); } }
  G.rg=(G.rg??3)-dt; if (G.rg<0) { G.rg=5.4; if (c.env==='office' && !(G.answered && G.time-G.answered<70)) { const [k,p]=I.phoneDist.get(G.inst)||[]; if (k!==undefined) { const q=p?c.pi[p].p:c.spots.phone; const [pan,d]=panOf(q); const dd=k*7+d; snd.ring(pan,1.15/(1+dd*.085),Math.max(420,5200/(1+dd*.12))); } }
    else if (c.env==='hotel') { I.hr=(I.hr??-8)+1; if (I.hr>=0 && I.hr<5) { const near=G.inst===I.tee?c.spots.phone:null; const l=near?null:Object.entries(G.inst.links).find(([,v])=>v[0]===I.tee); if (near||l) { const [pan,d]=panOf(near||c.pi[l[0]].p); snd.ring(pan,.9/(1+d*.12),near?4200:1500); } else I.hr=-1; } if (I.hr>=5) I.hr=-14; } } }
// ---------- fins
function endings(dt) { const t=G.inst.type; if (t!=='eOut' && t!=='eHome') { G.endT=0; return; } if (G.state!=='play') return; G.endT+=dt; if (t==='eOut') { const k=Math.max(0,Math.max((G.pos[2]-7)/9,(G.endT-16)/7)); G.flash=Math.min(1.4,k*k*1.4); if (G.flash>=1.3) finish('out'); } else { const d=Math.hypot(G.pos[0],G.pos[2]-4.4); if (d<2.2 || G.endT>30) G.near=(G.near||0)+dt; if (G.near>1.5 && !G.said) { G.said=1; say('C’était toi, depuis le début.',6); if (opt.gl) gl.ev={ t:0,k:'band',d:3 }; } if (G.near>8) finish('home'); } }
function finish(k) { compter(); syncUI(); G.end=k; G.state='end'; document.body.dataset.state='end'; document.exitPointerLock?.(); G.keys={}; const s=Math.floor(G.time-G.time0); $('#endT').textContent=k==='out'?'Dehors':'Fin de bande'; $('#endP').textContent=k==='out'?`Tu es sorti, en ${Math.floor(s/60)} min ${s%60} s. Il n’y a personne sur le parking, et le brouillard ne se lève pas. Tu as ${G.found.size} cassette${G.found.size>1?'s':''} sur ${TAPES.length} : la bande continue ailleurs, pour qui les a toutes.`:`Huit cassettes, et la même main sur chacune. Celui que tu apercevais au bout des couloirs tenait la caméra. Il cherchait la sortie, lui aussi.`; $('#more').textContent=k==='out'?'Y retourner':'Rembobiner'; snd.space(k); }
// ---------- glitchs : evenements rares, sans clignotement
const gl = { on:true, band:0, track:0, tear:0, drop:0, roll:0, next:6, ev:null };
function glitch(dt) { gl.on=opt.gl; if (!opt.gl) return; gl.track=(gl.track+dt*.07)%1; gl.next-=dt; if (gl.next<0 && !gl.ev) { const k=Math.random(); gl.ev={ t:0, k:k<.5?'band':k<.8?'tear':'roll', d:k<.5?2.6:k<.8?.5:.7 }; gl.next=7+Math.random()*14; }
  let b=.05, te=0, ro=0, dr=.06; if (gl.ev) { const e=gl.ev; e.t+=dt; const x=e.t/e.d, w=Math.sin(Math.min(1,x)*Math.PI); if (e.k==='band') { b=.05+w*.95; dr=.06+w*1.6; } if (e.k==='tear') { te=w*.5; dr=.9; } if (e.k==='roll') { ro=w*w*.12; te=w*.15; dr=.6; } if (x>=1) gl.ev=null; } gl.band=b; gl.tear=te; gl.roll=ro; gl.drop=dr; }
G.gl = gl;
// ---------- affichage du camescope
let osdKey='';
function osd() { const s=Math.floor(G.time-(G.time0||0)), p=v=>String(v).padStart(2,'0'); const t=G.state==='play' && !G.ordi && !ges.monte ? target() : null; let m=''; if (G.msg && G.time<G.msg[1]) m=G.msg[0]; else if (t) m=label(t); const sb=G.sub && G.time<G.sub[1]?G.sub[0]:''; const z=G.zoom>.04; const key=[s,m,sb,G.state,!!G.ordi,z?(G.zoom*20|0):0].join(); if (key===osdKey) return; osdKey=key; const x=eng.osd.getContext('2d'); x.clearRect(0,0,800,600); if (G.state!=='play' || G.ordi) { eng.osdDirty=true; return; }
  x.font='34px VT323, "DejaVu Sans Mono", monospace'; x.textBaseline='alphabetic'; const w=(s,X,Y,al='left')=>{ x.textAlign=al; x.fillStyle='rgba(0,0,0,.75)'; x.fillText(s,X+2,Y+2); x.fillStyle='rgb(236,238,230)'; x.fillText(s,X,Y); };
  w('REC',88,72); if (s%2===0) { x.fillStyle='rgb(214,40,30)'; x.beginPath(); x.arc(72,61,8,0,7); x.fill(); } w('SP',728,72,'right'); w(`${(s/3600)|0}:${p((s/60|0)%60)}:${p(s%60)}`,728,104,'right'); w('23 DÉC. 1994',64,540); w(`AM ${p(3+((s/3600)|0))}:${p((12+(s/60|0))%60)}`,64,508); if (z) { w('W',560,540); x.fillStyle='rgb(236,238,230)'; x.fillRect(584,527,112,3); x.fillRect(584+G.zoom*106,518,6,20); w('T',704,540); } if (m && !sb) w(m,400,452,'center'); if (sb) { x.font='32px VT323, "DejaVu Sans Mono", monospace'; const L=['']; for (const q of sb.split(' ')) { const l=L[L.length-1]; if (x.measureText(l+' '+q).width>560) L.push(q); else L[L.length-1]=l?l+' '+q:q; } L.forEach((l,i)=>w(l,400,462-(L.length-1-i)*34,'center')); if (m) { x.font='34px VT323, "DejaVu Sans Mono", monospace'; w(m,400,462-L.length*34-14,'center'); } } eng.osdDirty=true; }
// ---------- boucle
let last=0;
const noise=(t,s)=>Math.sin(t*.9+s)*.5+Math.sin(t*2.13+s*2.7)*.3+Math.sin(t*4.7+s*1.3)*.12;
function size() { const W=innerWidth,H=innerHeight,dpr=Math.min(devicePixelRatio||1,opt.q==='m5'?2:1.25); let w=W,h=H; if (opt.ratio) { if (W/H>4/3) w=H*4/3; else h=W*3/4; } canvas.style.width=w+'px'; canvas.style.height=h+'px'; const cw=Math.max(2,Math.round(w*dpr)), ch=Math.max(2,Math.round(h*dpr)); if (canvas.width!==cw||canvas.height!==ch) { canvas.width=cw; canvas.height=ch; } const rh=Math.max(432,Math.min(eng.q.h,ch)*(G.scale||1)); eng.resize(Math.round(rh*w/h),Math.round(rh)); }
function frame(dt) {
  G.time+=dt; if (G.state==='play' && !G.ordi) move(dt); else G.vel=[0,0]; endings(dt);
  for (const i of I.all) for (const k in i.doors) { const d=i.doors[k]; if (d.stamp===G.time) continue; d.stamp=G.time; d.v=(d.v||0); const e=d.to-d.open; d.open=Math.abs(e)<.002?d.to:d.open+e*(1-Math.exp(-dt*3.6)); }
  G.calm=G.state==='play' && G.time-G.t0>12; if (I.closing && I.closing[0]===G.inst) I.closing[0].doors.back.used=false; rules(I,G,eng.frame||0,dt); mann.update(I.all,dt); ges.update(dt); for (const x of I.wings) if (x.rideauTo && x.rideau<1) { x.rideau=Math.min(1,x.rideau+dt/2.4); const k=x.rideau; eng.setRideau(k*k*(3-2*k)); } eng.ombre.update(I.all,dt); for (const x of I.all) if (x.tvOff!==undefined) { const to=x.tvOff?0:1; x.tv=x.tv??1; x.tv+=Math.max(-dt*3.2,Math.min(dt*2.2,to-x.tv)); } sounds(dt); 
  const sp=Math.hypot(...G.vel); G.bobT+=dt*(1.1+sp*1.57)*(sp>.1?1:0); G.zoom+=((G.zoomTo?1:0)-G.zoom)*(1-Math.exp(-dt*3)); if (G.syaw===undefined) { G.syaw=G.yaw; G.spitch=G.pitch; } const k=1-Math.exp(-dt*(opt.bob?16:60)); G.syaw+=(G.yaw-G.syaw)*k; G.spitch+=(G.pitch-G.spitch)*k; G.y=G.y===undefined?G.pos[1]:G.y+(G.pos[1]-G.y)*(1-Math.exp(-dt*10)); G.shake=Math.max(0,(G.shake||0)-dt);
  const b=opt.bob?1:0, a=Math.min(1,sp/1.7), t=G.time, hz=1-G.zoom*.55; const bx=Math.sin(G.bobT*2.3)*.016*a*b, by=(Math.abs(Math.sin(G.bobT*2.3))-.5)*.034*a*b; const c=Math.cos(G.syaw), s=Math.sin(G.syaw);
  const cam={ inst:G.inst, eye:[G.pos[0]+bx*c,G.y+EYE+by+noise(t*.7,3)*.006*b,G.pos[2]-bx*s], yaw:G.syaw+noise(t*.55,1)*.011*b*hz+(G.shake?Math.sin(t*46)*.004*G.shake*3:0), pitch:G.spitch+noise(t*.6,5)*.009*b*hz+Math.sin(G.bobT*4.6)*.0035*a*b, roll:noise(t*.4,8)*.007*b+Math.sin(G.bobT*2.3)*.004*a*b, fov:(62-42*G.zoom)*Math.PI/180, time:G.time };
  // le balancement ne doit pas faire passer l'oeil de l'autre cote d'un passage avant le corps
  for (const q of eng.cells[G.inst.type].portals) if (eng.isOpen(G.inst,q)) { const nx=Math.sin(q.yaw), nz=Math.cos(q.yaw), x=cam.eye[0]-q.p[0], z=cam.eye[2]-q.p[2], d=x*nx+z*nz; if (d>-.004 && d<.1 && Math.abs(x*nz-z*nx)<q.w/2) { cam.eye[0]-=nx*(d+.004); cam.eye[2]-=nz*(d+.004); } }
  ges.camera(cam);
  if (G.state==='menu' && !G.keepView) { cam.yaw=G.yaw+Math.sin(t*.09)*.32; }
  const cc=eng.cells[G.inst.type]; const wb=cc.wb||[1,1,1]; G.wb=G.wb?G.wb.map((v,i)=>v+(wb[i]-v)*(1-Math.exp(-dt*1.3))):[...wb]; G.exp=G.exp?G.exp+(cc.exp-G.exp)*(1-Math.exp(-dt*2)):cc.exp;
  cam.rip=G.rip; if (cc.refl!=null) cam.reflY=G.pos[1]>2?floorAt(cc,G.pos[0],G.pos[2],G.pos[1]):cc.refl; G.cam=cam;
  if (G.inst.live) { const f=[-Math.sin(G.syaw),-Math.cos(G.syaw)], cl=(v,a,b)=>Math.max(a,Math.min(b,v)); cam.tv={ inst:G.inst, eye:[cl(G.pos[0]-f[0]*1.9,-2.35,2.35),1.95,cl(G.pos[2]-f[1]*1.9,.2,5)], yaw:G.syaw, pitch:-.17, fov:1.15, me:{ yaw:G.syaw, p:[G.pos[0],0,G.pos[2]] } }; }
  lens.asp=eng.rw/eng.rh||4/3; lens.update(dt,G.spitch,Math.sin(G.bobT*2.3)*a); size(); osd(); glitch(dt); eng.render(cam,{ lens, ca:opt.ca, crt:opt.crt, osd:opt.osd, gl, wb:G.wb, exp:G.exp, flash:G.flash||0 },dt);
}
G.frame = frame;
function loop(now) { requestAnimationFrame(loop); const dt=Math.min(.05,(now-last)/1000); last=now; if (G.state==='load'||G.busy||document.hidden) { if (document.hidden) snd.ctx?.suspend?.(); return; } if (snd.ctx?.state==='suspended' && G.state!=='load') snd.ctx.resume(); frame(dt);
  // si la machine peine, on baisse la definition interne plutot que la fluidite
  if (dt<.049) { G.ema=(G.ema||.016)*.96+dt*.04; if ((G.slow=G.ema>.026?(G.slow||0)+dt:0)>2 && (G.scale||1)>.6) { G.scale=(G.scale||1)*.85; G.slow=0; G.ema=.016; } } }
// ---------- commandes
function play() { if (G.state==='load') return; try { snd.start(); snd.set(opt.vol); } catch (e) { console.warn('son',e); } if (G.state==='menu' && !G.t0) G.t0=G.time; G.state='play'; document.body.dataset.state='play'; if (!matchMedia('(pointer:coarse)').matches) { const r=canvas.requestPointerLock?.(); r?.catch?.(()=>{ G.nolock=true; }); } }
function pause() { if (G.state!=='play') return; ges.quitter(); G.state='menu'; G.keys={}; document.body.dataset.state='menu'; $('#play').textContent='Reprendre'; document.exitPointerLock?.(); syncUI(); }
$('#play').onclick=play; $('#again').onclick=()=>{ G.found.clear(); save.set(); reset(); syncUI(); play(); }; $('#more').onclick=()=>{ if (G.end==='home') { G.found.clear(); save.set(); } reset(); syncUI(); play(); };
for (const b of document.querySelectorAll('[data-go]')) b.onclick=()=>{ if (G.state!=='menu') return; go(b.dataset.go); play(); };
document.addEventListener('pointerlockchange',()=>{ G.locked=document.pointerLockElement===canvas; if (G.locked) G.nolock=false; if (!G.locked && G.state==='play' && !G.nolock) { if (G.ordi || performance.now()-(G.sorti||-1e9)<600) { ges.quitter(); G.nolock=true; G.msg=['CLIC : REPRENDRE LA VUE',G.time+2.5]; } else pause(); } }); document.addEventListener('pointerlockerror',()=>{ G.nolock=true; });
const look=(dx,dy)=>{ if (G.ordi) return; const s=.0021*opt.sens*(1-G.zoom*.6); G.yaw-=dx*s; G.pitch=Math.max(-1.35,Math.min(1.35,G.pitch-dy*s)); };
document.addEventListener('mousemove',e=>{ if (G.state==='play' && (G.locked || (G.nolock && e.buttons&1))) look(e.movementX,e.movementY); });
canvas.addEventListener('mousedown',e=>{ if (G.state!=='play' || G.ordi) return; if (!G.locked && G.nolock) canvas.requestPointerLock?.()?.catch?.(()=>{}); if (e.button===2) G.zoomTo=true; else if (e.button===0 && G.locked) act(); }); addEventListener('mouseup',e=>{ if (e.button===2) G.zoomTo=false; }); addEventListener('contextmenu',e=>e.preventDefault());
let shiftAt=-1e9, shiftTap=false; // deux appuis brefs sur Maj : la course reste enclenchee
// clavier de l'ordinateur ; sur ecran tactile, un champ invisible ouvre le clavier du telephone
const champ=$('#saisie'); champ.oninput=()=>{ if (G.ordi) { const v=champ.value; if (!v) ges.touche('Backspace'); else for (const c of v.slice(1)) ges.touche(c); } champ.value=' '; };
function saisie(on) { if (!matchMedia('(pointer:coarse)').matches) return; if (on) { champ.value=' '; champ.focus(); } else champ.blur(); }
addEventListener('keydown',e=>{ if (G.state!=='play') return;
  if (G.ordi) { if (e.metaKey||e.ctrlKey) return; const k=e.key; if (k==='Enter'||k==='Escape'||((k==='Backspace'||k.length===1)&&document.activeElement!==champ)) { e.preventDefault(); if (k==='Escape') G.sorti=performance.now(); if (k!=='Escape'||!e.repeat) ges.touche(k); } return; } if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat && (e.code==='KeyE'||e.code==='Enter')) act(); if (e.code==='KeyC') G.zoomTo=true; if (/^Shift/.test(e.code) && !e.repeat) { const n=performance.now(); if (n-shiftAt<400 && shiftTap) { G.runLock=!G.runLock; G.msg=[G.runLock?'COURSE VERROUILLÉE':'MARCHE',G.time+1.4]; shiftAt=-1e9; } else shiftAt=n; shiftTap=false; } if (e.code==='Escape') pause(); if (!e.repeat) { const h={ Digit1:'ca', Digit2:'crt', Digit3:'gl' }[e.code]; if (h) { opt[h]=!opt[h]; G.msg=[({ ca:'ABERRATION',crt:'FILTRE TV',gl:'GLITCHS' })[h]+(opt[h]?' : OUI':' : NON'),G.time+1.4]; syncUI(); store.set(opt); } } G.keys[e.code]=true; }); addEventListener('keyup',e=>{ G.keys[e.code]=false; if (/^Shift/.test(e.code)) shiftTap=performance.now()-shiftAt<250; if (e.code==='KeyC') G.zoomTo=false; }); addEventListener('blur',()=>{ G.keys={}; });
// tactile : pouce gauche = marcher, droit = regarder, toucher bref = agir
const T={}; canvas.addEventListener('touchstart',e=>{ if (G.state!=='play') return; e.preventDefault(); if (G.ordi) { ges.quitter(); return; } for (const t of e.changedTouches) T[t.identifier]={ x:t.clientX,y:t.clientY,x0:t.clientX,y0:t.clientY,l:t.clientX<innerWidth/2,t:performance.now(),m:0 }; },{ passive:false }); canvas.addEventListener('touchmove',e=>{ e.preventDefault(); for (const t of e.changedTouches) { const s=T[t.identifier]; if (!s) continue; if (s.l) G.stick=[(t.clientX-s.x0)/50,(t.clientY-s.y0)/50].map(v=>Math.max(-1,Math.min(1,v))); else look((t.clientX-s.x)*2.4,(t.clientY-s.y)*2.4); s.m+=Math.abs(t.clientX-s.x)+Math.abs(t.clientY-s.y); s.x=t.clientX; s.y=t.clientY; } },{ passive:false }); const te=e=>{ for (const t of e.changedTouches) { const s=T[t.identifier]; if (s?.l) G.stick=null; if (s && s.m<8 && performance.now()-s.t<300) act(); delete T[t.identifier]; } }; canvas.addEventListener('touchend',te); canvas.addEventListener('touchcancel',te);
function syncUI() { for (const b of document.querySelectorAll('[data-opt]')) { const v=opt[b.dataset.opt]; b.setAttribute('aria-checked',!!v); b.querySelector('b').textContent=v?'OUI':'NON'; } for (const b of document.querySelectorAll('[data-q]')) b.setAttribute('aria-checked',b.dataset.q===opt.q); $('#sens').value=opt.sens; $('#vol').value=opt.vol; $('#tapes').textContent=`Cassettes : ${G.found.size} sur ${TAPES.length}. Lieux traversés : ${G.done?G.done.size:0} sur 4.${G.parties?` Parties finies : ${G.parties}.`:''}`; }
for (const b of document.querySelectorAll('[data-opt]')) b.onclick=()=>{ opt[b.dataset.opt]=!opt[b.dataset.opt]; syncUI(); store.set(opt); };
for (const b of document.querySelectorAll('[data-q]')) b.onclick=async()=>{ if (G.state==='load'||G.busy||opt.q===b.dataset.q) return; opt.q=b.dataset.q; G.scale=1; syncUI(); store.set(opt); G.busy=true; $('#status').textContent='Changement de qualité…'; try { await eng.setQuality(opt.q); } finally { G.busy=false; $('#status').textContent=''; } };
$('#vol').oninput=e=>{ opt.vol=+e.target.value; snd.set(opt.vol); store.set(opt); };
$('#sens').oninput=e=>{ opt.sens=+e.target.value; store.set(opt); };
document.fonts?.load('34px VT323').catch(()=>{}); boot().catch(fail);
// en ligne (GitHub Pages), garde le jeu en cache pour y rejouer sans connexion ; sans objet depuis le disque
if (/^http/.test(location.protocol)) navigator.serviceWorker?.register('sw.js').catch(()=>{});
