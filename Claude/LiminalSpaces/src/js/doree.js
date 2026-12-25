// Neuvieme cassette, doree : un bonus, hors du compte des huit. Debout au bord du quai de la station, elle fait la taille
// d'une cassette ; quand on arrive a ses pieds, on ne mesure plus que cinq centimetres. Une fois prise, elle brille au menu.
import { Mesh } from './teles.js';
const { cos, sin, PI } = Math;
export const DOREE = { p:[6.60,0,-15.6], yaw:-.86, mot:'Neuf. Celle-là, je l’ai filmée pour moi. On me voit sourire, une seconde.' };
const OR={ c:[206,152,56],l:12,kind:4 }, OR2={ c:[168,116,38],l:12,kind:4 }, NOIR={ c:[26,22,18],l:21,kind:4 };
// pave a aretes chanfreinees de r
function pave(m,[x0,x1,y0,y1,z0,z1],r,o) { const lo=[x0,y0,z0], hi=[x1,y1,z1], pt=(s,ax)=>[0,1,2].map(i=>{ const v=s[i]>0?hi[i]:lo[i]; return i===ax?v:v-s[i]*r; }), N=n=>{ const l=Math.hypot(...n); return n.map(v=>v/l); };
  for (let ax=0;ax<3;ax++) for (const s of [-1,1]) { const u=(ax+1)%3, w=(ax+2)%3, c=(a,b)=>{ const k=[0,0,0]; k[ax]=s; k[u]=a; k[w]=b; return pt(k,ax); }, n=[0,0,0]; n[ax]=s; m.quad(c(-1,-1),c(1,-1),c(1,1),c(-1,1),{ ...o,n });
    for (const t of [-1,1]) { const k=(a,b)=>{ const q=[0,0,0]; q[ax]=s; q[u]=t; q[w]=a; return pt(q,b); }, n2=[0,0,0]; n2[ax]=s; n2[u]=t; m.quad(k(-1,ax),k(1,ax),k(1,u),k(-1,u),{ ...o,n:N(n2) }); } }
  for (const a of [-1,1]) for (const b of [-1,1]) for (const c of [-1,1]) { const s=[a,b,c]; m.quad(pt(s,0),pt(s,1),pt(s,2),pt(s,2),{ ...o,n:N(s) }); } }
export function doree() {
  const m=new Mesh(), W=.0515, H=.187, D=.0125; pave(m,[-W,W,0,H,-D,D],.0016,OR);
  for (const f of [-1,1]) { const z=f*D, P=(x,y,e=0)=>[x*f,y,z+f*e], n=[0,0,f];
    // fenetre et bobines, l'une au-dessus de l'autre puisque la cassette est debout
    const cadre=(a,b,c,d,e,o)=>pave(m,[a,b,c,d,Math.min(z-f*.001,z+f*e),Math.max(z-f*.001,z+f*e)],.0005,o); cadre(-.034,.030,.030,.157,.0008,OR2);
    for (const y of [.056,.131]) { m.disque(P(-.002,y,.0010),n,.0245,NOIR,48); for (const [r,h] of [[.0245,.0011],[.0185,.0013],[.0125,.0015]]) for (let i=0;i<48;i++) { const a=i/48*2*PI, b=(i+1)/48*2*PI, q=(t,R)=>P(-.002+cos(t)*R,y+sin(t)*R,h); m.quad(q(a,r-.0014),q(b,r-.0014),q(b,r),q(a,r),{ ...(r>.02?OR:OR2),n }); }
      m.disque(P(-.002,y,.0016),n,.0095,OR,36); m.disque(P(-.002,y,.0018),n,.0052,NOIR,30); for (let i=0;i<6;i++) { const a=i/6*2*PI+.3; m.tube(P(-.002+cos(a)*.0074,y+sin(a)*.0074,.0012),P(-.002+cos(a)*.0044,y+sin(a)*.0044,.0022),.0008,OR,8); } }
    for (let i=0;i<9;i++) cadre(.036,.046,.034+i*.0135,.0415+i*.0135,.0007,OR2); for (const [x,y] of [[-.045,.008],[.045,.008],[-.045,.179],[.045,.179]]) { m.disque(P(x,y,.0006),n,.0026,OR2,20); m.tube(P(x-.0018,y,.0007),P(x+.0018,y,.0007),.0003,NOIR,5); } }
  // sur la face avant, le chiffre 9 en relief, allume
  const e=new Mesh(), LU={ c:[255,206,110],l:21,em:[2.6,1.9,.75] }, L=[]; for (let i=0;i<=22;i++) { const a=-.25+i/22*2*PI; L.push([-.002+cos(a)*.0062,.0995+sin(a)*.0062]); } L.push([.0040,.0920],[.0020,.0870],[-.0010,.0835]);
  for (let i=0;i<L.length-1;i++) e.tube([...L[i],D+.0012],[...L[i+1],D+.0012],.0011,LU,8);
  const f=M=>({ vb:M.bytes(()=>[.13,.12,.10]), ib:M.ib }); return [f(m),f(e)];
}
