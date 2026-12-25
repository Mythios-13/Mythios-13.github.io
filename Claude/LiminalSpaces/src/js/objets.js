// Objets fabriques ou detaches par le code : ce que le joueur peut toucher, les chambres variantes, le parking.
// La geometrie d'origine est figee par lieu ; on en retire ici les triangles d'un objet pour pouvoir le deplacer.
import { Mesh } from './teles.js';
const { sin, cos, hypot, PI, abs, max, min } = Math;
const id = p => p;

// ---------- objets detachables : boite qui contient tous leurs triangles, dans le groupe « main »
export const CADRES = { // n : normale du mur, h : hauteur ou le tableau se pose en tombant
  hStr:[{ nom:'cadre', b:[.91,1.38,8.59,.96,1.81,9.11], n:[-1,0,0], h:0 }],
  hLong:[{ nom:'cadre', b:[-.96,1.38,12.14,-.91,1.81,12.66], n:[1,0,0], h:0 },{ nom:'cadre2', b:[.91,1.38,24.14,.96,1.81,24.67], n:[-1,0,0], h:0 }],
  hCorner:[{ nom:'cadre', b:[-.96,1.24,2,-.91,1.86,2.81], n:[1,0,0], h:0 }],
  hTee:[{ nom:'cadre', b:[2.21,1.32,2.69,2.26,1.88,3.4], n:[-1,0,0], h:.76 }],
  hSalon:[{ nom:'cadre', b:[-4.21,1.22,2.39,-4.16,2.08,3.61], n:[1,0,0], h:0 }],
  hRoomA:[{ nom:'cadre', b:[2.06,1.42,2.75,2.11,2.08,3.65], n:[-1,0,0], h:1.005 }],
};
const DETACHES = { ...CADRES, hRoomA:[...CADRES.hRoomA,{ nom:'miroir', b:[-3.14,1.19,.39,-2.57,1.91,.43] }], hRoomB:[{ nom:'matelas', b:[1.7,0,2.2,1.99,1.45,4.2] }] };
export const MIROIR = { z:.42, x:-2.855, y:1.55 };
// reordonne les triangles : le lieu, puis chaque objet dans son propre groupe
export function detacher(nom, c, P, idx) {
  const L=DETACHES[nom]; if (!L) return; const [s,n]=c.grp.main, out=L.map(()=>[]), reste=[]; const dans=(b,v)=>{ for (let k=0;k<3;k++) { const x=P(v,k); if (x<b[k]||x>b[k+3]) return false; } return true; };
  for (let i=s;i<s+n;i+=3) { const t=[idx[i],idx[i+1],idx[i+2]], k=L.findIndex(o=>t.every(v=>dans(o.b,v))); (k<0?reste:out[k]).push(...t); }
  let o=s; idx.set(reste,o); o+=reste.length; c.entier=[s,n]; c.grp.main=[s,reste.length]; c.mobiles=L.map((d,k)=>{ idx.set(out[k],o); const g=[o,out[k].length]; o+=out[k].length; return { nom:d.nom, g }; });
}

// apres un deplacement de sommets (P : nouvelles positions), corrige les coordonnees de texture pour que le motif garde son echelle
function prolonger(src,D,idx,P,sauf) { const pos=v=>[0,4,8].map(k=>src.getFloat32(v*48+k,true)), fait=new Uint8Array(P.length);
  for (let i=0;i<idx.length;i+=3) { const t=[idx[i],idx[i+1],idx[i+2]]; if (sauf(t[0])) continue; const p=t.map(pos), e=[1,2].map(k=>p[k].map((x,j)=>x-p[0][j])), uv=t.map(v=>[src.getFloat32(v*48+20,true),src.getFloat32(v*48+24,true)]); const A=e[0].reduce((s,x)=>s+x*x,0),B=e[0].reduce((s,x,j)=>s+x*e[1][j],0),C=e[1].reduce((s,x)=>s+x*x,0),d=A*C-B*B; if (d<1e-9) continue;
    const G=[0,1].map(k=>{ const u=uv[1][k]-uv[0][k],w=uv[2][k]-uv[0][k],s=(u*C-w*B)/d,r=(w*A-u*B)/d; return e[0].map((x,j)=>x*s+e[1][j]*r); }); t.forEach((v,q)=>{ if (fait[v]) return; fait[v]=1; const m=P[v].map((x,j)=>x-p[q][j]); if (!m[0]&&!m[2]) return; G.forEach((g,k)=>D.setFloat32(v*48+20+k*4,uv[q][k]+g[0]*m[0]+g[1]*m[1]+g[2]*m[2],true)); }); } }
// box des bureaux : la cloison parallele au couloir s'arrete a 1,05 m du mur, pour laisser un passage (les collisions sont dans world.json)
export function ouvrirBox(vb,idx) { const src=new DataView(vb.slice(0)), D=new DataView(vb), n=vb.byteLength/48, P=[]; for (let v=0;v<n;v++) { const p=[0,4,8].map(k=>src.getFloat32(v*48+k,true)); if (abs(abs(p[2])-1.35)<.045 && abs(p[0])>1.65 && abs(p[0])<3.95 && p[1]<1.5) { const a=abs(p[0]); p[0]=Math.sign(p[0])*(a>3.86?a-.95:1.6+(a-1.6)*.587); D.setFloat32(v*48,p[0],true); } P.push(p); } prolonger(src,D,idx,P,()=>false); return vb; }

// ---------- chambres variantes, tirees de la chambre standard hRoomA
// W, L : mur du lit et mur de la fenetre ; lits : bords [z0,z1] ; chevets : centre en z ou null
const VARIANTES = {
  hRoom1:{ W:2.1, L:6, lits:[[3.02,3.98]], chevets:[2.1,4.3], tv:0, chaise:[0,0], teinte:[.72,.86,1.02], tapis:[.06,2.36,1.98,3.0] },
  hRoomP:{ W:1.6, L:5, lits:[[2.5,3.45]], chevets:[2.07,3.74], tv:-.62, chaise:[.02,-.93], teinte:[1.02,.80,.72] },
  hRoomG:{ W:2.9, L:8.5, lits:[[2.62,3.6],[4.28,5.26]], chevets:[2.3,5.6], tv:.9, chaise:[.1,2.3], teinte:[.86,.98,.74], tapis:[1.0,3.615,2.78,4.265], tete:.28 },
};
export const CHAMBRES = ['hRoomA',...Object.keys(VARIANTES)];
const LIT=[-.03,-.01,2.365,2.085,1.1,4.025], CHEVET1=[1.56,0,1.84,2.06,.8,2.36], CHEVET2=[1.56,0,4.03,2.06,1.2,4.56], MEUBLE=[-2.07,0,2.84,-1.50,1.25,4.36], CHAISE=[-2.02,0,4.58,-.80,.98,5.84], CADRE=CADRES.hRoomA[0].b, REIL1=[1.5,.44,2.47,2.01,.7,3.195], REIL2=[1.5,.44,3.205,2.01,.7,3.94];
// pose : les objets remodeles de hRoomA, deplaces avec les anciens
export function chambres(base, vb, idx, pose) {
  const n=vb.byteLength/48, src=new DataView(vb), out=[]; const dans=(b,p)=>p[0]>=b[0]&&p[1]>=b[1]&&p[2]>=b[2]&&p[0]<=b[3]&&p[1]<=b[4]&&p[2]<=b[5]; const pos=v=>[0,4,8].map(k=>src.getFloat32(v*48+k,true));
  for (const [nom,V] of Object.entries(VARIANTES)) {
    const kx=V.W/2.1, kz=(V.L-2)/4, dx=V.W-2.1, mz=z=>z<2?z:2+(z-2)*kz, mx=x=>x<0?x:x*kx; const data=vb.slice(0), D=new DataView(data); const role=new Uint8Array(n), P=[]; // 1 : meuble
    const [a,b]=V.lits[0], kl=(b-a)/1.57, zl=(a+b)/2;
    const tete=V.tete??.05; const meuble=(p,oreillers)=>{ // oreillers : vrai pour les objets remodeles ; le drap d'origine passe dans les memes boites
      if (dans(CADRE,p)) return [p[0]+dx,p[1],p[2]-3.2+(V.lits[1]?(zl+(V.lits[1][0]+V.lits[1][1])/2)/2:zl)];
      if (oreillers && dans(REIL2,p)) return [1,-9,3]; // un seul oreiller
      if (oreillers && dans(REIL1,p)) return [p[0]+dx,p[1],p[2]-2.825+zl];
      if (dans(CHEVET1,p)) return [p[0]+dx,p[1],p[2]-2.1+V.chevets[0]]; if (dans(CHEVET2,p)) return [p[0]+dx,p[1],p[2]-4.3+V.chevets[1]];
      if (dans(LIT,p) && p[0]>2.024) return [p[0]+dx,p[1],p[2]<3.2?mz(2.4)-tete:mz(4)+tete,1]; // tete de lit : couvre toute l'ombre du grand lit d'origine
      if (dans(LIT,p) && p[1]>.004) return [p[0]+dx,p[1],zl+(p[2]-3.2)*kl];
      if (dans(MEUBLE,p) && p[0]>-2.069) return [p[0],p[1],p[2]+V.tv]; if (dans(CHAISE,p)) return [p[0]+V.chaise[0],p[1],p[2]+V.chaise[1]]; return null; };
    for (let v=0;v<n;v++) { const p=pos(v); let q=meuble(p); if (q && src.getUint8(v*48+44)===13) V.teinte.forEach((t,i)=>D.setUint8(v*48+32+i,min(255,src.getUint8(v*48+32+i)*t)));
      if (q) role[v]=q.length>3?2:1; else q=p[0]<-2.15?p:[mx(p[0]),p[1],mz(p[2])]; P.push(q=q.slice(0,3)); q.forEach((x,i)=>D.setFloat32(v*48+i*4,x,true)); }
    // les murs s'allongent : on prolonge les motifs au lieu de les etirer
    prolonger(src,D,idx,P,v=>role[v]===1);
    // second lit : copie du premier
    const sup=[], carte=new Map(), I=[]; if (V.lits[1]) { const dz=V.lits[1][0]-a, [s,c]=base.grp.main; for (let i=s;i<s+c;i+=3) { const t=[idx[i],idx[i+1],idx[i+2]]; if (!t.every(v=>{ const p=pos(v); return role[v]===1&&dans(LIT,p); })) continue; for (const v of t) { if (!carte.has(v)) { carte.set(v,n+sup.length); const u=new Uint8Array(data.slice(v*48,v*48+48)), w=new DataView(u.buffer); w.setFloat32(8,w.getFloat32(8,true)+dz,true); sup.push(u); } I.push(carte.get(v)); } } }
    const all=new Uint8Array(data.byteLength+sup.length*48); all.set(new Uint8Array(data)); sup.forEach((u,i)=>all.set(u,data.byteLength+i*48)); const ib=new Uint32Array(idx.length+I.length); ib.set(idx); ib.set(I,idx.length);
    const boite=(x0,z0,x1,z1,h)=>[[x0,z0,x1,z0,0,h],[x1,z0,x1,z1,0,h],[x1,z1,x0,z1,0,h],[x0,z1,x0,z0,0,h]]; const cols=base.cols.filter((s,i)=>i<17||max(s[0],s[2])<=-2.09&&i>36).map(s=>min(s[0],s[2])<-2.15?s:[mx(s[0]),mz(s[1]),mx(s[2]),mz(s[3]),s[4],s[5]]);
    for (const [u,v] of V.lits) cols.push(...boite(dx-.03,u,dx+2.07,v,.5)); for (const z of V.chevets) cols.push(...boite(1.62+dx,z-.24,2.02+dx,z+.24,.6)); cols.push(...boite(-2.05,2.85+V.tv,-1.55,4.35+V.tv,.72),...boite(-1.8+V.chaise[0],4.8+V.chaise[1],-1+V.chaise[0],5.6+V.chaise[1],.5));
    const plus=[]; if (V.tapis) { const [x0,z0,x1,z1]=V.tapis, m=new Mesh(), E=[.105,.078,.046], q=p=>[p[0],p[1],-p[2]], R={ c:[206,112,84],l:4,k:3.2 }, B={ c:[222,196,140],l:4,k:3.2 }; // descente de lit : laine, lisere clair, franges
      m.box(q,[x0,x1,.001,.013],-z0,-z1,R); const t=(a,b,c,d)=>m.box(q,[a,c,.0125,.0142],-b,-d,B); t(x0+.05,z0+.05,x1-.05,z0+.075); t(x0+.05,z1-.075,x1-.05,z1-.05); t(x0+.05,z0+.075,x0+.075,z1-.075); t(x1-.075,z0+.075,x1-.05,z1-.075); for (let z=z0+.008;z<z1-.004;z+=.014) for (const [a,b] of [[x0-.035,x0],[x1,x1+.035]]) m.box(q,[a,b,.001,.005],-z,-z-.006,B); plus.push({ vb:m.bytes(()=>E), ib:m.ib }); }
    if (pose) { const n2=pose.vb.length/48, S0=new DataView(pose.vb.buffer,pose.vb.byteOffset,pose.vb.length), d2=pose.vb.slice(0), S2=new DataView(d2.buffer), dz=V.lits[1]?V.lits[1][0]-a:0, ex=[], ei=[], c2=new Map(), dedans=new Uint8Array(n2); for (let v=0;v<n2;v++) { const p=[0,4,8].map(k=>S0.getFloat32(v*48+k,true)), q=meuble(p,true); if (dans(LIT,p)&&!dans(REIL2,p)) dedans[v]=1; if (pose.vb[v*48+44]===13) V.teinte.forEach((t,i)=>{ d2[v*48+32+i]=min(255,d2[v*48+32+i]*t); }); if (q) q.slice(0,3).forEach((x,i)=>S2.setFloat32(v*48+i*4,x,true)); }
      if (dz) for (let i=0;i<pose.ib.length;i+=3) { const t=[pose.ib[i],pose.ib[i+1],pose.ib[i+2]]; if (!dedans[t[0]]||!dedans[t[1]]||!dedans[t[2]]) continue; for (const v of t) { if (!c2.has(v)) { c2.set(v,n2+ex.length); const u=d2.slice(v*48,v*48+48), w=new DataView(u.buffer); w.setFloat32(8,w.getFloat32(8,true)+dz,true); ex.push(u); } ei.push(c2.get(v)); } }
      const vb2=new Uint8Array((n2+ex.length)*48), ib2=new Uint32Array(pose.ib.length+ei.length); vb2.set(d2); ex.forEach((u,i)=>vb2.set(u,(n2+i)*48)); ib2.set(pose.ib); ib2.set(ei,pose.ib.length); plus.push({ vb:vb2, ib:ib2 }); }
    out.push({ nom, vb:all, ib, plus, c:{ ...base, name:nom, cols, hi:[V.W,base.hi[1],V.L], probe:[(V.W-2.1)/2,1.5,V.L/2], grp:{ ...base.grp, ...(I.length?{ plus:[idx.length,I.length] }:{}) }, floors:base.floors.map((f,i)=>i?f:[-2.1,0,V.W,V.L,0,0,1]), spots:{ tv:[-1.8,1,3.6+V.tv] }, cadre:{ dx, dz:V.lits[1]?(zl+(V.lits[1][0]+V.lits[1][1])/2)/2-3.2:zl-3.2 } } });
  }
  return out;
}

// ---------- petits objets poses
const plastique=[178,170,150];
export function interrupteur(E=[.055,.042,.026]) { const m=new Mesh(); m.box(p=>[p[0]-.36,p[1]+1.2,p[2]],[-.04,.04,-.06,.06],.009,-.002,{ c:plastique,l:21 }); m.box(p=>[p[0]-.36,p[1]+1.2,p[2]],[-.013,.013,-.024,.024],.020,.009,{ c:[205,200,184],l:21 }); return { vb:m.bytes(()=>E), ib:m.ib }; }
export const FONTAINE = { x:-4.5, z:1.6, r:1.735, y0:.125, y1:.425, vasque:.80, bouton:[2.35,1.28,9.99] };
export function boutonFontaine(on) { const [x,y,z]=FONTAINE.bouton, m=new Mesh(), P=p=>[x-p[0],y+p[1],z-p[2]], E=[.10,.10,.095]; m.box(P,[-.085,.085,-.12,.12],.04,-.02,{ c:[168,164,150],l:12 }); const a=P([0,-.015,.04]), b=P([0,-.015,.062]); m.tube(a,b,.045,{ c:[70,68,64],l:21 },20); const L=on?{ c:[60,210,110],em:[1,1.1,.95] }:{ c:[215,58,36],em:[1.1,1.0,.95] }; const s=.034; m.quad(P([-s,-.015-s,.064]),P([s,-.015-s,.064]),P([s,-.015+s,.064]),P([-s,-.015+s,.064]),{ ...L,l:21 }); m.box(P,[-.055,.055,.06,.085],.044,.04,{ c:[40,40,42],l:21 }); return { vb:m.bytes(()=>E), ib:m.ib }; }
// ordinateurs allumables : centre de la dalle, sens dans lequel elle regarde (+1 ou -1 en z)
export const ORDIS = { oArr:[{ p:[-.605,1.41,.205], s:-1 }], oCub:[{ p:[-3,1.04,-3.555], s:1 },{ p:[3,1.04,3.555], s:-1 }] };
export function ecran({ p,s }) { const m=new Mesh(), w=.136, h=.1, z=p[2]+s*.004, q=(x,y)=>[p[0]+x*s*w,p[1]+y*h,z]; m.quad(q(-1,-1),q(1,-1),q(1,1),q(-1,1),{ uv:[0,1,1,-1],kind:5,c:[180,180,180],l:15,em:[1,1,1] }); return { vb:m.bytes(()=>[0,0,0]), ib:m.ib }; }

// ---------- dehors : caddies et voiture dans le brouillard
const pose = (x,z,a,y=0,roule=0) => p => { const c=cos(roule), s=sin(roule), X=p[0]*c-p[1]*s, Y=p[0]*s+p[1]*c, C=cos(a), S=sin(a); return [x+X*C+p[2]*S,y+Y,z-X*S+p[2]*C]; };
function caddie(m, T, siege=true) { const M={ c:[158,160,162],l:12 }, R=.0055, t=(a,b,r=R,o=M,n=5)=>m.tube(T(a),T(b),r,o,n);
  // panier : [demi-largeur, y, z arriere, z avant] en bas et en haut
  const B=[.19,.46,-.30,.36], H=[.27,.93,-.40,.48], at=(k,c)=>{ const q=B.map((v,i)=>v+(H[i]-v)*k); return [[-q[0],q[1],q[2]],[q[0],q[1],q[2]],[q[0],q[1],q[3]],[-q[0],q[1],q[3]]][c]; }, mel=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
  for (const k of [0,.2,.4,.6,.8,1]) for (let c=0;c<4;c++) t(at(k,c),at(k,(c+1)%4),k===1?.011:R*.7); for (let c=0;c<4;c++) { const N=c%2?13:8; for (let i=0;i<=N;i++) t(mel(at(0,c),at(0,(c+1)%4),i/N),mel(at(1,c),at(1,(c+1)%4),i/N),i%N?R*.7:R*1.3); } for (let i=1;i<9;i++) t(mel(at(0,0),at(0,3),i/9),mel(at(0,1),at(0,2),i/9),R*.7);
  for (const s of [-1,1]) { t([s*.24,.93,-.42],[s*.24,.40,-.36],.013); t([s*.24,.40,-.36],[s*.23,.14,-.42],.013); t([s*.24,.40,-.36],[s*.17,.15,.44],.013); t([s*.23,.14,-.42],[s*.17,.15,.44],.011); t([s*.24,.93,-.42],[s*.24,1.0,-.50],.013); for (const [x,z] of [[.23,-.40],[.17,.42]]) { t([s*x-.014,.062,z],[s*x+.014,.062,z],.062,{ c:[34,34,35],l:21 },12); t([s*x,.062,z],[s*x,.15,z],.014); } } t([-.24,.40,-.36],[.24,.40,-.36],.011); t([-.26,1.0,-.50],[.26,1.0,-.50],.018,{ c:[150,38,30],l:21 },8);
  if (siege) for (let i=0;i<5;i++) t([-.18+i*.09,.66,-.36],[-.18+i*.09,.90,-.24],R*.8); }
function voiture(m, T) { // berline des annees 80, l'arriere vers +z
  const C={ c:[188,180,158],l:21 }, V={ c:[40,46,50],l:4,kind:4 }, N={ c:[34,34,35],l:21 }, G={ c:[150,150,148],l:12 };
  // [z, bas, ceinture, demi-largeur en haut]
  const S=[[-2.13,.36,.60,.70],[-2.08,.27,.70,.73],[-1.15,.24,.86,.76],[-.85,.24,.90,.77],[1.30,.24,.95,.77],[1.42,.24,.96,.76],[2.02,.28,.92,.74],[2.10,.40,.86,.72]], w=.82; const q=(a,b,c,d,o)=>m.quad(T(a),T(b),T(c),T(d),o);
  for (let i=0;i<S.length-1;i++) { const [z,b,h,x]=S[i],[Z,B,H,X]=S[i+1], mi=(b+h)/2+.08, MI=(B+H)/2+.08; for (const s of [-1,1]) { const f=(A,B2,C2,D)=>s>0?q(D,C2,B2,A,C):q(A,B2,C2,D,C); f([s*(w-.03),b,z],[s*(w-.03),B,Z],[s*w,MI,Z],[s*w,mi,z]); f([s*w,mi,z],[s*w,MI,Z],[s*X,H,Z],[s*x,h,z]); } q([-x,h,z],[-X,H,Z],[X,H,Z],[x,h,z],C); }
  for (const [i,s] of [[0,-1],[S.length-1,1]]) { const [z,b,h,x]=S[i]; if (s<0) q([w-.03,b,z],[-(w-.03),b,z],[-x,h,z],[x,h,z],C); else q([-(w-.03),b,z],[w-.03,b,z],[x,h,z],[-x,h,z],C); m.box(p=>T([p[0],p[1],z+s*.03+p[2]]),[-w-.01,w+.01,.36,.53],.07,-.07,N); }
  // habitacle : vitres, toit, montants
  const b=[[-.76,.90,-.88],[.76,.90,-.88],[.76,.95,1.38],[-.76,.95,1.38]], t=[[-.57,1.36,-.22],[.57,1.36,-.22],[.57,1.37,.98],[-.57,1.37,.98]]; q(b[1],b[0],t[0],t[1],V); q(b[2],b[1],t[1],t[2],V); q(b[3],b[2],t[2],t[3],V); q(b[0],b[3],t[3],t[0],V); q(t[3],t[2],t[1],t[0],C); for (let i=0;i<4;i++) { m.tube(T(b[i]),T(t[i]),.035,C,6); m.tube(T(t[i]),T(t[(i+1)%4]),.028,C,6); } for (const s of [-1,1]) { m.tube(T([s*.77,.93,.28]),T([s*.575,1.365,.36]),.028,C,6); m.box(p=>T([s*.90+p[0],.98+p[1],-.62+p[2]]),[-.07,.07,-.05,.06],.05,-.04,C); m.box(p=>T([s*.80+p[0],.80+p[1],.12+p[2]]),[-.02,.02,-.012,.012],.08,-.08,N);
    for (const z of [-1.36,1.36]) { m.tube(T([s*.62,.30,z]),T([s*.835,.30,z]),.30,N,20); const a=T([0,0,0]), b=T([s,0,0]), nn=[b[0]-a[0],b[1]-a[1],b[2]-a[2]]; m.disque(T([s*.836,.30,z]),nn,.30,N); m.disque(T([s*.842,.30,z]),nn,.175,{ c:[118,118,116],l:12 }); m.disque(T([s*.846,.30,z]),nn,.05,N,8); }
    const f=(x0,x1,y0,y1,z,o)=>m.quad(...[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]].map(T),o); const a=s<0?-.70:.42; f(a,a+.28,.62,.80,2.112,{ c:[190,16,12],em:[2.6,2.6,2.6] }); } // un feu arriere encore allume de chaque cote
  m.quad(...[[-.24,.62,2.112],[.24,.62,2.112],[.24,.74,2.112],[-.24,.74,2.112]].map(T),{ c:[190,188,170],l:21 }); }
export function dehors() {
  const m=new Mesh(); caddie(m,pose(2.15,4.7,.75)); caddie(m,pose(3.55,6.9,-1.9,.27,1.62)); for (let i=0;i<4;i++) caddie(m,pose(-3.2-i*.02,10.4-i*.24,.05),i===0); voiture(m,pose(-1.25,9.9,PI+.06));
  const E=v=>{ const k=.50+.42*v.n[1]; return [1.02*k,1.07*k,1.12*k].map(e=>e*min(1,.35+v.p[1]*1.1)); };
  const boite=(x,z,a,l,w)=>{ const T=pose(x,z,a), c=[[-w,-l],[w,-l],[w,l],[-w,l]].map(([u,v])=>T([u,0,v])); return c.map((p,i)=>[p[0],p[2],c[(i+1)%4][0],c[(i+1)%4][2],0,1.2]); };
  return { vb:m.bytes(E), ib:m.ib, cols:[...boite(2.15,4.7,.75,.5,.28),...boite(3.3,6.9,-1.9,.5,.5),...boite(-3.23,10.05,.05,.9,.28),...boite(-1.25,9.9,PI+.06,2.15,.84)], ombres:[[2.15,4.7,.6,.4,cos(-.75),sin(-.75),.25],[-1.25,9.9,1.15,2.5,1,0,.62],[3.3,6.9,.7,.6,1,0,.25],[-3.23,10.05,.4,1,1,0,.25]] };
}
