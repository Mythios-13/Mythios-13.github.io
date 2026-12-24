// Eau sur l'objectif : un film qui s'ecoule, puis des gouttes qui glissent, fusionnent, laissent une trainee et sechent.
const R = Math.random, rnd = (a,b) => a+(b-a)*R();
export class Lens {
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
