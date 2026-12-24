// Silhouette d'ombre : un petit volume de fumee noire en forme de corps, parcouru par le shader, avec deux yeux blancs.
// Dessinee par engine.js dans tout lieu qui porte la variante « fig » ; world.js decide quand elle apparait et se dissipe.
export class Ombre {
  constructor(eng) {
    this.eng=eng; const gl=eng.gl; this.vao=gl.createVertexArray(); this.p=eng.prog(Ombre.VS,Ombre.FS);
    this.blink=1; this.nb=3;
    this.r={ vapeur:1, densite:1, yeux:1, eclat:1, taille:1 };
    // bruit 3D raccordable, quatre octaves dans un seul canal
    const N=32, d=new Uint8Array(N*N*N*2); let s=1234567; const R=()=>(s=s*16807%2147483647)/2147483647; const mk=()=>{ const g=new Float32Array(N*N*N); let a=1,t=0; for (const f of [4,8,16]) { const r=Float32Array.from({ length:f*f*f },R), at=(x,y,z)=>r[(x%f)+(y%f)*f+(z%f)*f*f], S=v=>v*v*(3-2*v); let q=0; for (let z=0;z<N;z++) for (let y=0;y<N;y++) for (let x=0;x<N;x++) { const X=x/N*f,Y=y/N*f,Z=z/N*f,i=X|0,j=Y|0,k=Z|0,u=S(X-i),v=S(Y-j),w=S(Z-k), L=(a,b,t)=>a+(b-a)*t; g[q++]+=a*L(L(L(at(i,j,k),at(i+1,j,k),u),L(at(i,j+1,k),at(i+1,j+1,k),u),v),L(L(at(i,j,k+1),at(i+1,j,k+1),u),L(at(i,j+1,k+1),at(i+1,j+1,k+1),u),v),w); } t+=a; a*=.55; } return g.map(v=>v/t); };
    const g=mk(), h=mk(); for (let i=0;i<N*N*N;i++) { d[i*2]=Math.max(0,Math.min(255,(g[i]-.5)*430+128)); d[i*2+1]=Math.max(0,Math.min(255,(h[i]-.5)*430+128)); }
    this.tex=gl.createTexture(); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_3D,this.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1); gl.texImage3D(gl.TEXTURE_3D,0,gl.RG8,N,N,N,0,gl.RG,gl.UNSIGNED_BYTE,d); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4); for (const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT],[gl.TEXTURE_WRAP_R,gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D,a,b);
  }
  // etat par lieu : inst.ombre.vie va de 1 (entiere) a 0 (dissipee), vers inst.ombre.but
  update(insts,dt) { for (const x of insts) { if (!x.variants.includes('fig')) { x.ombre=null; continue; } const o=x.ombre||(x.ombre={ vie:1,but:1 }); o.vie+=Math.max(-dt*.8,Math.min(dt*.8,o.but-o.vie)); } this.nb-=dt; if (this.nb<0) this.nb=2.5+Math.random()*6; this.blink=this.nb<.14?Math.abs(this.nb/.07-1):1; }
  draw(cam,inst,M,clip,lvl,rect,p,vie=1) { if (vie<.002) return;
    const gl=this.eng.gl, u=this.p.u, c=this.eng.cells[inst.type], W=[p[0]*M.c+p[2]*M.s+M.x,p[1]+M.y,-p[0]*M.s+p[2]*M.c+M.z];
    gl.scissor(rect[0],rect[1],Math.max(0,rect[2]-rect[0]),Math.max(0,rect[3]-rect[1])); gl.stencilFunc(gl.EQUAL,lvl,255); gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.useProgram(this.p.p); gl.bindVertexArray(this.vao); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_3D,this.tex); gl.uniform1i(u.uN,9); gl.uniformMatrix4fv(u.uVP,false,cam.vp); gl.uniform3fv(u.uW,W); gl.uniform3fv(u.uEye,cam.eye); gl.uniform4fv(u.uClip,clip||[0,0,0,1]); gl.uniform1f(u.uTime,(cam.time||0)%1000); gl.uniform4f(u.uHaze,...c.haze,c.hazeD); const r=this.r; gl.uniform4f(u.uR,r.vapeur,r.densite,r.yeux,r.eclat); gl.uniform3f(u.uS,vie,this.blink,r.taille); gl.uniform1f(u.uExp,c.exp); gl.uniform1f(u.uPas,cam.reflPass||cam.live?20:44);
    gl.drawArrays(gl.TRIANGLES,0,6); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND); }
}
Ombre.VS=`#version 300 es
precision highp float; uniform mat4 uVP; uniform vec3 uW, uEye, uS; uniform vec4 uClip; out vec3 vO; flat out vec3 vE; out float vC;
void main(){ int i[6] = int[6](0,1,2,0,2,3); int k = i[gl_VertexID]; vec2 q = vec2(k==1||k==2?1.:-1., k>=2?1.:0.);
  vec3 f = uEye-uW; f.y = 0.; f = normalize(f); vec3 r = vec3(f.z,0.,-f.x); // toujours tournee vers celui qui regarde
  vec3 o = vec3(q.x*1.25, mix(-.02,3.1,q.y), 0.)*uS.z; o.z = min(.55*uS.z, length((uEye-uW).xz)*.5); vec3 w = uW + r*o.x + vec3(0.,o.y,0.) + f*o.z; /* plan avance, pour que la nappe au sol ne soit pas coupee */ vec3 e = uEye-uW; vE = vec3(dot(e,r),e.y,dot(e,f))/uS.z; vO = o/uS.z; vC = dot(vec4(w,1.),uClip); gl_Position = uVP*vec4(w,1.); }`;
Ombre.FS=`#version 300 es
precision highp float; precision highp sampler3D; in vec3 vO; flat in vec3 vE; in float vC; uniform sampler3D uN; uniform float uTime, uExp, uPas; uniform vec4 uHaze, uR; uniform vec3 uS; out vec4 o;
float h(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
float sm(float a,float b,float k){ float d = max(k-abs(a-b),0.)/k; return min(a,b)-d*d*k*.25; }
float cap(vec3 p, vec3 a, vec3 b, float r, float s){ p -= a; b -= a; float t = clamp(dot(p,b)/dot(b,b),0.,1.); return length(p-b*t)-mix(r,s,t); }
float body(vec3 p){ // grand, maigre, bras trop longs ; les jambes se perdent dans la fumee
  float t = uTime; p.x += sin(t*.55)*.022*p.y*.5; p.x += sin(t*.31+1.)*.02*smoothstep(1.4,1.9,p.y); vec3 q = p; float tilt = .10*sin(t*.23)+.05; q.xy -= vec2(0.,1.62); q.xy = mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*q.xy; q.xy += vec2(0.,1.62);
  float d = (length((q-vec3(0.,1.80,.01))/vec3(.088,.135,.105))-1.)*.09; d = sm(d, cap(q,vec3(0.,1.55,0.),vec3(0.,1.70,0.),.055,.045), .05);
  float br = 1.+.02*sin(t*1.1); d = sm(d, cap(p,vec3(-.17,1.50,0.),vec3(.17,1.50,0.),.062,.062), .10); d = sm(d, cap(p*vec3(1.,1.,1.25),vec3(0.,1.40,0.),vec3(0.,1.02,0.),.165*br,.105), .12); d = sm(d, cap(p*vec3(1.,1.,1.2),vec3(0.,1.02,0.),vec3(0.,.88,0.),.11,.125), .08);
  float s = p.x<0.?-1.:1.; vec3 m = vec3(abs(p.x),p.yz); float aw = .018*sin(t*.7+s); d = sm(d, min(cap(m,vec3(.205,1.49,0.),vec3(.275+aw,1.10,-.03),.047,.034), cap(m,vec3(.275+aw,1.10,-.03),vec3(.285+aw*2.,.66,.05),.034,.020)), .05);
  for (int i=0;i<3;i++) { float a = float(i)-1.; d = min(d, cap(m,vec3(.285+aw*2.,.68,.05),vec3(.290+aw*2.+a*.026,.50,.065+a*.008),.013,.004)); } // doigts effiles
  d = sm(d, cap(m,vec3(.075,.90,0.),vec3(.085,.10,0.),.082,.045), .05); return d; }
void main(){
  if (vC < 0.) discard; vec3 rd = normalize(vO-vE); float dist = length(vO-vE)*uS.z; float vie = uS.x, dis = 1.-vie; float t = uTime;
  float T = .62, zf = 1./max(abs(rd.z),.15); float tc = -vE.z/min(rd.z,-.05), t0 = max(.02, tc-T*.75*zf), t1 = tc+T*.75*zf; float n = uPas, dt = (t1-t0)/n; float a = 0.; float j = h(gl_FragCoord.xy+fract(t)*61.);
  for (float i=0.; i<n; i++) { vec3 p = vE+rd*(t0+(i+j)*dt); if (p.y<0.||p.y>3.||abs(p.x)>1.22) continue;
    vec3 w1 = p*vec3(.75,.55,.75)-vec3(0.,t*.10,0.); vec2 n1 = textureLod(uN,w1,0.).rg-.5; vec2 n2 = textureLod(uN,p*vec3(2.1,1.5,2.1)-vec3(t*.03,t*.26,0.)+n1.x*.3,0.).rg-.5; float n3 = textureLod(uN,p*vec3(5.2,3.4,5.2)-vec3(0.,t*.47,t*.05)+n2.x*.35,0.).r-.5;
    float v = uR.x; float bas = smoothstep(.75,.0,p.y); vec3 q = p; q.xz += (n1*.16+n2*.05)*v*(.25+bas*1.3+dis*3.); q.y -= (n2.x*.05)*v+dis*dis*(.5+n1.y); float d = body(q);
    // coeur opaque, bord ronge par le bruit, puis filets qui montent
    float edge = .030+.050*v+bas*.09+dis*.12; float c = smoothstep(edge*.45,-edge*.55,d+(n2.y*.085+n3*.055)*v*(.55+bas)+dis*(.30+n2.x*.5)-.004); c *= mix(1.,.30,bas*v*.75);
    vec3 l = p; l.xz += (n1*.34+n2*.10)*v; l.y -= .16+.10*n1.x; float dl = min(d, body(l)); float fil = smoothstep(.20*v+.03+dis*.35,.0,dl)*smoothstep(.02,.34,n2.x+n3*.55+n1.y*.45-.02); fil *= smoothstep(2.6,1.7,p.y);
    float sol = smoothstep(.24,.0,p.y)*smoothstep(.95,.10,length(p.xz)+n1.x*.55)*smoothstep(-.22,.35,n2.x+n3*.4+.08); // nappe au sol
    float bord = smoothstep(1.2,.9,abs(p.x)); float den = (c*42.*uR.y + (fil*3.4+sol*3.0)*v)*bord*smoothstep(0.,.35,vie); a += (1.-a)*(1.-exp(-den*dt)); if (a>.995) break; }
  float fog = exp(-dist*uHaze.w); vec3 col = (uHaze.rgb*(1.-fog)+vec3(.0008,.0009,.0012))*a;
  // yeux : deux fentes blanches, un halo faible ; ils apparaissent les premiers et s'eteignent les derniers
  float sway = sin(t*.55)*.02+sin(t*.31+1.)*.02, tilt = .10*sin(t*.23)+.05; vec3 e = vE+rd*((.095-vE.z)/min(rd.z,-.05)); vec2 g = e.xy+vec2(sway,0.)-vec2(0.,1.62); g = mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*g-vec2(0.,.195); float mn = dist*.00085/uS.z; float ex = abs(g.x)-.036; vec2 r = vec2(.0155,.0098*max(uS.y,.06))*uR.z+mn; vec2 k = vec2(ex, g.y-ex*.12)/r; float l = length(k); float px = fwidth(l)+.12; float ev = smoothstep(.0,.30,vie)*uR.w; float core = smoothstep(1.+px,1.-px*1.5,l)*ev; float halo = exp(-max(l-1.,0.)*1.15)*.055*ev*uS.y;
  vec3 eye = vec3(.94,.98,1.)*(core*1.5+halo)/max(uExp,.35); a = max(a, core); o = vec4(col*(1.-core)+eye*fog, a); }`;
