'use strict';
window.HS_PAQUETS = 17;
const M_shaders = (() => {
// Tous les shaders du jeu.
const H = `#version 300 es
precision highp float; precision highp sampler2DArray;
`;
const sceneVS = H + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aT; layout(location=3) in vec2 aUV;
layout(location=4) in vec2 aLM; layout(location=5) in vec4 aC; layout(location=6) in vec4 aL; layout(location=7) in vec2 aI;
uniform mat4 uM, uVP, uObj; uniform float uObjOn; uniform vec3 uObjE; uniform vec4 uMarche, uClip; uniform int uNum; uniform float uWY; uniform vec3 uEye;
out vec3 vP, vW, vN, vT, vO; out vec2 vUV, vLM; out vec4 vC, vL; out float vClip; flat out ivec2 vI;
vec2 tourne(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(v.x*c-v.y*s, v.x*s+v.y*c); }
void main(){
  vec3 P = aP, Nn = aN, Tt = aT; vO = aP;
  if (uMarche.y > 0.) { // cameraman : genoux, puis hanches ; x phase, y amplitude
    float sd = clamp(P.x/.035,-1.,1.), h = smoothstep(.98,.80,P.y), kn = -(.07+.95*max(0.,cos(uMarche.x)*sd))*smoothstep(.57,.41,P.y), th = uMarche.y*sin(uMarche.x)*sd*h;
    P.yz = tourne(P.yz-vec2(.48,0.),kn)+vec2(.48,0.); P.yz = tourne(P.yz-vec2(.90,0.),th)+vec2(.90,0.); Nn.yz = tourne(Nn.yz,kn+th); Tt.yz = tourne(Tt.yz,kn+th); }
  if (uMarche.z > 0.) { float r = fract(sin(floor(aP.y*13.)*91.7+uMarche.w*47.3)*4375.5); P.x += step(.6,r)*(r-.8)*1.5*uMarche.z; } // tranches decalees
  if (uObjOn > .5) { P = (uObj*vec4(P,1.)).xyz; Nn = mat3(uObj)*Nn; Tt = mat3(uObj)*Tt; } // objet mobile : pose dans le lieu
  vec4 w = uM * vec4(P,1.); if (w.y < uWY && uEye.y > uWY) w.y = uWY + (w.y-uWY)*.75; vP = P; vW = w.xyz; vN = mat3(uM)*Nn; vT = mat3(uM)*Tt; vUV = aUV; vLM = aLM;
  vC = vec4(aC.rgb*aC.rgb*2., aC.a); vL = uObjOn > .5 && uObjOn < 1.5 ? vec4(uObjE, aL.a < 0. ? 1. : aL.a) : aL; vI = ivec2(int(aI.x+.5), int(aI.y+.5)); vClip = dot(w, uClip);
  if (vI.y >= 16) { // plaques de porte : le chiffre depend du lieu
    int k = vI.y-16, d = k/3, n = uNum + d*2, p = k-d*3; int g = p==0 ? (n/100)%10 : p==1 ? (n/10)%10 : n%10; vUV.x += float(g)*.0625;
  }
  gl_Position = uVP * w;
}`;
const sceneFS = H + `
in vec3 vP, vW, vN, vT, vO; in vec2 vUV, vLM; in vec4 vC, vL; in float vClip; flat in ivec2 vI;
uniform float uLiveK, uObjOn, uTv, uMir, uNuit, uGTv, uObjK; uniform vec4 uTrace, uEch; uniform vec2 uTapis; uniform vec4 uTvP;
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
float neige(vec3 p){ highp uvec3 v = uvec3(ivec3(p)+4096)*1664525u+1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v>>16u; v.x += v.y*v.z; return float(v.x>>8u)/16777216.; }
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
  if (vI.y == 9) { nt = vec2(0.); rough = .42; } // papier, email imprime
  if (vI.y == 10) { nt = vec2(0.); rough = .70; } // peau
  if (vI.y == 8) { // quai : le grain suit la taille qu'aurait le joueur a cet endroit, donc il defile toujours a la meme vitesse sous ses pieds
    float sl = 1.; if (uEch.x > 0. && vP.x < uEch.x) sl = clamp(min(pow(clamp((uEch.x-vP.x)/uEch.y,0.,1.),1.5), pow(clamp((uEch.z-abs(vP.z))/uEch.w,0.,1.),1.5)), .003, 1.);
    vec2 q = vP.xz+vP.y+uTapis, dx = dFdx(vP.xz+vP.y), dy = dFdy(vP.xz+vP.y); float L = log2(1./sl), k0 = floor(L), m = smoothstep(.15,.85,L-k0); vec3 a3 = vec3(0.), n4 = vec3(0.); float mo = 0.;
    const mat2 R1 = mat2(.819,.574,-.574,.819), R2 = mat2(.292,.956,-.956,.292), R3 = mat2(-.616,.788,-.788,-.616); // chaque couche est tournee : aucune repetition visible
    for (int i=0;i<2;i++) { float f = exp2(k0+float(i)), w = i == 0 ? 1.-m : m; if (w < .001) continue; mat2 O = mod(k0+float(i),2.) < .5 ? mat2(1.) : R2; vec2 a = O*q*f, ax = O*dx*f, ay = O*dy*f; float g = .47; a3 += textureGrad(uAlb, vec3(a*g,float(vI.x)), ax*g, ay*g).rgb*w; n4 += textureGrad(uNrm, vec3(a*g,float(vI.x)), ax*g, ay*g).rgb*w;
      vec2 c0 = textureGrad(uNoise,R1*a*.31,R1*ax*.31,R1*ay*.31).rg, c1 = textureGrad(uNoise,R3*a*1.10+.37,R3*ax*1.10,R3*ay*1.10).rg, c2 = textureGrad(uNoise,R2*a*2.3+.11,R2*ax*2.3,R2*ay*2.3).rg;
      mo += w*((c0.r-.5)*.55+(c1.g-.5)*.38-.42*smoothstep(.64,.80,c1.r*.6+c2.g*.4)+.40*smoothstep(.66,.80,c2.r*.65+c1.g*.35)-.35*smoothstep(.030,.0,abs(c0.g-.5+(c1.r-.5)*.12))); } // taches, gravillons sombres et clairs, fissures
    alb = a3*max(.25,1.+mo*mix(1.,.62,smoothstep(.25,1.,sl))); nt = n4.xy*2.-1.; rough = max(n4.z,.62); alb *= mix(1.,.74,smoothstep(.62,.80,texture(uNoise,vP.xz*.9).r)*smoothstep(.05,.5,sl)); }
  if (vI.y == 6) { nt *= .22; rough = mix(rough, .56, .75); } // plastique moule
  if (vI.y == 3) { // fibre de verre peinte : lisse, joints d'assemblage, eraflures et poussiere
    nt = vec2(0.); alb = vec3(.74,.74,.73); float sc = texture(uNoise, vO.xy*vec2(1.7,.55)+vO.z).r, dirt = texture(uNoise, vO.xy*.9+vO.zx*.7+.3).g, fine = texture(uNoise, vO.zy*3.1+vO.x*2.).r;
    float j = min(abs(vO.y-1.045)+step(.19,abs(vO.x)), abs(vO.y-.775)+step(vO.x,.0)+step(.19,vO.x)); j = min(j, abs(vO.y-1.512)); j = min(j, min(abs(vUV.y-.07), abs(vUV.y-.985))*.52); float w = max(fwidth(vO.y),.0006), seam2 = 1.-smoothstep(.0012, .0012+w*1.5, j);
    alb *= mix(1., .34, seam2); alb = mix(alb, alb*vec3(.72,.64,.53), smoothstep(.50,.86,dirt)*.75); alb = mix(alb, vec3(.27,.25,.23), smoothstep(.80,.88,sc)*smoothstep(.45,.62,fine)*.6); rough = .60+.20*smoothstep(.35,.75,dirt)+.2*seam2; }
  float gain = uGain; vec3 Nl = mat3(uMi)*N;
  if (uMir > .5 && Nl.z > .5) { vec3 r = texture(uLive, gl_FragCoord.xy/uScr).rgb; float bu = texture(uNoise, vP.xy*2.3).r, pt = texture(uNoise, vP.xy*9.).g; float bord = smoothstep(.0,.035,min(min(vP.x+3.13,-2.58-vP.x),min(vP.y-1.2,1.9-vP.y))); r *= vec3(.86,.90,.87)*mix(.45,1.,bord)*(1.-.25*smoothstep(.72,.9,pt)); o = vec4(r + vec3(.005,.005,.005)*gain*smoothstep(.45,.8,bu), 1.); return; } // miroir : image rendue de l'autre cote, tain pique
  if (uMode == 2) { // vitrage
    vec3 R0 = mat3(uMi)*reflect(-V,N), iv = 1./(R0+vec3(1e-5)), m0 = max((uHi-vP)*iv,(uLo-vP)*iv); float t0 = max(min(min(m0.x,m0.y),m0.z),0.); vec3 en = textureLod(uProbe, vP+R0*t0-uPC, .6).rgb*gain; float f = .05+.95*pow(1.-abs(dot(N,V)),5.); float du = smoothstep(.35,.9,texture(uNoise,vP.xy*.4+vP.z*.3).r)*.10; vec3 El = texture(uLM,vLM).rgb; o = vec4(en*f*1.3+El*El*uRange*du*vec3(.8,.75,.65), f*.7+du+.03); return; }
  vec3 corr = vec3(1.); float seam = 0.; for (int i=0;i<4;i++) if (uPG[i].w >= 0.) { vec3 q = vP-uPG[i].xyz; vec4 H = uPH[i]; if (abs(Nl.x*H.y+Nl.z*H.x) > .7) continue; float l = q.x*H.x-q.z*H.y, al = q.x*H.y+q.z*H.x; float d = length(vec3(al, max(abs(l)-H.z*.5,0.), max(abs(q.y)-H.w*.5,0.)));
    float f = .5*exp(-d*1.25); seam = max(seam, exp(-d*1.6)); if (f < .004) continue; float s1 = atan(q.y/H.w, l/H.z)*.1591549+.5, s2 = atan(q.y/H.w, -l/H.z)*.1591549+.5; vec3 a = texture(uProf, vec2(s1,(uPG[i].w+.5)/uProfN)).rgb, b = texture(uProf, vec2(s2,(uPR[i].x+.5)/uProfN)).rgb; corr *= 1.+f*(clamp(b/a*uPR[i].y, vec3(.2), vec3(5.))-1.); }
  vec3 col;
  if (vC.a > .5) {
    vec3 e = alb;
    if (vI.y == 1 && uLiveOn > .01 && (uLiveOn > .99 || neige(vec3(floor(vUV.y*38.),floor(uTime*14.),5.)) < uLiveOn)) { vec3 v = texture(uLive, vUV).rgb*uLiveK; float y = dot(v,vec3(.3,.6,.1)); v = mix(vec3(y),v,.35)*vec3(.9,1.,1.15); e = v/(v+.35)*2.0*(.88+.12*sin(vUV.y*900.)) + .03*h21(floor(vUV*vec2(210.,150.))+floor(uTime*25.)); }
    else if (vI.y == 5) { vec3 v = texture(uLive, vUV).rgb; vec2 c = vUV*2.-1.; e = v*v*1.35*(.86+.14*sin(vUV.y*720.))*(1.-.22*dot(c,c)) + vec3(.0015,.005,.003); } // ecran d'ordinateur
    else if (vI.y == 1) { // neige de televiseur
      vec2 g = vUV*vec2(250.,190.), fw = fwidth(g); g /= exp2(ceil(log2(max(vec2(1.),fw*.8)))); float t = mod(floor(uTime*25.),997.), s = floor(sqrt(vC.r*.5)*255.+.5)*61.+floor(sqrt(vC.g*.5)*255.+.5)*7.; vec2 q = floor(g); float fx = fract(g.x); // grain jamais plus fin que le pixel, etire dans le sens du balayage ; la teinte de l'ecran sert de graine
      float n = mix(neige(vec3(q,t+s)), neige(vec3(q.x+1.,q.y,t+s)), fx*fx*(3.-2.*fx)); n = clamp((n-.5)*1.25+.5,0.,1.); float n2 = neige(vec3(q.y,71.,t+s)); n *= 1.-.45*smoothstep(.7,.2,fw.y)*smoothstep(.22,.5,abs(fract(g.y)-.5));
      float band = smoothstep(.0,.25,fract(vUV.y*.8+uTime*.13)); vec2 c = vUV*2.-1.; e = vec3(n*n*1.25+.05)*(.75+.35*band)*(.85+.3*n2)*(1.-.35*dot(c,c)*.5);
    }
    col = e*vC.rgb*vL.rgb*(vI.y == 1 || vI.y == 5 ? uGTv : gain*(vI.x == 15 && uTvP.w > 0. ? 1. : 1.-.93*uNuit)); // eteint : seul le jour entre les rideaux reste
    if (vI.y == 1) { // tube : coins arrondis, reflet du verre ; a l'extinction, l'image s'ecrase en une ligne, puis en un point
      vec2 c = abs(vUV*2.-1.); float hy = mix(.012, 1., smoothstep(.45,1.,uTv)), wx = smoothstep(.0,.45,uTv); float m = smoothstep(hy+.02,hy,c.y)*smoothstep(wx+.02,wx,c.x)*step(.001,uTv);
      vec3 Rl = mat3(uMi)*reflect(-V,N); float f = .05+.95*pow(1.-abs(dot(N,V)),5.); vec2 k = max(c-vec2(.84,.79),0.)/vec2(.16,.21); float r = length(k), fr = max(fwidth(r),.02), coin = 1.-smoothstep(.97-fr,.97+fr,r); col = col*m*coin*(1.+(1.-hy)*3.) + (mix(vec3(.002),vec3(.0065,.0078,.0070),coin)*(1.-m) + textureLod(uProbe, Rl, 1.).rgb*f*.9)*gain; }
  } else {
    alb *= vC.rgb;
    vec3 E; float ao, ratio; vec3 n3 = normalize(vec3(nt, sqrt(max(.05,1.-dot(nt,nt)))));
    if (vL.a < 0.) { vec3 l = texture(uLM, vLM).rgb; E = l*l*uRange; vec3 d = texture(uLD, vLM).rgb; vec2 s = (d.xy-.5)*3.; ao = d.z; ratio = clamp(n3.z + dot(s, n3.xy), .15, 2.4); }
    else { E = vL.rgb; ao = vL.a; ratio = n3.z*.85+.15 + dot(n3.xy, vec2(0.,.25)); if (vI.y == 7) ratio = .62 + .38*n3.z + dot(n3.xy, vec2(.16,.95)); } // carreaux biseautes : la facette du haut prend la lumiere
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
    { vec3 dx = dFdx(n), dy = dFdy(n); rough = min(1., sqrt(rough*rough + min(.30, .55*(dot(dx,dx)+dot(dy,dy))))); }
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
const maskVS = H + `uniform vec3 uQ[8]; uniform mat4 uVP; uniform float uFar; void main(){ int i[30] = int[30](0,1,2,0,2,3, 4,5,1,4,1,0, 5,6,2,5,2,1, 6,7,3,6,3,2, 7,4,0,7,0,3); gl_Position = uVP*vec4(uQ[i[gl_VertexID]],1.); if (uFar>.5) gl_Position.z = gl_Position.w*.999999; }`;
const maskFS = H + `uniform vec3 uC; out vec4 o; void main(){ o = vec4(uC,1.); }`;
const fsVS = H + `out vec2 u; void main(){ vec2 p = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); u = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const downFS = H + `in vec2 u; uniform sampler2D uT; uniform vec2 uS; uniform float uTh; out vec4 o;
void main(){ vec3 c = vec3(0.); for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec3 s = texture(uT, u+(vec2(x,y)*2.-1.)*uS).rgb; if(uTh>0.) s /= 1.+max(s.r,max(s.g,s.b))*.02; c += s; } o = vec4(c*.25,1.); }`;
const upFS = H + `in vec2 u; uniform sampler2D uT, uB; uniform vec2 uS; uniform float uK; out vec4 o;
void main(){ vec3 c = vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c += texture(uT, u+vec2(x,y)*uS).rgb*(x==0?2.:1.)*(y==0?2.:1.); o = vec4(texture(uB,u).rgb + c/16.*uK, 1.); }`;
const lumFS = H + `in vec2 u; uniform sampler2D uT; out vec4 o; void main(){ vec3 c = texture(uT,u).rgb; vec2 p = u*2.-1.; float w = 1.-.6*dot(p,p)*.5; float l = dot(c,vec3(.3,.59,.11)); o = vec4(log(clamp(l,.002,8.))*w, w, 0.,1.); }`;
const adaptFS = H + `uniform sampler2D uT, uP; uniform float uDt; out vec4 o; void main(){ vec2 s = textureLod(uT, vec2(.5), 12.).rg; float l = exp(s.x/max(s.y,.01)); float p = texelFetch(uP, ivec2(0),0).r; o = vec4(uDt>=1. ? l : mix(p,l,1.-exp(-uDt*(l>p?2.6:1.1)))); }`;
// optique et capteur du camescope
const camFS = H + `in vec2 u; uniform sampler2D uT, uBl, uA, uOsd, uWetT, uNz, uBs, uBt; uniform vec3 uWet; uniform vec2 uGc, uGr; uniform float uGk, uWetOn; uniform float uCA, uTime, uAsp, uOn, uExp, uFlash; uniform vec3 uWB; uniform vec2 uRes; out vec4 o;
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
  vec2 u0 = u; float gm = 0., gt = floor(uTime*17.), gl0 = 0.; // l'image se dechire autour du cameraman : blocs decales, couleurs separees, neige
  if (uGk > 0.) { vec2 d = (lens(u0,K)-uGc)/uGr; gl0 = floor(d.y*9.+h(vec2(gt,3.))*4.); float a = h(vec2(gl0,gt)), b = h(vec2(gl0+7.,gt)); gm = smoothstep(1.12,.80,abs(d.y))*smoothstep(1.,.72,abs(d.x)/(.75+1.15*b))*uGk; wo.x += (a-.5)*step(.38,b)*uGr.x*1.9*gm; }
  #define u (u0+wo)

  if (uCA > .5) { // aberration chromatique laterale : chaque couleur a sa propre focale
    vec2 d = u*2.-1.; vec2 s = d*dot(d,d)*.0042 + d*.0011; vec3 a = vec3(0.), w = vec3(0.);
    for (int i=0;i<7;i++){ float t = float(i)/6.; vec3 k = vec3(smoothstep(.55,0.,t), 1.-abs(t*2.-1.), smoothstep(.45,1.,t)) + 1e-3; a += smp(lens(u + s*(1.-2.*t)*1.0, K))*k; w += k; }
    c = a/w;
  } else c = smp(lens(u,K));
  if (gm > .01) { vec2 s = vec2(uGr.x*.20*gm,0.); c.r = smp(lens(u+s,K)).r; c.b = smp(lens(u-s,K)).b; }
  #undef u
  if (uWetOn > .5) { vec2 lu = lens(u0+wo,K); vec3 b1 = texture(uBs,lu).rgb, b2 = texture(uBt,lu).rgb; c = mix(c, b1, clamp(wm*.70+wf*.75,0.,.92)); c = mix(c, b2, clamp(wf*wf*.45,0.,.6)); c *= 1.-.42*wm*smoothstep(.10,.42,length(wg))*(.55+.45*clamp(wg.y*-4.,-1.,1.)); c += b2*wm*.30*smoothstep(.05,.36,wg.y); c = mix(c, b2*1.25+.05*max(b2.g,.2), clamp(uWet.z*(.55+.6*texture(uNz,vec2(u0.x*.8,u0.y*.3+uTime*.9)).r),0.,.92)); }
  vec3 bl = texture(uBl, lens(u0,K)).rgb; float l = texelFetch(uA, ivec2(0),0).r; float ex = clamp(.185/(l+.012), .35, 5.)*uExp; 
  c = (c*.93 + bl*.030*vec3(1.12,1.,.9))*ex*uWB;
  vec2 q = u*2.-1.; c *= 1.-.26*smoothstep(.35,1.9,dot(q,q));
  if (uFlash < 0.) { float mx = max(max(c.r,max(c.g,c.b)),1e-4); c *= max(mx+uFlash,0.)/mx; } else c += uFlash; // negatif : fondu au noir, les lumieres s'eteignent en dernier
  // courbe de capteur CCD : contraste, puis coude dur dans les hautes lumieres
  float m = max(c.r,max(c.g,c.b)); c = mix(c, vec3(m), smoothstep(1.2,5.,m)*.75);
  c = c*1.12-.010; c = max(c,0.); c = mix(c, .62+.46*(1.-exp(-(c-.62)/.62)), step(.62,c)); 
  c = pow(clamp(c,0.,1.), vec3(.47)); float y = dot(c,vec3(.3,.59,.11)); c = mix(vec3(y), c, .90);
  float gr = h(u*uRes+fract(uTime)*91.7)-.5; float lowl = smoothstep(.02,.25,l); c += gr*mix(.085,.028,lowl)*(1.1-y);
  if (gm > .01) { float li = floor(u.y*240.), on = step(1.-.34*gm,h(vec2(li*.7,gt))); c = mix(c, vec3(.18+.62*h(vec2(floor(u.x*230.),li+gt))), on*min(1.,gm*1.2)*.75); c = mix(c, vec3(dot(c,vec3(.3,.59,.11))), gm*.5); }
  vec4 os = texture(uOsd, vec2(u.x,1.-u.y)); c = mix(c, os.rgb, os.a*uOn);
  o = vec4(c,1.);
}`;
// bande magnetique : luminance et chrominance n'ont pas la meme finesse ; glitchs
const tapeFS = H + `in vec2 u; uniform sampler2D uT, uP; uniform float uTime, uVhs, uGl, uTrack, uTear, uDrop, uRoll; uniform vec2 uRes; out vec4 o;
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
const crtFS = H + `in vec2 u; uniform sampler2D uT; uniform float uOn, uTime; uniform vec2 uRes; out vec4 o;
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

const waterVS = H + `uniform vec4 uR; uniform float uY; uniform mat4 uM, uVP; uniform vec4 uClip; out vec3 vP, vW; out float vClip; void main(){ int i[6] = int[6](0,1,2,0,2,3); int k = i[gl_VertexID]; vec2 q = vec2(k==1||k==2?uR.z:uR.x, k>=2?uR.w:uR.y); vP = vec3(q.x,uY,q.y); vec4 w = uM*vec4(vP,1.); vW = w.xyz; vClip = dot(w,uClip); gl_Position = uVP*w; }`;
const waterFS = H + `in vec3 vP, vW; in float vClip; uniform vec4 uRond; uniform vec3 uEye, uHaze; uniform mat4 uM; uniform float uTime, uHazeD; uniform vec2 uScr; uniform vec4 uF; uniform float uGain; uniform sampler2D uReflT, uNoise; uniform samplerCube uProbe; out vec4 o;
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
const fallVS = H + `uniform vec4 uF; uniform vec2 uFy; uniform float uSide; uniform mat4 uM, uVP; uniform vec4 uClip; out vec3 vP, vW; out float vClip; void main(){ int i[6] = int[6](0,1,2,0,2,3); int k = i[gl_VertexID]; vP = vec3(uF.x+uSide, k>=2?uFy.y:uFy.x, k==1||k==2?uF.z:uF.y); vec4 w = uM*vec4(vP,1.); vW = w.xyz; vClip = dot(w,uClip); gl_Position = uVP*w; }`;
const fallFS = H + `in vec3 vP, vW; in float vClip; uniform vec3 uEye; uniform vec2 uFy, uScr; uniform mat4 uM; uniform float uTime, uGrabOn, uSide, uGain; uniform sampler2D uNoise, uGrab; uniform samplerCube uProbe; out vec4 o;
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
const sprayVS = H + `uniform vec4 uF; uniform vec2 uFy; uniform mat4 uM, uVP; uniform vec4 uClip; uniform float uTime, uMist; uniform vec3 uEye; out vec2 q; out float vA, vY, vClip; 
float h(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
void main(){ float i = float(gl_InstanceID); float L = uMist>.5 ? 2.2+h(i)*1.8 : .30+h(i)*.55; float tt = uTime/L+h(i+.5)*9.; float k = floor(tt), a = fract(tt), t = a*L, s = i*1.37+mod(k,97.)*11.3; float side = h(s+1.)<.5?-1.:1.; vec3 P, d; float size;
  vec2 c = vec2(float(gl_VertexID%2)*2.-1., float(gl_VertexID/2)*2.-1.); q = c;
  P = vec3(uF.x+side*(.05+h(s+2.)*.12), uFy.x, mix(uF.y+.15,uF.z-.1,h(s+3.)));
  if (uMist>.5) { size = .30+.55*h(s+4.); P += vec3(side*(.15+t*.22), .10+.42*h(s+5.)+t*.10, (h(s+6.)-.5)*t*.2); vA = sin(a*3.1416)*.25; vec4 w = uM*vec4(P,1.); vec3 V = normalize(uEye-w.xyz), r = normalize(cross(vec3(0.,1.,0.),V)), u = cross(V,r); w.xyz += (r*c.x+u*c.y*.75)*size; vY = w.y-uFy.x; vClip = dot(w,uClip); gl_Position = uVP*w; return; }
  vec3 v = vec3(side*(.25+1.5*h(s+7.)), .9+2.5*h(s+8.)*h(s+9.), (h(s+10.)-.5)*1.3); P += v*t+vec3(0.,-4.9*t*t,0.); v.y -= 9.8*t; vec4 w = uM*vec4(P,1.); vec3 vw = mat3(uM)*v; float sp = length(vw); d = vw/sp; vec3 V = normalize(uEye-w.xyz), r = normalize(cross(d,V)); size = .0035+.0085*h(s+4.)*h(s+11.);
  w.xyz += r*c.x*size + d*c.y*(size+sp*.009); vA = (P.y<uFy.x?0.:1.)*.75*(1.-a*.4); vY = 1.; vClip = dot(w,uClip); gl_Position = uVP*w; }`;
const sprayFS = H + `in vec2 q; in float vA, vY, vClip; uniform samplerCube uProbe; uniform float uMist, uGain; out vec4 o; void main(){ if (vClip<0.) discard; float r = dot(q,q); if (r>1.) discard; float a = vA*(1.-r)*(uMist>.5?(1.-r)*smoothstep(0.,.25,vY):1.6); vec3 amb = (textureLod(uProbe,vec3(0.,1.,0.),6.).rgb*.45+textureLod(uProbe,vec3(1.,.1,.3),6.).rgb*.8)*uGain; a = clamp(a,0.,1.); o = vec4(amb*1.25*a,a); }`;
// ---------- gouttes sur l'objectif : champ de hauteur, les gouttes voisines se rejoignent
const dropVS = H + `layout(location=0) in vec4 aD; layout(location=1) in float aS; uniform float uAsp; out vec2 q; out float vS, vT, vR; void main(){ vec2 c = vec2(float(gl_VertexID%2)*2.-1., float(gl_VertexID/2)*2.-1.); q = c*1.5; q.y = c.y>0.?1.5*aD.w:-1.5; vS = aS; vT = aD.w; vR = aD.z; gl_Position = vec4(aD.xy+vec2(q.x/uAsp,q.y)*aD.z*2.,0.,1.); }`;
const dropFS = H + `in vec2 q; in float vS, vT, vR; out vec4 o; void main(){ vec2 p = q; if (p.y>0.) { p.y /= vT; p.x *= 1.+p.y*p.y*(vT-1.)*.55; } float a = atan(p.y,p.x); float w = 1.+.10*sin(a*2.+vS)+.07*sin(a*3.+vS*2.3)+.04*sin(a*5.+vS*4.1); float d = length(p)/(w*1.32); float f = max(1.-d*d,0.); o = vec4(f*f*1.35, 0.,0.,1.); }`;

return { sceneVS, sceneFS, maskVS, maskFS, fsVS, downFS, upFS, lumFS, adaptFS, camFS, tapeFS, crtFS, waterVS, waterFS, fallVS, fallFS, sprayVS, sprayFS, dropVS, dropFS };
})();
const M_donnees = (() => {
// Charge les paquets dist/donnees-NN.js, produits par construire.mjs. Chacun appelle HS_DONNEES({ nom: base64 }).
const TYPES = { jpg:'image/jpeg', webp:'image/webp', json:'application/json' };
async function loadPacks(base, onProgress) {
  const blobs = {}, n = window.HS_PAQUETS; let done = 0;
  window.HS_DONNEES = d => { for (const k in d) blobs[k] = new Blob([Uint8Array.from(atob(d[k]), c => c.charCodeAt(0))], { type: TYPES[k.split('.').pop()] || '' }); };
  const one = i => new Promise((ok, ko) => { const s = document.createElement('script'), f = `donnees-${String(i).padStart(2,'0')}.js`; s.src = base+f; s.onload = () => { s.remove(); onProgress(++done/n); ok(); }; s.onerror = () => ko(Error(f+' introuvable')); document.head.append(s); });
  const it = [...Array(n).keys()].values(); await Promise.all([...Array(4)].map(async () => { for (const i of it) await one(i); }));
  delete window.HS_DONNEES; return blobs;
}

return { loadPacks };
})();
const M_mannequins = (() => {
// Mannequins du centre commercial : modele sculpte par calcul au chargement, puis petite physique (pousser, renverser, glisser).
// Le corps est un champ de distance (capsules et ellipsoides fondues) transforme en maillage. Repere : y vers le haut, face vers +z.
const { hypot, min, max, abs, sin, cos, atan2, sqrt, PI } = Math;
const clamp = (v,a,b) => v<a?a:v>b?b:v, mix = (a,b,t) => a+(b-a)*t, sstep = (a,b,v) => { v=clamp((v-a)/(b-a),0,1); return v*v*(3-2*v); };
const smin = (a,b,k) => { const h=max(k-abs(a-b),0)/k; return min(a,b)-h*h*k*.25; };
// capsule a deux rayons ; ellipsoide (distance approchee)
const cap = (a,b,r,s=r) => { const X=b[0]-a[0],Y=b[1]-a[1],Z=b[2]-a[2],l=X*X+Y*Y+Z*Z; return (x,y,z) => { x-=a[0]; y-=a[1]; z-=a[2]; const t=clamp((x*X+y*Y+z*Z)/l,0,1); x-=X*t; y-=Y*t; z-=Z*t; return sqrt(x*x+y*y+z*z)-r-(s-r)*t; }; };
const ell = (c,r) => (x,y,z) => { x-=c[0]; y-=c[1]; z-=c[2]; const a=x/r[0],b=y/r[1],d=z/r[2],k=sqrt(a*a+b*b+d*d); const e=a/r[0],f=b/r[1],g=d/r[2],q=sqrt(e*e+f*f+g*g); return q<1e-6?-min(...r):k*(k-1)/q; };
const blend = (k,...f) => (x,y,z) => { let d=f[0](x,y,z); for (let i=1;i<f.length;i++) d=smin(d,f[i](x,y,z),k); return d; };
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
function visage() {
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
function hand([, , w, d, n]) {
  d=norm(d); const s=norm(cross(d,n)); n=norm(cross(s,d)); const at=(a,b,c)=>[0,1,2].map(i=>w[i]+d[i]*a+s[i]*b+n[i]*c); const fwd = s[2]<0?-1:1; // pouce vers l'avant
  const f=[cap(at(-.03,0,0),at(.02,0,0),.0235,.021)]; const F=[[.027,.088,.074,.0085],[.009,.092,.084,.0088],[-.009,.089,.078,.0085],[-.026,.081,.060,.0075]]; const fing=[];
  for (const [o,k,l,r] of F) { const b=fwd*o; f.push(cap(at(.012,b*.55,0),at(k,b,.001),.0165,.0115)); fing.push(blend(.005,cap(at(k,b,.001),at(k+l*.48,b*1.04,.007),r*1.08,r),cap(at(k+l*.48,b*1.04,.007),at(k+l*.95,b*1.02,.024),r,r*.78))); }
  const palm=blend(.014,...f), th=blend(.010,cap(at(.018,fwd*.018,.006),at(.062,fwd*.046,.016),.0135,.0105),cap(at(.062,fwd*.046,.016),at(.102,fwd*.050,.022),.0102,.0078));
  return { f:(x,y,z)=>{ let q=1; for (const g of fing) q=min(q,g(x,y,z)); return smin(smin(palm(x,y,z),q,.010),th(x,y,z),.012); }, c:at(.075,0,.01) };
}
// maillage du champ par « surface nets » : un sommet par case traversee, ramene sur la surface
function polygonise(f, lo, hi, h, out, tag) {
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
const buildModels = () => POSES.map(model);
// ou sont les mannequins : [x, z, orientation, pose], et la lumiere moyenne du lieu a cet endroit
const SPOTS = { mShop:{ E:[.062,.059,.048], m:[[1.1,4.2,PI-.2,1],[-.7,3.4,PI+.5,0]] }, mWing:{ E:[.102,.082,.061], m:[[-1.57,7.2,PI+.41,1]] }, mAtr:{ E:[.142,.144,.140], m:[[-1.48,-.97,-.16,0]] } };
const K = 8.6, R0 = .19;
class Mannequins {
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

return { smin, cap, ell, blend, visage, hand, polygonise, buildModels, Mannequins };
})();
const M_teles = (() => {
// Boutique aux televiseurs : piece construite dans le code. Au fond, un mur de teles empilees ; celles qui sont allumees dessinent un signe infini.
const { sin, cos, min, max, hypot, PI } = Math;
const half = v => { if (v<=6e-5) return 0; const e=Math.floor(Math.log2(v)); return (e+15)<<10 | Math.min(1023,Math.round((v/2**e-1)*1024)); };
const norm = a => { const l=hypot(...a)||1; return a.map(v=>v/l); }, cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], sub = (a,b) => a.map((v,i)=>v-b[i]);
// accumulateur de facettes au format des lieux (48 octets par sommet)
class Mesh {
  constructor() { this.v=[]; this.i=[]; }
  // quadrilatere a, b, c, d dans le sens direct vu de face ; decoupe en nu x nv pour porter la lumiere
  quad(a,b,c,d,o) { const nu=o.nu||1, nv=o.nv||1, s=this.v.length, g=norm(cross(sub(b,a),sub(d,a))), n=o.n||g, inv=g[0]*n[0]+g[1]*n[1]+g[2]*n[2]<0, t=norm(sub(b,a)), U=o.uv||[0,0,hypot(...sub(b,a))*(o.k||1),hypot(...sub(d,a))*(o.k||1)];
    for (let j=0;j<=nv;j++) for (let i=0;i<=nu;i++) { const x=i/nu,y=j/nv; this.v.push({ p:[0,1,2].map(q=>(a[q]*(1-x)+b[q]*x)*(1-y)+(d[q]*(1-x)+c[q]*x)*y), n, t, uv:[U[0]+U[2]*x,U[1]+U[3]*y], c:o.c||[180,180,180], l:o.l??21, k:o.kind||0, tv:o.tv??-1, ao:o.ao??1,em:o.em }); }
    for (let j=0;j<nv;j++) for (let i=0;i<nu;i++) { const q=s+j*(nu+1)+i; if (inv) this.i.push(q,q+nu+2,q+1,q,q+nu+1,q+nu+2); else this.i.push(q,q+1,q+nu+2,q,q+nu+2,q+nu+1); } }
  // tronc de pyramide : face avant [x0,x1,y0,y1] en z0, face arriere reduite de k en z1 (z1 < z0)
  hull(P,[x0,x1,y0,y1],z0,z1,k,o,back=true) { const mx=(x0+x1)/2,my=y0+(y1-y0)*.45, f=(x,y,z,s)=>P([mx+(x-mx)*s,my+(y-my)*s,z]); const A=f(x0,y0,z0,1),B=f(x1,y0,z0,1),C=f(x1,y1,z0,1),D=f(x0,y1,z0,1),a=f(x0,y0,z1,k),b=f(x1,y0,z1,k),c=f(x1,y1,z1,k),d=f(x0,y1,z1,k);
    this.quad(B,b,c,C,o); this.quad(a,A,D,d,o); this.quad(D,C,c,d,o); this.quad(a,b,B,A,o); if (back) this.quad(b,a,d,c,o); }
  box(P,[x0,x1,y0,y1],z0,z1,o) { this.hull(P,[x0,x1,y0,y1],z0,z1,1,o); this.quad(P([x0,y0,z0]),P([x1,y0,z0]),P([x1,y1,z0]),P([x0,y1,z0]),o); }
  // tige a section ronde de a vers b, normales lisses
  tube(a,b,r,o,n=6,r2=r) { const d=norm(sub(b,a)), u=norm(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])), w=cross(d,u), s=this.v.length, l=hypot(...sub(b,a)); for (const [c,q,y] of [[a,r,0],[b,r2,l]]) for (let i=0;i<=n;i++) { const t=i/n*2*PI, m=[0,1,2].map(k=>u[k]*cos(t)+w[k]*sin(t)); this.v.push({ p:c.map((v,k)=>v+m[k]*q),n:m,t:d,uv:[i/n*r*6,y],c:o.c,l:o.l??21,k:o.kind||0,tv:-1,ao:o.ao??1,em:o.em }); } for (let i=0;i<n;i++) { const e=s+i,f=e+n+1; this.i.push(e,e+1,f+1,e,f+1,f); } }
  disque(c,n,r,o,N=20) { const u=norm(cross(n,[0,1,0])), w=cross(n,u), p=t=>[0,1,2].map(k=>c[k]+(u[k]*cos(t)+w[k]*sin(t))*r); for (let i=0;i<N;i+=2) this.quad(c,p(i/N*2*PI),p((i+1)/N*2*PI),p((i+2)/N*2*PI),{ ...o,n }); }
  // E : lumiere recue par un sommet, [r,v,b] ; allumee : etat d'une tele
  bytes(E,on=()=>true) { const V=new DataView(new ArrayBuffer(this.v.length*48)); this.v.forEach((v,q)=>{ const o=q*48, scr=v.k===1, lit=scr&&on(v.tv); for (let i=0;i<3;i++) { V.setFloat32(o+i*4,v.p[i],true); V.setInt8(o+12+i,Math.round(v.n[i]*127)); V.setInt8(o+16+i,Math.round(v.t[i]*127)); } V.setFloat32(o+20,v.uv[0],true); V.setFloat32(o+24,v.uv[1],true); (scr&&!lit?[30,33,35,0]:[...v.c,lit||v.em?255:0]).forEach((c,i)=>V.setUint8(o+32+i,c)); const e=lit?[.40,.46,.60]:v.em||E(v); for (let i=0;i<3;i++) V.setUint16(o+36+i*2,half(e[i]),true); V.setUint16(o+42,half(v.ao),true); V.setUint8(o+44,v.l); V.setUint8(o+45,scr?(lit?1:4):v.k); }); return V.buffer; }
  get ib() { return new Uint32Array(this.i); }
}
const id = p => p;
// barre basse du rideau metallique (se pose a la hauteur d'ouverture) et encadrement du nouveau passage du bassin
function extras() {
  const bar=new Mesh(); bar.box(p=>[-3.555+p[2],p[1],10.5-p[0]],[-3,3,0,.085],.02,-.03,{ c:[128,128,125],l:12 });
  const fr=new Mesh(), Q=p=>[5.5-p[2],p[1],6+p[0]], o={ c:[180,180,180],l:9 }; for (const r of [[-.59,-.5,0,2.19],[.5,.59,0,2.19],[-.5,.5,2.1,2.19]]) fr.box(Q,r,.03,0,o);
  return [[bar,[.07,.055,.045]],[fr,[.13,.15,.12]]].map(([m,e])=>({ vb:m.bytes(()=>e), ib:m.ib }));
}
const W=3.6, H=3.05, D=8.4;
class Teles {
  constructor() {
    let s=20231994; const R=()=>(s=s*16807%2147483647)/2147483647, rnd=(a,b)=>a+(b-a)*R(), pick=a=>a[R()*a.length|0]; const m=this.m=new Mesh(), tv=this.tv=[]; this.cols=[];
    // piece
    const wall={ c:[150,146,138],l:15,k:.5 }, seg=(a,b,o)=>({ ...o,nu:a,nv:b }); m.quad([-W,0,0],[-W,0,D],[-W,H,D],[-W,H,0],seg(26,10,{ ...wall,n:[1,0,0] })); m.quad([W,0,D],[W,0,0],[W,H,0],[W,H,D],seg(26,10,{ ...wall,n:[-1,0,0] })); m.quad([W,0,D],[W,H,D],[-W,H,D],[-W,0,D],seg(10,22,{ ...wall,n:[0,0,-1] }));
    m.quad([-W,0,0],[W,0,0],[W,0,D],[-W,0,D],seg(26,30,{ c:[150,148,142],l:4,k:.6,n:[0,1,0] })); m.quad([-W,H,0],[W,H,0],[W,H,D],[-W,H,D],seg(22,26,{ c:[130,128,120],l:6,k:.8,n:[0,-1,0] }));
    const F={ ...wall,n:[0,0,1] }; for (const [a,b,c,d,u,v] of [[W,3,0,H,2,10],[-3,-W,0,H,2,10],[3,-3,2.6,H,18,2]]) m.quad([a,c,0],[b,c,0],[b,d,0],[a,d,0],seg(u,v,F)); // face interieure de la devanture
    m.quad([3,0,0],[3,0,-.15],[3,2.6,-.15],[3,2.6,0],{ ...wall,n:[-1,0,0] }); m.quad([-3,0,-.15],[-3,0,0],[-3,2.6,0],[-3,2.6,-.15],{ ...wall,n:[1,0,0] }); m.quad([-3,2.6,0],[3,2.6,0],[3,2.6,-.15],[-3,2.6,-.15],{ ...wall,n:[0,-1,0] }); m.quad([-3,0,-.15],[3,0,-.15],[3,0,0],[-3,0,0],{ c:[150,148,142],l:4,k:.6,n:[0,1,0] });
    // courbe de l'infini, au centre du mur du fond
    const curve=[]; for (let i=0;i<240;i++) { const t=i/240*2*PI; curve.push([2.62*sin(t),1.47+.86*sin(2*t)]); } const near=(x,y)=>min(...curve.map(c=>hypot(c[0]-x,c[1]-y)));
    const styles=[{ c:[205,190,170],l:2 },{ c:[120,112,104],l:2 },{ c:[52,51,50],l:21 },{ c:[96,95,92],l:21 },{ c:[150,146,136],l:21 },{ c:[122,44,34],l:21 },{ c:[168,150,96],l:21 }];
    // pose une tele : (x,y,z) milieu du bas de la facade, orientation, roulis, largeur
    const put=(x,y,z,yaw,roll,w,on,libre=false)=>{ const h=w*rnd(.74,.86), d=w*rnd(.62,.8), cy=cos(yaw), sy=sin(yaw), cr=cos(roll), sr=sin(roll), k=tv.length, st=pick(styles), lip=w*.035; const P=p=>{ const a=p[0]*cr-p[1]*sr, b=p[0]*sr+p[1]*cr; return [x+a*cy+p[2]*sy,y+b+Math.abs(sr)*w/2,z-a*sy+p[2]*cy]; };
      const side=w>.34&&R()<.6, o={ c:st.c.map(v=>v*rnd(.9,1.05)|0),l:st.l,k:1.6,tv:k,ao:.9 }, bz={ c:st.l===2?[58,56,54]:o.c.map(v=>v*.8|0),l:21,tv:k }; const X0=-w/2+w*.06, X1=side?w*.27:w/2-w*.06, Y0=side?h*.09:h*.2, Y1=h-h*.08;
      const ch=w*.022; m.hull(P,[-w/2,w/2,0,h],-ch,-d*.42,1,o,false); m.hull(P,[-w/2+ch,w/2-ch,ch,h-ch],0,-ch,1,{ ...bz,c:bz.c.map(v=>v*1.12|0) },false); m.hull(P,[-w/2+w*.03,w/2-w*.03,h*.03,h*.97],-d*.42,-d,.62,{ ...o,c:[60,58,55],l:21 });
      const q=(a,b,c,e,O)=>m.quad(P(a),P(b),P(c),P(e),O), A=[-w/2+ch,ch,0],B=[w/2-ch,ch,0],C=[w/2-ch,h-ch,0],E=[-w/2+ch,h-ch,0],a=[X0,Y0,0],b=[X1,Y0,0],c=[X1,Y1,0],e=[X0,Y1,0]; q(A,B,b,a,bz); q(B,C,c,b,bz); q(C,E,e,c,bz); q(E,A,a,e,bz); const g=.02*w, i=v=>[v[0]+(v[0]<(X0+X1)/2?lip:-lip),v[1]+(v[1]<(Y0+Y1)/2?lip:-lip),-g]; const dk={ c:[30,30,30],l:21,tv:k }; q(a,b,i(b),i(a),dk); q(b,c,i(c),i(b),dk); q(c,e,i(e),i(c),dk); q(e,a,i(a),i(e),dk);
      // dalle bombee
      const s0=m.v.length, n=6, ia=i(a), ic=i(c), f=(u,v)=>[ia[0]+(ic[0]-ia[0])*u,ia[1]+(ic[1]-ia[1])*v,-g+w*.045*(1-(2*u-1)**2)*(1-(2*v-1)**2)]; for (let j=0;j<=n;j++) for (let l=0;l<=n;l++) { const u=l/n,v=j/n,p=P(f(u,v)),n0=norm(cross(sub(P(f(u+.02,v)),P(f(u-.02,v))),sub(P(f(u,v+.02)),P(f(u,v-.02))))); m.v.push({ p,n:n0,t:norm(sub(P(f(u+.02,v)),p)),uv:[u,v],c:[172+k*7%17,174+k*5%13,181],l:15,k:1,tv:k,ao:1 }); } for (let j=0;j<n;j++) for (let l=0;l<n;l++) { const z0=s0+j*(n+1)+l; m.i.push(z0,z0+1,z0+n+2,z0,z0+n+2,z0+n+1); }
      // coins arrondis du masque, plaque de marque, puis pour les postes accessibles : ouies, pieds et parfois une antenne
      const rc=w*.055, nf=[sy,0,cy]; for (const [cx,sx] of [[ia[0],1],[ic[0],-1]]) for (const [cz,sv] of [[ia[1],1],[ic[1],-1]]) { const t=(u,v)=>P([cx+sx*u*rc,cz+sv*v*rc,-g+w*.004]); m.quad(t(0,0),t(1,0),t(.27,.27),t(0,1),{ ...dk,n:nf }); }
      m.box(P,side?[w*.33,w*.44,h*.90,h*.925]:[X0+w*.02,X0+w*.13,h*.085,h*.115],w*.006,0,{ c:[150,138,112],l:12,tv:k });
      if (libre) { const N=[12,12,12], sl={ c:N,l:21,tv:k }; for (let l=0;l<7;l++) { const zz=-d*(.12+l*.038); m.quad(P([-w*.30,h+.0015,zz]),P([w*.30,h+.0015,zz]),P([w*.30,h+.0015,zz-d*.016]),P([-w*.30,h+.0015,zz-d*.016]),sl); }
        if (k%3===0 && roll===0) { const b=P([0,h,-d*.22]); m.tube(b,[b[0],b[1]+w*.045,b[2]],w*.055,{ c:[40,40,40],l:21 },10,w*.03); for (const s of [-1,1]) m.tube([b[0],b[1]+w*.035,b[2]],P([s*w*(.42+k%5*.05),h+w*(.62-k%4*.06),-d*.22]),w*.007,{ c:[176,176,178],l:12 },5,w*.004); } }
      const kn=(kx,ky,r)=>m.box(P,[kx-r,kx+r,ky-r,ky+r],w*.03,0,{ c:[170,168,160],l:12,tv:k }); if (side) { kn(w*.385,h*.80,w*.045); kn(w*.385,h*.62,w*.045); for (let l=0;l<4;l++) m.box(P,[w*.32,w*.45,h*(.16+l*.07),h*(.18+l*.07)],.004,0,{ c:[24,24,24],l:21,tv:k }); } else for (let l=0;l<4;l++) kn(w*(.2+l*.06),h*.10,w*.014);
      const ce=P([(X0+X1)/2,(Y0+Y1)/2,0]); tv.push({ p:ce,n:[sy,0,cy],a:(X1-X0)*(Y1-Y0),on,on0:on }); return h; };
    // mur du fond : chaque tele se pose sur le point le plus bas de la pile
    const N=132, sky=new Float32Array(N), cell=2*(W-.05)/N; for (let guard=0;guard<2000;guard++) { const w=rnd(.19,.36)*(R()<.12?1.4:1), n=Math.ceil(w/cell); let bi=-1,by=9; for (let i=0;i+n<=N;i++) { let y=0; for (let j=i;j<i+n;j++) y=max(y,sky[j]); if (y<by-.004||(y<by+.004&&R()<.3)) { by=y; bi=i; } } if (by+w*.8>2.95) { if (w<.21) break; continue; }
      const x=-(W-.05)+(bi+n/2)*cell, cx=-x; const on=near(cx,by+w*.42)<.125+.15*w; const h=put(cx,by,7.05+rnd(-.09,.09),PI+rnd(-.13,.13),rnd(-.028,.028),w*.97,on); for (let j=bi;j<bi+n;j++) sky[j]=by+h+.012; }
    this.cols.push([-W,6.85,W,6.85,0,3]);
    // piles eteintes le long des murs, et quelques postes oublies au sol
    for (const sd of [-1,1]) for (let z=1.5;z<6.2;) { if (sd<0 && z>2.0 && z<4.6) { z=4.68; continue; } /* place du comptoir */ const w=rnd(.4,.72); let y=0; const c=1+(R()*3|0); for (let j=0;j<c;j++) { const u=w*rnd(.75,1); y+=put(sd*(W-.62+rnd(-.05,.05)),y,z+w/2+rnd(-.05,.05),-sd*(PI/2+rnd(-.25,.25)),0,u,false,j===c-1)+.01; } this.cols.push([sd*(W-.56),z-.05,sd*(W-.56),z+w+.05,0,2]); z+=w+rnd(.05,.5); }
    for (const [x,z,a,w] of [[-1.7,5.3,2.5,.5],[1.9,4.6,3.7,.62],[.9,6.0,3.3,.42],[-2.2,3.1,1.9,.46]]) { put(x,0,z,a,R()<.3?.12:0,w,false,true); const r=w*.5; this.cols.push([x-r,z-r,x+r,z+r,0,.5],[x-r,z+r,x+r,z-r,0,.5]); }
  }
  // lumiere des ecrans allumes sur chaque sommet
  light() { const L=this.tv.filter(t=>t.on); return this.m.bytes(v=>{ let e=.011; const p=v.p, n=v.n; for (const t of L) { const x=t.p[0]-p[0],y=t.p[1]-p[1],z=t.p[2]-p[2],q=x*x+y*y+z*z+.03,d=Math.sqrt(q),a=(x*n[0]+y*n[1]+z*n[2])/d,b=-(x*t.n[0]+z*t.n[2])/d; if (a>0&&b>0) e+=a*b*t.a/q*.75; } return [e*.80,e*.92,e*1.18]; },k=>this.tv[k].on); }
  // le comptoir des boutiques, range contre le mur de droite pour laisser voir le mur de teles ; eclaire par les ecrans
  comptoir({ vb,ib }) { const d=vb.slice(0), D=new DataView(d.buffer), n=d.length/48; for (let v=0;v<n;v++) { const o=v*48, g=(k,s)=>s?D.getInt8(o+k):D.getFloat32(o+k,true); const x=g(0)+1.5, z=g(8)-6; D.setFloat32(o,-3.27+z,true); D.setFloat32(o+8,3.6-x,true); for (const k of [12,16]) { const a=g(k,1), b=g(k+2,1); D.setInt8(o+k,b); D.setInt8(o+k+2,-a); } } this.co={ d,D,n,ib }; this.cols.push([-2.97,2.7,-2.97,4.5,0,.95],[-3.6,2.7,-2.97,2.7,0,.95],[-3.6,4.5,-2.97,4.5,0,.95]); return this.lumiereComptoir(); }
  lumiereComptoir() { const { d,D,n }=this.co, L=this.tv.filter(t=>t.on); for (let v=0;v<n;v++) { const o=v*48, p=[0,4,8].map(k=>D.getFloat32(o+k,true)), N=[12,13,14].map(k=>D.getInt8(o+k)/127), ao=D.getUint16(o+42,true)/15360; let e=.011; for (const t of L) { const x=t.p[0]-p[0],y=t.p[1]-p[1],z=t.p[2]-p[2],q=x*x+y*y+z*z+.03,r=Math.sqrt(q),a=(x*N[0]+y*N[1]+z*N[2])/r,b=-(x*t.n[0]+z*t.n[2])/r; if (a>0&&b>0) e+=a*b*t.a/q*.75; } e*=.45+.55*min(1,ao); [.80,.92,1.18].forEach((k,i)=>D.setUint16(o+36+i*2,half(e*k),true)); } return d; }
  cell(base) { return { ...base, sup:null, name:'mTele', haze:[.018,.022,.032], hazeD:.012, refl:0, wb:[.96,1,1.06], probe:[0,1.5,3.6], lo:[-W,0,-.15], hi:[W,H,D], range:1, grp:{ main:[0,this.m.i.length] }, doors:{}, spots:{}, floors:[[-W,0,W,D,0,0,1],[-3,-.15,3,0,0,0,1]], portals:[{ name:'front',p:[0,0,-.15],yaw:PI,w:6,h:.12,kind:'free',cut:false }], cols:[[-W,0,-3,0,0,H],[3,0,W,0,0,H],[W,0,W,D,0,H],[W,D,-W,D,0,H],[-W,D,-W,0,0,H],[3,.02,3,-.45,0,2.6],[-3,.02,-3,-.45,0,2.6],...this.cols] }; }
  // la tele visee : la plus proche du centre de l'image, a portee de main
  pick(e,yaw,pitch) { const f=[-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)]; let best=-1,s=.93; this.tv.forEach((t,i)=>{ const v=sub(t.p,e), d=hypot(...v); if (d>2) return; const c=(v[0]*f[0]+v[1]*f[1]+v[2]*f[2])/d; if (c>s) { s=c; best=i; } }); return best; }
  reset() { let ch=false; for (const t of this.tv) if (t.on!==t.on0) { t.on=t.on0; ch=true; } return ch; }
}

return { Mesh, extras, Teles };
})();
const M_objets = (() => {
// Objets fabriques ou detaches par le code : ce que le joueur peut toucher, les chambres variantes, le parking.
// La geometrie d'origine est figee par lieu ; on en retire ici les triangles d'un objet pour pouvoir le deplacer.
const { Mesh } = M_teles;
const { sin, cos, hypot, PI, abs, max, min } = Math;
const id = p => p;

// ---------- objets detachables : boite qui contient tous leurs triangles, dans le groupe « main »
const CADRES = { // n : normale du mur, h : hauteur ou le tableau se pose en tombant
  hStr:[{ nom:'cadre', b:[.91,1.38,8.59,.96,1.81,9.11], n:[-1,0,0], h:0 }],
  hLong:[{ nom:'cadre', b:[-.96,1.38,12.14,-.91,1.81,12.66], n:[1,0,0], h:0 },{ nom:'cadre2', b:[.91,1.38,24.14,.96,1.81,24.67], n:[-1,0,0], h:0 }],
  hCorner:[{ nom:'cadre', b:[-.96,1.24,2,-.91,1.86,2.81], n:[1,0,0], h:0 }],
  hTee:[{ nom:'cadre', b:[2.21,1.32,2.69,2.26,1.88,3.4], n:[-1,0,0], h:.76 }],
  hSalon:[{ nom:'cadre', b:[-4.21,1.22,2.39,-4.16,2.08,3.61], n:[1,0,0], h:0 }],
  hRoomA:[{ nom:'cadre', b:[2.06,1.42,2.75,2.11,2.08,3.65], n:[-1,0,0], h:1.005 }],
};
const DETACHES = { ...CADRES, hRoomA:[...CADRES.hRoomA,{ nom:'miroir', b:[-3.14,1.19,.39,-2.57,1.91,.43] }], hRoomB:[{ nom:'matelas', b:[1.7,0,2.2,1.99,1.45,4.2] }] };
const MIROIR = { z:.42, x:-2.855, y:1.55 };
// reordonne les triangles : le lieu, puis chaque objet dans son propre groupe
function detacher(nom, c, P, idx) {
  const L=DETACHES[nom]; if (!L) return; const [s,n]=c.grp.main, out=L.map(()=>[]), reste=[]; const dans=(b,v)=>{ for (let k=0;k<3;k++) { const x=P(v,k); if (x<b[k]||x>b[k+3]) return false; } return true; };
  for (let i=s;i<s+n;i+=3) { const t=[idx[i],idx[i+1],idx[i+2]], k=L.findIndex(o=>t.every(v=>dans(o.b,v))); (k<0?reste:out[k]).push(...t); }
  let o=s; idx.set(reste,o); o+=reste.length; c.entier=[s,n]; c.grp.main=[s,reste.length]; c.mobiles=L.map((d,k)=>{ idx.set(out[k],o); const g=[o,out[k].length]; o+=out[k].length; return { nom:d.nom, g }; });
}

// apres un deplacement de sommets (P : nouvelles positions), corrige les coordonnees de texture pour que le motif garde son echelle
function prolonger(src,D,idx,P,sauf) { const pos=v=>[0,4,8].map(k=>src.getFloat32(v*48+k,true)), fait=new Uint8Array(P.length);
  for (let i=0;i<idx.length;i+=3) { const t=[idx[i],idx[i+1],idx[i+2]]; if (sauf(t[0])) continue; const p=t.map(pos), e=[1,2].map(k=>p[k].map((x,j)=>x-p[0][j])), uv=t.map(v=>[src.getFloat32(v*48+20,true),src.getFloat32(v*48+24,true)]); const A=e[0].reduce((s,x)=>s+x*x,0),B=e[0].reduce((s,x,j)=>s+x*e[1][j],0),C=e[1].reduce((s,x)=>s+x*x,0),d=A*C-B*B; if (d<1e-9) continue;
    const G=[0,1].map(k=>{ const u=uv[1][k]-uv[0][k],w=uv[2][k]-uv[0][k],s=(u*C-w*B)/d,r=(w*A-u*B)/d; return e[0].map((x,j)=>x*s+e[1][j]*r); }); t.forEach((v,q)=>{ if (fait[v]) return; fait[v]=1; const m=P[v].map((x,j)=>x-p[q][j]); if (!m[0]&&!m[2]) return; G.forEach((g,k)=>D.setFloat32(v*48+20+k*4,uv[q][k]+g[0]*m[0]+g[1]*m[1]+g[2]*m[2],true)); }); } }
// box des bureaux : la cloison parallele au couloir s'arrete a 1,05 m du mur, pour laisser un passage (les collisions sont dans world.json)
function ouvrirBox(vb,idx) { const src=new DataView(vb.slice(0)), D=new DataView(vb), n=vb.byteLength/48, P=[]; for (let v=0;v<n;v++) { const p=[0,4,8].map(k=>src.getFloat32(v*48+k,true)); if (abs(abs(p[2])-1.35)<.045 && abs(p[0])>1.65 && abs(p[0])<3.95 && p[1]<1.5) { const a=abs(p[0]); p[0]=Math.sign(p[0])*(a>3.86?a-.95:1.6+(a-1.6)*.587); D.setFloat32(v*48,p[0],true); } P.push(p); } prolonger(src,D,idx,P,()=>false); return vb; }

// ---------- chambres variantes, tirees de la chambre standard hRoomA
// W, L : mur du lit et mur de la fenetre ; lits : bords [z0,z1] ; chevets : centre en z ou null
const VARIANTES = {
  hRoom1:{ W:2.1, L:6, lits:[[3.02,3.98]], chevets:[2.1,4.3], tv:0, chaise:[0,0], teinte:[.72,.86,1.02], tapis:[.06,2.36,1.98,3.0] },
  hRoomP:{ W:1.6, L:5, lits:[[2.5,3.45]], chevets:[2.07,3.74], tv:-.62, chaise:[.02,-.93], teinte:[1.02,.80,.72] },
  hRoomG:{ W:2.9, L:8.5, lits:[[2.62,3.6],[4.28,5.26]], chevets:[2.3,5.6], tv:.9, chaise:[.1,2.3], teinte:[.86,.98,.74], tapis:[1.0,3.615,2.78,4.265], tete:.28 },
};
const CHAMBRES = ['hRoomA',...Object.keys(VARIANTES)];
const LIT=[-.03,-.01,2.365,2.085,1.1,4.025], CHEVET1=[1.56,0,1.84,2.06,.8,2.36], CHEVET2=[1.56,0,4.03,2.06,1.2,4.56], MEUBLE=[-2.07,0,2.84,-1.50,1.25,4.36], CHAISE=[-2.02,0,4.58,-.80,.98,5.84], CADRE=CADRES.hRoomA[0].b, REIL1=[1.5,.44,2.47,2.01,.7,3.195], REIL2=[1.5,.44,3.205,2.01,.7,3.94];
// pose : les objets remodeles de hRoomA, deplaces avec les anciens
function chambres(base, vb, idx, pose) {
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
function interrupteur(E=[.055,.042,.026]) { const m=new Mesh(); m.box(p=>[p[0]-.36,p[1]+1.2,p[2]],[-.04,.04,-.06,.06],.009,-.002,{ c:plastique,l:21 }); m.box(p=>[p[0]-.36,p[1]+1.2,p[2]],[-.013,.013,-.024,.024],.020,.009,{ c:[205,200,184],l:21 }); return { vb:m.bytes(()=>E), ib:m.ib }; }
const FONTAINE = { x:-4.5, z:1.6, r:1.735, y0:.125, y1:.425, vasque:.80, bouton:[2.35,1.28,9.99] };
function boutonFontaine(on) { const [x,y,z]=FONTAINE.bouton, m=new Mesh(), P=p=>[x-p[0],y+p[1],z-p[2]], E=[.10,.10,.095]; m.box(P,[-.085,.085,-.12,.12],.04,-.02,{ c:[168,164,150],l:12 }); const a=P([0,-.015,.04]), b=P([0,-.015,.062]); m.tube(a,b,.045,{ c:[70,68,64],l:21 },20); const L=on?{ c:[60,210,110],em:[1,1.1,.95] }:{ c:[215,58,36],em:[1.1,1.0,.95] }; const s=.034; m.quad(P([-s,-.015-s,.064]),P([s,-.015-s,.064]),P([s,-.015+s,.064]),P([-s,-.015+s,.064]),{ ...L,l:21 }); m.box(P,[-.055,.055,.06,.085],.044,.04,{ c:[40,40,42],l:21 }); return { vb:m.bytes(()=>E), ib:m.ib }; }
// ordinateurs allumables : centre de la dalle, sens dans lequel elle regarde (+1 ou -1 en z)
const ORDIS = { oArr:[{ p:[-.605,1.41,.205], s:-1 }], oCub:[{ p:[-3,1.04,-3.555], s:1 },{ p:[3,1.04,3.555], s:-1 }] };
function ecran({ p,s }) { const m=new Mesh(), w=.136, h=.1, z=p[2]+s*.004, q=(x,y)=>[p[0]+x*s*w,p[1]+y*h,z]; m.quad(q(-1,-1),q(1,-1),q(1,1),q(-1,1),{ uv:[0,1,1,-1],kind:5,c:[180,180,180],l:15,em:[1,1,1] }); return { vb:m.bytes(()=>[0,0,0]), ib:m.ib }; }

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
function dehors() {
  const m=new Mesh(); caddie(m,pose(2.15,4.7,.75)); caddie(m,pose(3.55,6.9,-1.9,.27,1.62)); for (let i=0;i<4;i++) caddie(m,pose(-3.2-i*.02,10.4-i*.24,.05),i===0); voiture(m,pose(-1.25,9.9,PI+.06));
  const E=v=>{ const k=.50+.42*v.n[1]; return [1.02*k,1.07*k,1.12*k].map(e=>e*min(1,.35+v.p[1]*1.1)); };
  const boite=(x,z,a,l,w)=>{ const T=pose(x,z,a), c=[[-w,-l],[w,-l],[w,l],[-w,l]].map(([u,v])=>T([u,0,v])); return c.map((p,i)=>[p[0],p[2],c[(i+1)%4][0],c[(i+1)%4][2],0,1.2]); };
  return { vb:m.bytes(E), ib:m.ib, cols:[...boite(2.15,4.7,.75,.5,.28),...boite(3.3,6.9,-1.9,.5,.5),...boite(-3.23,10.05,.05,.9,.28),...boite(-1.25,9.9,PI+.06,2.15,.84)], ombres:[[2.15,4.7,.6,.4,cos(-.75),sin(-.75),.25],[-1.25,9.9,1.15,2.5,1,0,.62],[3.3,6.9,.7,.6,1,0,.25],[-3.23,10.05,.4,1,1,0,.25]] };
}

return { CADRES, MIROIR, detacher, ouvrirBox, CHAMBRES, chambres, interrupteur, FONTAINE, boutonFontaine, ORDIS, ecran, dehors };
})();
const M_modeles = (() => {
// Pose les objets remodeles (paquet modeles.gz, fabrique par construire.mjs) a la place des anciens.
// Chaque sommet recoit la lumiere precalculee de l'objet d'origine : on la preleve sur ses triangles avant de les effacer.
const { hypot, min, max, sin, cos } = Math;
const half=v=>{ if (v<=6e-5) return 0; const e=Math.floor(Math.log2(v)); return (e+15)<<10|min(1023,Math.round((v/2**e-1)*1024)); };
const deHalf=h=>{ const e=h>>10&31, f=h&1023, s=h&32768?-1:1; return s*(e?2**(e-15)*(1+f/1024):f/1024*2**-14); };
function ouvrir(buf) { const D=new DataView(buf), n=D.getUint32(0,true), E=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))); let o=4+n; o+=(4-o%4)%4; for (const k in E.protos) { const P=E.protos[k]; P.v=new DataView(buf,o,P.n*20); P.i=new Uint32Array(buf,o+P.n*20,P.m); o+=P.n*20+P.m*4; } return E; }
const pixels=im=>{ const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d',{ willReadFrequently:true }); x.drawImage(im,0,0); return { w:im.width,h:im.height,d:x.getImageData(0,0,im.width,im.height).data }; };
// preleve jusqu'a 150 points eclaires sur les triangles d'un objet
function prelever(D,idx,plages,lm,range,nb=150) { const L=[]; let tot=0; for (const [a,b] of plages) tot+=(b-a)/3; const pas=max(1,tot/nb); for (const [a,b] of plages) for (let q=0;q<(b-a)/3;q+=pas) { const i=a+(q|0)*3, t=[idx[i],idx[i+1],idx[i+2]], m=(o,g)=>(g(t[0]*48+o)+g(t[1]*48+o)+g(t[2]*48+o))/3, F=o=>m(o,p=>D.getFloat32(p,true)), N=o=>m(o,p=>D.getInt8(p)); let n=[N(12),N(13),N(14)]; const l=hypot(...n)||1; n=n.map(v=>v/l); let e;
    if (deHalf(D.getUint16(t[0]*48+42,true))<0) { const u=m(28,p=>D.getUint16(p,true))/65535, v=m(30,p=>D.getUint16(p,true))/65535, k=(min(lm.h-1,v*lm.h|0)*lm.w+min(lm.w-1,u*lm.w|0))*4; e=[0,1,2].map(c=>(lm.d[k+c]/255)**2*range); } else e=[36,38,40].map(o=>deHalf(D.getUint16(t[0]*48+o,true))); L.push([F(0),F(4),F(8),...n,...e,D.getUint8(t[0]*48+35)>127]); } return L; }
// fabrique le maillage d'un lieu : { groupe : { vb, ib } }, et efface les triangles remplaces de idx
function remplacer(E,cell,D,idx,im,range) { const poses=E.poses.filter(p=>p.cell===cell); if (!poses.length) return null; const lm=pixels(im), G={};
  for (const q of poses) { const P=E.protos[q.proto]; if (!P) continue; const S0=prelever(D,idx,q.lum||q.rm,lm,range,q.n), S=S0.filter(a=>!a[9]), vif=S0.filter(a=>a[9]), lueur=vif.length?[6,7,8].map(k=>vif.reduce((s,a)=>s+a[k],0)/vif.length):[1.6,1.6,1.6], g=G[q.grp||'main']||(G[q.grp||'main']={ n:0,m:0,L:[] }), c=cos(q.yaw), s=sin(q.yaw), k=q.s||1, vb=new DataView(new ArrayBuffer(P.n*48)), feuille=q.c2!==undefined; const dl=P.lo, dh=P.hi;
    for (let v=0;v<P.n;v++) { const o=v*20, w=v*48; const x=[0,1,2].map(i=>(dl[i]+(dh[i]-dl[i])*P.v.getUint16(o+i*2,true)/65535)*k), nn=[0,1,2].map(i=>P.v.getInt8(o+6+i)/127), p=[q.p[0]+x[0]*c+x[2]*s,q.p[1]+x[1],q.p[2]-x[0]*s+x[2]*c], n=[nn[0]*c+nn[2]*s,nn[1],-nn[0]*s+nn[2]*c], ao=P.v.getUint8(o+9)/255, f=P.v.getUint8(o+15), te=(f&127)===1?q.c1:(f&127)===2?q.c2:null;
      let W=0,e=[0,0,0]; for (const a of S) { const d=(a[0]-p[0])**2+(a[1]-p[1])**2+(a[2]-p[2])**2+.010, z=max(0,a[3]*n[0]+a[4]*n[1]+a[5]*n[2]), r=(feuille?.35+z*.65:.06+z*z)/(d*d); W+=r; e[0]+=a[6]*r; e[1]+=a[7]*r; e[2]+=a[8]*r; } const lu=f&128?1:0, kk=(feuille&&(f&127)===2?.85+.55*ao:.38+.62*ao)/(W||1);
      const t=hypot(n[0],n[2])>.05?[n[2],0,-n[0]]:[1,0,0], tl=hypot(...t); for (let i=0;i<3;i++) { vb.setFloat32(w+i*4,p[i],true); vb.setInt8(w+12+i,Math.round(n[i]*127)); vb.setInt8(w+16+i,Math.round(t[i]/tl*127)); const col=P.v.getUint8(o+10+i); vb.setUint8(w+32+i,te?min(255,te[i]*col/((f&127)===2?235:255)):col); vb.setUint16(w+36+i*2,half(lu?lueur[i]:e[i]*kk),true); } vb.setFloat32(w+20,P.v.getInt16(o+16,true)/2048*k,true); vb.setFloat32(w+24,P.v.getInt16(o+18,true)/2048*k,true); vb.setUint8(w+35,lu?255:0); vb.setUint16(w+42,half(ao),true); vb.setUint8(w+44,P.v.getUint8(o+13)); vb.setUint8(w+45,P.v.getUint8(o+14)); }
    g.L.push([vb,P.i,g.n]); g.n+=P.n; g.m+=P.m; }
  for (const q of poses) for (const [a,b] of q.rm) idx.fill(idx[a],a,b); // triangles vides
  const R={}; for (const k in G) { const g=G[k], vb=new Uint8Array(g.n*48), ib=new Uint32Array(g.m); let o=0; for (const [v,i,d] of g.L) { vb.set(new Uint8Array(v.buffer),d*48); for (let j=0;j<i.length;j++) ib[o++]=i[j]+d; } R[k]={ vb,ib }; } return R; }

return { ouvrir, remplacer };
})();
const M_metro = (() => {
// Lieu cache : textures dessinees au chargement (couches 23 a 25) et lecture du paquet metro.gz fabrique par src/modeles/metro.mjs.
function ouvrirMetro(buf) { const D=new DataView(buf), n=D.getUint32(0,true), T=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))); let o=4+n; o+=(4-o%4)%4; for (const k in T) { const c=T[k]; c.vb=new Uint8Array(buf,o+c.v[0],c.v[1]); c.ib=new Uint32Array(buf,o+c.i[0],c.i[1]/4); } return T; }
const toile=(w,h=w)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; };
const alea=s=>()=>(s=s*16807%2147483647)/2147483647;
const S=1024;
// carreau de metro : 15 x 7,5 cm en quinconce, quatre facettes en pointe de diamant, joint creux. Un motif = 1,20 m
function carreaux() { const a=toile(S), n=toile(S), ia=new ImageData(S,S), im=new ImageData(S,S), R=alea(41), W=128,H=64, tons=Array.from({ length:16*9 },()=>[R(),R(),R()]); for (let y=0;y<S;y++) for (let x=0;x<S;x++) { const j=y/H|0, dx=j%2?W/2:0, i=(((x+dx)/W)|0)%8, u=(x+dx)%W, v=y%H, ex=Math.min(u,W-u), ey=Math.min(v,H-v), o=(y*S+x)*4, t=tons[j*9+i], e=Math.min(ex,ey)-1.3; let nx=0,ny=0,ro=.10,c=[238,234,220].map((q,k)=>q-10*t[0]-(k===2?8*t[1]:0));
    if (e<0) { c=[104,97,84]; ro=.85; } else { const plat=e>27, arete=Math.min(1,e/2.2), h=(ex-ey)/2.5, k=.36*(plat?0:1)*arete; const m=Math.max(0,Math.min(1,h*.5+.5)); ny=k*m*(v<H/2?1:-1); nx=k*(1-m)*(u<W/2?-1:1); if (e<2.2) { c=c.map(q=>q*(.80+.20*arete)); } ro=.10+.05*t[2]; if (t[1]>.965&&e>4&&Math.sin(x*.21+y*.13)+Math.sin(x*.07-y*.17)>1.2) { c=[196,186,164]; ro=.55; } }
    for (let k=0;k<3;k++) ia.data[o+k]=c[k]; ia.data[o+3]=255; im.data[o]=nx*127+128; im.data[o+1]=ny*127+128; im.data[o+2]=ro*255; im.data[o+3]=255; } a.getContext('2d').putImageData(ia,0,0); n.getContext('2d').putImageData(im,0,0); return [a,n]; }
// ballast : cailloux de 4 cm
function ballast() { const a=toile(S), n=toile(S), ia=new ImageData(S,S), im=new ImageData(S,S), R=alea(97), N=34, P=Array.from({ length:N*N },()=>[R(),R(),R(),R()*2-1,R()*2-1]), C=S/N; for (let y=0;y<S;y++) for (let x=0;x<S;x++) { const i=x/C|0,j=y/C|0; let d1=9e9,d2=9e9,q=null; for (let b=-1;b<2;b++) for (let c=-1;c<2;c++) { const p=P[((j+b+N)%N)*N+(i+c+N)%N], X=(i+c+.15+p[0]*.7)*C-x, Y=(j+b+.15+p[1]*.7)*C-y, d=X*X+Y*Y; if (d<d1) { d2=d1; d1=d; q=[p,X,Y]; } else if (d<d2) d2=d; } const e=Math.sqrt(d2)-Math.sqrt(d1), k=Math.min(1,e/7), [p,X,Y]=q, o=(y*S+x)*4, g=(96+70*p[2])*(.30+.70*k); ia.data[o]=g*1.04; ia.data[o+1]=g*.98; ia.data[o+2]=g*.90; ia.data[o+3]=255; const f=.5+(1-k)*.35; im.data[o]=128+127*Math.max(-1,Math.min(1,p[3]*.42-X/C*f)); im.data[o+1]=128+127*Math.max(-1,Math.min(1,p[4]*.42+Y/C*f)); im.data[o+2]=215; im.data[o+3]=255; } a.getContext('2d').putImageData(ia,0,0); n.getContext('2d').putImageData(im,0,0); return [a,n]; }
// atlas : memes zones que ATLAS dans src/modeles/metro.mjs
function atlas() { const a=toile(S), x=a.getContext('2d'), n=toile(S), nx=n.getContext('2d'), SANS='"Helvetica Neue",Helvetica,Arial,sans-serif', SERIF='Georgia,"Times New Roman",serif'; nx.fillStyle='rgb(128,128,92)'; nx.fillRect(0,0,S,S); x.fillStyle='#b9b4a6'; x.fillRect(0,0,S,S);
  const zone=([u0,v0,u1,v1],W,H,f)=>{ x.save(); x.beginPath(); x.rect(u0*S,(1-v1)*S,(u1-u0)*S,(v1-v0)*S); x.clip(); x.translate(u0*S,(1-v1)*S); x.scale((u1-u0)*S/W,(v1-v0)*S/H); f(W,H); x.restore(); }; const t=(s,X,Y,f,c,al='center',l)=>{ x.font=f; x.fillStyle=c; x.textAlign=al; x.textBaseline='middle'; l?x.fillText(s,X,Y,l):x.fillText(s,X,Y); }, R=alea(5), use=(W,H,nb,c)=>{ x.fillStyle=c; for (let i=0;i<nb;i++) x.fillRect(R()*W,R()*H,R()*3+.4,R()*2+.3); };
  zone([0,.875,1,1],580,100,(W,H)=>{ x.fillStyle='#173a86'; x.fillRect(0,0,W,H); x.strokeStyle='#eef0ea'; x.lineWidth=3; x.strokeRect(6,6,W-12,H-12); t('HORS SAISON',W/2,H/2+3,'bold 62px '+SANS,'#f1f2ec','center',W-60); use(W,H,120,'rgba(90,70,50,.35)'); });
  for (const [z,d] of [[[0,.8125,.5,.875],-1],[[.5,.8125,1,.875],1]]) zone(z,512,64,(W,H)=>{ x.fillStyle='#1a4796'; x.fillRect(0,0,W,H); t('SORTIE',W/2,H/2+2,'bold 40px '+SANS,'#f4f5f0'); x.fillStyle='#f4f5f0'; for (const X of [70,442]) { x.save(); x.translate(X,H/2); x.scale(d,1); x.beginPath(); x.moveTo(26,0); x.lineTo(2,-20); x.lineTo(2,-7); x.lineTo(-26,-7); x.lineTo(-26,7); x.lineTo(2,7); x.lineTo(2,20); x.fill(); x.restore(); } });
  const af=(i,f)=>zone([i*.25,.4375,(i+1)*.25,.8125],256,384,(W,H)=>{ f(W,H); x.fillStyle='rgba(60,45,30,.10)'; x.fillRect(0,0,W,H); x.strokeStyle='rgba(255,255,255,.20)'; for (let k=0;k<5;k++) { x.lineWidth=.7; x.beginPath(); const X=R()*W; x.moveTo(X,0); x.bezierCurveTo(X+R()*30-15,H*.3,X+R()*30-15,H*.6,X+R()*40-20,H); x.stroke(); } });
  af(0,(W,H)=>{ const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#e8b765'); g.addColorStop(.55,'#c8643a'); g.addColorStop(1,'#4a2030'); x.fillStyle=g; x.fillRect(0,0,W,H); x.fillStyle='#f6dc9a'; x.beginPath(); x.arc(W/2,150,52,0,7); x.fill(); x.fillStyle='#2c1722'; x.fillRect(58,150,140,150); for (let i=0;i<5;i++) for (let j=0;j<5;j++) { x.fillStyle=(i*3+j*5)%7===1?'#ffd98a':'#4b2a38'; x.fillRect(70+i*24,164+j*26,14,16); } t('GRAND HÔTEL',W/2,40,'bold 30px '+SERIF,'#3a1a1c'); t('chambres à la nuit',W/2,330,'italic 21px '+SERIF,'#f6dfae'); t('la nuit dure',W/2,356,'italic 21px '+SERIF,'#f6dfae'); });
  af(1,(W,H)=>{ x.fillStyle='#bfe3df'; x.fillRect(0,0,W,H); for (let i=0;i<13;i++) { x.fillStyle=`rgb(${30+i*7},${130+i*5},${140+i*5})`; x.beginPath(); x.moveTo(0,190+i*15); for (let X=0;X<=W;X+=8) x.lineTo(X,190+i*15+Math.sin(X*.05+i)*7); x.lineTo(W,H); x.lineTo(0,H); x.fill(); } x.strokeStyle='#c8362c'; x.lineWidth=17; x.beginPath(); x.ellipse(W/2,215,48,18,0,0,7); x.stroke(); t('PISCINE',W/2,52,'bold 46px '+SANS,'#0f5560'); t('eau à 29°',W/2,98,'26px '+SANS,'#0f5560'); t('Entrée libre.',W/2,342,'bold 22px '+SANS,'#eefaf6'); t('Sortie non garantie.',W/2,366,'17px '+SANS,'#eefaf6'); });
  af(2,(W,H)=>{ x.fillStyle='#16161c'; x.fillRect(0,0,W,H); x.fillStyle='#e9e6da'; x.fillRect(48,86,160,128); x.fillStyle='#1c2b26'; x.fillRect(60,98,136,96); for (let i=0;i<7;i++) { x.fillStyle=i%2?'#54d98a':'#7fe0b0'; x.fillRect(70,108+i*11,40+((i*37)%70),5); } x.fillStyle='#cfcab8'; x.fillRect(40,218,176,26); t('3615',W/2,46,'bold 52px '+SANS,'#f2c230'); t('PERSONNE',W/2,284,'bold 40px '+SANS,'#f2c230'); t('On vous répond toujours.',W/2,322,'17px '+SANS,'#e8e4d6'); t('1,29 F la minute',W/2,364,'12px '+SANS,'#8d8a80'); });
  af(3,(W,H)=>{ x.fillStyle='#efe7d2'; x.fillRect(0,0,W,H); x.fillStyle='#b23a6b'; x.beginPath(); x.moveTo(0,0); x.lineTo(W,0); x.lineTo(W,120); x.lineTo(0,190); x.fill(); t('LES GALERIES',W/2,50,'bold 30px '+SANS,'#fbeef2'); t('fermeture à 19 h',W/2,88,'20px '+SANS,'#fbeef2'); x.fillStyle='#d9c9a8'; x.beginPath(); x.ellipse(W/2,212,27,36,0,0,7); x.fill(); x.fillRect(W/2-10,240,20,24); x.beginPath(); x.ellipse(W/2,300,62,46,0,Math.PI,0); x.fill(); t('TOUT DOIT',W/2,322,'bold 30px '+SANS,'#b23a6b'); t('DISPARAÎTRE',W/2,354,'bold 30px '+SANS,'#b23a6b'); });
  const can=(z,c1,c2,nom,sous)=>zone(z,235,100,(W,H)=>{ x.fillStyle=c1; x.fillRect(0,0,W,H); for (const X of [W*.25,W*.75]) { x.fillStyle=c2; x.beginPath(); x.ellipse(X,50,46,31,-.25,0,7); x.fill(); x.save(); x.translate(X,48); x.rotate(-.14); t(nom,0,0,'italic bold 25px '+SERIF,c1,'center',84); x.restore(); t(sous,X,88,'bold 8px '+SANS,c2); } x.fillStyle=c2; x.fillRect(0,2,W,2.5); x.fillRect(0,95.5,W,2); x.fillStyle='#eee'; x.fillRect(W/2-7,30,14,30); x.fillStyle='#111'; for (let i=0;i<11;i++) x.fillRect(W/2-6+i*1.15,32,i%3?.5:.9,24); t('33 cl',W/2,70,'6px '+SANS,'#eee'); }); can([0,.25,.5,.4375],'#b3221d','#f4efe0','Cola-Vide','SANS PERSONNE AJOUTÉ'); can([.5,.25,1,.4375],'#e08a1e','#fdf3cf','Soleil','ORANGE PÉTILLANTE');
  zone([0,.0625,.5,.25],180,100,(W,H)=>{ x.fillStyle='#f3efe4'; x.fillRect(0,0,W,H); for (let i=0;i<18;i++) { x.fillStyle='#c22f28'; x.fillRect(i*10,0,4.6,H); } x.fillStyle='#f3efe4'; x.fillRect(0,34,W,34); for (const X of [45,135]) { t('LE COMPTOIR',X,47,'bold 11px '+SANS,'#c22f28'); t('boisson fraîche',X,59,'italic 8px '+SERIF,'#7a2a24'); } });
  zone([.5,.1875,.625,.25],66,30,(W,H)=>{ x.fillStyle='#5fb7a4'; x.fillRect(0,0,W,H); x.fillStyle='#4b3a30'; x.fillRect(0,18.5,W,5); t('MÉTRO',4,6,'bold 7px '+SANS,'#17443c','left'); t('231294',W-4,6,'5px monospace','#17443c','right'); t('SECTION HORS SAISON',4,13,'3.6px '+SANS,'#17443c','left'); });
  zone([.625,.0625,1,.25],520,370,(W,H)=>{ x.fillStyle='#ddd8c8'; x.fillRect(0,0,W,H); t('LE QUOTIDIEN',W*.75,30,'bold 32px '+SERIF,'#22201c'); t('vendredi 23 décembre 1994',W*.75,54,'11px '+SERIF,'#22201c'); t('Toujours aucune nouvelle',W*.75,84,'bold 19px '+SERIF,'#22201c'); x.fillStyle='#8d887c'; x.fillRect(W/2+20,104,130,90); for (let k=0;k<2;k++) for (let c=0;c<3;c++) for (let l=0;l<46;l++) { const X=14+k*W/2+c*80, Y=(k?204:20)+l*7.2; if (Y>H-14) break; x.fillStyle='rgba(40,38,34,.62)'; x.fillRect(X,Y,l%9===8?34:70,2.6); } x.fillStyle='rgba(60,50,40,.25)'; x.fillRect(W/2-1,0,2,H); });
  zone([0,0,.5,.0625],480,90,(W,H)=>{ x.fillStyle='#a5281f'; x.fillRect(0,0,W,H); x.strokeStyle='#f3efe6'; x.lineWidth=4; x.strokeRect(6,6,W-12,H-12); t('ACCÈS INTERDIT AU PUBLIC',W/2,H/2+2,'bold 31px '+SANS,'#f3efe6','center',W-40); }); return [a,n]; }
const texturesMetro=()=>[carreaux(),atlas(),ballast()];

return { ouvrirMetro, texturesMetro };
})();
const M_porteur = (() => {
// Celui qui tient la camera, vu dans le miroir : veste, mains, visage et camescope de 1994, sculptes au chargement comme les mannequins.
// Repere de travail : y vers le haut, face vers +z ; retourne vers -z a la sortie. L'objectif est a EYE = 1,62 m du sol.
const { smin, cap, ell, blend, hand, visage, polygonise } = M_mannequins;
const { Mesh } = M_teles;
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
function porteur(mode='filme') {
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

return { porteur };
})();
const M_doree = (() => {
// Neuvieme cassette, doree : un bonus, hors du compte des huit. Debout au bord du quai de la station, elle fait la taille
// d'une cassette ; quand on arrive a ses pieds, on ne mesure plus que cinq centimetres. Une fois prise, elle brille au menu.
const { Mesh } = M_teles;
const { cos, sin, PI } = Math;
const DOREE = { p:[6.60,0,-15.6], yaw:-.86, mot:'Neuf. Celle-là, je l’ai filmée pour moi. On me voit sourire, une seconde.' };
const OR={ c:[206,152,56],l:12,kind:4 }, OR2={ c:[168,116,38],l:12,kind:4 }, NOIR={ c:[26,22,18],l:21,kind:4 };
// pave a aretes chanfreinees de r
function pave(m,[x0,x1,y0,y1,z0,z1],r,o) { const lo=[x0,y0,z0], hi=[x1,y1,z1], pt=(s,ax)=>[0,1,2].map(i=>{ const v=s[i]>0?hi[i]:lo[i]; return i===ax?v:v-s[i]*r; }), N=n=>{ const l=Math.hypot(...n); return n.map(v=>v/l); };
  for (let ax=0;ax<3;ax++) for (const s of [-1,1]) { const u=(ax+1)%3, w=(ax+2)%3, c=(a,b)=>{ const k=[0,0,0]; k[ax]=s; k[u]=a; k[w]=b; return pt(k,ax); }, n=[0,0,0]; n[ax]=s; m.quad(c(-1,-1),c(1,-1),c(1,1),c(-1,1),{ ...o,n });
    for (const t of [-1,1]) { const k=(a,b)=>{ const q=[0,0,0]; q[ax]=s; q[u]=t; q[w]=a; return pt(q,b); }, n2=[0,0,0]; n2[ax]=s; n2[u]=t; m.quad(k(-1,ax),k(1,ax),k(1,u),k(-1,u),{ ...o,n:N(n2) }); } }
  for (const a of [-1,1]) for (const b of [-1,1]) for (const c of [-1,1]) { const s=[a,b,c]; m.quad(pt(s,0),pt(s,1),pt(s,2),pt(s,2),{ ...o,n:N(s) }); } }
function doree() {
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

return { DOREE, doree };
})();
const M_particules = (() => {
// Petites particules : etincelles et gouttes. Calculees ici, dessinees en traits etires le long de leur vitesse.
class Particules {
  constructor(eng) { const gl=(this.eng=eng).gl; this.p=eng.prog(VS,FS); this.vao=gl.createVertexArray(); gl.bindVertexArray(this.vao); this.vb=gl.createBuffer(); this.max=2600; this.d=new Float32Array(this.max*12); gl.bindBuffer(gl.ARRAY_BUFFER,this.vb); gl.bufferData(gl.ARRAY_BUFFER,this.d.byteLength,gl.DYNAMIC_DRAW); [[4,0],[4,16],[4,32]].forEach(([n,o],i)=>{ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,n,gl.FLOAT,false,48,o); gl.vertexAttribDivisor(i,1); }); gl.bindVertexArray(null); }
  // o : p position, v vitesse, d duree, s rayon, c couleur [r,v,b,opacite], g pesanteur, l etirement en secondes, sol [hauteur, rebond] (rebond 0 : la goutte disparait)
  add(inst,o) { const L=inst.parts||(inst.parts=[]); if (L.length<this.max) L.push({ g:9.8, l:.02, t:0, ...o }); }
  update(insts,dt) { for (const x of insts) { const L=x.parts; if (!L?.length) continue; let k=0; for (const q of L) { q.t+=dt; if (q.t>q.d) continue; q.v[1]-=q.g*dt; for (let i=0;i<3;i++) q.p[i]+=q.v[i]*dt; if (q.sol && q.p[1]<q.sol[0] && q.v[1]<0) { if (!q.sol[1]) continue; q.p[1]=q.sol[0]; q.v[1]*=-q.sol[1]; q.v[0]*=.6; q.v[2]*=.6; } L[k++]=q; } L.length=k; } }
  draw(cam,inst,M,clip,lvl,rect) { const L=inst.parts, gl=this.eng.gl, u=this.p.u, D=this.d; let n=0; for (const q of L) { const f=1-q.t/q.d, a=q.c[3]*Math.min(1,f*3); D.set([...q.p,q.s,...q.v,q.l,q.c[0]*f,q.c[1]*(q.froid?f*f:f),q.c[2]*(q.froid?f*f*f:f),a],n++*12); }
    gl.scissor(rect[0],rect[1],Math.max(0,rect[2]-rect[0]),Math.max(0,rect[3]-rect[1])); gl.stencilFunc(gl.EQUAL,lvl,255); gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.useProgram(this.p.p); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.vb); gl.bufferSubData(gl.ARRAY_BUFFER,0,D,0,n*12);
    gl.uniformMatrix4fv(u.uVP,false,cam.vp); gl.uniformMatrix4fv(u.uM,false,new Float32Array([M.c,0,-M.s,0, 0,1,0,0, M.s,0,M.c,0, M.x,M.y,M.z,1])); gl.uniform3fv(u.uEye,cam.eye); gl.uniform4fv(u.uClip,clip||[0,0,0,1]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND); }
}
const VS=`#version 300 es
precision highp float; layout(location=0) in vec4 aP; layout(location=1) in vec4 aV; layout(location=2) in vec4 aC; uniform mat4 uVP, uM; uniform vec3 uEye; uniform vec4 uClip; out vec2 vQ; out vec4 vC; out float vK;
void main(){ vec2 q = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.; vec3 w = (uM*vec4(aP.xyz,1.)).xyz, v = mat3(uM)*aV.xyz*aV.w; vec3 e = uEye-w; float d = length(e); vec3 a = v; float l = length(a); vec3 dir = l>1e-4 ? a/l : vec3(0.,1.,0.); vec3 s = normalize(cross(dir,e)+vec3(1e-6)); vec3 up = normalize(cross(e,s)); float r = max(aP.w, d*.0011);
  vec3 p = w + s*q.x*r + up*q.y*(r+l*.5); vQ = q; vC = aC*min(1.,aP.w/r+.35); vK = dot(vec4(p,1.),uClip); gl_Position = uVP*vec4(p,1.); }`;
const FS=`#version 300 es
precision highp float; in vec2 vQ; in vec4 vC; in float vK; out vec4 o; void main(){ if (vK<0.) discard; float r = dot(vQ,vQ); if (r>1.) discard; float k = (1.-r); k *= k; o = vec4(vC.rgb*k, vC.a*k); }`;

return { Particules };
})();
const M_ombre = (() => {
// Silhouette d'ombre : un petit volume de fumee noire en forme de corps, parcouru par le shader, avec deux yeux blancs.
// Dessinee par engine.js dans tout lieu qui porte la variante « fig » ; world.js decide quand elle apparait et se dissipe.
class Ombre {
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

return { Ombre };
})();
const M_engine = (() => {
// Moteur WebGL2 : lieux relies par des portails (non euclidien), lumiere precalculee, chaine video.
const S = M_shaders;
const { loadPacks } = M_donnees;
const { buildModels } = M_mannequins;
const { Ombre } = M_ombre;
const { doree, DOREE } = M_doree;
const { porteur } = M_porteur; // sert au miroir et au cameraman
const { ouvrir, remplacer } = M_modeles;
const { ouvrirMetro, texturesMetro } = M_metro;
const { Teles, extras } = M_teles;
const { detacher, chambres, interrupteur, boutonFontaine, ecran, ouvrirBox, dehors, ORDIS, FONTAINE, MIROIR, CHAMBRES } = M_objets;
const { Particules } = M_particules;
const QUALITY = {
  m5:  { name:'Apple M5',      h:1080, msaa:4, tex:1024, depth:9, aniso:8, rs:.6, rd:5 },
  rtx: { name:'RTX 4 Go', h:720,  msaa:2, tex:512,  depth:6, aniso:4, rs:.5, rd:3 },
};
// transformations : rotation lacet + translation {c,s,x,y,z}
const ID = { c:1, s:0, x:0, y:0, z:0 };
const app = (m,p) => [p[0]*m.c+p[2]*m.s+m.x, p[1]+m.y, -p[0]*m.s+p[2]*m.c+m.z];
const rot = (m,p) => [p[0]*m.c+p[2]*m.s, p[1], -p[0]*m.s+p[2]*m.c];
const mul = (a,b) => { const t = app(a,[b.x,b.y,b.z]); return { c:a.c*b.c-a.s*b.s, s:a.s*b.c+a.c*b.s, x:t[0], y:t[1], z:t[2] }; };
const inv = m => { const r = { c:m.c, s:-m.s, x:0, y:0, z:0 }, t = rot(r,[m.x,m.y,m.z]); return { c:r.c, s:r.s, x:-t[0], y:-t[1], z:-t[2] }; };
// matrice qui amene les coordonnees du lieu B (portail q) dans celles du lieu A (portail p)
const through = (p,q) => { const a = p.yaw-q.yaw+Math.PI, r = { c:Math.cos(a), s:Math.sin(a), x:0, y:0, z:0 }, t = rot(r,q.p); return { ...r, x:p.p[0]-t[0], y:p.p[1]-t[1], z:p.p[2]-t[2] }; };
const m4 = m => new Float32Array([m.c,0,-m.s,0, 0,1,0,0, m.s,0,m.c,0, m.x,m.y,m.z,1]);
const mm4 = (a,b) => { const o = new Float32Array(16); for (let i=0;i<4;i++) for (let j=0;j<4;j++) { let s=0; for (let k=0;k<4;k++) s += a[k*4+j]*b[i*4+k]; o[i*4+j]=s; } return o; };
const UN = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
const persp = (fy,a,n,f) => { const t = 1/Math.tan(fy/2); return new Float32Array([t/a,0,0,0, 0,t,0,0, 0,0,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0]); };
function viewMat(e,yaw,pitch,roll){ // yaw=0 regarde vers -z
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
  const f=[-sy*cp,sp,-cy*cp], r0=[cy,0,-sy], u0=[sy*sp,cp,cy*sp]; const r=r0.map((v,i)=>v*cr+u0[i]*sr), u=u0.map((v,i)=>v*cr-r0[i]*sr); const d=(a)=>-(a[0]*e[0]+a[1]*e[1]+a[2]*e[2]);
  return new Float32Array([r[0],u[0],-f[0],0, r[1],u[1],-f[1],0, r[2],u[2],-f[2],0, d(r),d(u),-d(f),1]);
}
// attributs des sommets : [taille, type, normalise, decalage] ; FLOAT 5126, HALF_FLOAT 5131, BYTE 5120, UNSIGNED_BYTE 5121, UNSIGNED_SHORT 5123
const mat = m => m4(m);
const VA = [[3,5126,0,0],[3,5120,1,12],[3,5120,1,16],[2,5126,0,20],[2,5123,1,28],[4,5121,1,32],[4,5131,0,36],[2,5121,0,44]];
class Engine {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias:false, alpha:false, powerPreference:'high-performance', preserveDrawingBuffer:false });
    if (!gl) throw Error('WebGL 2 indisponible'); this.canvas = canvas;
    if (!gl.getExtension('EXT_color_buffer_float')) throw Error('EXT_color_buffer_float indisponible'); gl.getExtension('OES_texture_float_linear');
    this.an = gl.getExtension('EXT_texture_filter_anisotropic'); const d = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '';
    this.p = { scene:this.prog(S.sceneVS,S.sceneFS), mask:this.prog(S.maskVS,S.maskFS), water:this.prog(S.waterVS,S.waterFS), fall:this.prog(S.fallVS,S.fallFS), spray:this.prog(S.sprayVS,S.sprayFS), drop:this.prog(S.dropVS,S.dropFS), down:this.prog(S.fsVS,S.downFS), up:this.prog(S.fsVS,S.upFS), lum:this.prog(S.fsVS,S.lumFS), adapt:this.prog(S.fsVS,S.adaptFS), cam:this.prog(S.fsVS,S.camFS), tape:this.prog(S.fsVS,S.tapeFS), crt:this.prog(S.fsVS,S.crtFS) };
    this.vao0 = gl.createVertexArray(); this.cells = {}; this.first = true; this.stats = { cells:0 };
    this.osd = document.createElement('canvas'); this.osd.width = 800; this.osd.height = 600; this.osdTex = this.tex2d(800,600,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);
    this.wet=this.target(800,600,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT,gl.LINEAR); this.dv=gl.createVertexArray(); gl.bindVertexArray(this.dv); this.db=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.db); gl.bufferData(gl.ARRAY_BUFFER,480*20,gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,20,0); gl.vertexAttribDivisor(0,1); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,1,gl.FLOAT,false,20,16); gl.vertexAttribDivisor(1,1); gl.bindVertexArray(null);
  }
  prog(v,f){ const gl=this.gl,p=gl.createProgram(); for (const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]) { const h=gl.createShader(t); gl.shaderSource(h,s); gl.compileShader(h); if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p,h); } gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u={}; const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const k=gl.getActiveUniform(p,i).name.replace('[0]',''); u[k]=gl.getUniformLocation(p,k); } return { p, u }; }
  tex2d(w,h,i,f,t,filter,data=null){ const gl=this.gl,x=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,x); gl.texImage2D(gl.TEXTURE_2D,0,i,w,h,0,f,t,data); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?filter:gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return x; }
  target(w,h,i,f,t,filter){ const gl=this.gl,tex=this.tex2d(w,h,i,f,t,filter),fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); return { tex, fb, w, h }; }
  // ---------- chargement
  async load(base, onProgress, q) {
    // les donnees arrivent par balises <script> (voir donnees.js) : fetch() est interdit quand on ouvre index.html depuis le disque
    const gl = this.gl; const blobs = this.blobs = await loadPacks(base, p => onProgress(p*.98));
    const world = this.world = JSON.parse(await blobs['world.json'].text()); const names = Object.keys(world.cells); delete blobs['world.json'];
    const geo = await new Response(blobs['geo.gz'].stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); delete blobs['geo.gz']; const modeles = ouvrir(await new Response(blobs['modeles.gz'].stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); delete blobs['modeles.gz']; const bmp = (b,o={}) => createImageBitmap(b, { imageOrientation:'flipY', colorSpaceConversion:'none', premultiplyAlpha:'none', ...o });
    for (const n of names) { const c = world.cells[n]; const D=new DataView(geo,c.v[0],c.v[1]*48), idx=new Uint32Array(geo.slice(c.i[0],c.i[0]+c.i[1]*4));
      const tx = [], ims = []; for (const k of 'ld') { const im = await bmp(blobs[`lm/${n}_${k}.webp`], { imageOrientation:'none' }); ims.push(im); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,gl.RGB,gl.UNSIGNED_BYTE,im); for (const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,a,b); tx.push(t); }
      const sup=remplacer(modeles,n,D,idx,ims[0],c.range); ims.forEach(im=>im.close()); c.sup=sup&&Object.fromEntries(Object.entries(sup).map(([k,m])=>[k,{ vao:this.mesh(m.vb,m.ib), n:m.ib.length }]));
      detacher(n,c,(v,k)=>D.getFloat32(v*48+k*4,true),idx); const copie=()=>geo.slice(c.v[0],c.v[0]+c.v[1]*48); const vao=this.mesh(n==='oCub'?ouvrirBox(copie(),idx):new Uint8Array(geo,c.v[0],c.v[1]*48),idx);
      if (n==='mShop') this.brut=sup.main; if (n==='hRoomA') this.variantes=chambres(c,copie(),idx,sup?.main);
      this.cells[n] = Object.assign(c, { name:n, vao, lm:tx[0], ld:tx[1] }); c.pi = Object.fromEntries(c.portals.map(p=>[p.name,p])); }
    { // boutique aux teles : un lieu de plus, au meme format, dont la lumiere est recalculee quand une tele change d'etat
      const T=this.tele=new Teles(), co=T.comptoir(this.brut), c=this.cells.mTele=T.cell(this.cells.mShop); c.sup={ main:{ vao:this.mesh(co,this.brut.ib), n:this.brut.ib.length } }; this.coVB=this.lastVB; this.brut=null; c.pi=Object.fromEntries(c.portals.map(p=>[p.name,p])); c.vao=this.mesh(T.light(),T.m.ib); this.teleVB=this.lastVB; }
    { // chambres variantes : memes textures et meme lumiere que la chambre standard, geometrie remaniee
      const o=m=>({ vao:this.mesh(m.vb,m.ib), n:m.ib.length }), A=this.cells.hRoomA; for (const v of this.variantes) { const c=this.cells[v.nom]={ ...v.c, sup:null, lm:A.lm, ld:A.ld, vao:this.mesh(v.vb,v.ib), objs:v.plus.map(o) }; c.pi=A.pi; } this.variantes=null;
      const it=o(interrupteur()); for (const n of [...CHAMBRES,'hRoomB']) { const c=this.cells[n]; c.lampe=true; (c.objs||=[]).push(it); if (n!=='hRoomB') c.miroir=true; }
      this.boutons=[0,1].map(k=>o(boutonFontaine(k))); for (const n in ORDIS) this.cells[n].ecrans=ORDIS[n].map(e=>o(ecran(e))); const d=dehors(), c=this.cells.eOut; (c.objs||=[]).push(o(d)); c.cols.push(...d.cols); c.ombres=d.ombres; }
    { // lieu cache : couloir de service et station de metro, atteints depuis le bassin infini
      const T=ouvrirMetro(await new Response(blobs['metro.gz'].stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), P=this.cells.pColon; delete blobs['metro.gz']; for (const n of ['uCouloir','uStation']) { const t=T[n], c=this.cells[n]={ ...t.c, name:n, grp:t.g, lm:P.lm, ld:P.ld, vao:this.mesh(t.vb,t.ib) }; c.pi=Object.fromEntries(c.portals.map(p=>[p.name,p])); }
      const b=T.bassin, vao=this.mesh(b.vb,b.ib); this.porteMetro=Object.fromEntries(['cadre','porte'].map(k=>[k,{ vao,o:b.g[k][0],n:b.g[k][1] }])); this.texSup=texturesMetro(); }
    [this.bar,this.frame5]=extras().map(m=>({ vao:this.mesh(m.vb,m.ib), n:m.ib.length }));
    this.or=doree().map(m=>({ vao:this.mesh(m.vb,m.ib), n:m.ib.length }));
    { const m=porteur(); this.moi={ vao:this.mesh(m.vb,m.ib), n:m.ib.length }; }
    this.models = buildModels(); for (const m of this.models) { m.vao=this.mesh(m.vb,m.ib); m.n=m.ib.length; m.vb=m.ib=null; }
    { const q=new DataView(new ArrayBuffer(4*48)); [[-1,-1],[-1,1],[1,1],[1,-1]].forEach(([x,z],k)=>{ q.setFloat32(k*48,x,true); q.setFloat32(k*48+8,z,true); q.setInt8(k*48+13,127); q.setInt8(k*48+16,127); q.setFloat32(k*48+20,x,true); q.setFloat32(k*48+24,z,true); }); this.blob=this.mesh(q.buffer,new Uint32Array([0,1,2,0,2,3])); }
    gl.bindVertexArray(null);
    { const rows=[]; for (const n of names) for (const p of world.cells[n].portals) if (p.prof) { p.row=rows.length; rows.push(p.prof); } const D=new Float32Array(rows.length*64*4); rows.forEach((q,y)=>{ for(let i=0;i<64;i++) for(let k=0;k<3;k++) D[(y*64+i)*4+k]=q[i*3+k]; }); this.profN=rows.length; this.prof=this.tex2d(64,rows.length,gl.RGBA16F,gl.RGBA,gl.FLOAT,gl.LINEAR,D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT); }
    // bruit de salissure
    const N=256, d=new Uint8Array(N*N*4); const oct=(seed)=>{ const g=new Float32Array(N*N); let a=1,sum=0; for(let f=4;f<=64;f*=2){ const r=new Float32Array(f*f); let s=seed*7919+f; for(let i=0;i<r.length;i++){ s=(s*16807)%2147483647; r[i]=s/2147483647; } for(let y=0;y<N;y++)for(let x=0;x<N;x++){ const u=x/N*f,v=y/N*f,i=u|0,j=v|0; let fu=u-i,fv=v-j; fu=fu*fu*(3-2*fu); fv=fv*fv*(3-2*fv); const k=(a,b)=>r[(b%f)*f+(a%f)]; g[y*N+x]+=a*((k(i,j)*(1-fu)+k(i+1,j)*fu)*(1-fv)+(k(i,j+1)*(1-fu)+k(i+1,j+1)*fu)*fv); } sum+=a; a*=.55; } return g.map(v=>v/sum); };
    const g1=oct(3), g2=oct(11); for(let i=0;i<N*N;i++){ d[i*4]=Math.max(0,Math.min(255,(g1[i]-.5)*430+127)); d[i*4+1]=Math.max(0,Math.min(255,(g2[i]-.5)*430+127)); } this.noise=this.tex2d(N,N,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR,d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    await this.setQuality(q); this.makeProbes(); this.ombre = new Ombre(this); this.parts = new Particules(this); this.term=this.tex2d(640,480,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR); onProgress(1);
  }
  // maillage fabrique dans le code, au meme format que les lieux
  mesh(vb,ib) { const gl=this.gl, a=gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER,this.lastVB=gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,vb,gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ib,gl.STATIC_DRAW); VA.forEach(([k,t,nm,o],i)=>{ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,k,t,!!nm,48,o); }); return a; }
  teleUpdate() { const gl=this.gl; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER,this.teleVB); gl.bufferData(gl.ARRAY_BUFFER,this.tele.light(),gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER,this.coVB); gl.bufferData(gl.ARRAY_BUFFER,this.tele.lumiereComptoir(),gl.STATIC_DRAW); }
  setRideau(k) { this.cells.mWing.pi.rideau.h=this.cells.mTele.pi.front.h=.12+2.43*k; }
  // petite piece ajoutee a un lieu, levee de y
  drawExtra(inst,u,o,y) { const gl=this.gl; gl.bindVertexArray(o.vao); gl.uniform1f(u.uObjOn,2); gl.uniformMatrix4fv(u.uObj,false,[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,y,0,1]); gl.drawElements(gl.TRIANGLES,o.n,gl.UNSIGNED_INT,0); gl.uniform1f(u.uObjOn,0); gl.bindVertexArray(this.cells[inst.type].vao); }
  objet(inst,u,o,m,mode=2) { const gl=this.gl; if (o.vao) gl.bindVertexArray(o.vao); gl.uniform1f(u.uObjOn,mode); gl.uniformMatrix4fv(u.uObj,false,m||UN); gl.drawElements(gl.TRIANGLES,o.n,gl.UNSIGNED_INT,(o.o||0)*4); gl.uniform1f(u.uObjOn,0); if (o.vao) gl.bindVertexArray(this.cells[inst.type].vao); }
  // ecran des ordinateurs : l'image du terminal, partagee par tous les postes
  setTerm(cv) { const gl=this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.term); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,cv); }
  ombresPosees(inst,u,L) { const gl=this.gl; gl.uniform1f(u.uObjOn,1); for (const [x,z,a,b,c,s,k,y=.004] of L) { gl.bindVertexArray(this.blob); gl.uniformMatrix4fv(u.uObj,false,[a*c,0,a*s,0, 0,1,0,0, -b*s,0,b*c,0, x,y,z,1]); gl.uniform1f(u.uSpec,k); gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_INT,0); } gl.uniform1f(u.uObjOn,0); gl.bindVertexArray(this.cells[inst.type].vao); }
  drawProps(inst,u,shadow) { const gl=this.gl; gl.uniform1f(u.uObjOn,1); for (const m of inst.props) { gl.uniform3fv(u.uObjE,m.E);
      if (!shadow) { gl.bindVertexArray(this.models[m.pose].vao); gl.uniformMatrix4fv(u.uObj,false,m.M); gl.drawElements(gl.TRIANGLES,this.models[m.pose].n,gl.UNSIGNED_INT,0); }
      else for (const [x,z,a,b,c,s,k] of this.props.shadows(m)) { gl.bindVertexArray(this.blob); gl.uniformMatrix4fv(u.uObj,false,[a*c,0,a*s,0, 0,1,0,0, -b*s,0,b*c,0, x,.004,z,1]); gl.uniform1f(u.uSpec,k); gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_INT,0); } } gl.uniform1f(u.uObjOn,0); gl.bindVertexArray(this.cells[inst.type].vao); }
  async setQuality(k) {
    const gl=this.gl, q=this.q=QUALITY[k]; this.qk=k; if (this.alb) { gl.deleteTexture(this.alb); gl.deleteTexture(this.nrm); } const lv=Math.log2(q.tex)+1; const layers=this.world.layers;
    const mk=(f)=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,lv,f,q.tex,q.tex,this.world.tex+this.texSup.length); return t; }; const alb=mk(gl.SRGB8_ALPHA8), nrm=mk(gl.RGBA8);
    for (const l of layers) for (const [t,s] of [[alb,'a'],[nrm,'n']]) { const im=await createImageBitmap(this.blobs[`tex/${String(l).padStart(2,'0')}_${s}.jpg`],{ imageOrientation:'flipY', colorSpaceConversion:'none', resizeWidth:q.tex, resizeHeight:q.tex, resizeQuality:'high' }); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,l,q.tex,q.tex,1,gl.RGBA,gl.UNSIGNED_BYTE,im); im.close(); }
    for (let l=0;l<this.texSup.length;l++) for (const [t,k] of [[alb,0],[nrm,1]]) { const im=await createImageBitmap(this.texSup[l][k],{ imageOrientation:'flipY', colorSpaceConversion:'none', premultiplyAlpha:'none', resizeWidth:q.tex, resizeHeight:q.tex, resizeQuality:'high' }); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,this.world.tex+l,q.tex,q.tex,1,gl.RGBA,gl.UNSIGNED_BYTE,im); im.close(); }
    for (const t of [alb,nrm]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR); if(this.an) gl.texParameterf(gl.TEXTURE_2D_ARRAY,this.an.TEXTURE_MAX_ANISOTROPY_EXT,q.aniso); }
    this.alb=alb; this.nrm=nrm; this.rw=0;
  }
  resize(w,h) { // taille de rendu interne
    const gl=this.gl; if (this.rw===w && this.rh===h && this.rq===this.qk) return; this.rw=w; this.rh=h; this.rq=this.qk; const HF=[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT];
    for (const t of this.rt||[]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } if (this.ms) { gl.deleteFramebuffer(this.ms.fb); this.ms.r.forEach(r=>gl.deleteRenderbuffer(r)); }
    if (this.rf) { gl.deleteFramebuffer(this.rf.fb); gl.deleteTexture(this.rf.tex); gl.deleteRenderbuffer(this.rf.d); } const RT=(w,h,mip)=>{ const t=this.target(w,h,...HF,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR); if(mip) gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); const d=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,d); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH24_STENCIL8,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,d); return { ...t, d }; }; this.rf=RT(Math.round(w*this.q.rs),Math.round(h*this.q.rs),true); if (this.mi) { gl.deleteFramebuffer(this.mi.fb); gl.deleteTexture(this.mi.tex); gl.deleteRenderbuffer(this.mi.d); } this.mi=RT(Math.round(w*.75),Math.round(h*.75),false); if(!this.live) this.live=RT(320,240,false);
    this.rt=[]; const T=(w,h,f,l)=>{ const t=this.target(Math.max(1,w|0),Math.max(1,h|0),...f,l||gl.LINEAR); this.rt.push(t); return t; };
    const smp=Math.min(this.q.msaa,...[gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)[0]||0]); const c=gl.createRenderbuffer(), d=gl.createRenderbuffer(), fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.bindRenderbuffer(gl.RENDERBUFFER,c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,smp,gl.RGBA16F,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c); gl.bindRenderbuffer(gl.RENDERBUFFER,d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,smp,gl.DEPTH24_STENCIL8,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,d);
    this.ms={ fb, r:[c,d], smp }; this.grab=T(w,h,HF); this.col=T(w,h,HF); this.bl=[]; this.bu=[]; for(let i=1;i<=6;i++){ this.bl.push(T(w>>i,h>>i,HF)); this.bu.push(T(w>>i,h>>i,HF)); }
    this.lum=T(128,128,[gl.RG16F,gl.RG,gl.HALF_FLOAT],gl.LINEAR_MIPMAP_NEAREST); this.ad=[0,1].map(()=>T(1,1,[gl.R16F,gl.RED,gl.HALF_FLOAT],gl.NEAREST)); this.cam=T(w,h,[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE]); this.tp=[0,1].map(()=>T(w,h,[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE])); this.first=true;
  }
  // ---------- rendu des lieux
  bind(P,cam,spec) { this.camera=cam; const gl=this.gl,u=P.u; gl.useProgram(P.p); const b=(i,t,x,n)=>{ gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(t,x); gl.uniform1i(u[n],i); }; b(0,gl.TEXTURE_2D_ARRAY,this.alb,'uAlb'); b(1,gl.TEXTURE_2D_ARRAY,this.nrm,'uNrm'); b(4,gl.TEXTURE_2D,this.noise,'uNoise'); gl.uniform1i(u.uLM,2); gl.uniform1i(u.uLD,3); gl.uniform1i(u.uProbe,5); b(6,gl.TEXTURE_2D,cam.reflPass?null:this.rf?.tex||null,'uReflT'); b(7,gl.TEXTURE_2D,this.prof,'uProf'); b(8,gl.TEXTURE_2D,cam.live||cam.mir?null:this.live?.tex||null,'uLive'); gl.uniform1f(u.uProfN,this.profN); gl.uniform1f(u.uRefl,cam.reflPass||cam.live||cam.refl==null?-1000:cam.refl); gl.uniform1f(u.uClipY,cam.reflPass?cam.refl-.004:-1000); gl.uniform2f(u.uScr,this.vw||1,this.vh||1); gl.uniform4fv(u.uRip,cam.rip||new Float32Array(16)); gl.uniformMatrix4fv(u.uVP,false,cam.vp); gl.uniform3fv(u.uEye,cam.eye); gl.uniform1f(u.uTime,cam.time||0); gl.uniform1f(u.uSpec,spec); }
  drawCell(inst,M,clip,o={}) {
    const gl=this.gl,P=this.p.scene,u=P.u,c=this.cells[inst.type]; gl.bindVertexArray(c.vao); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,c.lm); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,c.ld); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_CUBE_MAP,o.noProbe?null:c.cube);
    gl.uniform3fv(u.uLo,c.lo); gl.uniform3fv(u.uHi,c.hi); gl.uniform3fv(u.uPC,c.probe); gl.uniform3fv(u.uHaze,c.haze); gl.uniform1f(u.uHazeD,o.noProbe?0:c.hazeD); gl.uniform1f(u.uRange,c.range); gl.uniform1f(u.uGain,inst.gain??1); gl.uniform1i(u.uNum,inst.num||401); gl.uniform4fv(u.uClip,clip||[0,0,0,1]);
    const pg=new Float32Array(16).fill(-1), ph=new Float32Array(16), pr=new Float32Array(8); let k=0; if(inst.links) for (const p of c.portals) if (k<4 && p.row!==undefined && inst.links[p.name]) { const [to,tn]=inst.links[p.name], e=this.cells[to.type].pi[tn].row; if (e===undefined) continue; pg.set([p.p[0],p.p[1]+p.h/2,p.p[2],p.row],k*4); ph.set([Math.cos(p.yaw),Math.sin(p.yaw),p.w,p.h],k*4); pr.set([e,(to.gain??1)/Math.max(.02,inst.gain??1)],k*2); k++; } gl.uniform4fv(u.uPG,pg); gl.uniform4fv(u.uPH,ph); gl.uniform2fv(u.uPR,pr);
    gl.uniform1f(u.uWY,c.water?M.y+c.water.y:-1000); gl.uniform1f(u.uPool,c.env==='pool'?1:0); gl.uniform1f(u.uLiveOn,inst.live?1:this.camera.live||this.camera.mir?0:inst.direct||0); gl.uniform1f(u.uLiveK,inst.live?1:inst.directK||1); gl.uniform1f(u.uObjOn,0); gl.uniform1f(u.uMir,0); gl.uniform4f(u.uEch,...(c.ech?[c.ech.bord,c.ech.dx,c.ech.lz,c.ech.dz]:[0,1,0,1])); gl.uniform2f(u.uTapis,...(this.tapis||[0,0])); gl.uniform1f(u.uObjK,1); gl.uniform4f(u.uTrace,...(inst.trace||[0,0,0,0])); gl.uniform1f(u.uNuit,1-(inst.lum??1)); gl.uniform1f(u.uGTv,inst.plein??inst.gain??1); gl.uniform1f(u.uTv,inst.tv??1);
    if (c.ecrans) { gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D,this.term||null); } if (c.spots?.tv) gl.uniform4f(u.uTvP,...c.spots.tv,c.tvGlow??.12); else gl.uniform4f(u.uTvP,0,0,0,0);
    const setM=m=>{ gl.uniformMatrix4fv(u.uM,false,m4(m)); gl.uniformMatrix4fv(u.uMi,false,m4(inv(m))); }; setM(M); gl.uniform1i(u.uMode,o.glass?2:0); if (o.glass) { const g=c.grp.glass; gl.drawElements(gl.TRIANGLES,g[1],gl.UNSIGNED_INT,g[0]*4); return; }
    const dg=g=>{ const r=c.grp[g]; if(r) gl.drawElements(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4); }; if (inst.sansNote) { const [a,b]=c.grp.main,[s,k]=c.note; gl.drawElements(gl.TRIANGLES,s-a,gl.UNSIGNED_INT,a*4); gl.drawElements(gl.TRIANGLES,a+b-s-k,gl.UNSIGNED_INT,(s+k)*4); } else if (inst.mob && c.entier) { dg('main'); for (const m of c.mobiles) { const p=inst.mob[m.nom]; if (p && p.E) { gl.uniform3fv(u.uObjE,p.E); gl.uniform1f(u.uObjK,p.k); this.objet(inst,u,{ o:m.g[0],n:m.g[1] },p,1); gl.uniform1f(u.uObjK,1); } else if (p) this.objet(inst,u,{ o:m.g[0],n:m.g[1] },p); else if (m.nom!=='miroir' || !this.reflete(inst,M,u,m)) gl.drawElements(gl.TRIANGLES,m.g[1],gl.UNSIGNED_INT,m.g[0]*4); } } else { const r=c.entier||c.grp.main; gl.drawElements(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4); } dg('plus'); dg('glow'); if (c.sup?.main) this.objet(inst,u,c.sup.main); if (inst.type==='mAtr' && this.models) for (const [x,z,a,p] of [[-8.47,10.55,2.95,1],[11.13,10.55,3.35,0]]) { gl.uniform3fv(u.uObjE,[.105,.100,.090]); const s=Math.sin(a), k=Math.cos(a); this.objet(inst,u,this.models[p],[k,0,-s,0, 0,1,0,0, s,0,k,0, x,.325,z,1],1); }
    if (c.objs) for (const x of c.objs) this.objet(inst,u,x); if (c.ecrans) for (const x of c.ecrans) this.objet(inst,u,x); if (inst.type==='mAtr' && this.boutons) this.objet(inst,u,this.boutons[inst.jets?1:0]); if (inst.rideau!==undefined) this.drawExtra(inst,u,this.bar,c.pi.rideau.h-.005); if (inst.type==='pColon' && inst.links?.e) this.drawExtra(inst,u,this.frame5,0); if (inst.type==='pColon' && inst.links?.metro) { this.objet(inst,u,this.porteMetro.cadre); if (!(inst.doors.metro?.open>0)) this.objet(inst,u,this.porteMetro.porte); } for (const v of inst.variants||[]) if (v==='tape' && c.tapeShift) { gl.uniform1f(u.uObjOn,2); gl.uniformMatrix4fv(u.uObj,false,[1,0,0,0, 0,1,0,0, 0,0,1,0, ...c.tapeShift,1]); dg('v:tape'); gl.uniform1f(u.uObjOn,0); } else if (v==='buoy') { if (c.sup?.['v:buoy']) this.objet(inst,u,c.sup['v:buoy'],inst.bouee?.M); } else if (v!=='fig' && (v!=='mann'||!inst.props)) { dg('v:'+v); if (c.sup?.['v:'+v]) this.objet(inst,u,c.sup['v:'+v]); } if (inst.props) this.drawProps(inst,u); if (inst.npc) this.filmeur(inst,u); if (inst.doree) { const { p,yaw }=DOREE, C=Math.cos(yaw), S=Math.sin(yaw), T=[C,0,-S,0, 0,1,0,0, S,0,C,0, ...p,1]; gl.uniform3f(u.uObjE,.17,.155,.125); this.objet(inst,u,this.or[0],T,1); this.objet(inst,u,this.or[1],T,2); }
    for (const n in c.doors) { const d=c.doors[n], op=inst.doors?.[n]?.open||0; if (d.swing) { if (op>0) { const far=op>.5, an=(far?op-1:op)*1.62, r={ c:Math.cos(an), s:Math.sin(an), x:0,y:0,z:0 }, t=rot(r,d.p); setM(mul(M,{ ...r, x:d.p[0]-t[0], y:d.p[1]-t[1], z:d.p[2]-t[2] })); dg((far?'o:':'d:')+n); setM(M); } else dg('d:'+n); } else if (op<=0) dg('d:'+n); }
    const np=inst.npc, poses=[...(inst.doree?[[DOREE.p[0],DOREE.p[2],.075,.030,Math.cos(DOREE.yaw),-Math.sin(DOREE.yaw),.7,.003]]:[]),...(c.ombres||[]),...(inst.ombres||[]),...(np?.vis?[[np.p[0],np.p[2],.36*np.s,.36*np.s,1,0,.6,np.p[1]+.006]]:[]),...(np?.cam?[[np.cam.p[0],np.cam.p[2],.13,.24,Math.cos(np.cam.yaw),-Math.sin(np.cam.yaw),.75,np.cam.p[1]+.005]]:[])]; if (poses.length && !o.noProbe) { gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR,gl.ZERO); gl.depthMask(false); gl.uniform1i(u.uMode,3); this.ombresPosees(inst,u,poses); gl.uniform1i(u.uMode,0); gl.uniform1f(u.uSpec,1); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (inst.props) { gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR,gl.ZERO); gl.depthMask(false); gl.uniform1i(u.uMode,3); this.drawProps(inst,u,true); gl.uniform1i(u.uMode,0); gl.uniform1f(u.uSpec,1); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (c.grp.decal) { gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR,gl.ZERO); gl.depthMask(false); gl.uniform1i(u.uMode,1); dg('decal'); gl.uniform1i(u.uMode,0); gl.depthMask(true); gl.disable(gl.BLEND); }
  }
  // le cameraman, quand il est dans ce lieu (cameraman.js)
  preparer() { if (this.homme) return; const f=m=>{ const p=porteur(m); return { vao:this.mesh(p.vb,p.ib), n:p.ib.length }; }; this.homme=f('debout'); this.posee=f('camera'); this.gl.bindVertexArray(null); }
  filmeur(inst,u) { const a=inst.npc; if (a.cam) { const C=Math.cos(a.cam.yaw), S=Math.sin(a.cam.yaw), p=a.cam.p; this.gl.uniform3fv(u.uObjE,a.E); this.objet(inst,u,this.posee,[C,0,-S,0, 0,1,0,0, S,0,C,0, p[0],p[1]+.002,p[2],1],1); } if (!a.vis) return; const C=Math.cos(a.yaw)*a.s, S=Math.sin(a.yaw)*a.s, am=.36*a.k, th=am*Math.abs(Math.sin(a.ph)); this.gl.uniform3fv(u.uObjE,a.E); this.gl.uniform4f(u.uMarche,a.ph,am>.01?am:0,a.g>.3?a.g:0,a.seed); this.objet(inst,u,a.nu?this.homme:this.moi,[C,0,-S,0, 0,a.s,0,0, S,0,C,0, a.p[0],a.p[1]-.9*(1-Math.cos(th))*a.s,a.p[2],1],1); this.gl.uniform4f(u.uMarche,0,0,0,0); }
  // lumiere moyenne d'un lieu, lue dans sa sonde
  clarte(type) { const c=this.cells[type], gl=this.gl; if (c.E) return c.E; const fb=gl.createFramebuffer(), b=new Float32Array(4), m=[0,0,0]; gl.bindFramebuffer(gl.FRAMEBUFFER,fb); for (let i=0;i<6;i++) { gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,c.cube,6); gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,b); for (let k=0;k<3;k++) m[k]+=b[k]/6; } gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.deleteFramebuffer(fb); const g=(m[0]+m[1]+m[2])/3, k=c.env==='hotel'?3.2:.95; return c.E=m.map(v=>(v+(g-v)*.55)*k); } // l'hotel est brun : sa sonde sous-estime la lumiere
  // dessine le miroir avec l'image rendue de l'autre cote ; faux s'il n'est pas en service
  reflete(inst,M,u,m) { const cam=this.camera, gl=this.gl; if (!cam.miroir || cam.reflPass || inst!==cam.inst || M!==ID) return false; gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D,this.mi.tex); gl.uniform1f(u.uMir,1); gl.drawElements(gl.TRIANGLES,m.g[1],gl.UNSIGNED_INT,m.g[0]*4); gl.uniform1f(u.uMir,0); gl.bindTexture(gl.TEXTURE_2D,this.live?.tex||null); return true; }
  makeProbes() { const gl=this.gl,Z=64; for (const n in this.cells) { const c=this.cells[n],t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP,t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP,7,gl.RGBA16F,Z,Z); const fb=gl.createFramebuffer(),d=gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.bindRenderbuffer(gl.RENDERBUFFER,d); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,Z,Z); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d); gl.viewport(0,0,Z,Z); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST);
      const F=[[[1,0,0],[0,-1,0]],[[-1,0,0],[0,-1,0]],[[0,1,0],[0,0,1]],[[0,-1,0],[0,0,-1]],[[0,0,1],[0,-1,0]],[[0,0,-1],[0,-1,0]]]; const e=c.probe;
      F.forEach(([f,up],i)=>{ const r=[f[1]*up[2]-f[2]*up[1],f[2]*up[0]-f[0]*up[2],f[0]*up[1]-f[1]*up[0]]; const dt=a=>-(a[0]*e[0]+a[1]*e[1]+a[2]*e[2]); const V=new Float32Array([r[0],up[0],-f[0],0,r[1],up[1],-f[1],0,r[2],up[2],-f[2],0,dt(r),dt(up),-dt(f),1]); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,t,0); gl.clearColor(...c.haze,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); this.bind(this.p.scene,{ vp:mm4(persp(Math.PI/2,1,.05,100),V), eye:e },0); this.drawCell({ type:n },ID,null,{ noProbe:1 }); });
      gl.bindTexture(gl.TEXTURE_CUBE_MAP,t); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR); c.cube=t; gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(d); } gl.bindVertexArray(null); }
  isOpen(inst,p) { if (!inst.links[p.name]) return false; return p.kind!=='door' || (inst.doors[p.name]?.open||0)>0; }
  // un lieu, tout ce qu'on voit par ses passages, puis l'ombre, transparente, en dernier
  recurse(cam,inst,M,clip,lvl,rect,via) { this.drawPlace(cam,inst,M,clip,lvl,rect,via); if (cam.live) { if (cam.me && inst===cam.inst && lvl===0) this.ombre.draw(cam,inst,M,clip,lvl,rect,cam.me.p); } else if (inst.ombre) this.ombre.draw(cam,inst,M,clip,lvl,rect,inst.ombre.pos||this.cells[inst.type].spots.fig,inst.ombre.vie); if (cam.mir?.ombre && lvl===0) this.ombre.draw(cam,inst,M,clip,lvl,rect,cam.mir.p); if (inst.parts?.length) this.parts.draw(cam,inst,M,clip,lvl,rect); }
  drawPlace(cam,inst,M,clip,lvl,rect,via) {
    const gl=this.gl; this.stats.cells++; inst.seen=this.frame; const sc=r=>gl.scissor(r[0],r[1],Math.max(0,r[2]-r[0]),Math.max(0,r[3]-r[1])); const c=this.cells[inst.type];
    sc(rect); gl.stencilFunc(gl.EQUAL,lvl,255); gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP); this.bind(this.p.scene,cam,1); this.drawCell(inst,M,clip); if (cam.mir && lvl===0 && !cam.mir.ombre) { const u=this.p.scene.u, [x,y,z]=cam.mir.p, a=cam.mir.yaw, s=Math.sin(a), k=Math.cos(a); gl.uniform3fv(u.uObjE,(inst.gain??1)>.3?[.30,.28,.24]:[.5,.5,.5]); this.objet(inst,u,this.moi,[k,0,-s,0, 0,1,0,0, s,0,k,0, x,y,z,1],1); } inst.M=M; inst.lvl=lvl; { const a=inst.npc; if (a && (a.vu!==this.frame || lvl<a.lvl)) { a.vu=this.frame; a.lvl=lvl; a.M=M; } } /* un lieu peut etre dessine plusieurs fois : on garde le plus proche */ if (!cam.reflPass && !cam.live && c.refl!=null && this.reflNext==null) this.reflNext=M.y+c.refl;
    const list=[]; for (const p of c.portals) { if (!this.isOpen(inst,p) || (p.cut && via?.cut)) continue; const P=app(M,p.p), n=rot(M,[Math.sin(p.yaw),0,Math.cos(p.yaw)]), t=rot(M,[Math.cos(p.yaw),0,-Math.sin(p.yaw)]); const d=-((cam.eye[0]-P[0])*n[0]+(cam.eye[2]-P[2])*n[2]); if (d<=0) continue;
      const hw=p.w/2, near=d<.35 && Math.abs((cam.eye[0]-P[0])*t[0]+(cam.eye[2]-P[2])*t[2])<hw+.15; // pres du plan, le plan proche couperait le masque : on passe a la cuvette
      const lo=cam.reflPass && P[1]<cam.refl+.7 && P[1]>cam.refl-1 ? -60 : 0; // reflet d'un sol situe au-dela du passage : le rayon miroir franchit le plan sous le niveau du sol
      const at=e=>[[-hw,lo],[hw,lo],[hw,p.h],[-hw,p.h]].map(([a,b])=>[P[0]+t[0]*a+n[0]*e,P[1]+b,P[2]+t[2]*a+n[2]*e]); const Q0=at(0), Q=near?[...at(.12),...Q0]:[...Q0,...Q0];
      const r=near?rect:this.bounds(cam.vp,Q0,rect); if (!r) continue; list.push({ p,P,n,Q,r,near,d:Math.hypot(P[0]-cam.eye[0],P[2]-cam.eye[2]) }); }
    list.sort((a,b)=>a.d-b.d);
    for (const { p,P,n,Q,r,near } of list) {
      const [to,tn]=inst.links[p.name], dc=this.cells[to.type], q=dc.pi[tn]; (inst.pseen||(inst.pseen={}))[p.name]=this.frame; sc(r); const flat=new Float32Array(Q.flat()); const K=this.p.mask; const mask=(far)=>{ gl.useProgram(K.p); gl.bindVertexArray(this.vao0); gl.uniformMatrix4fv(K.u.uVP,false,cam.vp); gl.uniform3fv(K.u.uQ,flat); gl.uniform1f(K.u.uFar,far); gl.uniform3fv(K.u.uC,dc.haze.map(v=>v*.6)); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES,0,near?30:6); gl.enable(gl.CULL_FACE); };
      gl.colorMask(false,false,false,false); gl.depthMask(false); gl.stencilFunc(gl.EQUAL,lvl,255); gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR); if (near && p.mur) gl.depthFunc(gl.ALWAYS); mask(0); // passage pose sur un mur plein : de pres, le fond de la cuvette est derriere ce mur
      gl.colorMask(true,true,true,true); gl.depthMask(true); gl.depthFunc(gl.ALWAYS); gl.stencilFunc(gl.EQUAL,lvl+1,255); gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP); mask(1); gl.depthFunc(gl.LEQUAL);
      if (lvl<(cam.depth??this.q.depth) && this.stats.cells<(cam.reflPass?34:70)) { const N=mul(M,through(p,q)); N.x-=n[0]*.004; N.z-=n[2]*.004; this.recurse(cam,to,N,[n[0],0,n[2],-(P[0]*n[0]+P[2]*n[2])+.0045],lvl+1,r,q); } // 4 mm de recouvrement : aucun pixel vide sur l'arete
      sc(r); gl.colorMask(false,false,false,false); gl.depthMask(true); gl.depthFunc(gl.ALWAYS); gl.stencilFunc(gl.EQUAL,lvl+1,255); gl.stencilOp(gl.KEEP,gl.KEEP,gl.DECR); mask(0); gl.depthFunc(gl.LEQUAL); gl.colorMask(true,true,true,true);
    }
    if (cam.live) return; if (cam.reflPass ? !c.fall : (!c.water && !c.grp.glass)) return;
    sc(rect); gl.stencilFunc(gl.EQUAL,lvl,255); gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if ((c.water || inst.bassins) && !cam.reflPass) { const W=this.p.water,u=W.u; gl.useProgram(W.p); gl.bindVertexArray(this.vao0); gl.uniformMatrix4fv(u.uVP,false,cam.vp); gl.uniformMatrix4fv(u.uM,false,m4(M)); gl.uniform4fv(u.uClip,clip||[0,0,0,1]); gl.uniform4f(u.uRond,0,0,0,0); if (c.water) gl.uniform1f(u.uY,c.water.y); gl.uniform3fv(u.uEye,cam.eye); gl.uniform3fv(u.uHaze,c.haze); gl.uniform1f(u.uHazeD,c.hazeD); gl.uniform1f(u.uTime,cam.time); gl.uniform2f(u.uScr,this.vw,this.vh); gl.uniform4fv(u.uRip,cam.rip||new Float32Array(16)); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D,this.rf.tex); gl.uniform1i(u.uReflT,6); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D,this.noise); gl.uniform1i(u.uNoise,4); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_CUBE_MAP,c.cube); gl.uniform1i(u.uProbe,5); gl.uniform1f(u.uGain,inst.gain??1); const F=c.fall; gl.uniform4f(u.uF,F?F.x:0,F?F.z0:0,F?F.z1:0,F?1:0); gl.disable(gl.CULL_FACE); if (c.water) for (const q of c.water.rects) { gl.uniform4fv(u.uR,q); gl.drawArrays(gl.TRIANGLES,0,6); } for (const [x,y,z,r,f] of inst.bassins||[]) { gl.uniform1f(u.uY,y); gl.uniform4f(u.uRond,x,z,r,1+f); gl.uniform4f(u.uF,0,0,0,0); gl.uniform4f(u.uR,x-r,z-r,x+r,z+r); gl.drawArrays(gl.TRIANGLES,0,6); } gl.enable(gl.CULL_FACE); }
    if (c.fall) this.drawFall(cam,inst,M,clip,lvl,rect,c);
    if (c.grp.glass && !cam.reflPass) { this.bind(this.p.scene,cam,1); this.drawCell(inst,M,clip,{ glass:1 }); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  drawFall(cam,inst,M,clip,lvl,rect,c) { const gl=this.gl,F=c.fall; const grab=lvl===0 && !cam.reflPass;
    if (grab) { gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.grab.fb); gl.blitFramebuffer(0,0,this.rw,this.rh,0,0,this.rw,this.rh,gl.COLOR_BUFFER_BIT,gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER,this.ms.fb); gl.enable(gl.SCISSOR_TEST); }
    const set=P=>{ const u=P.u; gl.useProgram(P.p); gl.bindVertexArray(this.vao0); gl.uniformMatrix4fv(u.uVP,false,cam.vp); gl.uniformMatrix4fv(u.uM,false,m4(M)); gl.uniform4fv(u.uClip,clip||[0,0,0,1]); gl.uniform3fv(u.uEye,cam.eye); gl.uniform1f(u.uTime,cam.time); gl.uniform1f(u.uGain,inst.gain??1); gl.uniform4f(u.uF,F.x,F.z0,F.z1,1); gl.uniform2f(u.uFy,F.y0,F.y1); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_CUBE_MAP,c.cube); gl.uniform1i(u.uProbe,5); return u; };
    gl.disable(gl.CULL_FACE); let u=set(this.p.fall); gl.uniform2f(u.uScr,this.vw,this.vh); gl.uniform1f(u.uGrabOn,grab?1:0); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D,this.noise); gl.uniform1i(u.uNoise,4); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D,grab?this.grab.tex:null); gl.uniform1i(u.uGrab,6);
    const I=inv(M), e=app(I,cam.eye); for (const s of (e[0]>F.x?[-.05,.05]:[.05,-.05])) { gl.uniform1f(u.uSide,s); gl.drawArrays(gl.TRIANGLES,0,6); }
    if (!cam.reflPass && lvl<3) { u=set(this.p.spray); for (const [m,n] of [[1,40],[0,700]]) { gl.uniform1f(u.uMist,m); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n); } }
    gl.enable(gl.CULL_FACE); }
  bounds(vp,Q,rect) { // rectangle ecran du portail, decoupe au plan proche
    let P=Q.map(p=>[0,1,3].map(k=>vp[k]*p[0]+vp[4+k]*p[1]+vp[8+k]*p[2]+vp[12+k])); const o=[],W=.02; for(let i=0;i<4;i++){ const a=P[i],b=P[(i+1)%4]; if(a[2]>W) o.push(a); if((a[2]>W)!==(b[2]>W)){ const t=(W-a[2])/(b[2]-a[2]); o.push(a.map((v,k)=>v+(b[k]-v)*t)); } } if(o.length<3) return null;
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const p of o){ const x=(p[0]/p[2]*.5+.5)*this.vw,y=(p[1]/p[2]*.5+.5)*this.vh; x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y); } const r=[Math.max(rect[0],Math.floor(x0)),Math.max(rect[1],Math.floor(y0)),Math.min(rect[2],Math.ceil(x1)),Math.min(rect[3],Math.ceil(y1))]; return r[2]-r[0]<1||r[3]-r[1]<1?null:r;
  }
  pass(P,to,set,tex) { const gl=this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.fb:null); gl.viewport(0,0,to?to.w:this.canvas.width,to?to.h:this.canvas.height); gl.useProgram(P.p); gl.bindVertexArray(this.vao0); let i=0; for (const k in tex) { gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,tex[k]); gl.uniform1i(P.u[k],i++); } for (const k in set) { const v=set[k]; if(P.u[k]===undefined) continue; if (v.length===2) gl.uniform2fv(P.u[k],v); else if (v.length===3) gl.uniform3fv(P.u[k],v); else gl.uniform1f(P.u[k],v); } gl.drawArrays(gl.TRIANGLES,0,3); }
  // rend le monde depuis une camera dans une cible (image, reflet du sol ou ecran de television)
  world3(cam,fb,w,h) { const gl=this.gl,c=this.cells[cam.inst.type]; this.vw=w; this.vh=h; this.stats.cells=0; gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D,null); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.viewport(0,0,w,h); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.enable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.stencilMask(255); gl.frontFace(cam.reflPass||cam.mir?gl.CW:gl.CCW); gl.clearColor(0,0,0,1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    this.recurse(cam,cam.inst,ID,cam.clip0||null,0,[0,0,w,h]); gl.frontFace(gl.CCW); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); }
  render(cam,opt,dt) {
    const gl=this.gl; this.frame=(this.frame||0)+1; const c=this.cells[cam.inst.type]; cam.vp=mm4(persp(cam.fov,this.rw/this.rh,cam.near||.02,220),viewMat(cam.eye,cam.yaw,cam.pitch,cam.roll||0));
    if (cam.tv) { const t=cam.tv; t.vp=mm4(persp(t.fov,4/3,.05,60),viewMat(t.eye,t.yaw,t.pitch,0)); t.live=true; t.time=cam.time; t.depth=1; this.world3(t,this.live.fb,this.live.w,this.live.h); }
    if (cam.miroir) { const z=MIROIR.z; this.world3({ ...cam, miroir:null, tv:null, mir:cam.miroir, refl:null, vp:mm4(cam.vp,new Float32Array([1,0,0,0, 0,1,0,0, 0,0,-1,0, 0,0,2*z,1])), eye:[cam.eye[0],cam.eye[1],2*z-cam.eye[2]], clip0:[0,0,1,-(z+.004)], depth:2 },this.mi.fb,this.mi.w,this.mi.h); }
    cam.refl=cam.reflY??c.refl??this.reflLast; if (cam.refl!=null) { const y=cam.refl, Mr=new Float32Array([1,0,0,0, 0,-1,0,0, 0,0,1,0, 0,2*y,0,1]); this.world3({ ...cam, vp:mm4(cam.vp,Mr), eye:[cam.eye[0],2*y-cam.eye[1],cam.eye[2]], reflPass:true, depth:this.q.rd },this.rf.fb,this.rf.w,this.rf.h); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D,this.rf.tex); gl.generateMipmap(gl.TEXTURE_2D); }
    this.reflNext=null; this.world3(cam,this.ms.fb,this.rw,this.rh); this.reflLast=this.reflNext;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.col.fb); gl.blitFramebuffer(0,0,this.rw,this.rh,0,0,this.rw,this.rh,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    const p=this.p; let src=this.col; for (let i=0;i<6;i++) { this.pass(p.down,this.bl[i],{ uS:[.5/src.w,.5/src.h], uTh:i===0?1:0 },{ uT:src.tex }); src=this.bl[i]; }
    let up=this.bl[5]; for (let i=4;i>=0;i--) { this.pass(p.up,this.bu[i],{ uS:[1/up.w,1/up.h], uK:1.15 },{ uT:up.tex, uB:this.bl[i].tex }); up=this.bu[i]; }
    this.pass(p.lum,this.lum,{},{ uT:this.bl[2].tex }); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.lum.tex); gl.generateMipmap(gl.TEXTURE_2D); this.ad.reverse(); this.pass(p.adapt,this.ad[0],{ uDt:this.first?1:Math.min(dt,.2) },{ uT:this.lum.tex, uP:this.ad[1].tex });
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.osdTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); if (this.osdDirty!==false) { gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,this.osd); this.osdDirty=false; }
    const wl=opt.lens, wo=wl&&wl.on; if (wo) { gl.bindFramebuffer(gl.FRAMEBUFFER,this.wet.fb); gl.viewport(0,0,800,600); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT); if (wl.n) { gl.useProgram(p.drop.p); gl.bindVertexArray(this.dv); gl.bindBuffer(gl.ARRAY_BUFFER,this.db); gl.bufferSubData(gl.ARRAY_BUFFER,0,wl.buf,0,wl.n*5); gl.uniform1f(p.drop.u.uAsp,this.rw/this.rh); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,wl.n); gl.disable(gl.BLEND); } }
    let gC=[0,0], gR=[1,1], gK=0; const np=opt.npc; if (np && np.M && np.vu===this.frame && np.g>0) { const V=cam.vp, pr=y=>{ const w=app(np.M,[np.p[0],np.p[1]+y*np.s,np.p[2]]), q=k=>V[k]*w[0]+V[k+4]*w[1]+V[k+8]*w[2]+V[k+12], W=q(3); return W>.05?[q(0)/W*.5+.5,q(1)/W*.5+.5]:null; }; const A=pr(0), B=pr(1.78); if (A && B) { const hh=Math.hypot((A[0]-B[0])*this.rw/this.rh,A[1]-B[1])/2; gC=[(A[0]+B[0])/2,(A[1]+B[1])/2]; gR=[hh*.72*this.rh/this.rw,hh*1.12]; gK=np.g; } } // dechirure autour du cameraman
    const t=cam.time%1000; this.pass(p.cam,this.cam,{ uCA:opt.ca?1:0, uTime:t, uAsp:this.rw/this.rh, uOn:opt.osd?1:0, uExp:opt.exp??c.exp, uFlash:opt.flash||0, uWB:opt.wb||c.wb||[1,1,1], uRes:[this.rw,this.rh], uGc:gC, uGr:gR, uGk:gK, uWetOn:wo?1:0, uWet:wo?[wl.film,wl.front,wl.foam]:[0,0,0] },{ uT:this.col.tex, uBl:up.tex, uA:this.ad[0].tex, uOsd:this.osdTex, uWetT:this.wet.tex, uNz:this.noise, uBs:this.bl[0].tex, uBt:this.bl[2].tex });
    let last=this.cam; const g=opt.gl||{}; if (opt.crt||g.on) { this.tp.reverse(); this.pass(p.tape,this.tp[0],{ uTime:t, uVhs:opt.crt?1:0, uGl:g.on?(g.band||0)+1e-4:0, uTrack:g.track||0, uTear:g.tear||0, uDrop:g.drop||0, uRoll:g.roll||0, uRes:[this.rw,this.rh] },{ uT:this.cam.tex, uP:this.tp[1].tex }); last=this.tp[0]; }
    this.pass(p.crt,null,{ uOn:opt.crt?1:0, uTime:t, uRes:[this.canvas.width,this.canvas.height] },{ uT:last.tex }); this.first=false;
  }
}

return { QUALITY, ID, app, rot, mul, inv, through, persp, viewMat, mat, Engine };
})();
const M_world = (() => {
// Graphe des lieux : qui mene ou. Rien n'oblige le trajet A->B a etre l'inverse de B->A.
let n = 0;
const inst = (type, o={}) => ({ id:n++, type, links:{}, doors:{}, variants:[], gain:1, base:1, ...o });
const one = (a,p,b,q) => { a.links[p] = [b,q]; };
const both = (a,p,b,q) => { one(a,p,b,q); one(b,q,a,p); };
const door = (a,p,b,q) => { const d = b.doors[q] || a.doors[p] || { open:0, to:0 }; both(a,p,b,q); a.doors[p] = d; b.doors[q] = d; return d; };
const shuffle = a => { for (let i=a.length-1;i>0;i--) { const j=Math.random()*(i+1)|0; [a[i],a[j]]=[a[j],a[i]]; } return a; };
const pick = a => a[Math.random()*a.length|0];
const ORDER = ['hotel','pool','office','mall'];
const NAMES = { hotel:'HÔTEL', pool:'PISCINE', office:'BUREAUX', mall:'CENTRE COMMERCIAL' };
const TAPES = [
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
function apparition(I,x,p) { if (I.fig) { toggle(I.fig.x,'fig',false); I.fig.x.ombre=null; } if (I.gone) { toggle(I.gone.x,'fig',false); I.gone=null; } toggle(x,'fig',true); x.ombre={ vie:0, but:1, pos:[...p] }; I.fig={ x, seen:0, age:0, max:5, pres:2 }; I.lastFig=x; I.tFig=60; }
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
function buildWorld(found, parties=0) {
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
function rules(I, G, frame, dt) {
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

return { door, ORDER, NAMES, TAPES, apparition, buildWorld, rules };
})();
const M_cameraman = (() => {
// Apres « Fin de bande » (G.bande), les roles sont inverses : le joueur est la silhouette, et c'est le cameraman qu'on apercoit.
// Il surgit dans le champ, marche deux secondes, puis l'image se dechire autour de lui et il n'est plus la.
// Tant qu'on avance vers lui, il reste. Approche une fois dans chacun des quatre lieux, il pose la camera et la rend : troisieme fin.
// Par moments, les teles allumees montrent le joueur, donc la silhouette, vu par lui (direct, vue).
const { app, inv, through } = M_engine;
const { ORDER, NAMES } = M_world;
const { sin, cos, hypot, PI, abs, max, min, random, floor } = Math;
const DUREE=2, FONDU=.35, VITESSE=1.1, PAS=.634, ID={ c:1,s:0,x:0,y:0,z:0 };
const h1=v=>{ const x=sin(v*127.1)*43758.5453; return x-floor(x); };
class Cameraman {
  constructor(o) { Object.assign(this,o); this.a=this.di=null; this.hant=0; this.t=25; this.td=5; }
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
  update(dt) { const G=this.G, a=this.a; if (!G.bande) return; this.direct(dt); if (!this.ditF && G.calm && !(G.sub && G.time<G.sub[1])) { this.ditF=1; this.say('F : couper la lumière.',6); }
    if (!a) { if (!G.calm || G.ordi || /^e(Out|Home)$/.test(G.inst.type) || !G.cam) return; this.t-=dt; if (this.t<0) { const b=this.chercher(); if (b) { this.poser(b.x,b.p,b.D,VITESSE,DUREE,b.M); this.t=G.approches.has(this.eng.cells[b.x.type].env)?45+random()*60:28+random()*32; } else this.t=.4; } return; }
    if (G.state!=='play') return; a.t+=dt; a.tb+=dt; const j=this.joueur(), d=j?hypot(j[0]-a.p[0],j[2]-a.p[2]):1e9, n=floor(a.t*24); a.seed=floor(a.t*16); this[a.etat](a,dt,j,d,n); }
  passer(etat) { this.a.etat=etat; this.a.tb=0; }
  avancer(a,dt) { const l=a.v*a.k*a.s*dt; a.p[0]+=a.D[0]*l; a.p[2]+=a.D[1]*l; const y=this.floorAt(this.eng.cells[a.x.type],a.p[0],a.p[2],a.p[1],a.x); if (y>-1e8) a.p[1]+=(y-a.p[1])*min(1,dt*10); const n=floor(a.ph/PI); a.ph+=a.v*a.k*dt/(a.pas||PAS)*PI; if (floor(a.ph/PI)>n) { const w=a.x===this.G.inst?a.p:this.monde(); if (w) { const [pan,d]=this.pan(w); this.snd.pasLoin(this.eng.cells[a.x.type].step,pan,1/(1+d*.16)); } } }
  // il marche ; si on vient vers lui, il s'arrete, se tourne et attend
  marche(a,dt,j,d,n) { const G=this.G; a.k+=((a.v&&a.t<DUREE-.2?1:0)-a.k)*min(1,dt*7); this.avancer(a,dt); const w=a.x===G.inst?a.p:this.monde(); if (w && a.t>.3) { const dx=w[0]-G.pos[0], dz=w[2]-G.pos[2], l=hypot(dx,dz)||1, va=(G.vel[0]*dx+G.vel[1]*dz)/l/(G.te||1); if (va>1.2 && a.t<9 && a.t>a.duree-.7 && a.t<a.duree-.45) a.duree=a.t+.7; }
    if (j && a.k<.4) this.tourner(j,min(1,dt*4)); const f=a.duree; if (!a.fin && a.t>.3 && d<1.9*a.s && abs(j[1]-a.p[1])<1) { this.atteint(a); return; }
    if (!a.fin && a.t>f-.45) { a.fin=1; this.son(1); }
    a.g=a.t<.3?1-a.t/.3*.75:a.t<f-.45?(h1(floor(a.t*7))>.8?.55:.2):a.t<f?.35+.65*(a.t-f+.45)/.45:max(0,1-(a.t-f)/FONDU);
    a.vis=a.t>.08&&a.t<f&&!(a.t<.3&&h1(n)<.4)&&!(a.t>f-.4&&h1(n+9)<(a.t-f+.4)*1.7); if (a.t>f+FONDU) this.partir(!a.vu2); }
  // ---------- hanter : la touche F fait lacher la lumiere de ce qu'on voit ; s'il est la, il se retourne, puis il s'enfuit
  hanter() { const G=this.G, I=this.graphe(), a=this.a, fr=this.eng.frame||0; if (!G.bande || G.state!=='play' || G.ordi || /^e(Out|Home)$/.test(G.inst.type) || a?.etat==='bascule' || a?.etat==='prise') return; if (G.time<this.hant) { this.snd.hit({ f:2400,q:3,v:.10,d:.03 }); return; } this.hant=G.time+9; const peur=a && a.etat==='marche' && !a.fin && (a.vu||0)>=fr-2; I.out={ tous:I.all.filter(x=>x===G.inst||(x.seen||0)>=fr-2), t:G.time+(a?1.05:2.4), k:.03 }; this.snd.power(); if (peur) { a.t=max(a.t,.3); this.passer('sursaut'); } }
  sursaut(a,dt,j,d,n) { a.k+=(0-a.k)*min(1,dt*10); a.vis=true; a.g=a.tb<.12?.6:a.tb<.9&&h1(floor(a.t*9))>.7?.35:.04; if (j && a.tb>.25) this.tourner(j,min(1,dt*9)); if (a.tb>1.65) { this.son(.5); a.D=this.issue(a,j); a.v=a.D?2.6:0; a.D||=[0,1]; a.pas=1.25; a.ks=0; this.passer('fuite'); } }
  // la direction la plus degagee, de preference a l'oppose du joueur
  issue(a,j) { const c=this.eng.cells[a.x.type]; let best=null, bs=-9; for (let k=0;k<20;k++) { const t=k/20*2*PI, D=[sin(t),cos(t)]; let l=0; for (let s=1;s<=18;s++) { const q=[a.p[0]+D[0]*s*.4*a.s,a.p[1],a.p[2]+D[1]*s*.4*a.s], r=[...q], y=this.floorAt(c,q[0],q[2],q[1],a.x); if (abs(y-q[1])>.3 || (c.water&&y<c.water.y-.02)) break; this.collide(a.x,r,.30*a.s,true,a.s); if (hypot(r[0]-q[0],r[2]-q[2])>.004) break; l=s*.4; } if (l<1.2) continue; const e=j?((a.p[0]-j[0])*D[0]+(a.p[2]-j[2])*D[1])/(hypot(a.p[0]-j[0],a.p[2]-j[2])||1):0, s=min(l,6)*.5+e*2.2+random()*.4; if (s>bs) { bs=s; best=D; } } return best; }
  fuite(a,dt,j,d,n) { const f=2.1, t=a.tb; a.k+=(1.6-a.k)*min(1,dt*6); this.tourner([a.p[0]+a.D[0],0,a.p[2]+a.D[1]],min(1,dt*10)); const p0=[...a.p]; this.avancer(a,dt); const q=[...a.p]; this.collide(a.x,q,.28*a.s,true,a.s); a.p[0]=q[0]; a.p[2]=q[2]; if (this.floorAt(this.eng.cells[a.x.type],q[0],q[2],q[1],a.x)<-1e8) a.p=p0; if (a.v && a.k>.5 && hypot(a.p[0]-p0[0],a.p[2]-p0[2])<a.v*a.k*a.s*dt*.4) a.ks+=dt; if (a.ks>.12 && t<f-.45) a.tb=f-.45;
    if (!a.fin && d<1.5*a.s && j && abs(j[1]-a.p[1])<1) { this.atteint(a); return; } if (!a.fin && a.tb>f-.45) { a.fin=1; this.son(1); } a.g=a.tb<f-.45?(h1(floor(a.t*9))>.86?.5:.12):a.tb<f?.35+.65*(a.tb-f+.45)/.45:max(0,1-(a.tb-f)/FONDU); a.vis=a.tb<f&&!(a.tb>f-.4&&h1(n+9)<(a.tb-f+.4)*1.7); if (a.tb>f+FONDU) this.partir(false); }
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

return { Cameraman };
})();
const M_audio = (() => {
// Tout le son est synthetise : ambiances, pas, portes, telephone, musique d'ascenseur.
class Sound {
  constructor() { this.on=false; this.vol=.8; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; } const C=this.ctx=new (window.AudioContext||window.webkitAudioContext)(), sr=C.sampleRate; const g=(v,to)=>{ const n=C.createGain(); n.gain.value=v; if(to) n.connect(to); return n; }; this.g=g;
    // micro de camescope : bande etroite, compression, souffle
    this.out=g(this.vol,C.destination); const cp=C.createDynamicsCompressor(); cp.threshold.value=-22; cp.ratio.value=5; cp.attack.value=.006; cp.release.value=.35; cp.connect(this.out); const lp=C.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=7200; lp.connect(cp); const hp=C.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=70; hp.connect(lp); this.mic=hp;
    const buf=(s,f,ch=1)=>{ const b=C.createBuffer(ch,Math.round(s*sr),sr); for(let c=0;c<ch;c++) f(b.getChannelData(c),c); return b; }; const noise=this.noise=buf(4,d=>{ for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; }); const loop=(b,to,rate=1)=>{ const s=C.createBufferSource(); s.buffer=b; s.loop=true; s.playbackRate.value=rate; s.connect(to); s.start(0,Math.random()*b.duration*.5); return s; };
    const filt=(t,f,q,to)=>{ const n=C.createBiquadFilter(); n.type=t; n.frequency.value=f; n.Q.value=q; n.connect(to); return n; }; this.filt=filt; const lfo=(f,a,p)=>{ const o=C.createOscillator(), k=g(a,p); o.frequency.value=f; o.connect(k); o.start(); };
    loop(noise,filt('highpass',3200,.3,g(.006,this.mic)));
    // reverberations
    this.env={}; const ir=(len,dec,lpf,pre=0)=>buf(len,d=>{ let y=0; const a=Math.exp(-6.283*lpf/sr); for(let i=0;i<d.length;i++){ const t=i/sr; if(t<pre) continue; const k=Math.exp(-(t-pre)*6.9/dec); y=y*a+(Math.random()*2-1)*(1-a); d[i]=y*k*(t<pre+.02?1.6:1); } },2);
    const E={ hotel:[.9,.5,1900,.35], pool:[6.5,5.2,3800,1.25], office:[.8,.42,2600,.4], mall:[4.2,3.1,2900,.95], out:[.3,.1,900,.05], home:[.5,.25,1600,.25], metro:[4.0,3.0,3100,.95], couloir:[1.5,1.0,1500,.7] };
    for (const k in E) { const [len,dec,f,wet]=E[k]; const cv=C.createConvolver(); cv.buffer=ir(len,dec,f,k==='pool'||k==='mall'?.03:.004); cv.connect(g(wet,this.mic)); const snd=g(0,cv), amb=g(0,this.mic); this.env[k]={ send:snd, amb }; }
    const hum=(f,h,to,v)=>h.forEach((a,i)=>{ const o=C.createOscillator(); o.frequency.value=f*(i+1); o.connect(g(a*v,to)); o.start(); });
    { const a=this.env.hotel.amb; loop(noise,filt('lowpass',160,.5,g(.55,a)),.5); hum(50,[.6,.5,.12,.2],a,.012); }
    { const a=this.env.pool.amb; loop(noise,filt('lowpass',130,.4,g(.5,a)),.5); const w=g(.05,a), f=filt('bandpass',620,.8,w); loop(noise,f,.8); lfo(.23,.035,w.gain); lfo(.31,240,f.frequency); const w2=g(.03,a), f2=filt('bandpass',1500,1.4,w2); loop(noise,f2,1); lfo(.41,.025,w2.gain); lfo(.17,500,f2.frequency); }
    { const a=this.env.office.amb; loop(noise,filt('bandpass',330,.4,g(.10,a)),.7); hum(100,[.5,.9,.25,.6,.2,.35,.1,.25,.05,.15],a,.0075); }
    { const a=this.env.mall.amb; loop(noise,filt('lowpass',210,.5,g(.42,a)),.5); const m=g(.16,this.env.mall.amb), f=filt('bandpass',1100,.55,m); this.muz=f; const s=loop(this.muzak(sr),f,.965); lfo(.33,.006,s.playbackRate); lfo(5.1,.0011,s.playbackRate); const v=g(.5,null); f.connect(v); v.connect(this.env.mall.send); this.muzGain=m;
      // boutique aux teles : une autre musique, plus pop, sortie de quarante petits haut-parleurs
      const pg=this.popGain=g(0,this.mic), pf=filt('highpass',190,.5,pg); const ps=loop(this.pop(sr),pf,.985); lfo(.21,.004,ps.playbackRate); pg.connect(g(.22,this.env.mall.send)); }
    { const a=this.env.out.amb; const w=g(.10,a), f=filt('bandpass',420,.7,w); loop(noise,f,.6); lfo(.13,.05,w.gain); lfo(.09,190,f.frequency); }
    { const a=this.env.metro.amb; loop(noise,filt('lowpass',120,.5,g(.55,a)),.45); hum(100,[.4,.7,.2,.4,.15,.2],a,.0055); const w=g(.045,a), f=filt('bandpass',300,.7,w); loop(noise,f,.6); lfo(.07,.03,w.gain); lfo(.05,110,f.frequency); }
    { const a=this.env.couloir.amb; loop(noise,filt('lowpass',190,.6,g(.40,a)),.5); hum(50,[.7,.6,.3,.35,.1],a,.011); const w=g(.012,a), f=filt('bandpass',3400,.8,w); loop(noise,f,1); lfo(.11,.009,w.gain); }
    { const a=this.env.home.amb; loop(noise,filt('lowpass',150,.5,g(.3,a)),.5); hum(50,[.5,.5,.1,.2],a,.01); }
    // neige de televiseur, positionnee par le jeu
    // cascade : souffle large, grondement et crepitement, renvoyes par le carrelage
    { this.fg=g(0,null); this.fp=C.createStereoPanner(); this.fg.connect(this.fp); this.fp.connect(this.mic); this.fp.connect(g(.55,this.env.pool.send)); const m=g(.9,this.fg); loop(noise,filt('bandpass',1050,.35,m),.9); loop(noise,filt('lowpass',230,.5,g(1.1,this.fg)),.6); const k=g(.32,this.fg), f=filt('highpass',3400,.4,k); loop(noise,f,1); lfo(.7,.10,k.gain); lfo(1.9,.07,m.gain); this.lpf=lp; }
    this.tv=g(0,this.mic); loop(noise,filt('bandpass',3000,.4,g(.5,this.tv)),1); this.cur=null; this.on=true; if (this.want) this.space(this.want);
  }
  // huit mesures originales : piano electrique, vibraphone, basse
  muzak(sr) { const C=this.ctx, bpm=88, b=60/bpm, N=Math.round(32*b*sr), buf=C.createBuffer(1,N,sr), d=buf.getChannelData(0); const f=m=>440*2**((m-69)/12); const ep=(t,m,l,v)=>{ const s=Math.round(t*sr), n=Math.round((l+.6)*sr), w=6.2832*f(m)/sr; for(let i=0;i<n;i++){ const x=i/sr, e=Math.min(1,x/.006)*Math.exp(-x*2.3)*(x>l?Math.exp(-(x-l)*9):1); d[(s+i)%N]+=v*e*Math.sin(w*i+.9*Math.exp(-x*5)*Math.sin(w*2*i)); } }; const vb=(t,m,l,v)=>{ const s=Math.round(t*sr), n=Math.round((l+1.2)*sr), w=6.2832*f(m)/sr; for(let i=0;i<n;i++){ const x=i/sr, e=Math.min(1,x/.003)*Math.exp(-x*1.7); d[(s+i)%N]+=v*e*(Math.sin(w*i)+.22*Math.sin(w*4*i)*Math.exp(-x*7))*(1+.22*Math.sin(x*34)); } };
    const ch=[[50,57,60,65,69],[55,59,62,65,69],[48,55,59,64,67],[57,60,64,67,71],[53,57,60,64,67],[55,58,62,65,69],[52,55,59,62,67],[57,61,64,67,70]]; ch.forEach((c,i)=>{ const t=i*4*b; ep(t,c[0]-12,1.3*b,.20); ep(t+2.5*b,c[0]-5,.9*b,.15); for (const [o,l] of [[.5,.8],[1.98,.5],[3.0,.7]]) c.slice(1).forEach((m,k)=>ep(t+o*b+k*.008,m,l*b,.062)); });
    [[0,77,1.4],[1.5,76,.4],[2,72,1.6],[4.5,74,.5],[5,77,.9],[6,71,1.7],[8,76,1.2],[9.5,74,.5],[10,71,1.5],[12.5,72,.4],[13,76,.6],[13.6,79,.4],[14,76,1.6],[16,81,1.4],[17.5,79,.4],[18,76,1.6],[20.5,77,.5],[21,74,.8],[22,70,1.6],[24,71,1.1],[25.5,74,.5],[26,79,1.4],[28,76,.8],[29,73,.8],[30,69,1.8]].forEach(([t,m,l])=>vb(t*b,m,l*b,.13)); let p=0; for(let i=0;i<N;i++) p=Math.max(p,Math.abs(d[i])); for(let i=0;i<N;i++) d[i]*=.8/p; return buf; }
  // boutique aux teles : huit mesures originales a 112, basse, accords, melodie de synthe et boite a rythmes
  pop(sr) { const C=this.ctx, b=60/112, N=Math.round(32*b*sr), buf=C.createBuffer(1,N,sr), d=buf.getChannelData(0), f=m=>440*2**((m-69)/12); const note=(t,l,fn)=>{ const s=Math.round(t*b*sr), n=Math.round(l*sr); for (let i=0;i<n;i++) d[(s+i)%N]+=fn(i/sr); };
    const dents=(p,k)=>{ let s=0; for (let h=1;h<=k;h++) s+=Math.sin(p*h)/h; return s; };
    const basse=(t,m,l)=>note(t,l*b+.05,x=>.30*Math.min(1,x/.004)*Math.exp(-x*3.2)*(x>l*b?Math.exp(-(x-l*b)*60):1)*dents(6.2832*f(m)*x,5)), accord=(t,m,l)=>note(t,l*b+.25,x=>{ const e=Math.min(1,x/.008)*(.45+.55*Math.exp(-x*6))*(x>l*b?Math.exp(-(x-l*b)*18):1); return .040*e*(dents(6.2832*f(m)*x,6)+dents(6.2832*f(m)*1.006*x+1,6)); });
    const chant=(t,m,l)=>note(t,l*b+.3,x=>{ const w=6.2832*f(m), v=.09*Math.sin(x*33)*Math.min(1,x*4), e=Math.min(1,x/.006)*Math.exp(-x*1.6)*(x>l*b?Math.exp(-(x-l*b)*10):1); return .15*e*(Math.sin(w*x+v)+.45*Math.sin(2*w*x+v)*Math.exp(-x*5)+.22*Math.sin(3*w*x)*Math.exp(-x*8)); });
    const caisse=t=>note(t,.3,x=>.75*Math.exp(-x*13)*Math.sin(6.2832*(48*x+9*(1-Math.exp(-x*32))))), clap=t=>note(t,.22,x=>(Math.random()*2-1)*.34*Math.exp(-x*22)*(x<.03?.5+.5*Math.cos(x*620):1)), ch=(t,v,o)=>{ let y=0; note(t,o?.16:.05,x=>{ const r=Math.random()*2-1, h=r-y; y=r; return v*h*Math.exp(-x*(o?22:75)); }); };
    const A=[[41,[60,64,67,72]],[43,[59,62,67,71]],[40,[59,62,64,67]],[45,[60,64,67,69]],[38,[60,62,65,69]],[43,[59,62,65,67]],[36,[60,64,67,71]],[36,[58,64,67,70]]];
    A.forEach(([r,n],i)=>{ const t=i*4; for (const [o,k,l] of [[0,0,.45],[.75,0,.2],[1.5,12,.4],[2,0,.45],[2.75,7,.2],[3.25,12,.2],[3.5,7,.4]]) basse(t+o,r+k,l); for (const [o,l] of [[0,.4],[1.5,.35],[2.5,.35],[3.5,.3]]) n.forEach(m=>accord(t+o,m,l)); for (let q=0;q<4;q++) { caisse(t+q); if (q%2) clap(t+q); ch(t+q+.5,.20,1); ch(t+q,.10); ch(t+q+.25,.06); ch(t+q+.75,.08); } });
    [[0,76,.5],[.75,79,.4],[1.5,81,.9],[2.5,79,.4],[3,76,.8],[4,74,.5],[4.75,76,.4],[5.5,74,1.6],[8,71,.5],[8.75,74,.4],[9.5,76,.9],[10.5,79,.4],[11,78,.8],[12,76,2.4],[15,72,.4],[15.5,74,.4],[16,77,.5],[16.75,76,.4],[17.5,74,.9],[18.5,72,.4],[19,74,.8],[20,71,.5],[20.75,74,.4],[21.5,79,1.8],[24,76,.4],[24.5,79,.4],[25,83,.9],[26,84,1.6],[28.5,82,.4],[29,79,.8],[30,76,.6],[31,74,.7]].forEach(q=>chant(...q)); let p=0; for (let i=0;i<N;i++) p=Math.max(p,Math.abs(d[i])); for (let i=0;i<N;i++) d[i]*=.8/p; return buf; }
  set(v) { this.vol=v; if (this.out) this.out.gain.setTargetAtTime(v,this.ctx.currentTime,.05); }
  space(k) { this.want=k; if (!this.on || this.cur===k) return; this.cur=k; const t=this.ctx.currentTime; for (const e in this.env) { this.env[e].amb.gain.setTargetAtTime(e===k?1:0,t,.9); this.env[e].send.gain.setTargetAtTime(e===k?1:0,t,.25); } }
  bus(pan=0,vol=1,wet=.5) { const C=this.ctx, p=C.createStereoPanner(); p.pan.value=Math.max(-1,Math.min(1,pan)); const v=this.g(vol,p); p.connect(this.mic); if (this.cur) p.connect(this.g(wet,this.env[this.cur].send)); return v; }
  fall(v,pan) { if (!this.on) return; const t=this.ctx.currentTime; this.fg.gain.setTargetAtTime(v,t,.12); this.fp.pan.setTargetAtTime(Math.max(-.8,Math.min(.8,pan)),t,.12); }
  // l'eau bouche le micro, puis il se degage
  under() { if (!this.on) return; const t=this.ctx.currentTime, f=this.lpf.frequency; f.cancelScheduledValues(t); f.setValueAtTime(7200,t); f.exponentialRampToValueAtTime(420,t+.05); f.setValueAtTime(420,t+.45); f.exponentialRampToValueAtTime(1500,t+1.7); f.exponentialRampToValueAtTime(7200,t+4.2); const b=this.bus(0,1,.4); this.hit({ type:'lowpass',f:900,q:.5,v:1.5,d:1.0,a:.03,bus:b }); this.hit({ f:520,f2:1500,q:.7,v:.9,d:.7,a:.05,bus:b }); for (let i=0;i<7;i++) this.tone({ f:240+Math.random()*420,f2:700+Math.random()*700,v:.10,d:.09,at:.2+Math.random()*1.3,bus:b }); for (let i=0;i<9;i++) this.hit({ f:1800+Math.random()*1800,q:5,v:.10,d:.03,at:1.2+Math.random()*3.4,wet:.6 }); }
  hit(o) { if (!this.on) return; const C=this.ctx, t=C.currentTime+(o.at||0), s=C.createBufferSource(); s.buffer=this.noise; s.playbackRate.value=o.rate||1; const b=o.bus||this.bus(o.pan,1,o.wet??.5), e=this.g(0,b), f=this.filt(o.type||'bandpass',o.f,o.q||1,e); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2,t+o.d); s.connect(f); e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(o.v,t+(o.a||.003)); e.gain.exponentialRampToValueAtTime(1e-4,t+o.d); s.start(t,Math.random()*3); s.stop(t+o.d+.05); }
  tone(o) { if (!this.on) return; const C=this.ctx, t=C.currentTime+(o.at||0), s=C.createOscillator(); s.type=o.type||'sine'; s.frequency.setValueAtTime(o.f,t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2,t+o.d); const e=this.g(0,o.bus||this.bus(o.pan,1,o.wet??.5)); s.connect(e); e.gain.setValueAtTime(0,t); e.gain.linearRampToValueAtTime(o.v,t+(o.a||.004)); e.gain.exponentialRampToValueAtTime(1e-4,t+o.d); s.start(t); s.stop(t+o.d+.05); }
  // une rame, tres loin, qui ne vient jamais
  rame(pan) { this.hit({ type:'lowpass',f:85,f2:150,v:.85,d:13,a:6,pan,wet:1.2 }); this.hit({ f:420,f2:760,q:1.2,v:.07,d:11,a:6.5,at:1,pan,wet:1.4 }); for (let i=0;i<16;i++) this.hit({ type:'lowpass',f:210,v:.09+.09*Math.sin(i/15*Math.PI),d:.12,at:3+i*.48+(i%2)*.13,pan,wet:1.3 }); this.tone({ type:'sine',f:1720,f2:1480,v:.008,d:4,a:1.6,at:6,pan,wet:2.4 }); }
  step(k,run) { const v=(run?1.25:.85)*(.85+Math.random()*.3), pan=(this.foot=-(this.foot||1))*.12; if (k==='water') { this.hit({ f:480,f2:1500,q:.7,v:.34*v,d:.42,a:.05,pan,wet:.8 }); this.hit({ f:1900,f2:700,q:1.2,v:.12*v,d:.5,a:.12,pan,wet:.8 }); return; }
    if (k==='carpet') { this.hit({ type:'lowpass',f:230,q:.6,v:.62*v,d:.13,pan,wet:.25 }); this.hit({ f:900,q:.5,v:.035*v,d:.1,a:.02,at:.05,pan,wet:.2 }); return; }
    this.hit({ type:'lowpass',f:320,q:.8,v:.42*v,d:.09,pan }); this.hit({ f:2100+Math.random()*500,q:1.6,v:.13*v,d:.045,pan,wet:.9 }); this.hit({ f:1500,q:1.2,v:.07*v,d:.05,at:.075,pan,wet:.9 }); }
  doorOpen(open) { this.hit({ f:1700,q:3,v:.3,d:.05 }); this.hit({ f:700,q:2,v:.35,d:.08,at:.06 }); if (!this.on) return; const b=this.bus(0,1,.6); for (let i=0;i<9;i++) this.tone({ type:'sawtooth',f:190+Math.random()*50+i*7,f2:170+i*9,v:.012,d:.10,at:.25+i*.09+Math.random()*.03,bus:b }); if (!open) this.hit({ type:'lowpass',f:260,q:1,v:.9,d:.22,at:.9 }); }
  tvSwitch(on,pan) { this.hit({ f:2200,q:3,v:.4,d:.04,pan }); this.hit({ type:'lowpass',f:420,v:.35,d:.07,at:.02,pan }); if (on) { this.tone({ f:60,f2:118,type:'triangle',v:.10,d:.5,a:.05,at:.05,pan }); this.hit({ f:3400,q:.6,v:.14,d:.5,a:.08,at:.12,pan }); } else { this.tone({ f:5200,f2:900,v:.035,d:.35,at:.03,pan }); this.hit({ type:'highpass',f:3800,v:.05,d:.6,a:.1,at:.1,pan }); } }
  // mannequins : coque creuse en fibre de verre, socle metallique qui racle
  prop(k,pan,v) { if (k==='scrape') { this.hit({ f:900+Math.random()*500,f2:700,q:2.5,v:.22*v,d:.16,a:.03,pan,wet:.8 }); this.hit({ type:'lowpass',f:260,v:.25*v,d:.12,a:.02,pan }); return; }
    if (k==='knock') { this.hit({ f:520,q:3,v:.7*v,d:.09,pan }); this.hit({ type:'lowpass',f:240,v:.6*v,d:.1,pan }); return; }
    this.hit({ type:'lowpass',f:190,v:1.3*v,d:.28,pan,wet:1 }); for (const [f,at] of [[430,0],[690,.012],[1150,.03],[560,.09]]) this.hit({ f:f*(.9+Math.random()*.2),q:6,v:.75*v,d:.13,at,pan,wet:1 }); this.tone({ f:1870,f2:1840,v:.05*v,d:.7,at:.02,pan,wet:1 }); }
  // rideau metallique : cliquetis des lames pendant la montee
  rideau() { this.hit({ f:900,q:2,v:.5,d:.1 }); for (let i=0;i<34;i++) { const t=.08+i*.066+Math.random()*.02; this.hit({ f:1500+Math.random()*1500,q:3,v:.16+Math.random()*.10,d:.06,at:t,wet:1 }); this.hit({ type:'lowpass',f:320,v:.22,d:.08,at:t,wet:1 }); } this.hit({ type:'lowpass',f:200,v:1.1,d:.35,at:2.4,wet:1.2 }); this.hit({ f:1100,q:3,v:.4,d:.12,at:2.4,wet:1.2 }); }
  inter(pan=0) { this.hit({ f:2600,q:4,v:.5,d:.025,pan,wet:.3 }); this.hit({ type:'lowpass',f:520,v:.4,d:.05,at:.01,pan,wet:.3 }); }
  cadre(k,pan) { if (k==='frotte') { this.hit({ f:1100,f2:700,q:2,v:.3,d:.16,a:.03,pan }); this.hit({ f:420,q:3,v:.3,d:.07,at:.13,pan }); return; } if (k==='lache') { this.hit({ f:2900,q:6,v:.35,d:.05,pan }); this.hit({ f:800,f2:500,q:2,v:.2,d:.25,a:.04,pan }); return; } this.hit({ type:'lowpass',f:260,v:1.1,d:.2,pan }); for (const [f,at] of [[620,0],[980,.03],[540,.13],[700,.19]]) this.hit({ f,q:4,v:.55-at*1.5,d:.09,at,pan }); for (let i=0;i<7;i++) this.tone({ f:2400+Math.random()*2600,v:.03,d:.12,at:.01+Math.random()*.09,pan }); }
  froisse(pan) { this.hit({ f:700,f2:300,q:.8,v:.35,d:.7,a:.25,pan }); }
  matelas(pan) { this.hit({ type:'lowpass',f:140,v:1.7,d:.35,pan }); this.hit({ f:480,f2:220,q:.6,v:.8,d:.4,a:.01,pan }); this.hit({ f:1500,q:.5,v:.12,d:.9,a:.05,at:.05,pan }); for (let i=0;i<5;i++) this.tone({ f:310+i*47,f2:290+i*45,v:.02,d:.5,at:.05+i*.05,pan }); }
  chasse(pan) { this.hit({ f:1500,q:4,v:.5,d:.05,pan }); this.hit({ type:'lowpass',f:380,v:.4,d:.08,at:.05,pan }); this.hit({ f:520,f2:1500,q:.6,v:1.0,d:3.2,a:.25,at:.12,pan,wet:.7 }); this.hit({ type:'lowpass',f:300,v:1.0,d:2.6,a:.3,at:.2,pan }); for (let i=0;i<8;i++) this.tone({ f:180+Math.random()*160,f2:90+Math.random()*60,v:.10,d:.16,at:2.2+i*.13+Math.random()*.05,pan }); this.hit({ f:3000,q:1.2,v:.09,d:5.5,a:1.2,at:2.4,pan }); }
  eau(k,pan) { this.hit({ f:520,f2:1900,q:.6,v:.75*k,d:.55,a:.02,pan,wet:1.1 }); this.hit({ type:'lowpass',f:320,v:.6*k,d:.3,a:.01,pan }); for (let i=0;i<9*k;i++) this.tone({ f:600+Math.random()*900,f2:1300+Math.random()*900,v:.035,d:.06,at:.25+Math.random()*.6,pan:(pan||0)+Math.random()*.6-.3,wet:1.6 }); }
  barreau() { this.tone({ f:410+Math.random()*60,v:.10,d:.35,wet:1 }); this.hit({ type:'lowpass',f:420,v:.6,d:.09 }); this.hit({ f:900,f2:1700,q:.8,v:.22,d:.4,a:.05,wet:.9 }); }
  // il monte, il sonne, la porte force
  ascenseur(pan) { this.hit({ f:1900,q:4,v:.45,d:.03 }); this.hit({ type:'lowpass',f:260,v:.9,d:.18,at:.35,pan }); for (const [f,v] of [[49,.20],[98.6,.13],[147,.05],[196,.03]]) { this.tone({ type:'triangle',f:f*.7,f2:f,v:v*.8,d:1.6,a:.3,at:.45,pan }); this.tone({ type:'triangle',f,f2:f*1.02,v,d:5.6,a:1,at:.7,pan }); } this.hit({ f:380,f2:620,q:1.4,v:.30,d:5.4,a:2.4,at:.6,pan }); for (let i=0;i<7;i++) this.hit({ type:'lowpass',f:340,v:.25+i*.05,d:.08,at:1.1+i*.66,pan }); this.hit({ type:'lowpass',f:180,v:1.2,d:.3,at:5.4,pan }); this.tone({ f:1318,v:.16,d:1.6,at:5.7,pan }); this.tone({ f:1046,v:.13,d:1.9,at:6.0,pan }); for (const at of [6.5,7.7,9.0,10.3]) { this.hit({ type:'lowpass',f:170,v:1.4,d:.25,at,pan }); this.hit({ f:640,q:5,v:.5,d:.2,at,pan }); this.tone({ type:'sawtooth',f:92,f2:71,v:.05,d:.55,a:.05,at:at+.05,pan }); } }
  etincelle(pan,v) { this.hit({ type:'highpass',f:2600,v:.55*v,d:.09,pan }); for (let i=0;i<5;i++) this.hit({ f:3000+Math.random()*3000,q:2,v:.35*v*Math.random(),d:.02,at:Math.random()*.22,pan }); this.tone({ type:'square',f:100,v:.05*v,d:.12,pan }); }
  clavier(k) { if (k==='allume') { this.hit({ f:1800,q:3,v:.35,d:.03 }); this.tone({ type:'square',f:880,v:.022,d:.14,at:.12,wet:.2 }); return; } if (k==='erreur') { this.tone({ type:'square',f:220,v:.035,d:.2,wet:.2 }); return; } this.hit({ f:1700+Math.random()*900,q:2.5,v:k==='entree'?.34:.22,d:.03,wet:.25 }); this.hit({ type:'lowpass',f:420,v:k==='entree'?.4:.2,d:.045,at:.008,wet:.25 }); }
  locked() { for (const a of [0,.11,.2]) { this.hit({ f:1300,q:4,v:.35,d:.05,at:a }); this.hit({ type:'lowpass',f:300,v:.4,d:.07,at:a }); } }
  slam() { this.hit({ type:'lowpass',f:150,v:1.5,d:.5,wet:1.2 }); this.hit({ f:900,q:2,v:.4,d:.09,wet:1.2 }); }
  ring(pan,vol,lpf) { if (!this.on) return; const b=this.filt('lowpass',lpf,.4,this.bus(pan,vol,.7)); for (let i=0;i<34;i++) { const t=i*.043; for (const [f,v] of [[1180,.10],[1490,.09],[2960,.05],[4100,.02]]) this.tone({ f:f*(i%2?1:1.012),v,d:i===33?.9:.09,at:t,bus:b }); } }
  drip(pan) { const f=700+Math.random()*900; this.tone({ f,f2:f*1.9,v:.05+Math.random()*.05,d:.07,pan,wet:2.2 }); }
  sting() { this.tone({ type:'sine',f:46,f2:38,v:.5,d:4,a:1.1,wet:.6 }); this.tone({ type:'triangle',f:92.5,f2:88,v:.05,d:4.5,a:1.6,wet:.9 }); this.tone({ type:'triangle',f:98,f2:87,v:.045,d:4.5,a:1.6,wet:.9 }); }
  // image qui accroche autour du cameraman, et ses pas
  accroc(pan,v) { for (let i=0;i<5;i++) this.hit({ f:900+Math.random()*3200,q:2.5,v:.20*v,d:.03+Math.random()*.05,at:i*.055+Math.random()*.03,pan,wet:.15 }); this.hit({ type:'highpass',f:2600,v:.10*v,d:.30,a:.01,pan,wet:.1 }); this.tone({ type:'square',f:52,v:.05*v,d:.28,pan,wet:.1 }); }
  pasLoin(k,pan,v) { if (k==='carpet') { this.hit({ type:'lowpass',f:230,q:.6,v:.55*v,d:.13,pan,wet:.5 }); return; } this.hit({ type:'lowpass',f:320,q:.8,v:.40*v,d:.09,pan,wet:.8 }); this.hit({ f:2100+Math.random()*500,q:1.6,v:.12*v,d:.045,pan,wet:1.2 }); }
  zap() { this.hit({ type:'highpass',f:1800,v:.32,d:.28,a:.002,wet:.1 }); this.tone({ type:'square',f:52,v:.09,d:.25,wet:.1 }); }
  // cassette doree : une boite a musique sur une bande fatiguee
  doree() { if (!this.on) return; this.tape(); const b=this.bus(0,1,1.1), N=[[0,783.99],[.34,987.77],[.68,1174.66],[1.02,987.77],[1.36,880],[1.86,1046.5],[2.20,1318.51],[2.72,1174.66],[3.42,987.77],[3.80,783.99],[4.40,1567.98]]; for (const [t,f] of N) { const w=1+.007*Math.sin(t*3.1), at=1.3+t*1.08; this.tone({ type:'triangle',f:f*w,f2:f*w*.996,v:.085,d:1.5,a:.004,at,bus:b }); this.tone({ type:'sine',f:f*w*4.02,v:.020,d:.35,a:.002,at,bus:b }); this.hit({ f:3800,q:4,v:.03,d:.015,at,bus:b }); } this.tone({ type:'triangle',f:196,f2:195,v:.05,d:3.4,a:.4,at:1.3,bus:b }); this.tone({ type:'triangle',f:146.83,f2:146,v:.05,d:3.6,a:.4,at:4.1,bus:b }); this.hit({ f:2600,q:.5,v:.02,d:6.4,a:.5,at:1.1,wet:.1 }); }
  power() { this.tone({ type:'sawtooth',f:100,f2:58,v:.05,d:.4 }); this.hit({ f:2600,q:2,v:.16,d:.05,at:.46 }); }
  tape() { this.hit({ f:1500,q:2,v:.4,d:.05 }); this.hit({ f:900,q:2,v:.45,d:.07,at:.16 }); this.tone({ type:'sawtooth',f:60,f2:118,v:.03,d:1.4,a:.4,at:.3,wet:.1 }); this.hit({ f:2400,q:.6,v:.06,d:2.2,a:.5,at:.4,wet:.1 }); }
  breath() { for (let i=0;i<4;i++) this.hit({ f:i%2?700:1100,q:1.5,v:.22,d:1.1,a:.45,at:.3+i*1.15,wet:.1 }); this.hit({ f:1400,q:3,v:.4,d:.06,at:5 }); for (let i=0;i<5;i++) this.tone({ f:440,v:.07,d:.42,a:.01,at:5.3+i*.85,wet:.05 }); }
}

return { Sound };
})();
const M_lens = (() => {
// Eau sur l'objectif : un film qui s'ecoule, puis des gouttes qui glissent, fusionnent, laissent une trainee et sechent.
const R = Math.random, rnd = (a,b) => a+(b-a)*R();
class Lens {
  constructor() { this.d=[]; this.film=0; this.front=2; this.foam=0; this.asp=4/3; this.buf=new Float32Array(480*5); this.n=0; }
  add(x,y,r,o={}) { if (this.d.length<470) this.d.push({ x,y,r,v:0,st:1,s:R()*50,hold:rnd(0,1.2),ev:rnd(.0004,.0011),td:0,age:0,...o }); }
  // passage sous la cascade : l'objectif est noye, puis se vide de haut en bas
  soak() { this.film=1; this.front=1.5; this.foam=1; for (const q of this.d) q.r*=.4; const a=this.asp;
    for (let i=0;i<150;i++) this.add(R()*a,R(),rnd(.0035,.011)*(R()<.2?1.4:1),{ late:rnd(.35,1.5) }); for (let i=0;i<30;i++) this.add(R()*a,rnd(.15,1.02),rnd(.017,.034),{ late:rnd(.3,1.7),hold:rnd(0,3.2),ev:rnd(.0009,.0018) }); }
  splash(k=1) { const a=this.asp; for (let i=0;i<34*k;i++) this.add(R()*a,Math.pow(R(),1.5),rnd(.004,.012)); for (let i=0;i<7*k;i++) this.add(R()*a,rnd(.1,.8),rnd(.016,.027)); }
  speck() { this.add(R()*this.asp,R(),rnd(.003,.010)); if (R()<.12) this.add(R()*this.asp,rnd(.3,1),rnd(.016,.021)); }
  get on() { return this.film>.004 || this.foam>.004 || this.d.length>0; }
  update(dt,pitch,sway) {
    if (!this.on) { this.n=0; return; } this.foam*=Math.exp(-dt*3.4); this.front-=dt*(.55+.9*this.film); this.film*=Math.exp(-dt*(this.front<.2?3.2:.62)); if (this.film<.004) this.film=0; const g=Math.cos(pitch), D=this.d, born=[];
    for (const q of D) { if (q.late>0) { q.late-=dt; continue; } q.age+=dt; q.r-=q.ev*dt*(q.r>.016?1.5:1);
      const thr=.0158; if (q.r>thr && g>.25) { q.hold-=dt; if (q.hold<0 && R()<dt*.55) q.hold=rnd(.15,1.1); const go=q.hold>0?.03:1, vt=Math.min(.75,(q.r-thr)*34+.05)*go*g; q.v+=(vt-q.v)*Math.min(1,dt*5); } else q.v*=Math.exp(-dt*6);
      if (q.v>.002) { const dy=q.v*dt; q.y-=dy; q.x+=(Math.sin(q.y*23+q.s)*.10+Math.sin(q.y*61+q.s*3)*.05+sway*.25)*dy; q.td+=dy; q.st+=((1+Math.min(1.5,q.v*3.4))-q.st)*Math.min(1,dt*6);
        if (!q.gap) q.gap=.5; while (q.td>q.r*q.gap) { q.td-=q.r*q.gap; q.gap=R()<.25?rnd(1.2,2.6):rnd(.28,.75); q.r*=.997; born.push([q.x+rnd(-.2,.2)*q.r,q.y+q.r*(.9*q.st)+q.td,q.r*rnd(.16,.46),{ ev:rnd(.0022,.0052),st:1.25,hold:9 }]); } } else if (!q.trail) q.st+=(1-q.st)*Math.min(1,dt*2); }
    for (const b of born) this.add(...b);
    // une goutte qui descend avale celles qu'elle croise
    for (const a of D) if (a.v>.02 && !(a.late>0)) for (const b of D) if (b!==a && b.r>0 && !(b.late>0) && b.y<a.y+a.r*.3) { const dx=a.x-b.x, dy=a.y-b.y, l=(a.r+b.r)*.72; if (dx*dx+dy*dy<l*l && a.r>=b.r) { a.r=Math.min(.042,Math.cbrt(a.r**3+b.r**3)); b.r=0; } }
    this.d=D.filter(q => q.r>.0017 && q.y>-.08); let k=0; for (const q of this.d) { if (q.late>0) continue; this.buf.set([q.x/this.asp*2-1,q.y*2-1,q.r*Math.min(1,.4+q.age*4),q.st,q.s],k*5); if (++k>=480) break; } this.n=k;
  }
}

return { Lens };
})();
const M_ordi = (() => {
// L'ordinateur des bureaux : un DOS minuscule. Tous les postes partagent le meme ecran.
const L=640, H=480, COL=42, LIG=13;
const LISEZ=['Poste 14. Merci de ne pas éteindre','la lumière en partant.','','Le dossier MYSTERY n’est pas à nous.'];
const DISQUE={ 'LISEZMOI.TXT':LISEZ, 'LIGHTSON.EXE':'on', 'LIGHTSOFF.EXE':'off', 'SONNERIE.EXE':'tel', 'MYSTERY':{ 'DONTRUN.EXE':'ombre' }, 'SORTIE':null };
DISQUE.SORTIE={ 'SORTIE':null }; DISQUE.SORTIE.SORTIE=DISQUE.SORTIE; // un dossier qui ne mene qu'a lui-meme
class Ordi {
  // lancer(nom) : effet d'un programme, renvoie la ligne a afficher
  constructor(lancer,son) { this.lancer=lancer; this.son=son; this.c=document.createElement('canvas'); this.c.width=L; this.c.height=H; this.reset(); }
  reset() { this.chemin=[]; this.t=['HS-DOS 5.0','DIR : programmes   ESC : quitter','']; this.s=''; this.on=false; this.sale=true; }
  get invite() { return 'C:\\'+this.chemin.join('\\')+'>'; }
  get rep() { return this.chemin.reduce((d,k)=>d[k],DISQUE); }
  dire(...l) { for (const x of l) { let s=x; do { this.t.push(s.slice(0,COL)); s=s.slice(COL); } while (s); } this.t=this.t.slice(-60); this.sale=true; }
  touche(k) { if (k==='Enter') { const s=this.s; this.s=''; this.dire(this.invite+s); this.son('entree'); return this.executer(s.trim()); } this.son('touche'); if (k==='Backspace') this.s=this.s.slice(0,-1); else if (k.length===1 && this.s.length<28) this.s+=k; this.sale=true; }
  // renvoie 'quitter' quand il faut rendre la main
  executer(s) { if (!s) return; const [mot,...r]=s.split(/\s+/), c=mot.toUpperCase(), arg=r.join(' ').toUpperCase(), D=this.rep;
    if (c==='EXIT'||c==='ESC'||c==='QUIT') return 'quitter'; if (c==='CLS'||c==='CLEAR') { this.t=[]; this.sale=true; return; }
    if (c==='DIR'||c==='LS') { const n=Object.keys(D); this.dire('',...n.map(k=>{ const [a,e='']=k.split('.'); return a.padEnd(12)+(typeof D[k]==='object'&&!Array.isArray(D[k])?'<REP>':e); }),'   0 octets libres',''); return; }
    if (c==='HELP'||c==='AIDE'||c==='?') { this.dire('DIR ou LS     voir le contenu','CD nom, CD ..  changer de dossier','TYPE nom      lire un texte','CLS           effacer','EXIT ou ESC   quitter','Le nom d’un programme le lance.'); return; }
    if (/^CD(\.\.|\\)?$/.test(c)) { const a=c.length>2?c.slice(2):arg; if (!a) this.dire(this.invite.slice(0,-1)); else if (a==='\\'||a==='/') this.chemin=[]; else for (const k of a.split(/[\\/]/).filter(Boolean)) { if (k==='..') this.chemin.pop(); else { const d=this.rep[k]; if (d && typeof d==='object' && !Array.isArray(d) && this.chemin.length<6) this.chemin.push(k); else { this.dire('Dossier introuvable'); break; } } } this.sale=true; return; }
    if (c==='TYPE'||c==='CAT'||c==='MORE') { const f=D[arg]||D[arg+'.TXT']; if (Array.isArray(f)) this.dire(...f); else this.dire(f?'Fichier illisible':'Fichier introuvable'); return; }
    let d=D; const p=c.split(/[\\/]/).filter(x=>x&&x!=='C:'), f=p.pop(); if (/^(C:)?[\\/]/.test(c)) d=DISQUE; for (const k of p) d=d&&d[k]; const v=d&&typeof d==='object'?(d[f]??d[f+'.EXE']??d[f+'.TXT']):null;
    if (Array.isArray(v)) this.dire(...v); else if (typeof v==='string') { const [m,q]=this.lancer(v); if (m) this.dire(m); return q; } else if (v) this.dire('C’est un dossier. Essaie CD '+f); else { this.son('erreur'); this.dire('Commande ou fichier introuvable'); } }
  // redessine si besoin ; renvoie vrai si l'image a change
  dessiner(temps) { const cur=(temps*2|0)%2, k=this.on?cur:2; if (!this.sale && this.k===k) return false; this.k=k; this.sale=false; const x=this.c.getContext('2d'); x.fillStyle='rgb(5,14,9)'; x.fillRect(0,0,L,H); x.font='36px VT323, "DejaVu Sans Mono", monospace'; x.textBaseline='top'; x.fillStyle='rgb(120,255,165)'; const l=[...this.t.slice(-(LIG-1)),this.invite+this.s+(k===1?'':'_')]; const w=x.measureText('M').width; l.forEach((s,i)=>{ for (let k=0;k<s.length;k++) if (s[k]!==' ') x.fillText(s[k],16+k*w,8+i*35.5); }); /* lettre par lettre : pas de ligatures */ return true; }
}

return { Ordi };
})();
const M_gestes = (() => {
// Ce que le joueur peut toucher en plus des portes et des cassettes : lumieres, tableaux, ascenseurs, matelas, miroir, chasse d'eau,
// bouee, echelles, fontaine, ordinateurs. L'etat est porte par chaque lieu (inst) et repart a zero avec le monde.
const { CADRES, MIROIR, FONTAINE, ORDIS } = M_objets;
const { Ordi } = M_ordi;
const { apparition } = M_world;
const { sin, cos, hypot, PI, abs, min, max, random, asin } = Math;
const alea=(a,b)=>a+(b-a)*random(), clamp=(v,a,b)=>max(a,min(b,v)), doux=t=>t*t*(3-2*t);
// matrices 4x4 en colonnes
const mul=(a,b)=>{ const o=new Float32Array(16); for (let i=0;i<4;i++) for (let j=0;j<4;j++) { let s=0; for (let k=0;k<4;k++) s+=a[k*4+j]*b[i*4+k]; o[i*4+j]=s; } return o; };
const tr=(x,y,z)=>new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]);
const autour=([x,y,z],an,p)=>{ const c=cos(an), s=sin(an), k=1-c, R=new Float32Array([c+x*x*k,y*x*k+z*s,z*x*k-y*s,0, x*y*k-z*s,c+y*y*k,z*y*k+x*s,0, x*z*k+y*s,y*z*k-x*s,c+z*z*k,0, 0,0,0,1]); return mul(tr(...p),mul(R,tr(-p[0],-p[1],-p[2]))); };
const INTER=[-.36,1.2,0], BOUTONS=[0,1.12,0], CHASSE=[-2.75,.7,2.35], ECHELLES=[1,-1], BASE=[-2,0,1.1];
class Gestes {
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

return { Gestes };
})();
const M_main = (() => {
const { Engine, QUALITY, app, inv, through } = M_engine;
const { buildWorld, rules, ORDER, NAMES, TAPES } = M_world;
const { Sound } = M_audio;
const { Lens } = M_lens;
const { Mannequins } = M_mannequins;
const { Gestes } = M_gestes;
const { Cameraman } = M_cameraman;
const { DOREE } = M_doree;
const $ = s => document.querySelector(s); const canvas = $('#c');
const store = { get(){ try { return JSON.parse(localStorage.getItem('hors-saison')||'{}'); } catch { return {}; } }, set(v){ try { localStorage.setItem('hors-saison',JSON.stringify(v)); } catch {} } };
const opt = Object.assign({ ca:true, crt:true, gl:true, bob:true, osd:true, ratio:true, sens:1, vol:.8, q:null }, store.get());
const G = window.G = { pos:[0,0,0], yaw:0, pitch:0, vel:[0,0], keys:{}, state:'load', time:0, zoom:0, bobT:0, msg:null, opt };
let eng, I, mann, ges, film; const snd = G.snd = new Sound(), lens = G.lens = new Lens(); G.app = app;
const save = { get(){ try { return JSON.parse(localStorage.getItem('hors-saison-cassettes')||'[]'); } catch { return []; } }, set(){ try { localStorage.setItem('hors-saison-cassettes',JSON.stringify([...G.found])); } catch {} } };
G.fini = (()=>{ try { return !!localStorage.getItem('hors-saison-fini'); } catch { return false; } })();
G.metro = (()=>{ try { return !!localStorage.getItem('hors-saison-metro'); } catch { return false; } })(); // station cachee deja decouverte
// parties finies : comptees en quittant le quatrieme lieu, avant meme l'ecran de fin
G.parties = (()=>{ try { return Math.max(+localStorage.getItem('hors-saison-parties')||0, G.fini?1:0); } catch { return 0; } })(); G.fini ||= G.parties>0;
const compter = () => { if (G.compte) return; G.compte=true; G.parties++; G.fini=true; try { localStorage.setItem('hors-saison-parties',G.parties); localStorage.setItem('hors-saison-fini','1'); } catch {} };
// « Fin de bande » vue une fois : le joueur est desormais la silhouette, dans le miroir, et il croise le cameraman. index.html#bande l'active pour essayer.
const debloquer = () => { G.bande=true; try { localStorage.setItem('hors-saison-bande','1'); } catch {} eng?.preparer?.(); };
// lieux ou le cameraman a ete approche ; au quatrieme, il rend la camera
G.approches = new Set((()=>{ try { return JSON.parse(localStorage.getItem('hors-saison-approches')||'[]').filter(s=>ORDER.includes(s)); } catch { return []; } })()); G.noter = () => { try { localStorage.setItem('hors-saison-approches',JSON.stringify([...G.approches])); } catch {} };
const vieux = (()=>{ try { const v=localStorage.getItem('hors-saison-bande'); G.bande=v==='1'; if (v===null) localStorage.setItem('hors-saison-bande','0'); return v===null; } catch { G.bande=false; return false; } })(); if (location.hash==='#bande') debloquer();
// neuvieme cassette, doree : un bonus, qui ne compte ni dans les huit ni pour les fins
G.doree = (()=>{ try { return localStorage.getItem('hors-saison-doree')==='1'; } catch { return false; } })();
function placerDoree() { const c=eng.cells.uStation, [x,,z]=DOREE.p, C=Math.cos(DOREE.yaw), S=Math.sin(DOREE.yaw), q=(a,b)=>[x+C*a+S*b,z-S*a+C*b], P=[q(-.052,-.013),q(.052,-.013),q(.052,.013),q(-.052,.013)]; c.cols=c.cols.filter(s=>!s.doree); I.station.doree=!G.doree; if (!G.doree) for (let i=0;i<4;i++) c.cols.push(Object.assign([...P[i],...P[(i+1)%4],0,.187],{ doree:1 })); }
// recommencer : tout est oublie sauf les reglages
const effacer = () => { G.found.clear(); G.approches.clear(); G.parties=0; G.fini=G.metro=G.bande=G.doree=false; for (const k of ['cassettes','parties','fini','metro','bande','approches','doree']) try { localStorage.removeItem('hors-saison-'+k); } catch {} };
G.found = new Set(save.get().filter(i => i>=0 && i<TAPES.length)); if (vieux && G.fini && G.found.size===TAPES.length) debloquer(); // sauvegarde d'avant ce drapeau, une seule fois
const fail = e => { console.error(e); $('#bar').hidden = true; $('#status').textContent = /WebGL|EXT_/.test(e.message) ? 'Ce navigateur ne peut pas afficher le jeu : WebGL 2 est désactivé ou absent.' : 'Le chargement a échoué. Recharge la page pour réessayer. (' + e.message + ')'; };
async function boot() {
  eng = G.eng = new Engine(canvas); if (!QUALITY[opt.q]) opt.q = /Apple/i.test(eng.gpu) ? 'm5' : 'rtx'; syncUI();
  await eng.load('dist/', p => { $('#fill').style.width = (p*100).toFixed(1)+'%'; $('#status').textContent = 'Rembobinage… '+Math.round(p*100)+' %'; }, opt.q);
  eng.cells.mShop.spots.tv=[3.35,.95,3.95]; eng.cells.mShop.tvGlow=.72; eng.cells.eHome.tvGlow=.5; mann=G.mann=eng.props=new Mannequins(eng,collide,propSound);
  ges=G.gestes=new Gestes({ G, snd, collide, floorAt, pan:panOf, ripple:onde }); ges.saisie=saisie; film=G.film=new Cameraman({ G, eng, snd, collide, floorAt, taille, pan:panOf, graphe:()=>I, say:(t,d)=>say(t,d), finir:()=>finish('rendre'), bande:()=>{ if (opt.gl) gl.ev={ t:0, k:'band', d:2.2 }; } }); if (G.bande) eng.preparer();
  reset(); G.state = 'menu'; document.body.dataset.state = 'menu'; $('#status').textContent = ''; last = performance.now(); if (!window.NOLOOP) requestAnimationFrame(loop);
}
function reset(space='hotel') { I = G.I = buildWorld(G.found,G.parties); G.compte=false; ges.reset(); film.reset(); placerDoree(); eng.setRideau(0); if (eng.tele.reset()) eng.teleUpdate(); G.done = new Set(); go(space); G.time0 = G.time; G.end = null; G.flash = 0; G.sub = null; G.wb = null; lens.d=[]; lens.film=lens.foam=0; }
function go(space) { if (space==='metro') I.ouvrirMetro(); const [x,p,y]=I.start[space]; G.inst=x; G.pos=[...p]; G.yaw=y; G.syaw=undefined; G.y=undefined; G.pitch=-.03; G.vel=[0,0]; G.crossed=null; I.fig=null; G.t0=G.time; G.wb=null; G.near=0; G.said=0; G.runLock=false; ges.quitter(); ges.zoom=0; ges.monte=null; ges.fin=0; }
G.reset = reset; G.go = go;
// ce qui se passe quand le monde bouge
G.event = (k,a) => { if (k==='metro' && !G.metro) { G.metro=true; try { localStorage.setItem('hors-saison-metro','1'); } catch {} G.msg=['LIEU CACHÉ : AJOUTÉ AU MENU',G.time+4.5]; syncUI(); } if (k==='slam') snd.slam(); if (k==='power') snd.power(); if (k==='figure') snd.sting(); if (k==='vanish') { snd.zap(); if (opt.gl) gl.ev={ t:.12, k:'tear', d:.5 }; } if (k==='traverse') { const n=G.done.size; if (n>=4) compter(); say(n<4?`${NAMES[a]} : ${n} lieu${n>1?'x':''} sur 4`:'', 4); syncUI(); } };
const say = (t,d=6) => { G.sub = t ? [t,G.time+d] : null; };
// ---------- deplacement
const RP = .27, EYE = 1.62;
function floorAt(c,x,z,y,inst) { let b = -1e9; for (const f of inst?.sols?[...c.floors,...inst.sols]:c.floors) if (x>=f[0]-.02 && x<=f[2]+.02 && z>=f[1]-.02 && z<=f[3]+.02) { const t = f[6] ? (z-f[1])/(f[3]-f[1]) : (x-f[0])/(f[2]-f[0]); const h = f[4]+(f[5]-f[4])*Math.max(0,Math.min(1,t)); if (h<=y+.45 && h>b) b = h; } return b; }
// station de metro : plus on approche des voies ou des extremites, plus on rapetisse, et le pas avec. On avance toujours, on n'arrive jamais.
function taille(inst,p) { const e=eng.cells[inst.type].ech; if (!e) return 1; const f=v=>Math.max(0,Math.min(1,v))**1.5; return Math.max(1e-5,Math.min(f((e.bord-p[0])/e.dx),f((e.lz-Math.abs(p[2]))/e.dz))); }
const PETIT=.003; // 5 mm : en dessous, on ne rapetisse plus ; on n'avance presque plus, mais le grain du sol continue de defiler (eng.tapis)
function collide(inst,p,R=RP,all=false,e=1) { const c = eng.cells[inst.type]; const segs = inst.sansCols ? c.cols.filter((_,i)=>!inst.sansCols.includes(i)) : [...c.cols]; for (const q of c.portals) if (all || !eng.isOpen(inst,q) || (q.kind==='rideau' && inst.rideau<.8) || (inst.doors[q.name] && inst.doors[q.name].open<.55)) { const a = Math.cos(q.yaw)*q.w/2, b = -Math.sin(q.yaw)*q.w/2, k = .07, nx = Math.sin(q.yaw)*k, nz = Math.cos(q.yaw)*k; segs.push([q.p[0]-a-nx,q.p[2]-b-nz,q.p[0]+a-nx,q.p[2]+b-nz,q.p[1],q.p[1]+(q.kind==='rideau'?2.6:q.h)]); } // rideau baisse : son ouverture ne fait que 12 cm, mais il bloque sur toute sa hauteur
  for (let it=0;it<4;it++) for (const s of segs) { if (s[5]<p[1]+.45*e || s[4]>p[1]+1.7*e) continue; const dx=s[2]-s[0], dz=s[3]-s[1], l2=dx*dx+dz*dz||1e-9; const t=Math.max(0,Math.min(1,((p[0]-s[0])*dx+(p[2]-s[1])*dz)/l2)); const ex=p[0]-s[0]-dx*t, ez=p[2]-s[1]-dz*t, d=Math.hypot(ex,ez); if (d<R && d>1e-6) { p[0]+=ex/d*(R-d); p[2]+=ez/d*(R-d); } } }
const WALK = 2.625, RUN = 5.55;
function move(dt) {
  const k = G.keys; let fx=(k.KeyD||k.ArrowRight?1:0)-(k.KeyA||k.ArrowLeft?1:0), fz=(k.KeyW||k.ArrowUp?1:0)-(k.KeyS||k.ArrowDown?1:0); if (G.stick) { fx+=G.stick[0]; fz-=G.stick[1]; } const l=Math.hypot(fx,fz); if (l>1) { fx/=l; fz/=l; }
  const c0=eng.cells[G.inst.type]; G.wet=c0.water && G.pos[1]<c0.water.y-.1; const run=G.runLock||k.ShiftLeft||k.ShiftRight; let te=taille(G.inst,G.pos); const s=Math.sin(G.yaw), c=Math.cos(G.yaw); if (te<.95 && taille(G.inst,[G.pos[0]+(fx*c-fz*s)*.002,0,G.pos[2]+(-fx*s-fz*c)*.002])>te) te=Math.max(te,PETIT)*(1+.8*(1-te)); /* on revient plus vite qu'on ne s'eloigne */ if (c0.ech) { const r=Math.max(.5,Math.min(2,te/(G.te||te))); G.vel[0]*=r; G.vel[1]*=r; } G.te=te; /* l'elan suit la taille */ const sp=(run?RUN:WALK)*(G.wet?.62:1)*te; const tx=(fx*c-fz*s)*sp, tz=(-fx*s-fz*c)*sp; G.veut=[tx,tz]; if (ges.echelle(dt)) return; const a=1-Math.exp(-dt*9); G.vel[0]+=(tx-G.vel[0])*a; G.vel[1]+=(tz-G.vel[1])*a;
  const n=Math.max(1,Math.ceil(Math.hypot(...G.vel)*dt/(.09*Math.max(te,PETIT)))); const av=[G.pos[0],G.pos[2]], li=G.inst; for (let i=0;i<n;i++) step(dt/n); if (te<PETIT && li===G.inst) { const v=Math.hypot(...G.vel)*dt, r=v>0?Math.min(1,Math.hypot(G.pos[0]-av[0],G.pos[2]-av[1])/v):0, k=(PETIT/te-1)*dt*r, T=eng.tapis||(eng.tapis=[0,0]); T[0]+=G.vel[0]*k; T[1]+=G.vel[1]*k; } // tapis roulant : le sol defile, le but reste ou il est
  G.stride=(G.stride||0)+Math.hypot(...G.vel)*dt/te; if (G.stride>(run?1.575:1.11)*(G.wet?.85:1)) { G.stride=0; snd.step(G.wet?'water':c0.step,run); if (G.wet) ripple(.8); }
}
const onde=(x,z,a)=>{ const R=G.rip||(G.rip=new Float32Array(16)); G.ri=((G.ri||0)+1)%4; R.set([x,z,G.time,a],G.ri*4); };
function ripple(a) { const R=G.rip||(G.rip=new Float32Array(16)); G.ri=((G.ri||0)+1)%4; R.set([G.pos[0],G.pos[2],G.time,a],G.ri*4); }
function step(dt) {
  const p0=[...G.pos], p=[G.pos[0]+G.vel[0]*dt,G.pos[1],G.pos[2]+G.vel[1]*dt]; const te=Math.max(PETIT,taille(G.inst,p0)); mann.contact(G.inst,p,G.vel); collide(G.inst,p,RP*te,false,te); const c=eng.cells[G.inst.type];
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
  for (const q of c.portals) if (q.kind==='door' && !G.inst.hide?.[q.name] && !(q.cache && !G.inst.links[q.name])) test(q.p,1.5,{ q }); if (G.inst.variants.includes('tape')) test(c.spots.tape,1.7,{ tape:1, pr:.6, cs:.8 }); if (G.inst.props && G.pos[1]<1.2) for (const m of G.inst.props) if (!m.st) test([m.x,0,m.z],1.25,{ mann:m, cs:.8 }); if (c.spots.tv) test(c.spots.tv,1.75,{ tv:1, pr:.2, cs:.86 }); if (G.inst.rideau===0 && !G.inst.rideauTo) test([-3.57,0,Math.max(7.6,Math.min(13.4,G.pos[2]))],1.4,{ rideau:1, cs:.6 }); if (G.inst===I.tele) { const k=eng.tele.pick([G.pos[0],G.pos[1]+EYE,G.pos[2]],G.yaw,G.pitch); if (k>=0) return { tele:k }; } if (c.spots.phone) test(c.spots.phone,1.6,{ phone:1, pr:.4, cs:.8 }); ges.cibles(test); film.cible(test); if (G.inst.doree && G.taille<.25) test(DOREE.p,.10+1.2*G.taille,{ doree:1, pr:1, cs:.4 }); return best; }
const label = t => ges.label(t) || (t.camera ? 'E  PRENDRE LA CAMÉRA' : t.doree ? 'E  PRENDRE LA CASSETTE DORÉE' : t.tape ? 'E  PRENDRE LA CASSETTE' : t.phone ? 'E  DÉCROCHER' : t.mann ? 'E  POUSSER' : t.rideau ? 'E  LEVER LE RIDEAU' : t.tele!==undefined ? (eng.tele.tv[t.tele].on ? 'E  ÉTEINDRE LA TÉLÉ' : 'E  ALLUMER LA TÉLÉ') : t.tv ? (G.inst.tvOff ? 'E  ALLUMER LA TÉLÉ' : 'E  ÉTEINDRE LA TÉLÉ') : G.inst.doors[t.q.name]?.to ? 'E  FERMER' : 'E  OUVRIR');
const c0=()=>eng.cells[G.inst.type];
function act() { if (G.ordi) return; const t=target(); if (!t) { ges.eclabousser(); return; } if (ges.agir(t)) return; if (t.camera) { film.prendre(); return; } if (t.doree) { G.doree=true; try { localStorage.setItem('hors-saison-doree','1'); } catch {} placerDoree(); snd.doree(); say(DOREE.mot,11); G.msg=['CASSETTE DORÉE',G.time+4]; if (opt.gl) gl.ev={ t:0, k:'band', d:1.6 }; syncUI(); return; }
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
  if (c.env==='metro') { G.rm=(G.rm??9)-dt; if (G.rm<0) { G.rm=38+Math.random()*45; snd.rame(Math.random()*1.6-.8); } if (c.tone==='couloir') { G.dr=(G.dr??1)-dt; if (G.dr<0) { G.dr=1.2+Math.random()*5; snd.drip(Math.random()*1.6-.8); } } }
  G.rg=(G.rg??3)-dt; if (G.rg<0) { G.rg=5.4; if (c.env==='office' && !(G.answered && G.time-G.answered<70)) { const [k,p]=I.phoneDist.get(G.inst)||[]; if (k!==undefined) { const q=p?c.pi[p].p:c.spots.phone; const [pan,d]=panOf(q); const dd=k*7+d; snd.ring(pan,1.15/(1+dd*.085),Math.max(420,5200/(1+dd*.12))); } }
    else if (c.env==='hotel') { I.hr=(I.hr??-8)+1; if (I.hr>=0 && I.hr<5) { const near=G.inst===I.tee?c.spots.phone:null; const l=near?null:Object.entries(G.inst.links).find(([,v])=>v[0]===I.tee); if (near||l) { const [pan,d]=panOf(near||c.pi[l[0]].p); snd.ring(pan,.9/(1+d*.12),near?4200:1500); } else I.hr=-1; } if (I.hr>=5) I.hr=-14; } } }
// ---------- fins
function endings(dt) { const t=G.inst.type; if (t!=='eOut' && t!=='eHome') { G.endT=0; return; } if (G.state!=='play') return; G.endT+=dt; if (t==='eOut') { const k=Math.max(0,Math.max((G.pos[2]-7)/9,(G.endT-16)/7)); G.flash=Math.min(1.4,k*k*1.4); if (G.flash>=1.3) finish('out'); } else { const d=Math.hypot(G.pos[0],G.pos[2]-4.4); if (d<2.2 || G.endT>30) G.near=(G.near||0)+dt; if (G.near>1.5 && !G.said) { G.said=1; say('C’était toi, depuis le début.',6); if (opt.gl) gl.ev={ t:0,k:'band',d:3 }; } if (G.near>8) finish('home'); } }
function finish(k) { compter(); if (k==='home') debloquer(); syncUI(); G.end=k; G.state='end'; document.body.dataset.state='end'; document.exitPointerLock?.(); G.keys={}; const s=Math.floor(G.time-G.time0); $('#autre').hidden=k!=='rendre'; if (k==='rendre') { G.approches.clear(); G.noter(); syncUI(); $('#endT').textContent='Rendre la caméra'; $('#endP').textContent='Il l’a posée entre vous, et il t’a regardé. Personne ne l’avait regardé depuis le 23 décembre 1994. Le voyant est rouge, le compteur repart de zéro. À sa place, il fait noir maintenant. Il faut bien que quelqu’un filme.'; $('#more').textContent='Garder la caméra'; snd.space('home'); return; } $('#endT').textContent=k==='out'?'Dehors':'Fin de bande'; $('#endP').textContent=k==='out'?`Tu es sorti, en ${Math.floor(s/60)} min ${s%60} s. Il n’y a personne sur le parking, et le brouillard ne se lève pas. Tu as ${G.found.size} cassette${G.found.size>1?'s':''} sur ${TAPES.length} : la bande continue ailleurs, pour qui les a toutes.`:`Huit cassettes, et la même main sur chacune. Celui que tu apercevais au bout des couloirs tenait la caméra. Il cherchait la sortie, lui aussi.`; $('#more').textContent=k==='out'?'Y retourner':'Rembobiner'; snd.space(k); }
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
  G.calm=G.state==='play' && G.time-G.t0>12; if (I.closing && I.closing[0]===G.inst) I.closing[0].doors.back.used=false; rules(I,G,eng.frame||0,dt); mann.update(I.all,dt); ges.update(dt); film.update(dt); for (const x of I.wings) if (x.rideauTo && x.rideau<1) { x.rideau=Math.min(1,x.rideau+dt/2.4); const k=x.rideau; eng.setRideau(k*k*(3-2*k)); } eng.ombre.update(I.all,dt); for (const x of I.all) if (x.tvOff!==undefined) { const to=x.tvOff?0:1; x.tv=x.tv??1; x.tv+=Math.max(-dt*3.2,Math.min(dt*2.2,to-x.tv)); } sounds(dt); 
  const te=Math.max(PETIT,taille(G.inst,G.pos)), sp=Math.min(7,Math.hypot(...G.vel)/(cc0().ech?Math.max(G.te||1,1e-6):1)); G.taille=te; G.bobT+=dt*(1.1+sp*1.57)*(sp>.1?1:0); G.zoom+=((G.zoomTo?1:0)-G.zoom)*(1-Math.exp(-dt*3)); if (G.syaw===undefined) { G.syaw=G.yaw; G.spitch=G.pitch; } const k=1-Math.exp(-dt*(opt.bob?16:60)); G.syaw+=(G.yaw-G.syaw)*k; G.spitch+=(G.pitch-G.spitch)*k; G.y=G.y===undefined?G.pos[1]:G.y+(G.pos[1]-G.y)*(1-Math.exp(-dt*10)); G.shake=Math.max(0,(G.shake||0)-dt);
  const b=opt.bob?1:0, a=Math.min(1,sp/1.7), t=G.time, hz=1-G.zoom*.55; const bx=Math.sin(G.bobT*2.3)*.016*a*b, by=(Math.abs(Math.sin(G.bobT*2.3))-.5)*.034*a*b; const c=Math.cos(G.syaw), s=Math.sin(G.syaw);
  const cam={ inst:G.inst, near:te>.9?.02:Math.min(.04,.12*te), eye:[G.pos[0]+bx*c*te,G.y+(EYE+by+noise(t*.7,3)*.006*b)*te,G.pos[2]-bx*s*te], yaw:G.syaw+noise(t*.55,1)*.011*b*hz+(G.shake?Math.sin(t*46)*.004*G.shake*3:0), pitch:G.spitch+noise(t*.6,5)*.009*b*hz+Math.sin(G.bobT*4.6)*.0035*a*b, roll:noise(t*.4,8)*.007*b+Math.sin(G.bobT*2.3)*.004*a*b, fov:(62-42*G.zoom+(1-G.zoom)*(47*grandAngle(te)+vertige(te,dt)))*Math.PI/180, time:G.time };
  // le balancement ne doit pas faire passer l'oeil de l'autre cote d'un passage avant le corps
  for (const q of eng.cells[G.inst.type].portals) if (eng.isOpen(G.inst,q)) { const nx=Math.sin(q.yaw), nz=Math.cos(q.yaw), x=cam.eye[0]-q.p[0], z=cam.eye[2]-q.p[2], d=x*nx+z*nz; if (d>-.004 && d<.1 && Math.abs(x*nz-z*nx)<q.w/2) { cam.eye[0]-=nx*(d+.004); cam.eye[2]-=nz*(d+.004); } }
  ges.camera(cam);
  if (G.state==='menu' && !G.keepView) { cam.yaw=G.yaw+Math.sin(t*.09)*.32; }
  const cc=eng.cells[G.inst.type]; if (cc.ech) cc.hazeD=.006*(1+2.4*Math.log10(1/te)); const wb=cc.wb||[1,1,1]; G.wb=G.wb?G.wb.map((v,i)=>v+(wb[i]-v)*(1-Math.exp(-dt*1.3))):[...wb]; G.exp=G.exp?G.exp+(cc.exp-G.exp)*(1-Math.exp(-dt*2)):cc.exp;
  cam.rip=G.rip; if (cc.refl!=null) cam.reflY=G.pos[1]>2?floorAt(cc,G.pos[0],G.pos[2],G.pos[1]):cc.refl; G.cam=cam;
  if (G.inst.live) { const f=[-Math.sin(G.syaw),-Math.cos(G.syaw)], cl=(v,a,b)=>Math.max(a,Math.min(b,v)); cam.tv={ inst:G.inst, eye:[cl(G.pos[0]-f[0]*1.9,-2.35,2.35),1.95,cl(G.pos[2]-f[1]*1.9,.2,5)], yaw:G.syaw, pitch:-.17, fov:1.15, me:{ yaw:G.syaw, p:[G.pos[0],0,G.pos[2]] } }; }
  else { const tv=film.vue(cam); if (tv) cam.tv=tv; }
  lens.asp=eng.rw/eng.rh||4/3; lens.update(dt,G.spitch,Math.sin(G.bobT*2.3)*a); size(); osd(); glitch(dt); eng.render(cam,{ lens, ca:opt.ca, crt:opt.crt, osd:opt.osd, gl, npc:film.a, wb:G.wb, exp:G.exp, flash:G.flash||0 },dt);
}
G.frame = frame;
// la perspective s'ouvre a mesure qu'on rapetisse, a l'inverse d'un zoom : 62 degres a taille normale, 109 a 5 mm
function grandAngle(te) { const k=Math.log(1/te)/Math.log(1/PETIT); return k*(1.55-.55*k); }
// tant que la taille change, la perspective se tend encore un peu, puis revient
function vertige(te,dt) { const v=dt>1e-4?Math.max(-1.6,Math.min(2.2,Math.log((G.tv||te)/te)/dt)):0; G.tv=te; return G.vt=(G.vt||0)+((G.inst.type==='uStation'?v*6.5:0)-(G.vt||0))*(1-Math.exp(-dt*2.5)); }
function cc0() { return eng.cells[G.inst.type]; }
function loop(now) { requestAnimationFrame(loop); const dt=Math.min(.05,(now-last)/1000); last=now; if (G.state==='load'||G.busy||document.hidden) { if (document.hidden) snd.ctx?.suspend?.(); return; } if (snd.ctx?.state==='suspended' && G.state!=='load') snd.ctx.resume(); frame(dt);
  // si la machine peine, on baisse la definition interne plutot que la fluidite
  if (dt<.049) { G.ema=(G.ema||.016)*.96+dt*.04; if ((G.slow=G.ema>.026?(G.slow||0)+dt:0)>2 && (G.scale||1)>.6) { G.scale=(G.scale||1)*.85; G.slow=0; G.ema=.016; } } }
// ---------- commandes
function play() { if (G.state==='load') return; try { snd.start(); snd.set(opt.vol); } catch (e) { console.warn('son',e); } if (G.state==='menu' && !G.t0) G.t0=G.time; G.state='play'; document.body.dataset.state='play'; if (!matchMedia('(pointer:coarse)').matches) { const r=canvas.requestPointerLock?.(); r?.catch?.(()=>{ G.nolock=true; }); } }
function pause() { if (G.state!=='play') return; ges.quitter(); G.state='menu'; G.keys={}; document.body.dataset.state='menu'; $('#play').textContent='Reprendre'; document.exitPointerLock?.(); syncUI(); }
$('#play').onclick=play; $('#again').onclick=()=>$('#sur').showModal(); $('#non').onclick=()=>$('#sur').close(); $('#oui').onclick=()=>{ $('#sur').close(); effacer(); reset(); syncUI(); play(); }; $('#autre').onclick=()=>{ reset(); syncUI(); play(); }; $('#more').onclick=()=>{ if (G.end==='rendre') { G.bande=false; try { localStorage.setItem('hors-saison-bande','0'); } catch {} } if (G.end!=='out') { G.found.clear(); save.set(); } reset(); syncUI(); play(); };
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
  if (G.ordi) { if (e.metaKey||e.ctrlKey) return; const k=e.key; if (k==='Enter'||k==='Escape'||((k==='Backspace'||k.length===1)&&document.activeElement!==champ)) { e.preventDefault(); if (k==='Escape') G.sorti=performance.now(); if (k!=='Escape'||!e.repeat) ges.touche(k); } return; } if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat && (e.code==='KeyE'||e.code==='Enter')) act(); if (e.code==='KeyF' && !e.repeat && !e.metaKey && !e.ctrlKey) film.hanter(); if (e.code==='KeyC') G.zoomTo=true; if (/^Shift/.test(e.code) && !e.repeat) { const n=performance.now(); if (n-shiftAt<400 && shiftTap) { G.runLock=!G.runLock; G.msg=[G.runLock?'COURSE VERROUILLÉE':'MARCHE',G.time+1.4]; shiftAt=-1e9; } else shiftAt=n; shiftTap=false; } if (e.code==='Escape') pause(); if (!e.repeat) { const h={ Digit1:'ca', Digit2:'crt', Digit3:'gl' }[e.code]; if (h) { opt[h]=!opt[h]; G.msg=[({ ca:'ABERRATION',crt:'FILTRE TV',gl:'GLITCHS' })[h]+(opt[h]?' : OUI':' : NON'),G.time+1.4]; syncUI(); store.set(opt); } } G.keys[e.code]=true; }); addEventListener('keyup',e=>{ G.keys[e.code]=false; if (/^Shift/.test(e.code)) shiftTap=performance.now()-shiftAt<250; if (e.code==='KeyC') G.zoomTo=false; }); addEventListener('blur',()=>{ G.keys={}; });
// tactile : pouce gauche = marcher, droit = regarder, toucher bref = agir
const T={}; canvas.addEventListener('touchstart',e=>{ if (G.state!=='play') return; e.preventDefault(); if (G.ordi) { ges.quitter(); return; } if (e.touches.length===3) film.hanter(); for (const t of e.changedTouches) T[t.identifier]={ x:t.clientX,y:t.clientY,x0:t.clientX,y0:t.clientY,l:t.clientX<innerWidth/2,t:performance.now(),m:0 }; },{ passive:false }); canvas.addEventListener('touchmove',e=>{ e.preventDefault(); for (const t of e.changedTouches) { const s=T[t.identifier]; if (!s) continue; if (s.l) G.stick=[(t.clientX-s.x0)/50,(t.clientY-s.y0)/50].map(v=>Math.max(-1,Math.min(1,v))); else look((t.clientX-s.x)*2.4,(t.clientY-s.y)*2.4); s.m+=Math.abs(t.clientX-s.x)+Math.abs(t.clientY-s.y); s.x=t.clientX; s.y=t.clientY; } },{ passive:false }); const te=e=>{ for (const t of e.changedTouches) { const s=T[t.identifier]; if (s?.l) G.stick=null; if (s && s.m<8 && performance.now()-s.t<300) act(); delete T[t.identifier]; } }; canvas.addEventListener('touchend',te); canvas.addEventListener('touchcancel',te);
let motT=0; $('#doree').onclick=()=>{ if (G.state!=='menu') return; try { snd.start(); snd.set(opt.vol); snd.doree(); } catch (e) { console.warn('son',e); } $('#mot').textContent=DOREE.mot; clearTimeout(motT); motT=setTimeout(()=>{ $('#mot').textContent=''; },11000); };
function syncUI() { $('#metro').hidden=!G.metro; $('#or').hidden=!G.doree; $('#aideF').hidden=!G.bande; for (const b of document.querySelectorAll('[data-opt]')) { const v=opt[b.dataset.opt]; b.setAttribute('aria-checked',!!v); b.querySelector('b').textContent=v?'OUI':'NON'; } for (const b of document.querySelectorAll('[data-q]')) b.setAttribute('aria-checked',b.dataset.q===opt.q); $('#sens').value=opt.sens; $('#vol').value=opt.vol; $('#tapes').textContent=`Cassettes : ${G.found.size} sur ${TAPES.length}. Lieux traversés : ${G.done?G.done.size:0} sur 4.${G.parties?` Parties finies : ${G.parties}.`:''}${G.bande?` Caméraman approché : ${G.approches.size} lieu${G.approches.size>1?'x':''} sur 4.`:''}`; }
for (const b of document.querySelectorAll('[data-opt]')) b.onclick=()=>{ opt[b.dataset.opt]=!opt[b.dataset.opt]; syncUI(); store.set(opt); };
for (const b of document.querySelectorAll('[data-q]')) b.onclick=async()=>{ if (G.state==='load'||G.busy||opt.q===b.dataset.q) return; opt.q=b.dataset.q; G.scale=1; syncUI(); store.set(opt); G.busy=true; $('#status').textContent='Changement de qualité…'; try { await eng.setQuality(opt.q); } finally { G.busy=false; $('#status').textContent=''; } };
$('#vol').oninput=e=>{ opt.vol=+e.target.value; snd.set(opt.vol); store.set(opt); };
$('#sens').oninput=e=>{ opt.sens=+e.target.value; store.set(opt); };
document.fonts?.load('34px VT323').catch(()=>{}); boot().catch(fail);
// en ligne (GitHub Pages), garde le jeu en cache pour y rejouer sans connexion ; sans objet depuis le disque
if (/^http/.test(location.protocol)) navigator.serviceWorker?.register('sw.js').catch(()=>{});

return {  };
})();
