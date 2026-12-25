// Celui qui tient la camera, vu dans le miroir : veste, mains, visage et camescope de 1994, sculptes au chargement comme les mannequins.
// Repere de travail : y vers le haut, face vers +z ; retourne vers -z a la sortie. L'objectif est a EYE = 1,62 m du sol.
import { smin, cap, ell, blend, hand, visage, polygonise } from './mannequins.js';
import { Mesh } from './teles.js';
const { hypot, min, max, abs, sin, cos, sqrt, PI } = Math;
const clamp=(v,a,b)=>v<a?a:v>b?b:v, sst=(a,b,v)=>{ v=clamp((v-a)/(b-a),0,1); return v*v*(3-2*v); };
const CX=-.028, CY=1.625; // axe du camescope : devant l'oeil droit
// boite a bords arrondis : centre, demi-tailles, rayon
const boite=(c,h,r)=>(x,y,z)=>{ x=abs(x-c[0])-h[0]+r; y=abs(y-c[1])-h[1]+r; z=abs(z-c[2])-h[2]+r; const a=max(x,0),b=max(y,0),d=max(z,0); return sqrt(a*a+b*b+d*d)+min(max(x,y,z),0)-r; };
const G=[.17,1.385,0], EPAULES=[[-G[0],G[1],G[2]],G], COUDES=[[-.315,1.185,.115],[.300,1.165,.135]], POIGNETS=[[-.128,1.535,.215],[.058,1.462,.200]];
// mains : [_, _, poignet, direction, normale de la paume]
const MAINS=[[0,0,[-.112,1.572,.232],[.10,.42,.90],[.97,.05,-.10]],[0,0,[.050,1.492,.215],[-.42,.30,.86],[-.10,.97,-.22]]];
const COUDES2=[[-.232,1.135,-.030],[.232,1.135,-.026]], POIGNETS2=[[-.250,.892,.030],[.252,.890,.042]], MAINS2=[[0,0,[-.251,.878,.034],[.03,-1,.12],[1,0,.1]],[0,0,[.253,.876,.046],[-.03,-1,.16],[-1,0,.1]]];
function veste(COUDES,POIGNETS) {
  const tronc=blend(.07, ell([0,.96,0],[.178,.14,.128]), ell([0,1.10,.004],[.172,.17,.124]), ell([0,1.27,-.006],[.182,.165,.125]), cap([-.04,1.41,-.012],[-.155,1.385,-.004],.056,.064), cap([.04,1.41,-.012],[.155,1.385,-.004],.056,.064));
  const col=(x,y,z)=>{ const a=y-1.468+z*.30, r=hypot(x,z+.004)-.071; return hypot(r,max(abs(a)-.022,0))-.013; };
  const bras=[0,1].map(i=>{ const s=EPAULES[i], c=COUDES[i], w=POIGNETS[i], m=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t); return blend(.03, cap(s,c,COUDES===COUDES2?.058:.066,.054), cap(c,m(c,w,.86),.054,.042), cap(m(c,w,.80),m(c,w,.90),.044,.042)); });
  return (x,y,z)=>{ const b=min(bras[0](x,y,z),bras[1](x,y,z)); let d=smin(max(tronc(x,y,z),.93-y),b,.05*sst(.98,1.30,y)+.001); d=smin(d,col(x,y,z),.018); // plis du tissu, plus serres aux coudes et a la taille
    const pl=sin(y*46+x*19*Math.sign(x)+sin(z*31+y*9)*1.6)*sin(y*17-abs(x)*24+z*13), k=.0016+.0034*sst(.09,.02,min(...COUDES.map(c=>hypot(x-c[0],y-c[1],z-c[2])-.05)))+.002*sst(1.12,.98,y); return d+pl*k; }; }
const jean=blend(.05, ell([0,.90,-.006],[.150,.12,.112]), ...[-1,1].flatMap(s=>[cap([s*.082,.86,0],[s*.095,.48,.008],.086,.064), cap([s*.095,.48,.008],[s*.102,.10,-.012],.062,.060), cap([s*.104,.052,-.03],[s*.118,.045,.125],.044,.040)]));
const cheveux=(pres)=>{ const c=ell([0,1.676,-.020],[.0835,.0945,.1000]), n=ell([0,1.60,-.045],[.066,.075,.060]), front=ell([0,1.632,.085],[.066,.078,.075]); return (x,y,z)=>{ let d=smin(c(x,y,z),n(x,y,z),.03); d+=sin(x*210+y*60)*sin(z*150-y*90)*.0016+sin(x*95)*.0012; if (pres) d-=.0050*sst(1.70,1.76,y)*(.6+.4*sin(x*70+z*40))+.0022*sin(x*330+sin(z*80)*2.); return max(max(d,-front(x,y,z)+(pres?.0055*sin(x*140+1.)+.0035*sin(x*310):0)),1.565-y-.25*max(0,-z)); }; };
// ---------- camescope : coque grise arrondie, objectif, viseur, micro
const DEVANT=.405; // face avant de la coque
function coque() { const b=boite([CX,CY,.272],[.0475,.0545,DEVANT-.272],.021), bosse=boite([CX,CY+.045,.300],[.034,.022,.092],.016), poignee=boite([CX-.050,CY-.004,.262],[.016,.040,.088],.014); return (x,y,z)=>smin(smin(b(x,y,z),bosse(x,y,z),.012),poignee(x,y,z),.008); }
const viseur=blend(.006, cap([CX,CY+.030,.105],[CX,CY+.034,.200],.0190,.0165), cap([CX,CY+.030,.098],[CX,CY+.030,.112],.0245,.0205)), micro=boite([CX,CY+.069,.372],[.018,.0115,.040],.0105);
export function porteur(mode='filme') {
  const seul=mode==='camera', nu=mode==='debout', out={ v:[], i:[] }, V=nu?veste(COUDES2,POIGNETS2):veste(COUDES,POIGNETS), T=visage(), t=(x,y,z)=>T(x,y+.010,z), C=cheveux(nu), M=(nu?MAINS2:MAINS).map(hand), K=coque(); const peau=(x,y,z)=>min(t(x,y,z),M[0].f(x,y,z),M[1].f(x,y,z)); const tout=seul?K:nu?(x,y,z)=>min(V(x,y,z),peau(x,y,z)):(x,y,z)=>min(V(x,y,z),peau(x,y,z),K(x,y,z));
  const ao=(x,y,z,a,b,c)=>{ let o=0; for (let i=1;i<=4;i++) { const d=i*.022; o+=max(0,d-tout(x+a*d,y+b*d,z+c*d))/d*(i<3?.40:.24); } return clamp(1-o*.72,.12,1); };
  // etiquette : occlusion, couleur, matiere
  const tag=(f)=>(x,y,z,a,b,c)=>[ao(x,y,z,a,b,c),...f(x,y,z,a,b,c)];
  const tagv=f=>nu?(x,y,z,a,b,c)=>[ao(x,y,z,a,b,c)*.4+.6,...f(x,y,z,a,b,c),10]:tag(f); // visage vu de pres : peau mate, ombres adoucies
  const tissu=(x,y,z)=>{ let c=[62,70,88]; if (y>1.21&&y<1.335&&abs(x)<.21&&z>-.05||y>1.21&&y<1.335&&abs(x)>.21) c=[104,52,48]; if (z>.05&&abs(x)<.0045&&y<1.45) c=[150,148,140]; if (abs(y-1.21)<.0045||abs(y-1.335)<.0045) c=[158,150,132]; return [...c,16]; }; // coupe-vent bicolore, fermeture eclair
  const chair=(x,y,z)=>{ const jo=.5*Math.exp(-((abs(x)-.035)**2+(y-1.60)**2)*900), le=z>.07&&abs(y-1.588)<.007&&abs(x)<.021; return le?[146,92,82,21]:[166+jo*16,128-jo*8,106-jo*8,21]; };
  if (!seul) {
  polygonise(V,[-.42,nu?.84:.92,-.17],[.42,1.55,.30],.0125,out,tag(tissu));
  polygonise(jean,[-.22,.012,-.17],[.22,.99,.19],.018,out,tag(()=>[56,62,74,16]));
  polygonise(t,[-.095,1.50,-.125],[.095,1.76,.115],nu?.0046:.0062,out,tagv(nu?(x,y,z)=>z>.055&&abs(y-1.6690+.13*max(0,abs(x)-.014))<.0030&&abs(x)>.012&&abs(x)<.046?[64,46,34,21]:chair(x,y,z):chair)); polygonise(C,[-.105,1.50,-.14],[.105,1.80,.11],nu?.0050:.0068,out,tag(()=>[52,38,28,16]));
  M.forEach(({ f,c })=>polygonise(f,c.map(v=>v-.118),c.map(v=>v+.118),.0052,out,tag(chair)));
  }
  if (!nu) {
  polygonise(K,[CX-.075,CY-.065,.125],[CX+.055,CY+.080,.425],.0048,out,tag((x,y,z,a,b,c)=>{ const j=abs(z-.375)<.0024||(abs(y-(CY-.030))<.0018&&z<.375&&x>CX)||(abs(z-.215)<.0018&&x>CX); return j?[58,58,60,21]:z>.375?[92,93,96,21]:[108,109,112,21]; }));
  polygonise(viseur,[CX-.030,CY,.07],[CX+.030,CY+.062,.225],.0045,out,tag(()=>[38,38,40,21])); polygonise(micro,[CX-.024,CY+.05,.325],[CX+.024,CY+.085,.418],.0036,out,tag((x,y,z)=>[z>.35&&(((x*420|0)+(z*420|0))&1)?30:58,58,60,21]));
  }
  const n=out.v.length, D=new DataView(new ArrayBuffer(n*48));
  out.v.forEach((v,k)=>{ const o=k*48, P=[-v[0],v[1],-v[2]], N=[-v[3],v[4],-v[5]]; const l=hypot(N[2],N[0])||1, Tg=abs(N[1])>.95?[1,0,0]:[N[2]/l,0,-N[0]/l]; for (let i=0;i<3;i++) { D.setFloat32(o+i*4,P[i],true); D.setInt8(o+12+i,Math.round(N[i]*127)); D.setInt8(o+16+i,Math.round(Tg[i]*127)); D.setUint8(o+32+i,v[7+i]); } D.setFloat32(o+20,v[0]*2.2,true); D.setFloat32(o+24,v[1]*2.2,true); D.setUint16(o+42,demi(v[6]),true); D.setUint8(o+44,v[10]); D.setUint8(o+45,v[11]||0); });
  const m=new Mesh(); if (nu) { for (const s of [-1,1]) { const X=s*.030, Y=1.6445, oeil=(dx,dy,a,b,z,c,em)=>{ const N=20, q=t=>[-(X+dx+cos(t)*a),Y+dy+sin(t)*b,-z]; for (let i=0;i<N;i+=2) m.quad([-(X+dx),Y+dy,-z],q(i/N*2*PI),q((i+1)/N*2*PI),q((i+2)/N*2*PI),{ c,l:21,k:4,em,n:[0,0,-1] }); }; oeil(0,.0010,.0136,.0054,.0818,[96,64,54]); oeil(0,-.0004,.0118,.0038,.0822,[132,124,116]); oeil(0,-.0002,.0046,.0039,.0826,[44,35,30]); oeil(0,-.0002,.0021,.0021,.0829,[9,9,10]); } }
  else { // objectif : fut a bagues, pare-soleil, lentilles
  const  Z=z=>[-CX,CY-.010,-z], tube=(z0,z1,r0,r1,c,l=21)=>m.tube(Z(z0),Z(z1),r0,{ c,l },40,r1), bague=(z,r0,r1,c,l=21)=>m.tube(Z(z),Z(z+.0002),r0,{ c,l },40,r1), A=DEVANT-.006;
  tube(A,A+.012,.0415,.0400,[92,93,96]); tube(A+.012,A+.040,.0385,.0385,[34,34,36]); for (let i=0;i<5;i++) tube(A+.015+i*.0045,A+.0172+i*.0045,.0394,.0394,[24,24,26]); tube(A+.040,A+.043,.0385,.0410,[150,150,152],12); tube(A+.043,A+.058,.0410,.0418,[30,30,32]); // pare-soleil
  const bout=A+.058, plat=(z,r0,r1,c,l=21)=>{ const N=40; for (let i=0;i<N;i++) { const p=(a,r)=>[-CX+cos(a)*r,CY-.010+sin(a)*r,-z], a=i/N*2*PI, b=(i+1)/N*2*PI; m.quad(p(a,r0),p(b,r0),p(b,r1),p(a,r1),{ c,l,n:[0,0,-1] }); } };
  plat(bout,.0355,.0418,[40,40,42]); plat(bout-.004,.0320,.0360,[16,16,17]); plat(bout-.005,.0305,.0322,[128,128,130],12); plat(bout-.0045,.0288,.0306,[14,14,16]);
  // lentille frontale bombee : verre sombre a reflets violets et verts, qui renvoie la piece
  { const R=20, S=40, r0=.0290, s=m.v.length; for (let j=0;j<=R;j++) for (let i=0;i<=S;i++) { const q=j/R, a=i/S*2*PI, x=cos(a)*q*r0, y=sin(a)*q*r0, z=bout-.006+.0075*(1-q*q), k=q*.62, nn=[cos(a)*k,sin(a)*k,-sqrt(1-k*k)]; const f=sst(.30,.62,q)*(1-sst(.66,.92,q)), pu=(1-sst(.05,.34,q)); m.v.push({ p:[-CX+x,CY-.010+y,-z],n:nn,t:[1,0,0],uv:[x*9,y*9],c:[18+f*46+pu*20,16+f*14+pu*34,30+f*74+pu*36],l:4,k:4,tv:-1,ao:1 }); }
    for (let j=0;j<R;j++) for (let i=0;i<S;i++) { const a=s+j*(S+1)+i, b=a+S+1; m.i.push(a,b+1,b,a,a+1,b+1); } }
  const lueur=(x,y,a,b,e,rot=0)=>{ const N=14, z=-(bout+.0022), p=t=>{ const u=cos(t)*a, v=sin(t)*b; return [-CX+x+u*cos(rot)-v*sin(rot),CY-.010+y+u*sin(rot)+v*cos(rot),z]; }; for (let i=0;i<N;i+=2) m.quad([-CX+x,CY-.010+y,z],p(i/N*2*PI),p((i+1)/N*2*PI),p((i+2)/N*2*PI),{ c:[200,205,215],em:e,l:21,n:[0,0,-1] }); };
  lueur(-.0105,.0125,.0062,.0030,[.55,.56,.60],.7); lueur(.0095,-.0105,.0026,.0016,[.16,.10,.24],.7); // reflets de l'ampoule
  // voyant rouge et plaque de marque sur la face avant
  const F=(x,y,a,b,o)=>{ const z=-(DEVANT+.0008), X=-CX+x, Y=CY+y; m.quad([X+a,Y-b,z],[X-a,Y-b,z],[X-a,Y+b,z],[X+a,Y+b,z],{ l:21,...o }); }; F(-.030,.0375,.0030,.0030,{ c:[235,36,26],em:[1.6,1.6,1.6] }); F(.018,.0415,.0130,.0032,{ c:[196,196,198],l:12 }); }
  if (seul) { const T=[CX,-(CY-.0550),.272]; for (const v of m.v) v.p=v.p.map((q,i)=>q+T[i]); for (let k=0;k<n;k++) for (let i=0;i<3;i++) D.setFloat32(k*48+i*4,D.getFloat32(k*48+i*4,true)+T[i],true); } // posee : milieu du dessous en (0,0,0)
  const b=new Uint8Array(m.bytes(()=>[0,0,0])), S=new Uint8Array(n*48+b.length); S.set(new Uint8Array(D.buffer)); S.set(b,n*48); return { vb:S, ib:new Uint32Array([...out.i,...m.i.map(v=>v+n)]) };
}
const demi=v=>{ if (v<=6e-5) return 0; const e=Math.floor(Math.log2(v)); return (e+15)<<10|Math.min(1023,Math.round((v/2**e-1)*1024)); };
