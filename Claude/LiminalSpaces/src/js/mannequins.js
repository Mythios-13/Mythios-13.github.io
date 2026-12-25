// Mannequins du centre commercial : modele sculpte par calcul au chargement, puis petite physique (pousser, renverser, glisser).
// Le corps est un champ de distance (capsules et ellipsoides fondues) transforme en maillage. Repere : y vers le haut, face vers +z.
const { hypot, min, max, abs, sin, cos, atan2, sqrt, PI } = Math;
const clamp = (v,a,b) => v<a?a:v>b?b:v, mix = (a,b,t) => a+(b-a)*t, sstep = (a,b,v) => { v=clamp((v-a)/(b-a),0,1); return v*v*(3-2*v); };
export const smin = (a,b,k) => { const h=max(k-abs(a-b),0)/k; return min(a,b)-h*h*k*.25; };
// capsule a deux rayons ; ellipsoide (distance approchee)
export const cap = (a,b,r,s=r) => { const X=b[0]-a[0],Y=b[1]-a[1],Z=b[2]-a[2],l=X*X+Y*Y+Z*Z; return (x,y,z) => { x-=a[0]; y-=a[1]; z-=a[2]; const t=clamp((x*X+y*Y+z*Z)/l,0,1); x-=X*t; y-=Y*t; z-=Z*t; return sqrt(x*x+y*y+z*z)-r-(s-r)*t; }; };
export const ell = (c,r) => (x,y,z) => { x-=c[0]; y-=c[1]; z-=c[2]; const a=x/r[0],b=y/r[1],d=z/r[2],k=sqrt(a*a+b*b+d*d); const e=a/r[0],f=b/r[1],g=d/r[2],q=sqrt(e*e+f*f+g*g); return q<1e-6?-min(...r):k*(k-1)/q; };
export const blend = (k,...f) => (x,y,z) => { let d=f[0](x,y,z); for (let i=1;i<f.length;i++) d=smin(d,f[i](x,y,z),k); return d; };
const lerp3 = (a,b,t) => a.map((v,i)=>mix(v,b[i],t)), add = (a,b,k=1) => a.map((v,i)=>v+b[i]*k), norm = a => { const l=hypot(...a)||1; return a.map(v=>v/l); }, cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// deux poses : bras le long du corps ; un pied en avant et un avant-bras leve
const POSES = [
  { legs:[[-.078,[-.09,.49,.012],[-.092,.085,-.022],.02],[.078,[.092,.49,.022],[.098,.085,-.004],.05]], arms:[[[-.160,1.408,0],[-.212,1.135,-.03],[-.228,.885,.035],[0,-1,.12],[1,0,.1]],[[.160,1.408,0],[.216,1.135,-.022],[.236,.888,.055],[.02,-1,.22],[-1,0,.1]]] },
  { legs:[[-.078,[-.085,.49,-.02],[-.088,.088,-.075],-.02],[.078,[.098,.495,.075],[.112,.085,.055],.09]], arms:[[[-.160,1.408,0],[-.225,1.14,-.045],[-.240,.892,.03],[-.03,-1,.18],[1,0,.1]],[[.160,1.408,0],[.226,1.148,-.05],[.262,1.03,.178],[.18,-.12,1],[-.35,.94,.12]]] },
];
function body(P) {
  const torso = blend(.055, ell([0,.955,0],[.134,.105,.096]), ell([-.056,.925,-.038],[.072,.085,.074]), ell([.056,.925,-.038],[.072,.085,.074]), ell([0,1.095,.002],[.112,.13,.080]), ell([0,1.275,-.008],[.140,.160,.098]), ell([-.062,1.292,.050],[.062,.055,.045]), ell([.062,1.292,.050],[.062,.055,.045]), cap([-.05,1.425,-.012],[-.140,1.412,-.004],.036,.043), cap([.05,1.425,-.012],[.140,1.412,-.004],.036,.043), cap([0,1.40,-.012],[0,1.53,.004],.054,.046));
  const leg = ([hx,k,a,tx]) => { const s=hx<0?-1:1, calf=add(lerp3(k,a,.30),[0,0,-.016]); const heel=[a[0],.045,a[2]-.022], toe=[a[0]+s*.022,.030,a[2]+.135];
    const f = blend(.030, cap([hx,.90,0],k,.077,.050), cap(k,a,.049,.031), ell(calf,[.045,.115,.046]), ell(add(k,[0,.005,.012]),[.045,.055,.044]), cap(heel,[toe[0]-s*.008,.028,toe[2]-.03],.030,.027), ell(toe,[.036,.020,.044]), cap(a,[a[0],.055,a[2]+.045],.032,.026)); return (x,y,z) => max(f(x,y,z), .013-y); };
  const l0=leg(P.legs[0]), l1=leg(P.legs[1]);
  const arm = ([s,e,w]) => blend(.026, cap(s,e,.041,.034), cap(e,w,.036,.0235), ell(lerp3(s,e,.45),[.043,.085,.047]), ell(lerp3(e,w,.24),[.039,.070,.040]));
  const a0=arm(P.arms[0]), a1=arm(P.arms[1]);
  return (x,y,z) => { const kl=mix(.010,.046,sstep(.74,.93,y)); let d=torso(x,y,z); d=smin(d,smin(l0(x,y,z),l1(x,y,z),mix(.004,.02,sstep(.7,.9,y))),kl); return smin(d,min(a0(x,y,z),a1(x,y,z)),mix(.002,.040,sstep(1.26,1.38,y))); };
}
export function visage() {
  const skull = blend(.035, ell([0,1.668,-.014],[.0735,.088,.092]), ell([0,1.622,.020],[.056,.080,.060]), ell([0,1.566,.052],[.024,.019,.022]), cap([0,1.50,.002],[0,1.60,-.012],.0455,.050), cap([-.041,1.590,.004],[-.016,1.562,.048],.013,.012), cap([.041,1.590,.004],[.016,1.562,.048],.013,.012));
  const nose = blend(.010, cap([0,1.662,.078],[0,1.628,.0965],.0062,.0085), ell([-.0085,1.622,.086],[.0075,.006,.008]), ell([.0085,1.622,.086],[.0075,.006,.008]));
  const brow = blend(.012, cap([-.044,1.672,.064],[-.013,1.675,.081],.006), cap([.044,1.672,.064],[.013,1.675,.081],.006));
  const sock = [ell([-.030,1.655,.094],[.019,.0125,.021]), ell([.030,1.655,.094],[.019,.0125,.021])], ball = [ell([-.030,1.654,.066],[.0165,.0125,.0145]), ell([.030,1.654,.066],[.0165,.0125,.0145])];
  const lips = blend(.004, ell([0,1.6025,.0800],[.0190,.0046,.0100]), ell([0,1.5945,.0790],[.0160,.0054,.0098]));
  const ear = [cap([-.0735,1.665,-.012],[-.068,1.628,-.004],.0095,.007), cap([.0735,1.665,-.012],[.068,1.628,-.004],.0095,.007)];
  return (x,y,z) => { let d=skull(x,y,z); if (z>.03) { d=smin(d,brow(x,y,z),.018); d=smin(d,nose(x,y,z),.014); for (const s of sock) { const c=-s(x,y,z), h=max(.012-abs(d-c),0)/.012; d=max(d,c)+h*h*.003; } d=smin(d,min(ball[0](x,y,z),ball[1](x,y,z)),.004); d=smin(d,lips(x,y,z),.007); } return smin(d,min(ear[0](x,y,z),ear[1](x,y,z)),.010); };
}
// tete lisse et abstraite : crane en oeuf, arete du front au nez, joues planes, levres closes, pas d'yeux
function head() {
  const crane = blend(.055, ell([0,1.678,-.018],[.0755,.0905,.0965]), ell([0,1.650,.022],[.0590,.0920,.0670]), ell([0,1.592,.040],[.0425,.0500,.0490]));
  const menton = ell([0,1.5545,.0690],[.0190,.0150,.0180]), cou = cap([0,1.485,-.004],[0,1.62,-.026],.0485,.0405);
  const arete = cap([0,1.7200,.0700],[0,1.6345,.0985],.0120,.0068), bout = ell([0,1.6290,.0985],[.0090,.0068,.0088]), ailes = [-1,1].map(s=>ell([s*.0085,1.6252,.0905],[.0066,.0054,.0088]));
  const plan = [-1,1].map(s=>ell([s*.0560,1.6500,.1420],[.0480,.0560,.0640])); // creux doux de l'oeil et de la joue, d'un seul tenant
  const hautL = blend(.006, ...[-1,1].map(s=>ell([s*.0070,1.6014,.0893],[.0138,.0050,.0094]))), basL = ell([0,1.5912,.0888],[.0158,.0066,.0096]);
  const smax = (a,b,k) => -smin(-a,-b,k), sousL = ell([0,1.5785,.1010],[.0170,.0062,.0105]);
  const oreille = (x,y,z) => { const s=abs(x)-.0735, c=.28, Y=(y-1.648)+(z+.014)*c, Z=(z+.014)-(y-1.648)*c, bas=sstep(.004,-.028,Y); const pav=ell([.0045+.10*max(0,-Z),0,0],[.0080,.0330,.0205-.0060*bas])(s,Y,Z), conque=ell([.0165,.004,.005],[.0100,.0190,.0110])(s,Y,Z); return smax(pav,-conque,.007); };
  return (x,y,z) => { let d=smin(crane(x,y,z),cou(x,y,z),.020); if (z>-.01) { d=smin(d,menton(x,y,z),.036); for (const o of plan) d=smax(d,-o(x,y,z),.030); d=smin(d,arete(x,y,z),.026); d=smin(d,bout(x,y,z),.009); d=smin(d,min(ailes[0](x,y,z),ailes[1](x,y,z)),.007); d=smax(d,-sousL(x,y,z),.012); d=smin(d,hautL(x,y,z),.005); d=smin(d,basL(x,y,z),.005); d+=.0014*Math.exp(-(((y-1.5967)/.0012)**2)-((x/.0165)**4))*sstep(.078,.086,z); } return smin(d,oreille(x,y,z),.007); };
}
export function hand([, , w, d, n]) {
  d=norm(d); const s=norm(cross(d,n)); n=norm(cross(s,d)); const at=(a,b,c)=>[0,1,2].map(i=>w[i]+d[i]*a+s[i]*b+n[i]*c); const fwd = s[2]<0?-1:1; // pouce vers l'avant
  const f=[cap(at(-.03,0,0),at(.02,0,0),.0235,.021)]; const F=[[.027,.088,.074,.0085],[.009,.092,.084,.0088],[-.009,.089,.078,.0085],[-.026,.081,.060,.0075]]; const fing=[];
  for (const [o,k,l,r] of F) { const b=fwd*o; f.push(cap(at(.012,b*.55,0),at(k,b,.001),.0165,.0115)); fing.push(blend(.005,cap(at(k,b,.001),at(k+l*.48,b*1.04,.007),r*1.08,r),cap(at(k+l*.48,b*1.04,.007),at(k+l*.95,b*1.02,.024),r,r*.78))); }
  const palm=blend(.014,...f), th=blend(.010,cap(at(.018,fwd*.018,.006),at(.062,fwd*.046,.016),.0135,.0105),cap(at(.062,fwd*.046,.016),at(.102,fwd*.050,.022),.0102,.0078));
  return { f:(x,y,z)=>{ let q=1; for (const g of fing) q=min(q,g(x,y,z)); return smin(smin(palm(x,y,z),q,.010),th(x,y,z),.012); }, c:at(.075,0,.01) };
}
// maillage du champ par « surface nets » : un sommet par case traversee, ramene sur la surface
export function polygonise(f, lo, hi, h, out, tag) {
  const N=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/h)+1), [A,B,C]=N, g=new Float32Array(A*B*C); let q=0; for (let k=0;k<C;k++) for (let j=0;j<B;j++) for (let i=0;i<A;i++) g[q++]=f(lo[0]+i*h,lo[1]+j*h,lo[2]+k*h);
  const id=new Int32Array(A*B*C).fill(-1), sx=1, sy=A, sz=A*B; const E=[]; for (let a=0;a<8;a++) for (const b of [1,2,4]) if (!(a&b)) E.push([a,a|b]);
  const off=a=>(a&1)*sx+(a>>1&1)*sy+(a>>2&1)*sz, O=[0,1,2,3,4,5,6,7].map(off);
  for (let k=0;k<C-1;k++) for (let j=0;j<B-1;j++) for (let i=0;i<A-1;i++) { const c=i+j*sy+k*sz; let m=0; for (let a=0;a<8;a++) if (g[c+O[a]]<0) m|=1<<a; if (!m||m===255) continue;
    let n=0,x=0,y=0,z=0; for (const [a,b] of E) if ((m>>a&1)!==(m>>b&1)) { const u=g[c+O[a]], v=g[c+O[b]], t=u/(u-v); x+=mix(a&1,b&1,t); y+=mix(a>>1&1,b>>1&1,t); z+=mix(a>>2&1,b>>2&1,t); n++; }
    x=lo[0]+(i+x/n)*h; y=lo[1]+(j+y/n)*h; z=lo[2]+(k+z/n)*h; const e=h*.35; let nx=0,ny=1,nz=0; for (let r=0;r<2;r++) { nx=f(x+e,y,z)-f(x-e,y,z); ny=f(x,y+e,z)-f(x,y-e,z); nz=f(x,y,z+e)-f(x,y,z-e); const l=hypot(nx,ny,nz)||1; nx/=l; ny/=l; nz/=l; if (!r) { const d=clamp(f(x,y,z),-h*.5,h*.5); x-=nx*d; y-=ny*d; z-=nz*d; } }
    id[c]=out.v.length; out.v.push([x,y,z,nx,ny,nz,...tag(x,y,z,nx,ny,nz)]); }
  const quad=(a,b,c,d,fl)=>{ if (a<0||b<0||c<0||d<0) return; if (fl) out.i.push(a,b,c,a,c,d); else out.i.push(a,c,b,a,d,c); };
  for (let k=1;k<C-1;k++) for (let j=1;j<B-1;j++) for (let i=1;i<A-1;i++) { const c=i+j*sy+k*sz, s=g[c]<0; if (s!==(g[c+sx]<0)) quad(id[c-sy-sz],id[c-sz],id[c],id[c-sy],s); if (s!==(g[c+sy]<0)) quad(id[c-sx-sz],id[c-sx],id[c],id[c-sz],s); if (s!==(g[c+sz]<0)) quad(id[c-sx-sy],id[c-sy],id[c],id[c-sx],s); }
}
const half = v => { if (v<=6e-5) return 0; const e=Math.floor(Math.log2(v)); return (e+15)<<10 | Math.round((v/2**e-1)*1024)&1023; };
const BASE = .175, HEIGHT = 1.74;
// socle chrome et tige, en revolution
function lathe(out, cx, cz, prof, n=40) { const s=out.v.length; prof.forEach(([r,y,nr,ny])=>{ for (let i=0;i<=n;i++) { const a=i/n*2*PI; out.v.push([cx+cos(a)*r,y,cz+sin(a)*r,cos(a)*nr,ny,sin(a)*nr,.9,-1,4]); } }); for (let j=0;j<prof.length-1;j++) for (let i=0;i<n;i++) { const a=s+j*(n+1)+i,b=a+n+1; out.i.push(a,b,a+1,a+1,b,b+1); } }
function model(P) {
  const out={ v:[], i:[] }, B=body(P), H=head(), hands=P.arms.map(hand);
  const all=(x,y,z)=>min(B(x,y,z),y>1.45?H(x,y,z):1,hands[0].f(x,y,z),hands[1].f(x,y,z)); const ao=(x,y,z,a,b,c)=>{ let o=0; for (let i=1;i<=4;i++) { const d=i*.024; o+=max(0,d-all(x+a*d,y+b*d,z+c*d))/d*(i<3?.42:.24); } return clamp(1-o*.72,.12,1); };
  // position le long du bras : 0 a l'epaule, 1 au poignet ; sert a dessiner les joints
  const along=(x,y,z)=>{ let best=-.12, bd=.075; for (const [s,e,w] of P.arms) for (const [a,b,k] of [[s,e,0],[e,w,.5]]) { const X=b[0]-a[0],Y=b[1]-a[1],Z=b[2]-a[2], t=clamp(((x-a[0])*X+(y-a[1])*Y+(z-a[2])*Z)/(X*X+Y*Y+Z*Z),0,1), d=hypot(x-a[0]-X*t,y-a[1]-Y*t,z-a[2]-Z*t); if (d<bd) { bd=d; best=k+t*.5; } } return best; };
  polygonise(B,[-.36,-.005,-.17],[.36,1.52,.27],.0145,out,(x,y,z,a,b,c)=>[ao(x,y,z,a,b,c),along(x,y,z),3]);
  polygonise(H,[-.098,1.505,-.125],[.098,1.775,.118],.0038,out,(x,y,z,a,b,c)=>[mix(ao(x,y,z,a,b,c),1,z>.03?.55:.2),-1,3]);
  hands.forEach(({ f,c })=>polygonise(f,c.map(v=>v-.118),c.map(v=>v+.118),.0048,out,(x,y,z,a,b,c)=>[ao(x,y,z,a,b,c),1.2,3]));
  lathe(out,0,0,[[BASE,0,1,0],[BASE,.007,1,0],[BASE,.007,.7,.7],[BASE-.004,.011,.7,.7],[BASE-.004,.011,0,1],[.0001,.012,0,1]]); const a=P.legs[0][2]; lathe(out,a[0],a[2]-.062,[[.0065,.01,1,0],[.0065,.34,1,0],[.0001,.345,0,1]],12);
  // format des sommets du moteur, 48 octets
  const n=out.v.length, V=new DataView(new ArrayBuffer(n*48)); out.v.forEach((v,k)=>{ const o=k*48; for (let i=0;i<3;i++) { V.setFloat32(o+i*4,v[i],true); V.setInt8(o+12+i,Math.round(v[3+i]*127)); } const t=norm(abs(v[4])>.95?[1,0,0]:[v[5],0,-v[3]]); for (let i=0;i<3;i++) V.setInt8(o+16+i,Math.round(t[i]*127)); V.setFloat32(o+20,v[1],true); V.setFloat32(o+24,v[7],true); const m=v[8]===4; [m?205:178,m?205:166,m?208:150,0].forEach((c,i)=>V.setUint8(o+32+i,c)); V.setUint16(o+42,half(v[6]),true); V.setUint8(o+44,m?12:21); V.setUint8(o+45,m?0:3); });
  // sommets clairsemes : jusqu'ou le corps peut basculer avant de toucher le sol
  const sil=[]; for (let k=0;k<n;k+=3) if (out.v[k][1]>.15) sil.push(out.v[k][0],out.v[k][1],out.v[k][2]);
  return { vb:V.buffer, ib:new Uint32Array(out.i), sil };
}
export const buildModels = () => POSES.map(model);
// ou sont les mannequins : [x, z, orientation, pose], et la lumiere moyenne du lieu a cet endroit
const SPOTS = { mShop:{ E:[.062,.059,.048], m:[[1.1,4.2,PI-.2,1],[-.7,3.4,PI+.5,0]] }, mWing:{ E:[.102,.082,.061], m:[[-1.57,7.2,PI+.41,1]] }, mAtr:{ E:[.142,.144,.140], m:[[-1.48,-.97,-.16,0]] } };
const K = 8.6, R0 = .19;
export class Mannequins {
  constructor(eng, collide, sound) { this.eng=eng; this.collide=collide; this.sound=sound; }
  // cree les mannequins d'un lieu quand il en recoit, les oublie quand il les perd (ils reviennent debout)
  sync(inst) { const S=SPOTS[inst.type], on=S && inst.variants.includes('mann'); if (!on) { if (inst.props) inst.props=null; return null; } return inst.props||(inst.props=S.m.map(([x,z,yaw,pose])=>({ x,z,yaw,pose,E:S.E,st:0,th:0,om:0,dx:0,dz:1,vx:0,vz:0,w:0,M:new Float32Array(16),drag:0 }))); }
  // points du corps le long de l'axe, avec leur hauteur
  axis(m,h) { const a=-BASE*Math.sign(m.th||1), p=-a, s=sin(m.th), c=cos(m.th); return [m.x+m.dx*(p+a*c+h*s), h*c-a*s, m.z+m.dz*(p+a*c+h*s)]; }
  // ecarte le corps des murs ; renvoie ce qui reste d'enfoncement
  resolve(inst,m) { const hs=m.st?[.1,.55,1,1.4,1.68]:[.1]; let left=0; for (let it=0;it<4;it++) { left=0; for (const h of hs) { const a=this.axis(m,h), q=[a[0],max(0,a[1]-.6),a[2]], x=q[0], z=q[2]; this.collide(inst,q,h<.2?R0:.13,true); const ex=q[0]-x, ez=q[2]-z; m.x+=ex; m.z+=ez; left=max(left,hypot(ex,ez)); } if (left<.002) break; } return left; }
  topple(inst,m,dx,dz,om) { if (m.st) return; const l=hypot(dx,dz)||1; m.dx=dx/l; m.dz=dz/l; m.st=1; m.th=max(abs(m.th),.04); m.om=om; m.b=0; m.vx=m.dx*om*.12; m.vz=m.dz*om*.12; m.w=(Math.random()-.5)*.8;
    const c=cos(m.yaw), s=sin(m.yaw), lx=m.dx*c-m.dz*s, lz=m.dx*s+m.dz*c, S=this.eng.models[m.pose].sil; let t=PI*.6; for (let i=0;i<S.length;i+=3) { const a=S[i]*lx+S[i+2]*lz-BASE; if (a>-BASE) t=min(t,atan2(S[i+1],a)); } m.max=t; this.sound('knock',m,om); }
  // coup donne par le joueur
  hit(inst,m,from) { this.topple(inst,m,m.x-from[0],m.z-from[2],1.5); }
  // contact avec le joueur, appele a chaque petit pas ; modifie p et vel
  contact(inst,p,vel) { if (!inst.props || p[1]>1.2) return; for (const m of inst.props) {
    if (!m.st) { let dx=m.x-p[0], dz=m.z-p[2], d=hypot(dx,dz); const lim=.27+R0; if (d>=lim) continue; if (d<1e-4) { dx=1; dz=0; d=1; } const nx=dx/d, nz=dz/d, vn=vel[0]*nx+vel[1]*nz;
      if (vn>3.3) { this.topple(inst,m,nx,nz,1.2+vn*.32); vel[0]*=.5; vel[1]*=.5; continue; }
      const ov=lim-d; m.x+=nx*ov*.6; m.z+=nz*ov*.6; this.resolve(inst,m); if (vn>.3) { m.dx=nx; m.dz=nz; m.om+=ov*9; } m.drag+=ov; if (m.drag>.16) { m.drag=0; this.sound('scrape',m,1); }
      dx=m.x-p[0]; dz=m.z-p[2]; d=hypot(dx,dz)||1; if (d<lim) { p[0]-=dx/d*(lim-d); p[2]-=dz/d*(lim-d); } }
    else { const a=this.axis(m,0), b=this.axis(m,HEIGHT), X=b[0]-a[0], Z=b[2]-a[2], l2=X*X+Z*Z||1e-6, t=clamp(((p[0]-a[0])*X+(p[2]-a[2])*Z)/l2,0,1); const y=mix(a[1],b[1],t); if (y>1.5) continue; const cx=a[0]+X*t, cz=a[2]+Z*t; let nx=cx-p[0], nz=cz-p[2]; const d=hypot(nx,nz), ov=.36-d; if (ov<=0 || d<.02) continue; nx/=d; nz/=d;
      const vn=max(0,vel[0]*nx+vel[1]*nz); if (vn<.2) continue; const rx=(t-.5)*X, rz=(t-.5)*Z, k=(rz*nx-rx*nz)/(l2*.12+.05); m.vx=mix(m.vx,nx*vn*.45,.35); m.vz=mix(m.vz,nz*vn*.45,.35); m.w=mix(m.w,clamp(k*vn*.35,-3,3),.3); vel[0]*=.985; vel[1]*=.985; m.drag+=ov*.1; if (m.drag>.16) { m.drag=0; this.sound('scrape',m,.7); } } } }
  spin(m,a) { // rotation autour du milieu du corps couche
    const g=this.axis(m,HEIGHT*.5), c=cos(a), s=sin(a), x=m.x-g[0], z=m.z-g[2]; m.x=g[0]+x*c+z*s; m.z=g[2]-x*s+z*c; const X=m.dx, Z=m.dz; m.dx=X*c+Z*s; m.dz=-X*s+Z*c; m.yaw+=a; }
  update(insts,dt) { for (const inst of insts) { const L=this.sync(inst); if (!L) continue; for (const m of L) {
      if (m.st===0) { if (m.om||m.th) { m.om+=(-90*m.th-9*m.om)*dt; m.th=clamp(m.th+m.om*dt,-.09,.09); if (abs(m.om)<.002 && abs(m.th)<.0005) m.om=m.th=0; }
        for (const o of L) if (o!==m && !o.st) { const dx=o.x-m.x, dz=o.z-m.z, d=hypot(dx,dz)||1, ov=R0*2+.06-d; if (ov>0) { o.x+=dx/d*ov*.5; o.z+=dz/d*ov*.5; m.x-=dx/d*ov*.5; m.z-=dz/d*ov*.5; this.resolve(inst,o); this.resolve(inst,m); } } }
      else { const f=Math.exp(-dt*(m.st===1?1.2:4.5)); m.vx*=f; m.vz*=f; m.w*=f; const px=m.x, pz=m.z; m.x+=m.vx*dt; m.z+=m.vz*dt; if (abs(m.w)>.004) this.spin(m,m.w*dt);
        if (m.st===1) { const th=m.th; m.om+=K*sin(max(.05,m.th))*dt; m.th=min(m.max,m.th+m.om*dt);
          for (const o of L) if (o!==m && !o.st) for (const h of [.9,1.3,1.68]) { const a=this.axis(m,h); if (a[1]>.25 && a[1]<1.7 && hypot(a[0]-o.x,a[2]-o.z)<.30) { this.topple(inst,o,o.x-m.x,o.z-m.z,m.om*.6+.4); break; } }
          if (this.resolve(inst,m)>.012) { m.x=px; m.z=pz; m.th=th; this.sound('fall',m,m.om*.6); m.om=0; m.st=2; m.vx=m.vz=m.w=0; } // appuye contre un mur ou un rayonnage
          else if (m.th>=m.max) { this.sound('fall',m,m.om); m.om*=-.24; m.b++; if (m.om>-.35||m.b>4) { m.om=0; m.st=2; } else m.th+=m.om*dt; } }
        else if (hypot(m.vx,m.vz)>.01||abs(m.w)>.01) { if (this.resolve(inst,m)>.02) { m.x=px; m.z=pz; m.vx=m.vz=m.w=0; } } }
      this.matrix(m); } } }
  matrix(m) { const c=cos(m.yaw), s=sin(m.yaw), C=cos(m.th), S=sin(m.th), D=[m.dx,m.dz], p=BASE*Math.sign(m.th||1); const rot=(x,y,z)=>{ const a=x*D[0]+z*D[1], X=x-a*D[0], Z=z-a*D[1], A=a*C+y*S; return [X+A*D[0],y*C-a*S,Z+A*D[1]]; };
    const e=[rot(c,0,-s),rot(0,1,0),rot(s,0,c)], q=rot(p*D[0],0,p*D[1]); e.forEach((v,i)=>{ m.M.set(v,i*4); m.M[i*4+3]=0; }); m.M.set([m.x+p*D[0]-q[0],-q[1],m.z+p*D[1]-q[2],1],12); }
  // ombres de contact : [x, z, demi-longueur, demi-largeur, cos, sin, force]
  shadows(m) { const g=this.axis(m,HEIGHT*.52), k=sin(abs(m.th)), up=1-k; const out=[[m.x,m.z,.34,.34,1,0,.55*(.35+.65*up)]]; if (k>.15) out.push([g[0],g[2],.25+k*.85,.36,m.dx,m.dz,.62*k*k]); return out; }
}
