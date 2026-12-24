// Tous les shaders du jeu.
const H = `#version 300 es
precision highp float; precision highp sampler2DArray;
`;
export const sceneVS = H + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aT; layout(location=3) in vec2 aUV;
layout(location=4) in vec2 aLM; layout(location=5) in vec4 aC; layout(location=6) in vec4 aL; layout(location=7) in vec2 aI;
uniform mat4 uM, uVP, uObj; uniform float uObjOn; uniform vec3 uObjE; uniform vec4 uClip; uniform int uNum; uniform float uWY; uniform vec3 uEye;
out vec3 vP, vW, vN, vT, vO; out vec2 vUV, vLM; out vec4 vC, vL; out float vClip; flat out ivec2 vI;
void main(){
  vec3 P = aP, Nn = aN, Tt = aT; vO = aP; if (uObjOn > .5) { P = (uObj*vec4(aP,1.)).xyz; Nn = mat3(uObj)*aN; Tt = mat3(uObj)*aT; } // objet mobile : pose dans le lieu
  vec4 w = uM * vec4(P,1.); if (w.y < uWY && uEye.y > uWY) w.y = uWY + (w.y-uWY)*.75; vP = P; vW = w.xyz; vN = mat3(uM)*Nn; vT = mat3(uM)*Tt; vUV = aUV; vLM = aLM;
  vC = vec4(aC.rgb*aC.rgb*2., aC.a); vL = uObjOn > .5 && uObjOn < 1.5 ? vec4(uObjE, aL.a < 0. ? 1. : aL.a) : aL; vI = ivec2(int(aI.x+.5), int(aI.y+.5)); vClip = dot(w, uClip);
  if (vI.y >= 16) { // plaques de porte : le chiffre depend du lieu
    int k = vI.y-16, d = k/3, n = uNum + d*2, p = k-d*3; int g = p==0 ? (n/100)%10 : p==1 ? (n/10)%10 : n%10; vUV.x += float(g)*.0625;
  }
  gl_Position = uVP * w;
}`;
export const sceneFS = H + `
in vec3 vP, vW, vN, vT, vO; in vec2 vUV, vLM; in vec4 vC, vL; in float vClip; flat in ivec2 vI;
uniform float uObjOn, uTv, uMir, uNuit, uGTv, uObjK; uniform vec4 uTrace; uniform vec4 uTvP;
uniform sampler2DArray uAlb, uNrm; uniform sampler2D uLM, uLD, uNoise; uniform samplerCube uProbe;
uniform vec3 uEye, uLo, uHi, uPC, uHaze; uniform mat4 uMi; uniform float uHazeD, uRange, uGain, uTime, uSpec; uniform vec4 uPG[4], uPH[4]; uniform vec2 uPR[4]; uniform float uProfN, uWY, uRefl, uClipY, uPool, uLiveOn; uniform vec2 uScr; uniform sampler2D uReflT, uProf, uLive; uniform int uMode;
const float K = .5235988; // 2pi/12 : la houle se raccorde tous les 12 m, comme les colonnades
vec2 waveG(vec2 p, float t){ vec2 g = vec2(0.); 
  g += vec2(3.,4.)*K*.0042*cos(dot(p,vec2(3.,4.)*K)+t*1.1); g += vec2(-5.,3.)*K*.0036*cos(dot(p,vec2(-5.,3.)*K)-t*1.35+1.); g += vec2(2.,-7.)*K*.0030*cos(dot(p,vec2(2.,-7.)*K)+t*1.6+2.);
  g += vec2(9.,5.)*K*.0019*cos(dot(p,vec2(9.,5.)*K)+t*1.9+.5+sin(p.x*.7)); g += vec2(-11.,8.)*K*.0014*cos(dot(p,vec2(-11.,8.)*K)-t*2.2+3.); g += vec2(6.,-14.)*K*.0012*cos(dot(p,vec2(6.,-14.)*K)+t*2.5+4.+sin(p.x*.9)); g += vec2(17.,-10.)*K*.0008*cos(dot(p,vec2(17.,-10.)*K)-t*3.1); return g; }
uniform vec4 uRip[4];
vec2 ripG(vec2 w, float t){ vec2 g = vec2(0.); for(int i=0;i<4;i++){ float a = t-uRip[i].z; if (uRip[i].w<=0. || a<0. || a>3.5) continue; vec2 d = w-uRip[i].xy; float l = length(d)+1e-3; float x = l-a*.95; g += d/l*cos(x*17.)*exp(-x*x*9.)*uRip[i].w*exp(-a*1.1)*.30; } return g; }
float caus(vec2 p, float t){ float c = 0.; vec2 q = p*1.25; for(int i=0;i<3;i++){ float f = float(i); q += .42*vec2(sin(q.y*1.9+t*.9+f*1.3), cos(q.x*1.7-t*.8+f*2.1)); float a = 1.-abs(sin(q.x*1.15+q.y*.75+t*.3)), b = 1.-abs(sin(q.y*1.25-q.x*.6-t*.35)); c += pow(max(a,b),6.5); } return c*.34; }

layout(location=0) out vec4 o;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec3 N3(vec3 v){ return v/max(length(v),1e-3); }
void main(){
  if (vClip < 0. || vW.y < uClipY) discard;
  if (uMode == 3) { float r = length(vUV); float s = 1.-smoothstep(0.,1.,r); o = vec4(vec3(1.-uSpec*s*(.55+.45*s)), 1.); return; } // ombre de contact, multiplicative
  vec3 N = normalize(vN), T = normalize(vT), B = cross(N,T); vec3 V = uEye - vW; float dist = length(V); V /= dist;
  vec2 uv = vUV; bool sub = vW.y < uWY-.002 && uEye.y > uWY; float dep = 0., path = 0.; vec2 surf = vec2(0.);
  if (sub) { dep = (uWY-vW.y)/.75; float t = (uEye.y-uWY)/(uEye.y-vW.y); vec3 S = mix(uEye, vW, t); path = distance(S,vW)*1.15; vec3 Sl = (uMi*vec4(S,1.)).xyz; vec2 gl = waveG(Sl.xz,uTime); vec3 g3 = transpose(mat3(uMi))*vec3(gl.x,0.,gl.y); surf = S.xz; g3.xz += ripG(S.xz,uTime); g3 *= min(dep,1.4)*.62; uv += vec2(dot(g3,T), dot(g3,B)); }
  vec3 uvw = vec3(uv, float(vI.x)); vec3 alb = texture(uAlb, uvw).rgb;
  if (uMode == 1) { o = vec4(alb, 1.); return; } // taches multiplicatives
  vec3 nr = texture(uNrm, uvw).rgb; vec2 nt = (nr.xy*2.-1.); float rough = nr.z; bool obj = uObjOn > .5 && uObjOn < 1.5;
  if (vI.y == 4) { nt = vec2(0.); rough = .10; } // dalle eteinte : verre sombre
  if (vI.y == 3) { // fibre de verre peinte : lisse, joints d'assemblage, eraflures et poussiere
    nt = vec2(0.); alb = vec3(.60,.585,.555); float sc = texture(uNoise, vO.xy*vec2(1.7,.55)+vO.z).r, dirt = texture(uNoise, vO.xy*.9+vO.zx*.7+.3).g, fine = texture(uNoise, vO.zy*3.1+vO.x*2.).r;
    float j = min(abs(vO.y-1.045)+step(.19,abs(vO.x)), abs(vO.y-.775)+step(vO.x,.0)+step(.19,vO.x)); j = min(j, abs(vO.y-1.512)); j = min(j, min(abs(vUV.y-.07), abs(vUV.y-.985))*.52); float w = max(fwidth(vO.y),.0006), seam2 = 1.-smoothstep(.0012, .0012+w*1.5, j);
    alb *= mix(1., .34, seam2); alb = mix(alb, alb*vec3(.72,.64,.53), smoothstep(.50,.86,dirt)*.75); alb = mix(alb, vec3(.27,.25,.23), smoothstep(.80,.88,sc)*smoothstep(.45,.62,fine)*.6); rough = .50+.25*smoothstep(.35,.75,dirt)+.3*seam2; }
  float gain = uGain; vec3 Nl = mat3(uMi)*N;
  if (uMir > .5 && Nl.z > .5) { vec3 r = texture(uLive, gl_FragCoord.xy/uScr).rgb; float bu = texture(uNoise, vP.xy*2.3).r, pt = texture(uNoise, vP.xy*9.).g; float bord = smoothstep(.0,.035,min(min(vP.x+3.13,-2.58-vP.x),min(vP.y-1.2,1.9-vP.y))); r *= vec3(.86,.90,.87)*mix(.45,1.,bord)*(1.-.25*smoothstep(.72,.9,pt)); o = vec4(r + vec3(.005,.005,.005)*gain*smoothstep(.45,.8,bu), 1.); return; } // miroir : image rendue de l'autre cote, tain pique
  if (uMode == 2) { // vitrage
    vec3 R0 = mat3(uMi)*reflect(-V,N), iv = 1./(R0+vec3(1e-5)), m0 = max((uHi-vP)*iv,(uLo-vP)*iv); float t0 = max(min(min(m0.x,m0.y),m0.z),0.); vec3 en = textureLod(uProbe, vP+R0*t0-uPC, .6).rgb*gain; float f = .05+.95*pow(1.-abs(dot(N,V)),5.); float du = smoothstep(.35,.9,texture(uNoise,vP.xy*.4+vP.z*.3).r)*.10; vec3 El = texture(uLM,vLM).rgb; o = vec4(en*f*1.3+El*El*uRange*du*vec3(.8,.75,.65), f*.7+du+.03); return; }
  vec3 corr = vec3(1.); float seam = 0.; for (int i=0;i<4;i++) if (uPG[i].w >= 0.) { vec3 q = vP-uPG[i].xyz; vec4 H = uPH[i]; if (abs(Nl.x*H.y+Nl.z*H.x) > .7) continue; float l = q.x*H.x-q.z*H.y, al = q.x*H.y+q.z*H.x; float d = length(vec3(al, max(abs(l)-H.z*.5,0.), max(abs(q.y)-H.w*.5,0.)));
    float f = .5*exp(-d*1.25); seam = max(seam, exp(-d*1.6)); if (f < .004) continue; float s1 = atan(q.y/H.w, l/H.z)*.1591549+.5, s2 = atan(q.y/H.w, -l/H.z)*.1591549+.5; vec3 a = texture(uProf, vec2(s1,(uPG[i].w+.5)/uProfN)).rgb, b = texture(uProf, vec2(s2,(uPR[i].x+.5)/uProfN)).rgb; corr *= 1.+f*(clamp(b/a*uPR[i].y, vec3(.2), vec3(5.))-1.); }
  vec3 col;
  if (vC.a > .5) {
    vec3 e = alb;
    if (vI.y == 1 && uLiveOn > .5) { vec3 v = texture(uLive, vUV).rgb; float y = dot(v,vec3(.3,.6,.1)); v = mix(vec3(y),v,.35)*vec3(.9,1.,1.15); e = v/(v+.35)*2.0*(.88+.12*sin(vUV.y*900.)) + .03*h21(floor(vUV*vec2(210.,150.))+floor(uTime*25.)); }
    else if (vI.y == 5) { vec3 v = texture(uLive, vUV).rgb; vec2 c = vUV*2.-1.; e = v*v*1.35*(.86+.14*sin(vUV.y*720.))*(1.-.22*dot(c,c)) + vec3(.0015,.005,.003); } // ecran d'ordinateur
    else if (vI.y == 1) { // neige de televiseur
      vec2 q = floor(vUV*vec2(210.,150.))+floor(vP.xy*5.)*37.; float t = floor(uTime*25.); float n = h21(q+t*vec2(17.3,9.1)); float n2 = h21(vec2(q.y,t)*1.7);
      float band = smoothstep(.0,.25,fract(vUV.y*.8+uTime*.13)); vec2 c = vUV*2.-1.; e = vec3(n*n*1.25+.05)*(.75+.35*band)*(.85+.3*n2)*(1.-.35*dot(c,c)*.5);
    }
    col = e*vC.rgb*vL.rgb*(vI.y == 1 || vI.y == 5 ? uGTv : gain*(vI.x == 15 && uTvP.w > 0. ? 1. : 1.-.93*uNuit)); // eteint : seul le jour entre les rideaux reste
    if (vI.y == 1 && uTv < .999) { // extinction : l'image s'ecrase en une ligne, puis en un point
      vec2 c = abs(vUV*2.-1.); float hy = mix(.012, 1., smoothstep(.45,1.,uTv)), wx = smoothstep(.0,.45,uTv); float m = smoothstep(hy+.02,hy,c.y)*smoothstep(wx+.02,wx,c.x)*step(.001,uTv);
      vec3 Rl = mat3(uMi)*reflect(-V,N); float f = .05+.95*pow(1.-abs(dot(N,V)),5.); col = col*m*(1.+(1.-hy)*3.) + (vec3(.006,.007,.007) + textureLod(uProbe, Rl, 1.5).rgb*f*.8)*gain*(1.-m); }
  } else {
    alb *= vC.rgb;
    vec3 E; float ao, ratio; vec3 n3 = normalize(vec3(nt, sqrt(max(.05,1.-dot(nt,nt)))));
    if (vL.a < 0.) { vec3 l = texture(uLM, vLM).rgb; E = l*l*uRange; vec3 d = texture(uLD, vLM).rgb; vec2 s = (d.xy-.5)*3.; ao = d.z; ratio = clamp(n3.z + dot(s, n3.xy), .15, 2.4); }
    else { E = vL.rgb; ao = vL.a; ratio = n3.z*.85+.15 + dot(n3.xy, vec2(0.,.25)); }
    if (obj && uObjK < .999) { vec3 l = texture(uLM, vLM).rgb; E = mix(l*l*uRange, E*1.6, uObjK); } // objet detache : quitte peu a peu sa lumiere precalculee
    if (uTrace.w > 0. && !obj) { float tr = smoothstep(uTrace.x-.55,uTrace.x+.45,vP.z)*smoothstep(uTrace.y+.55,uTrace.y-.45,vP.z)*smoothstep(uTrace.z+.35,uTrace.z-.35,vP.y)*smoothstep(1.2,1.85,vP.x)*uTrace.w; float m0 = dot(E,vec3(.33)); E += tr*max(0.,.105-m0)*vec3(1.35,.98,.62); ao = mix(ao,1.,tr); } // ombre precalculee d'un objet qui n'est plus la
    if (uTv < .999 && !obj) { vec3 q = vP-uTvP.xyz; E *= 1.-(1.-uTv)*uTvP.w*exp(-dot(q,q)*1.6); } // la lueur precalculee de la tele s'eteint avec elle
    if (obj) { // lumiere directionnelle douce : moyenne de chaque face de la sonde, ponderee par la normale
      vec3 nl = mat3(uMi)*N, w2 = nl*nl, sg = sign(nl+1e-5); vec3 X = textureLod(uProbe, vec3(sg.x,0.,0.), 6.).rgb, Y = textureLod(uProbe, vec3(0.,sg.y,0.), 6.).rgb, Z = textureLod(uProbe, vec3(0.,0.,sg.z), 6.).rgb; vec3 pm = (X+Y+Z+textureLod(uProbe, vec3(-sg.x,0.,0.), 6.).rgb+textureLod(uProbe, vec3(0.,-sg.y,0.), 6.).rgb+textureLod(uProbe, vec3(0.,0.,-sg.z), 6.).rgb)/6.;
      vec3 k = (X*w2.x+Y*w2.y+Z*w2.z)/max(pm,vec3(1e-4)); E *= 2.1*mix(vec3(.4), k, .75)*(1.+.25*nl.y)*ao*smoothstep(-.35,.5,vP.y+.12+N.y*.2); }
    E *= gain*ratio*corr;
    if (uNuit > .01 && uTvP.w > 0.) { vec3 q = uTvP.xyz+vec3(.22,0.,0.)-vP; float d2 = dot(q,q); float f = .82+.18*h21(vec2(floor(uTime*13.),3.)); E += vec3(.30,.37,.50)*uNuit*uGTv*uTv*f*max(dot(N3(q),Nl)*.8+.2,0.)*smoothstep(-.35,.5,-q.x+.25)/(d2+.55); } // lampe eteinte : la tele eclaire seule
    if (uPool > .5) { // caustiques : sous l'eau, puis en reflet dansant sur les murs et les colonnes
      if (sub) E *= .70+1.0*caus(vP.xz+Nl.xz*vP.y, uTime); else if (Nl.y < .5) { float up = max(vP.y,0.); E *= 1.+.40*(caus(vec2(vP.x+vP.z, vP.y*.6+vP.x*.3)*.8, uTime*.8)-.35)*exp(-up*.32)*(Nl.y<-.5?1.6:1.); } }
    // salissure a grande echelle, casse la repetition des motifs ; crasse dans les angles
    vec3 an = abs(N); vec3 vP0 = uObjOn > .5 ? vO : vP; vec2 gp = an.y>.5 ? vP0.xz : an.x>.5 ? vP0.zy : vP0.xy; float g = texture(uNoise, gp*.13).r*.6 + texture(uNoise, gp*.031+.37).g*.4; g = mix(g, .5, seam);
    float big = vL.a < 0. ? 1. : .4; alb *= mix(vec3(1.), mix(vec3(.60,.53,.43),vec3(1.12),smoothstep(.12,.72,g)), big*(vI.x==15?.28:an.y>.5?.72:.62));
    float corner = 1.-smoothstep(.25,.85,ao); alb *= mix(vec3(1.), vec3(.66,.58,.46), corner*.55*(.5+g));
    vec3 n = normalize(T*n3.x + B*n3.y + N*n3.z);
    float metal = vI.x==12 ? .85 : 0.; vec3 F0 = mix(vec3(.04), clamp(vC.rgb*.8,0.,1.), metal); rough = clamp(rough + (g-.5)*.12, .05, 1.);
    float nv = max(dot(n,V), .001); vec3 F = F0 + (max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
    // reflet : sonde cubique corrigee par la boite de la piece
    vec3 R = reflect(-V, n); vec3 Rl = mat3(uMi)*R; vec3 inv = 1./(Rl+vec3(1e-5)); vec3 a = (uHi-vP)*inv, b = (uLo-vP)*inv; vec3 m = max(a,b); float tt = max(min(min(m.x,m.y),m.z),0.);
    vec3 dir = vP + Rl*tt - uPC; vec3 env = textureLod(uProbe, dir, rough*5.).rgb*gain;
    float so = clamp(ao*1.6-.25,0.,1.); if (sub) so = 0.; if (vI.y == 3) so *= .30;
    if (!sub && uRefl > -100. && abs(vW.y-uRefl) < .06 && N.y > .9) { vec2 sp = gl_FragCoord.xy/uScr + n.xz*vec2(.045,.03)*(1.+rough); env = textureLod(uReflT, sp, rough*5.5).rgb; so = 1.; F = F*(vI.x==11?1.7:1.35); }
    col = alb*(1.-metal*.8)*E*(1.-F.g) + env*F*so*uSpec*(1.-rough*rough*.75);
    if (metal>0.) col += alb*E*.12;
    if (sub) { col *= exp(-vec3(.42,.075,.06)*path); col += vec3(.010,.085,.092)*(1.-exp(-path*.55))*dot(E,vec3(.33)); }
  }
  col = mix(uHaze*(1.-.94*uNuit), col, exp(-dist*uHazeD));
  o = vec4(min(col, vec3(60.)), 1.);
}`;
// masque : le rectangle du passage ; tout pres, une cuvette (fond recule + quatre bords) qui part exactement du plan
export const maskVS = H + `uniform vec3 uQ[8]; uniform mat4 uVP; uniform float uFar; void main(){ int i[30] = int[30](0,1,2,0,2,3, 4,5,1,4,1,0, 5,6,2,5,2,1, 6,7,3,6,3,2, 7,4,0,7,0,3); gl_Position = uVP*vec4(uQ[i[gl_VertexID]],1.); if (uFar>.5) gl_Position.z = gl_Position.w*.999999; }`;
export const maskFS = H + `uniform vec3 uC; out vec4 o; void main(){ o = vec4(uC,1.); }`;
export const fsVS = H + `out vec2 u; void main(){ vec2 p = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); u = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
export const downFS = H + `in vec2 u; uniform sampler2D uT; uniform vec2 uS; uniform float uTh; out vec4 o;
void main(){ vec3 c = vec3(0.); for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec3 s = texture(uT, u+(vec2(x,y)*2.-1.)*uS).rgb; if(uTh>0.) s /= 1.+max(s.r,max(s.g,s.b))*.02; c += s; } o = vec4(c*.25,1.); }`;
export const upFS = H + `in vec2 u; uniform sampler2D uT, uB; uniform vec2 uS; uniform float uK; out vec4 o;
void main(){ vec3 c = vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c += texture(uT, u+vec2(x,y)*uS).rgb*(x==0?2.:1.)*(y==0?2.:1.); o = vec4(texture(uB,u).rgb + c/16.*uK, 1.); }`;
export const lumFS = H + `in vec2 u; uniform sampler2D uT; out vec4 o; void main(){ vec3 c = texture(uT,u).rgb; vec2 p = u*2.-1.; float w = 1.-.6*dot(p,p)*.5; float l = dot(c,vec3(.3,.59,.11)); o = vec4(log(clamp(l,.002,8.))*w, w, 0.,1.); }`;
export const adaptFS = H + `uniform sampler2D uT, uP; uniform float uDt; out vec4 o; void main(){ vec2 s = textureLod(uT, vec2(.5), 12.).rg; float l = exp(s.x/max(s.y,.01)); float p = texelFetch(uP, ivec2(0),0).r; o = vec4(uDt>=1. ? l : mix(p,l,1.-exp(-uDt*(l>p?2.6:1.1)))); }`;
// optique et capteur du camescope
export const camFS = H + `in vec2 u; uniform sampler2D uT, uBl, uA, uOsd, uWetT, uNz, uBs, uBt; uniform vec3 uWet; uniform float uWetOn; uniform float uCA, uTime, uAsp, uOn, uExp, uFlash; uniform vec3 uWB; uniform vec2 uRes; out vec4 o;
float h(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
vec2 lens(vec2 p, float k){ vec2 q = p*2.-1.; q.x *= uAsp; float r = dot(q,q); q *= (1.+k*r)/(1.+k*(uAsp*uAsp+1.)); q.x /= uAsp; return q*.5+.5; }
vec3 smp(vec2 p){ return texture(uT,p).rgb; }
float drop(vec2 p){ return pow(clamp((texture(uWetT,p).r-.26)/.95,0.,1.),.62); }
void main(){
  float K = .045; vec3 c; vec2 wo = vec2(0.); float wm = 0., wf = 0.; vec2 wg = vec2(0.);
  if (uWetOn > .5) { // l'eau devie l'image : chaque goutte est une petite lentille qui la renverse
    vec2 e = vec2(1.6/800.,1.6/600.); float h0 = drop(u); wg = vec2(drop(u+vec2(e.x,0.))-drop(u-vec2(e.x,0.)), drop(u+vec2(0.,e.y))-drop(u-vec2(0.,e.y))); float gl = length(wg); wg *= min(1.,.42/(gl+1e-4)); wo = wg*vec2(.30/uAsp,.30); wm = smoothstep(.02,.30,h0);
    wf = uWet.x*smoothstep(uWet.y+.22,uWet.y-.12,u.y+(texture(uNz,vec2(u.x*.9,.37)).r-.5)*.30); if (wf>.002) { vec2 a = vec2(u.x*.55, u.y*.16+uTime*.42), b = vec2(u.x*1.5+.3, u.y*.42+uTime*.85); vec2 k = vec2(.012,.02); float n0 = texture(uNz,a).r+texture(uNz,b).g*.6; vec2 fg = vec2(texture(uNz,a+vec2(k.x,0.)).r+texture(uNz,b+vec2(k.x,0.)).g*.6-n0, (texture(uNz,a+vec2(0.,k.y)).r+texture(uNz,b+vec2(0.,k.y)).g*.6-n0)*.6); wo += fg*wf*.34; wg += fg*wf*.5; }
  }
  vec2 u0 = u;
  #define u (u0+wo)

  if (uCA > .5) { // aberration chromatique laterale : chaque couleur a sa propre focale
    vec2 d = u*2.-1.; vec2 s = d*dot(d,d)*.0042 + d*.0011; vec3 a = vec3(0.), w = vec3(0.);
    for (int i=0;i<7;i++){ float t = float(i)/6.; vec3 k = vec3(smoothstep(.55,0.,t), 1.-abs(t*2.-1.), smoothstep(.45,1.,t)) + 1e-3; a += smp(lens(u + s*(1.-2.*t)*1.0, K))*k; w += k; }
    c = a/w;
  } else c = smp(lens(u,K));
  #undef u
  if (uWetOn > .5) { vec2 lu = lens(u0+wo,K); vec3 b1 = texture(uBs,lu).rgb, b2 = texture(uBt,lu).rgb; c = mix(c, b1, clamp(wm*.70+wf*.75,0.,.92)); c = mix(c, b2, clamp(wf*wf*.45,0.,.6)); c *= 1.-.42*wm*smoothstep(.10,.42,length(wg))*(.55+.45*clamp(wg.y*-4.,-1.,1.)); c += b2*wm*.30*smoothstep(.05,.36,wg.y); c = mix(c, b2*1.25+.05*max(b2.g,.2), clamp(uWet.z*(.55+.6*texture(uNz,vec2(u0.x*.8,u0.y*.3+uTime*.9)).r),0.,.92)); }
  vec3 bl = texture(uBl, lens(u0,K)).rgb; float l = texelFetch(uA, ivec2(0),0).r; float ex = clamp(.185/(l+.012), .35, 5.)*uExp; 
  c = (c*.93 + bl*.030*vec3(1.12,1.,.9))*ex*uWB;
  vec2 q = u*2.-1.; c *= 1.-.26*smoothstep(.35,1.9,dot(q,q));
  c += uFlash;
  // courbe de capteur CCD : contraste, puis coude dur dans les hautes lumieres
  float m = max(c.r,max(c.g,c.b)); c = mix(c, vec3(m), smoothstep(1.2,5.,m)*.75);
  c = c*1.12-.010; c = max(c,0.); c = mix(c, .62+.46*(1.-exp(-(c-.62)/.62)), step(.62,c)); 
  c = pow(clamp(c,0.,1.), vec3(.47)); float y = dot(c,vec3(.3,.59,.11)); c = mix(vec3(y), c, .90);
  float gr = h(u*uRes+fract(uTime)*91.7)-.5; float lowl = smoothstep(.02,.25,l); c += gr*mix(.085,.028,lowl)*(1.1-y);
  vec4 os = texture(uOsd, vec2(u.x,1.-u.y)); c = mix(c, os.rgb, os.a*uOn);
  o = vec4(c,1.);
}`;
// bande magnetique : luminance et chrominance n'ont pas la meme finesse ; glitchs
export const tapeFS = H + `in vec2 u; uniform sampler2D uT, uP; uniform float uTime, uVhs, uGl, uTrack, uTear, uDrop, uRoll; uniform vec2 uRes; out vec4 o;
const mat3 Y = mat3(.299,.596,.211,.587,-.274,-.523,.114,-.322,.312); const mat3 R = mat3(1.,1.,1.,.956,-.272,-1.106,.621,-.647,1.703);
float h(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
float n1(float x, float s){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(h(vec2(i,s)),h(vec2(i+1.,s)),f); }
void main(){
  vec2 p = u; float ln = floor(u.y*480.), fr = floor(uTime*50.); float noise = 0., cut = 1.;
  if (uVhs > .5) { p.x += (n1(u.y*42.+uTime*7., 1.)-.5)*.0011 + (h(vec2(ln,fr))-.5)*.0007; // gigue de la base de temps
    float hs = smoothstep(.022,.0,u.y); p.x += hs*(.025*sin(uTime*3.)+.045*(h(vec2(ln,fr*.5))-.3)); noise += hs*.4; }
  if (uGl > 0.) {
    p.y = fract(p.y + uRoll);
    float by = fract(uTrack), d = u.y-by; float b = exp(-d*d*900.)*uGl; p.x += b*.035*(n1(u.y*90.,fr)-.5) + b*.02; noise += b*.75*step(.55,h(vec2(floor(u.x*60.+h(vec2(ln,fr))*50.),ln+fr)));
    float bl = floor(n1(u.y*7.+floor(uTime*9.)*3.1, 4.)*6.)/6.; p.x += uTear*(bl-.45)*.14*step(.55,h(vec2(floor(u.y*15.),floor(uTime*12.)))); 
  }
  vec3 c; vec2 px = vec2(1./640.,0.);
  if (uVhs > .5) {
    float y = 0., w = 0.; for (int i=-3;i<=3;i++){ float k = exp(-float(i*i)*.42); y += (Y*texture(uT,p+px*float(i)*.62).rgb).x*k; w += k; } y /= w;
    float yl = (Y*texture(uT,p-px*3.2).rgb).x; y += (y-yl)*.20; // surcorrection : fantome a droite des contours
    vec2 q = vec2(0.); w = 0.; for (int i=-6;i<=6;i++){ float k = exp(-float(i*i)*.055); q += (Y*texture(uT,p+px*(float(i)*1.7-3.2)+vec2(0.,-.0021)).rgb).yz*k; w += k; } q /= w;
    float cn = (n1(u.x*46.+h(vec2(ln*.5,fr))*90., ln+fr)-.5); q += vec2(cn,-cn*.7)*.022; q *= 1.10;
    y += (h(vec2(floor(u.x*420.)+fr*3.7,ln+fr))-.5)*.034;
    c = R*vec3(y,q);
    vec3 pv = texture(uP,u).rgb; c = mix(c, max(c,pv*.9), .16); // remanence
  } else c = texture(uT,p).rgb;
  if (uGl > 0.) { // pertes de signal
    float r = h(vec2(ln*1.3,fr*.5)); float on = step(1.-uDrop*.028, r); float x0 = h(vec2(ln,fr+3.)); noise += on*step(x0,u.x)*smoothstep(x0+.05+.25*h(vec2(ln,fr+9.)),x0,u.x)*1.1;
    float gy = dot(c,vec3(.3,.59,.11)); c = mix(c, vec3(gy), clamp(uTear*.8,0.,1.));
  }
  c = mix(c, vec3(h(u*uRes+fr)*.5+.45), clamp(noise,0.,1.)); o = vec4(c,1.);
}`;
// tube cathodique
export const crtFS = H + `in vec2 u; uniform sampler2D uT; uniform float uOn, uTime; uniform vec2 uRes; out vec4 o;
void main(){
  if (uOn < .5) { o = vec4(texture(uT,u).rgb,1.); return; }
  vec2 q = u*2.-1.; vec2 k = q*(1.+vec2(.022,.030)*q.yx*q.yx); k *= 1.004; vec2 p = k*.5+.5; vec2 e = smoothstep(vec2(1.),vec2(.988),abs(k)); float cor = length(max(abs(k)-vec2(.955,.94),0.)*vec2(1.,.8)); float ed = e.x*e.y*smoothstep(.052,.036,cor);
  vec3 c = texture(uT,p).rgb; vec3 g = vec3(0.); for(int i=0;i<8;i++){ float a = float(i)*.785; g += texture(uT,p+vec2(cos(a),sin(a)*1.33)*.0065).rgb; } g *= .125;
  c = c*.90 + g*.15; float l = dot(c,vec3(.33));
  float vis = smoothstep(420.,900.,uRes.y); float sl = .5+.5*cos(p.y*480.*6.2831853); c *= mix(1., mix(.70,1.,sl)+.10, vis*(1.-l*.55));
  float x = gl_FragCoord.x; float s = max(1.,floor(uRes.y/720.)); int m = int(mod(floor(x/s),3.)); vec3 mk = m==0?vec3(1.13,.93,.93):m==1?vec3(.93,1.13,.93):vec3(.93,.93,1.13); c *= mix(vec3(1.),mk,vis*.8);
  c *= 1.-.16*dot(q*q,q*q); c *= .985+.015*sin(uTime*314.); c = c*.97+.012;
  o = vec4(c*ed,1.);
}`;

export const waterVS = H + `uniform vec4 uR; uniform float uY; uniform mat4 uM, uVP; uniform vec4 uClip; out vec3 vP, vW; out float vClip; void main(){ int i[6] = int[6](0,1,2,0,2,3); int k = i[gl_VertexID]; vec2 q = vec2(k==1||k==2?uR.z:uR.x, k>=2?uR.w:uR.y); vP = vec3(q.x,uY,q.y); vec4 w = uM*vec4(vP,1.); vW = w.xyz; vClip = dot(w,uClip); gl_Position = uVP*w; }`;
export const waterFS = H + `in vec3 vP, vW; in float vClip; uniform vec4 uRond; uniform vec3 uEye, uHaze; uniform mat4 uM; uniform float uTime, uHazeD; uniform vec2 uScr; uniform vec4 uF; uniform float uGain; uniform sampler2D uReflT, uNoise; uniform samplerCube uProbe; out vec4 o;
const float K = .5235988; // 2pi/12 : la houle se raccorde tous les 12 m, comme les colonnades
vec2 waveG(vec2 p, float t){ vec2 g = vec2(0.); 
  g += vec2(3.,4.)*K*.0042*cos(dot(p,vec2(3.,4.)*K)+t*1.1); g += vec2(-5.,3.)*K*.0036*cos(dot(p,vec2(-5.,3.)*K)-t*1.35+1.); g += vec2(2.,-7.)*K*.0030*cos(dot(p,vec2(2.,-7.)*K)+t*1.6+2.);
  g += vec2(9.,5.)*K*.0019*cos(dot(p,vec2(9.,5.)*K)+t*1.9+.5+sin(p.x*.7)); g += vec2(-11.,8.)*K*.0014*cos(dot(p,vec2(-11.,8.)*K)-t*2.2+3.); g += vec2(6.,-14.)*K*.0012*cos(dot(p,vec2(6.,-14.)*K)+t*2.5+4.+sin(p.x*.9)); g += vec2(17.,-10.)*K*.0008*cos(dot(p,vec2(17.,-10.)*K)-t*3.1); return g; }
uniform vec4 uRip[4];
vec2 ripG(vec2 w, float t){ vec2 g = vec2(0.); for(int i=0;i<4;i++){ float a = t-uRip[i].z; if (uRip[i].w<=0. || a<0. || a>3.5) continue; vec2 d = w-uRip[i].xy; float l = length(d)+1e-3; float x = l-a*.95; g += d/l*cos(x*17.)*exp(-x*x*9.)*uRip[i].w*exp(-a*1.1)*.30; } return g; }
float caus(vec2 p, float t){ float c = 0.; vec2 q = p*1.25; for(int i=0;i<3;i++){ float f = float(i); q += .42*vec2(sin(q.y*1.9+t*.9+f*1.3), cos(q.x*1.7-t*.8+f*2.1)); float a = 1.-abs(sin(q.x*1.15+q.y*.75+t*.3)), b = 1.-abs(sin(q.y*1.25-q.x*.6-t*.35)); c += pow(max(a,b),6.5); } return c*.34; }

void main(){ if (vClip<0. || (uRond.w>.5 && distance(vP.xz,uRond.xy)>uRond.z)) discard; vec3 V = uEye-vW; float d = length(V); V /= d; vec2 g = waveG(vP.xz,uTime); g += waveG(vP.zx*vec2(1.,-1.)*2.+3.,uTime*1.3)*.55; float foam = 0.;
  float bas = 0.; if (uRond.w>.5) { bas = uRond.w-1.; vec2 dv = vP.xz-uRond.xy; float r = length(dv)+1e-3, q = abs(r-.95); vec2 dir = dv/r; float n1 = texture(uNoise,vP.xz*.9+uTime*.05).r, n2 = texture(uNoise,vP.xz*3.1-uTime*.11).g, n3 = texture(uNoise,vP.xz*7.+vec2(uTime*.2,-uTime*.17)).r; g += (dir*cos(q*30.-uTime*9.+n1*5.)*.07*exp(-q*3.2) + (vec2(n2,n3)-.5)*.32*exp(-q*2.4))*bas; foam = smoothstep(.50,.80,n2*.45+n3*.55+.16*exp(-q*q*60.))*exp(-q*q*26.)*.55*bas; }
  if (uF.w>.5) { vec2 dv = vec2(vP.x-uF.x, vP.z-clamp(vP.z,uF.y,uF.z)); float dd = length(dv)+1e-3; vec2 dir = dv/dd; float m = exp(-dd*1.15); g += dir*(cos(dd*8.5-uTime*5.2+sin(vP.z*3.)*1.2)*.085+cos(dd*15.-uTime*7.7+vP.z*2.)*.05)*exp(-dd*.62);
    vec2 a1 = vec2(vP.z*.33, dd*.42-uTime*.20), a2 = vec2(vP.z*.83+.4, dd*.95-uTime*.34); float n1 = texture(uNoise,a1).r, n2 = texture(uNoise,a2).g, n3 = texture(uNoise,vP.xz*2.6+vec2(uTime*.09,-uTime*.07)).r; g += (vec2(n2,n3)-.5)*.5*exp(-dd*1.1); float n4 = texture(uNoise,vP.xz*6.5+(vec2(n1,n2)-.5)*.5+vec2(-uTime*.15,uTime*.12)).g; foam = smoothstep(.60,.92, n1*.24+n2*.26+n3*.26+n4*.22+m*.60)*smoothstep(3.4,.4,dd)*(.62+.5*n4); foam = max(foam, exp(-dd*7.)*.9); }
  vec3 gw = mat3(uM)*vec3(g.x,0.,g.y); gw.xz += ripG(vW.xz,uTime); vec3 n = normalize(vec3(-gw.x,1.,-gw.z));
  float f = .02+.98*pow(1.-clamp(dot(n,V),0.,1.),5.); vec2 sp = gl_FragCoord.xy/uScr; float k = 1./(1.+d*.10); sp += vec2(dot(n.xz,vec2(V.z,-V.x))*-.9, -dot(n.xz,V.xz)*.9)*.55*k; vec3 r = textureLod(uReflT, clamp(sp,.002,.998), .6+d*.03).rgb; 
  f = clamp(f*1.08,0.,.96); vec3 c = mix(uHaze, r, exp(-d*uHazeD)); if (foam>0.) { vec3 amb = (textureLod(uProbe,vec3(0.,1.,0.),6.).rgb*.45+textureLod(uProbe,vec3(1.,.1,.3),6.).rgb*.7)*uGain; foam *= .86; o = vec4(mix(c*f, amb*vec3(1.04,1.,.97)*1.75, foam), mix(f,1.,foam)); return; } if (uRond.w>.5) { vec3 amb = textureLod(uProbe,vec3(0.,1.,0.),6.).rgb*uGain; float t = .30; o = vec4(mix(amb*vec3(.10,.17,.17)*t, c, f), mix(t,1.,f)); return; } o = vec4(c*f, f); }`;

// ---------- cascade. Chaque filet est repere par son instant de depart : t - sqrt(2h/g). L'etirement et l'acceleration en decoulent.
export const fallVS = H + `uniform vec4 uF; uniform vec2 uFy; uniform float uSide; uniform mat4 uM, uVP; uniform vec4 uClip; out vec3 vP, vW; out float vClip; void main(){ int i[6] = int[6](0,1,2,0,2,3); int k = i[gl_VertexID]; vP = vec3(uF.x+uSide, k>=2?uFy.y:uFy.x, k==1||k==2?uF.z:uF.y); vec4 w = uM*vec4(vP,1.); vW = w.xyz; vClip = dot(w,uClip); gl_Position = uVP*w; }`;
export const fallFS = H + `in vec3 vP, vW; in float vClip; uniform vec3 uEye; uniform vec2 uFy, uScr; uniform mat4 uM; uniform float uTime, uGrabOn, uSide, uGain; uniform sampler2D uNoise, uGrab; uniform samplerCube uProbe; out vec4 o;
float N(vec2 p){ return texture(uNoise,p).r; }
// x : epaisseur de la nappe, y : air entraine (blanc)
vec2 sheet(float z, float h, float s){ float T = sqrt(max(h,.0004)*.2041), ph = uTime-T; float open = smoothstep(.15,3.2,h); z += (N(vec2(ph*.21+s,.3))-.5)*.10*h*.3;
  float w1 = N(vec2(z*.21+s, ph*.62)), w2 = texture(uNoise,vec2(z*.62-s, ph*1.35)).g; z += ((w1-.5)*.16+(w2-.5)*.055)*open; ph += (w2-.5)*.10*open; // les filets se cherchent et se rejoignent
  float a = N(vec2(z*.19+s, ph*.80)), b = texture(uNoise,vec2(z*.70-s, ph*1.75+.3)).g, c = N(vec2(z*2.2+s*2., ph*1.30)), d = texture(uNoise,vec2(z*5.3, ph*3.4)).g;
  float thick = mix(.82+.18*a, a*.52+b*.40+c*.24, open); float air = (a*.24+b*.40+c*.28+d*.30)*open + open*open*.05; return vec2(thick, air); }
void main(){ if (vClip<0.) discard; float h = uFy.y-vP.y, z = vP.z; vec3 V = normalize(uEye-vW); vec2 q = sheet(z,h,uSide*7.); float ez = .012, eh = .03+.03*h; vec2 g = vec2(sheet(z+ez,h,uSide*7.).x-q.x, (sheet(z,h+eh,uSide*7.).x-q.x)*.35);
  float cover = smoothstep(.27,.50,q.x), white = smoothstep(.42,.88,q.y); float low = smoothstep(1.1,.0,vP.y-uFy.x); white = mix(white, max(white,.62), low*.55); 
  vec3 X = normalize(mat3(uM)*vec3(uSide>0.?1.:-1.,0.,0.)), Z = mat3(uM)*vec3(0.,0.,1.); if (dot(X,V)<0.) X = -X; vec3 n = normalize(X - Z*g.x*3.2 + vec3(0.,1.,0.)*g.y*3.2);
  float f = .02+.98*pow(1.-clamp(dot(n,V),0.,1.),5.); vec3 Rl = transpose(mat3(uM))*reflect(-V,n); vec3 env = textureLod(uProbe, Rl, 1.2).rgb*uGain; vec3 amb = (textureLod(uProbe,vec3(0.,1.,0.),6.).rgb*.42+textureLod(uProbe,vec3(1.,.1,.3),6.).rgb*.75)*uGain;
  float body = .42+1.15*smoothstep(.30,.85,q.y*.75+q.x*.35+g.x*1.6-g.y*.8); vec3 foam = amb*vec3(1.05,1.,.96)*1.5*body; float a = white*cover*.80;
  float edge = smoothstep(0.,.05,h); g *= smoothstep(.0,2.3,h)*.95+.05;
  if (uGrabOn > .5) { vec2 sp = gl_FragCoord.xy/uScr; vec2 off = vec2(g.x*(X.x*V.z-X.z*V.x>0.?1.:-1.), g.y)*.34*cover*edge; off = clamp(off,-.06,.06); vec3 bg = texture(uGrab, clamp(sp+off,.002,.998)).rgb*.55 + texture(uGrab, clamp(sp+off*1.7+vec2(.002,.004),.002,.998)).rgb*.45; bg *= mix(vec3(1.), vec3(.84,.95,.94), cover*.9); vec3 c = mix(bg, foam, a) + env*f*cover*1.1*(1.-a*.6); o = vec4(mix(bg,c,edge),1.); }
  else { float k = clamp(a+f*.35*cover,0.,1.); o = vec4(foam*a+env*f*cover*.9, k)*edge; } }`;
// gouttelettes projetees au pied, et brume
export const sprayVS = H + `uniform vec4 uF; uniform vec2 uFy; uniform mat4 uM, uVP; uniform vec4 uClip; uniform float uTime, uMist; uniform vec3 uEye; out vec2 q; out float vA, vY, vClip; 
float h(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
void main(){ float i = float(gl_InstanceID); float L = uMist>.5 ? 2.2+h(i)*1.8 : .30+h(i)*.55; float tt = uTime/L+h(i+.5)*9.; float k = floor(tt), a = fract(tt), t = a*L, s = i*1.37+mod(k,97.)*11.3; float side = h(s+1.)<.5?-1.:1.; vec3 P, d; float size;
  vec2 c = vec2(float(gl_VertexID%2)*2.-1., float(gl_VertexID/2)*2.-1.); q = c;
  P = vec3(uF.x+side*(.05+h(s+2.)*.12), uFy.x, mix(uF.y+.15,uF.z-.1,h(s+3.)));
  if (uMist>.5) { size = .30+.55*h(s+4.); P += vec3(side*(.15+t*.22), .10+.42*h(s+5.)+t*.10, (h(s+6.)-.5)*t*.2); vA = sin(a*3.1416)*.25; vec4 w = uM*vec4(P,1.); vec3 V = normalize(uEye-w.xyz), r = normalize(cross(vec3(0.,1.,0.),V)), u = cross(V,r); w.xyz += (r*c.x+u*c.y*.75)*size; vY = w.y-uFy.x; vClip = dot(w,uClip); gl_Position = uVP*w; return; }
  vec3 v = vec3(side*(.25+1.5*h(s+7.)), .9+2.5*h(s+8.)*h(s+9.), (h(s+10.)-.5)*1.3); P += v*t+vec3(0.,-4.9*t*t,0.); v.y -= 9.8*t; vec4 w = uM*vec4(P,1.); vec3 vw = mat3(uM)*v; float sp = length(vw); d = vw/sp; vec3 V = normalize(uEye-w.xyz), r = normalize(cross(d,V)); size = .0035+.0085*h(s+4.)*h(s+11.);
  w.xyz += r*c.x*size + d*c.y*(size+sp*.009); vA = (P.y<uFy.x?0.:1.)*.75*(1.-a*.4); vY = 1.; vClip = dot(w,uClip); gl_Position = uVP*w; }`;
export const sprayFS = H + `in vec2 q; in float vA, vY, vClip; uniform samplerCube uProbe; uniform float uMist, uGain; out vec4 o; void main(){ if (vClip<0.) discard; float r = dot(q,q); if (r>1.) discard; float a = vA*(1.-r)*(uMist>.5?(1.-r)*smoothstep(0.,.25,vY):1.6); vec3 amb = (textureLod(uProbe,vec3(0.,1.,0.),6.).rgb*.45+textureLod(uProbe,vec3(1.,.1,.3),6.).rgb*.8)*uGain; a = clamp(a,0.,1.); o = vec4(amb*1.25*a,a); }`;
// ---------- gouttes sur l'objectif : champ de hauteur, les gouttes voisines se rejoignent
export const dropVS = H + `layout(location=0) in vec4 aD; layout(location=1) in float aS; uniform float uAsp; out vec2 q; out float vS, vT, vR; void main(){ vec2 c = vec2(float(gl_VertexID%2)*2.-1., float(gl_VertexID/2)*2.-1.); q = c*1.5; q.y = c.y>0.?1.5*aD.w:-1.5; vS = aS; vT = aD.w; vR = aD.z; gl_Position = vec4(aD.xy+vec2(q.x/uAsp,q.y)*aD.z*2.,0.,1.); }`;
export const dropFS = H + `in vec2 q; in float vS, vT, vR; out vec4 o; void main(){ vec2 p = q; if (p.y>0.) { p.y /= vT; p.x *= 1.+p.y*p.y*(vT-1.)*.55; } float a = atan(p.y,p.x); float w = 1.+.10*sin(a*2.+vS)+.07*sin(a*3.+vS*2.3)+.04*sin(a*5.+vS*4.1); float d = length(p)/(w*1.32); float f = max(1.-d*d,0.); o = vec4(f*f*1.35, 0.,0.,1.); }`;
