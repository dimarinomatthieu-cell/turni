/* Lettura del piano turni da PDF (POLYPOINT/PEP): nomi e date sono testo, le caselle sono piccole immagini. */
(function(g){
const MESI=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
const WDAYS=new Set(["lu","ma","me","gi","ve","sa","do"]);
const N=24,M=3;
function sigOf(im){
  const w=im.width,h=im.height,d=im.data;if(!d||!w||!h)return null;
  const ch=d.length>=w*h*4?4:d.length>=w*h*3?3:0;if(!ch)return null;
  let s="";
  for(let y=M;y<N-M;y++)for(let x=M;x<N-M;x++){
    const sx=Math.floor(x*w/N),sy=Math.floor(y*h/N),i=(sy*w+sx)*ch,r=d[i],gg=d[i+1],b=d[i+2];
    const mx=Math.max(r,gg,b),mn=Math.min(r,gg,b);
    s+=mx-mn<50?(mx<70?"1":"0"):(b>r+60&&b>gg+40)?"1":(r>gg+80&&r>b+80)?"2":"3";
  }
  return s;
}
function dist(a,b){let n=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])n++;return n}
const normName=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z\s-]/g," ").split(/[\s-]+/).filter(Boolean);
function nameScore(q,n){const a=normName(q),b=normName(n);if(!a.length||!b.length)return 0;
  let hit=0;for(const t of a)if(b.some(u=>u===t||(t.length>=3&&u.startsWith(t))))hit++;return hit/a.length*(hit===a.length?1:.6)}
const ymd=(y,m,d)=>y+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0");

async function parsePlan(pdfjsLib,data){
  const doc=await pdfjsLib.getDocument({data,isOffscreenCanvasSupported:false,verbosity:0}).promise;
  const T=pdfjsLib.Util.transform,OPS=pdfjsLib.OPS,pages=[];
  for(let n=1;n<=doc.numPages;n++){
    const p=await doc.getPage(n),vp=p.getViewport({scale:1});
    const tc=await p.getTextContent();
    const texts=tc.items.filter(i=>i.str&&i.str.trim()).map(i=>{const m=T(vp.transform,i.transform);return{s:i.str.trim(),x:m[4],y:m[5]}});
    // mese e anno
    let mon=-1,year=0;
    for(const t of texts){const r=t.s.toLowerCase().match(new RegExp("("+MESI.join("|")+")\\s+(\\d{4})"));if(r){mon=MESI.indexOf(r[1]);year=+r[2];break}}
    // colonne dei giorni: numero a 2 cifre con l'abbreviazione del giorno sopra
    const wd=texts.filter(t=>WDAYS.has(t.s.toLowerCase()));
    let cols=texts.filter(t=>/^\d{1,2}$/.test(t.s)&&+t.s>=1&&+t.s<=31&&wd.some(w=>Math.abs(w.x-t.x)<10&&t.y-w.y>4&&t.y-w.y<20)).sort((a,b)=>a.x-b.x);
    if(!cols.length||mon<0)continue;
    // immagini delle caselle
    const ol=await p.getOperatorList();let ctm=[1,0,0,1,0,0];const st=[],imgs=[];
    for(let i=0;i<ol.fnArray.length;i++){const f=ol.fnArray[i],a=ol.argsArray[i];
      if(f===OPS.save)st.push(ctm);else if(f===OPS.restore)ctm=st.pop()||ctm;else if(f===OPS.transform)ctm=T(ctm,a);
      else if(f===OPS.paintInlineImageXObject||f===OPS.paintImageXObject){
        let im=a[0];if(typeof im==="string"){try{im=p.objs.get(im)}catch(e){im=null}}
        const m=T(vp.transform,ctm),x=m[4]+(m[0]+m[2])/2,y=m[5]+(m[1]+m[3])/2,w=Math.abs(m[0]+m[2]);
        imgs.push({x,y,w,im});
      }}
    if(!imgs.length)continue;
    const dx=cols.length>1?(cols[cols.length-1].x-cols[0].x)/(cols.length-1):16;
    const off=(()=>{const v=imgs.map(im=>{let b=null;for(const c of cols)if(!b||Math.abs(im.x-c.x)<Math.abs(im.x-b.x))b=c;return im.x-b.x}).sort((a,b)=>a-b);return v[v.length>>1]})();
    // date
    let m=mon,y=year,prev=0;const days=cols.map(c=>{const d=+c.s;if(d<prev){m++;if(m>11){m=0;y++}}prev=d;return{x:c.x+off,date:ymd(y,m,d)}});
    // righe: nomi a sinistra della griglia, uniti per riga
    const gridTop=Math.min(...imgs.map(i=>i.y))-dx,gridBot=Math.max(...imgs.map(i=>i.y))+dx,left=cols[0].x-dx;
    const nt=texts.filter(t=>t.x<left&&t.y>gridTop&&t.y<gridBot).sort((a,b)=>a.y-b.y||a.x-b.x);
    const rows=[];for(const t of nt){const r=rows.find(r=>Math.abs(r.ty-t.y)<3);if(r)r.parts.push(t);else rows.push({ty:t.y,parts:[t]})}
    rows.forEach(r=>{r.name=r.parts.sort((a,b)=>a.x-b.x).map(t=>t.s).join(" ").replace(/\s*\d+\s*$/,"").replace(/\s+/g," ").trim()});
    const named=rows.filter(r=>/[a-z]/i.test(r.name));
    const yoff=(()=>{const v=imgs.map(im=>{let b=null;for(const r of named)if(!b||Math.abs(im.y-r.ty)<Math.abs(im.y-b.ty))b=r;return b?im.y-b.ty:0}).sort((a,b)=>a-b);return v[v.length>>1]})();
    for(const r of named){r.y=r.ty+yoff;r.cells=days.map(()=>[])}
    for(const im of imgs){
      let c=-1,bd=1e9;days.forEach((d,i)=>{const e=Math.abs(im.x-d.x);if(e<bd){bd=e;c=i}});
      let r=null,br=1e9;for(const q of named){const e=Math.abs(im.y-q.y);if(e<br){br=e;r=q}}
      if(c<0||!r||bd>dx*.7||br>dx*.9)continue;
      r.cells[c].push({x:im.x,w:im.w,sig:im.im?sigOf(im.im):null,im:im.im});
    }
    named.forEach(r=>r.cells.forEach(c=>c.sort((a,b)=>a.x-b.x)));
    const title=(texts.find(t=>/ - /.test(t.s)&&new RegExp(MESI.join("|"),"i").test(t.s))||{}).s||"";
    pages.push({n,title,days,rows:named.map(r=>({name:r.name,cells:r.cells}))});
  }
  return pages;
}
g.TurniPDF={parsePlan,sigOf,dist,nameScore,normName};
})(typeof window!=="undefined"?window:globalThis);
