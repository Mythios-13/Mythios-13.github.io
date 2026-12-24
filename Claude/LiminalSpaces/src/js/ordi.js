// L'ordinateur des bureaux : un DOS minuscule. Tous les postes partagent le meme ecran.
const L=640, H=480, COL=42, LIG=13;
const LISEZ=['Poste 14. Merci de ne pas éteindre','la lumière en partant.','','Le dossier MYSTERY n’est pas à nous.'];
const DISQUE={ 'LISEZMOI.TXT':LISEZ, 'LIGHTSON.EXE':'on', 'LIGHTSOFF.EXE':'off', 'SONNERIE.EXE':'tel', 'MYSTERY':{ 'DONTRUN.EXE':'ombre' }, 'SORTIE':null };
DISQUE.SORTIE={ 'SORTIE':null }; DISQUE.SORTIE.SORTIE=DISQUE.SORTIE; // un dossier qui ne mene qu'a lui-meme
export class Ordi {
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
