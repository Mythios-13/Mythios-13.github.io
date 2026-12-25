// Graphe des lieux : qui mene ou. Rien n'oblige le trajet A->B a etre l'inverse de B->A.
let n = 0;
const inst = (type, o={}) => ({ id:n++, type, links:{}, doors:{}, variants:[], gain:1, base:1, ...o });
const one = (a,p,b,q) => { a.links[p] = [b,q]; };
const both = (a,p,b,q) => { one(a,p,b,q); one(b,q,a,p); };
export const door = (a,p,b,q) => { const d = b.doors[q] || a.doors[p] || { open:0, to:0 }; both(a,p,b,q); a.doors[p] = d; b.doors[q] = d; return d; };
const shuffle = a => { for (let i=a.length-1;i>0;i--) { const j=Math.random()*(i+1)|0; [a[i],a[j]]=[a[j],a[i]]; } return a; };
const pick = a => a[Math.random()*a.length|0];
export const ORDER = ['hotel','pool','office','mall'];
export const NAMES = { hotel:'HÔTEL', pool:'PISCINE', office:'BUREAUX', mall:'CENTRE COMMERCIAL' };
export const TAPES = [
  ['hotel','La 413 et la 431, c’est la même chambre. J’ai vérifié.'],
  ['hotel','Petit-déjeuner jusqu’à 10 h. Il est toujours 9 h 58.'],
  ['pool','L’eau est à 29 degrés. Personne ne la chauffe.'],
  ['pool','Pas plus loin que la dernière colonne. Je la cherche encore.'],
  ['office','Réunion de 14 h. J’ai attendu. Les chaises ont bougé.'],
  ['office','J’ai fini par décrocher. C’était moi. J’avais l’air fatigué.'],
  ['mall','On ferme à 19 h. On ferme depuis 1991.'],
  ['mall','Si tu trouves ça, demande-toi qui tient la caméra.'],
];
function hotel(I) {
  const nums = shuffle([401,413,427,431,447,459,463,471,489]); const num = () => nums.pop() || 400;
  // fixe : le hall, le salon, et entre eux deux couloirs paralleles (12 m contre 72 m)
  I.lobby = inst('hLobby'); I.salon = inst('hSalon'); I.short = inst('hStr',{ num:num() }); I.long1 = inst('hLong',{ num:num() }); I.long2 = inst('hLong',{ num:num(), base:.9, flick:1 });
  both(I.lobby,'A',I.short,'n'); both(I.short,'s',I.salon,'a'); both(I.lobby,'B',I.long1,'n'); both(I.long1,'s',I.long2,'n'); both(I.long2,'s',I.salon,'b');
  // variable : la boucle sans fin
  I.tee = inst('hTee',{ num:num() }); both(I.salon,'c',I.tee,'n'); let prev = [I.tee,'s']; const legs = I.legs = shuffle(['hStr','hStr','hLong']).map(t => inst(t,{ num:num() })); I.corners = [];
  for (let i=0;i<4;i++) { const c = inst('hCorner',{ num:num() }); I.corners.push(c); both(prev[0],prev[1],c,'n'); prev = [c,'e']; if (legs[i]) { both(c,'e',legs[i],'n'); prev = [legs[i],'s']; } }
  one(I.corners[3],'e',I.tee,'n'); I.end = inst('hEnd'); one(I.end,'n',I.tee,'n');
  I.roomA = inst('hRoomA'); I.roomB = inst('hRoomB'); I.roomC = inst('hRoomA'); I.roomD = inst('hRoomB');
  const s1 = shuffle([[I.short,'e2'],[I.short,'w3'],[I.long1,'d1'],[I.long1,'d4'],[I.long2,'d6']]), s2 = shuffle(legs.map(l => [l, l.type==='hStr' ? 'e2' : 'd3']));
  door(s1[0][0],s1[0][1],I.roomA,'door'); door(s2[0][0],s2[0][1],I.roomB,'door'); door(I.tee,'w0',I.roomC,'door'); door(s1[1][0],s1[1][1],I.roomD,'door');
  // la chambre B rend le visiteur ailleurs que la ou il est entre
  I.roomB.home = I.roomB.links.door; I.roomB.away = s1[2]; s1[2][0].doors[s1[2][1]] = I.roomB.doors.door; s1[2][0].links[s1[2][1]] = [I.roomB,'door'];
  if (I.parties) ouvrir(I);
  I.tapeSpots.hotel = [shuffle([I.roomA,I.roomC,I.salon,I.lobby]), shuffle([I.roomB,I.roomD,I.long2,...legs])];
}
// a partir de la deuxieme partie, une porte de couloir sur deux s'ouvre, sur la chambre standard ou une de ses variantes
const PORTES = { hStr:['e0','w1','e2','w3','e4'], hLong:['d0','d1','d2','d3','d4','d5','d6','d7','d8'], hCorner:['s0'], hTee:['w0'] };
function ouvrir(I) {
  const toutes = [I.short,I.long1,I.long2,...I.legs,...I.corners,I.tee].flatMap(x => PORTES[x.type].map((p,i) => [x,p,i])); const libres = shuffle(toutes.filter(([x,p]) => !x.links[p]));
  const n = Math.round(toutes.length/2)-(toutes.length-libres.length); const types = ['hRoomA','hRoom1','hRoomP','hRoomG']; I.chambres = [];
  for (let k=0;k<n;k++) { const [x,p,i] = libres[k]; const r = inst(types[k%4],{ num:x.num+2*i }); door(x,p,r,'door'); I.chambres.push(r); }
}
// fait surgir la silhouette a un endroit precis (programme des bureaux)
export function apparition(I,x,p) { if (I.fig) { toggle(I.fig.x,'fig',false); I.fig.x.ombre=null; } if (I.gone) { toggle(I.gone.x,'fig',false); I.gone=null; } toggle(x,'fig',true); x.ombre={ vie:0, but:1, pos:[...p] }; I.fig={ x, seen:0, age:0, max:5, pres:2 }; I.lastFig=x; I.tFig=60; }
function pool(I) {
  I.pArr = inst('pArr'); I.pHall = inst('pHall',{ variants:['buoy'] }); both(I.pArr,'e',I.pHall,'w');
  // cabine de 2,6 m de cote ; a l'interieur, une galerie qui se referme sur elle-meme tous les 36 m
  const c = I.cols = [0,1,2].map(() => inst('pColon')); for (let i=0;i<3;i++) { both(c[i],'s',c[(i+1)%3],'n'); one(c[i],'k',I.pHall,'k'); } one(I.pHall,'k',c[0],'k');
  // le meme bassin, une fois de plus : on y arrive par le mur d'en face apres cinq longueurs (voir rules), et il se repete a son tour vers l'est
  const d = I.cols2 = [0,1,2].map(() => inst('pColon')); for (let i=0;i<3;i++) { both(d[i],'s',d[(i+1)%3],'n'); one(d[i],'e',d[(i+1)%3],'k'); one(d[i],'k',c[i],'e'); } I.longueurs = 0;
  // lieu cache : apres dix passages d'un bassin infini a l'autre (voir rules), une porte de service apparait a droite du passage
  I.couloir = inst('uCouloir',{ flick:1 }); I.station = inst('uStation'); both(I.couloir,'s',I.station,'c'); I.passages = 0;
  I.ouvrirMetro = () => { if (I.couloir.links.porte) return; const p={ open:0, to:0 }; I.couloir.doors.porte = p; for (const x of [...c,...d]) { x.links.metro = [I.couloir,'porte']; x.doors.metro = p; } one(I.couloir,'porte',c[0],'metro'); };
  // rotonde : chaque tour du pilier dans le sens de la montre mene a la suivante
  const r = I.rots = [0,1,2,3].map(i => inst('pRot',{ variants:i<3?['wall']:[], hide:i<3?{ exit:1 }:null })); r.forEach((x,i) => { one(x,'a',I.pHall,'e'); one(x,'cw',r[Math.min(3,i+1)],'ccw'); one(x,'ccw',r[i<1||i===3?i:i-1],'cw'); }); one(I.pHall,'e',r[0],'a');
  I.tapeSpots.pool = [[I.pHall],[shuffle([c[1],c[2],r[1],r[2]])[0]]];
}
function office(I) {
  for (let tries=0;tries<200;tries++) {
    const T = shuffle(['oOpen','oOpen','oOpen','oCross','oCross','oCross','oCub','oCub','oCub','oPost','oPost','oMeet','oMeet','oDark']); const g = []; const n0 = n;
    for (let i=0;i<16;i++) g.push(inst(i===0?'oArr':i===10?'oPhone':T.pop())); const E = [];
    for (let y=0;y<4;y++) for (let x=0;x<4;x++) { E.push([g[y*4+x],'e',g[y*4+(x+1)%4],'w']); E.push([g[y*4+x],'s',g[((y+1)%4)*4+x],'n']); }
    for (let k=0;k<7;k++) { const a=pick(E), b=pick(E); if (a===b) continue; [a[2],a[3],b[2],b[3]]=[b[2],b[3],a[2],a[3]]; } // l'etage est tordu : certaines ouvertures ne donnent pas ou il faudrait
    E.forEach(e => both(...e)); const D = new Map([[g[10],[0,null]]]), Q=[g[10]]; while (Q.length) { const a=Q.shift(); for (const p in a.links) { const [b,q]=a.links[p]; if (!D.has(b)) { D.set(b,[D.get(a)[0]+1,q]); Q.push(b); } } }
    if (D.size<16 || D.get(g[0])[0]<4) { n=n0; continue; } I.off = g; I.oArr = g[0]; I.oPhone = g[10]; I.phoneDist = D; break;
  }
  shuffle(I.off.filter(x => /oOpen|oCross|oCub/.test(x.type))).slice(0,3).forEach((x,i) => { x.flick=1; if (i===0) x.base=.35; });
  const by = t => shuffle(I.off.filter(x => x.type===t)); I.tapeSpots.office = [[by('oCub')[0]],[by('oMeet')[0]]];
}
function mall(I) {
  I.mArr = inst('mArr'); I.mAtr = inst('mAtr'); I.wings = [0,1,2].map(() => inst('mWing')); I.shops = [0,1,2].map(() => inst('mShop')); I.mServ = inst('mServ'); const w = I.wings;
  door(I.mArr,'in',I.mAtr,'svc'); both(I.mAtr,'e',w[0],'n'); both(w[0],'s',w[1],'n'); both(w[1],'s',w[2],'n'); both(w[2],'s',I.mAtr,'w');
  one(I.mAtr,'top',I.mAtr,'g'); one(I.mAtr,'g',I.mAtr,'top'); // monter au premier, passer la porte : rez-de-chaussee
  const ok = Math.random()*3|0; I.shops.forEach((s,i) => { both(w[i],'shop',s,'front'); if (i===ok) door(s,'back',I.mServ,'in'); else { s.variants.push('mann'); s.links.back = [I.mAtr,'svc']; s.doors.back = I.mAtr.doors.svc; } }); I.goodShop = I.shops[ok];
  I.tele = inst('mTele'); both(w[1],'rideau',I.tele,'front'); w[1].rideau = w[1].rideauTo = 0; w.forEach((x,i) => { x.sansNote = i>0; }); // rideau entrouvert ; une seule affiche « Consigne »
  w.forEach((x,i) => { if (i!==ok) x.flick=1; }); I.tapeSpots.mall = [[I.mAtr],[shuffle([...I.shops,...w])[0]]];
}
export function buildWorld(found, parties=0) {
  n = 0; const I = { tapeSpots:{}, parties }; hotel(I); pool(I); office(I); mall(I); I.eOut = inst('eOut'); I.eHome = inst('eHome',{ live:1 });
  I.exits = { hotel:[I.end,'exit'], pool:[I.rots[3],'exit'], office:[I.oPhone,'exit'], mall:[I.mServ,'exit'] };
  I.arrive = { hotel:[I.lobby,'back'], pool:[I.pArr,'back'], office:[I.oArr,'back'], mall:[I.mArr,'back'], out:[I.eOut,'back'], home:[I.eHome,'back'] };
  I.setExit = (s,to) => { const [a,p]=I.exits[s], [b,q]=I.arrive[to]; const d={ open:0, to:0 }; both(a,p,b,q); a.doors[p]=d; b.doors[q]=d; };
  ORDER.forEach((s,i) => I.setExit(s,ORDER[(i+1)%4])); I.start = { hotel:[I.lobby,[-3.1,0,3.3],-Math.PI/2-.55], pool:[I.pArr,[1.1,0,-.2],-Math.PI/2], office:[I.oArr,[-2.6,0,-3],Math.PI+.35], mall:[I.mArr,[0,0,.9],Math.PI], metro:[I.couloir,[0,0,.8],Math.PI] };
  I.all = [...new Set(Object.values(I).flat().filter(x => x && x.type && x.links))];
  const c = {}; TAPES.forEach(([s],i) => { const k=c[s]=(c[s]??-1)+1; const x=I.tapeSpots[s][k].find(q => q.tape===undefined); if (x) { x.tape=i; if (!found.has(i)) x.variants.push('tape'); } });
  I.odd = [[I.legs.find(l=>l.type==='hStr'),'tray'],[I.short,'chair'],[I.corners[1],'chair'],[I.corners[2],'chair'],[I.pHall,'chairIn'],[I.cols[1],'chair'],[I.mAtr,'mann'],[I.wings[1],'mann'],...I.off.filter(x=>x.type==='oOpen').map(x=>[x,'chair'])];
  I.loops = 0; return I;
}
const SOMBRE = .035, VEILLE = .15; // ce qui reste quand on a eteint : une chambre, un etage de bureaux (il faut encore s'y reperer)
const toggle = (x,v,on) => { const i=x.variants.indexOf(v); if (on && i<0) x.variants.push(v); if (!on && i>=0) x.variants.splice(i,1); };
// regles : on ne recable un passage, et on ne deplace un objet, que hors champ
export function rules(I, G, frame, dt) {
  const eng=G.eng, unseen = (a,p) => (a.pseen?.[p]||0) < frame-3, hidden = a => (a.seen||0) < frame-3; const far = (a,p,d) => { if (G.inst!==a) return true; const q=eng.cells[a.type].pi[p].p; return Math.hypot(q[0]-G.pos[0],q[2]-G.pos[2])>d; };
  if (G.crossed) { const { from,p,to } = G.crossed; G.crossed = null;
    if (from===I.corners[3] && p==='e') { I.loops++; I.tee.links.n = [I.corners[3],'e']; I.pending = true; }
    if (from===I.salon && p==='c') { I.tee.links.n = [I.salon,'c']; I.pending = false; }
    if (I.cols.includes(from) && I.cols.includes(to) && !I.passage) { I.longueurs += p==='s' ? 1 : -1; if (Math.abs(I.longueurs)>=5) { I.passage = G.time+.22; I.out = { x:null, tous:I.cols, t:G.time+.6 }; G.event('power'); } }
    if ((p==='e'||p==='k') && (I.cols.includes(from)||I.cols2.includes(from)) && (I.cols.includes(to)||I.cols2.includes(to)) && ++I.passages===10 && !I.couloir.links.porte) { I.metroT = G.time+.22; I.out = { x:null, tous:[...I.cols,...I.cols2], t:G.time+.6 }; G.event('power'); }
    if (p==='metro') { I.couloir.links.porte = [from,'metro']; G.event('metro'); }
    if (to===I.roomB) { I.roomB.links.door = [from,p]; I.roomB.swap = [from===I.roomB.home[0] && p===I.roomB.home[1] ? I.roomB.away : I.roomB.home]; }
    if (p==='exit') { for (const s of ORDER) if (I.exits[s][0]===from) { G.done.add(s); G.event('traverse',s); } I.closing = [to,'back']; }
  }
  if (I.passage && G.time>I.passage && !I.cols[0].links.e) I.cols.forEach((x,i) => one(x,'e',I.cols2[i],'k')); // le mur s'ouvre pendant que la lumiere est coupee
  if (I.metroT && G.time>I.metroT) { I.metroT = 0; I.ouvrirMetro(); } // la porte apparait pendant la coupure de lumiere
  if (I.pending && unseen(I.tee,'n') && far(I.tee,'n',2.2)) { I.tee.links.n = [I.end,'n']; I.pending = false; }
  if (I.roomB.swap && G.inst===I.roomB && unseen(I.roomB,'door') && far(I.roomB,'door',1.8)) { I.roomB.links.door = I.roomB.swap[0]; I.roomB.swap = null; }
  if (I.closing) { const [a,p]=I.closing; if (G.inst!==a || (unseen(a,p) && far(a,p,2.6))) { const d=a.doors[p]; if (d.open>0) { d.open=d.to=0; G.event('slam'); } I.closing=null; } }
  // lumiere : quelques neons fatigues, et parfois une piece entiere qui lache une demi-seconde
  const t=G.time; if (I.out && t>I.out.t) I.out=null; for (const x of I.all) { let g=x.base; if (x.flick) { const s=Math.sin(t*1.7+x.id)+Math.sin(t*5.3+x.id*2.1); if (s>1.62) g*=.62+.2*Math.sin(t*31); } if (I.out && (I.out.x===x || I.out.tous?.includes(x))) g*=I.out.k??(I.out.tous?.015:.07); x.plein=(x.plein??g)+(g-(x.plein??g))*Math.min(1,dt*22); const l=x.lumTo??1; x.lum=(x.lum??1)+(l-(x.lum??1))*Math.min(1,dt*18); const s=x.type[0]==='o'?VEILLE:SOMBRE; x.gain=x.plein*(s+(1-s)*x.lum)*(x.eclat??1); } // plein : sans l'interrupteur, pour les ecrans
  if (!G.calm) return;
  // objets deplaces
  I.tOdd=(I.tOdd??14)-dt; if (I.tOdd<0) { I.tOdd=9+Math.random()*14; const c=I.odd.filter(([x]) => x && hidden(x)); if (c.length) { const [x,v]=pick(c); toggle(x,v,!x.variants.includes(v)); } }
  I.tOut=(I.tOut??40)-dt; if (I.tOut<0) { I.tOut=45+Math.random()*60; I.out={ x:G.inst, t:t+.5 }; G.event('power'); }
  if (G.bande) return; // la silhouette, c'est le joueur : voir cameraman.js
  // la silhouette : loin, rarement, jamais deux fois au meme endroit
  // apres une premiere fin, elle ne s'efface plus : une fois apercue, elle vient
  if (I.fig && G.fini && I.fig.seen>.7) { const f=I.fig, r=G.suivre(f,dt); if (r) { const x=f.x; I.fig=null; if (r==='perdue') toggle(x,'fig',false); else { G.event('vanish'); G.shake=.8; I.gone={ x, t:t+1.35 }; if (x.ombre) x.ombre.but=0; } } }
  else if (I.fig) { const f=I.fig, x=f.x, sp=eng.cells[x.type].spots.fig; f.age+=dt; if (!hidden(x) && x.M) { const w=G.app(x.M,x.ombre?.pos||sp), e=G.cam.eye, d=Math.hypot(w[0]-e[0],w[2]-e[2]); const dir=[-Math.sin(G.cam.yaw),-Math.cos(G.cam.yaw)], cs=((w[0]-e[0])*dir[0]+(w[2]-e[2])*dir[1])/(d||1); if (cs>.82 && d<45) { if (!f.seen) G.event('figure'); f.seen+=dt; } if (f.seen>f.max || d<(f.pres||7.5)) f.go=true; } else if (f.seen>.4 || f.age>50) { toggle(x,'fig',false); I.fig=null; }
    if (f.go && I.fig) { f.go=false; I.fig=null; G.event('vanish'); I.gone={ x, t:t+1.35 }; if (x.ombre) x.ombre.but=0; } }
  if (I.gone && t>I.gone.t) { toggle(I.gone.x,'fig',false); I.gone=null; }
  I.tFig=(I.tFig??55)-dt; if (I.tFig<0 && !I.fig) { const near=[]; for (const p in G.inst.links) { const [a]=G.inst.links[p]; near.push(a); for (const q in a.links) near.push(a.links[q][0]); } const c=[...new Set([G.inst,...near])].filter(x => hidden(x) && x!==I.lastFig && eng.cells[x.type].spots.fig && !x.variants.includes('wall')); if (c.length) { const x=pick(c); toggle(x,'fig',true); I.fig={ x, seen:0, age:0, max:1.6+Math.random()*2.6 }; I.lastFig=x; I.tFig=70+Math.random()*80; } else I.tFig=4; }
}
