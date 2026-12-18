/* I miei turni: legge il PDF del piano nel telefono, trova la riga del nome e crea il file del calendario. */
{
// t: "work" turno con orario (s,e) · "day" giorno intero nel calendario (l = nome) · "skip" da saltare
const W=(k,s,e)=>({k,t:"work",s,e}),D=(k,l)=>({k,t:"day",l}),X=k=>({k,t:"skip"});
const DEF={v:2,name:"",title:"Lavoro",codes:[
W("1","05:45","14:15"),W("3","06:30","15:00"),W("5","06:00","14:30"),W("6","06:30","15:00"),W("9","07:00","15:30"),
W("18","07:00","15:30"),W("19","10:45","19:15"),W("20","09:45","18:45"),W("30","07:00","15:30"),W("39","10:45","19:15"),
D("puntino","Libero"),D("due_puntini","Libero"),D("barchetta","Libero"),D("campanella","Libero"),D("orologio","Libero"),
D("palma","Vacanza"),D("RE","Libero"),D("M","Malattia"),D("I","Giornata informativa"),
X("RT"),X("FL"),X("vuoto"),...["2","4","7","8","10","11","12","13","14","15","16","17","21","31","32","33","34","35","36","37","38"].map(X)]};
const K={cfg:"turni-cfg",learn:"turni-learn",last:"turni-last",people:"turni-persone"};
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const WD=["do","lu","ma","me","gi","ve","sa"];
const load=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}};
const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const ymd=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const today=()=>ymd(new Date());
const pd=s=>{const[y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const nextDay=s=>{const x=pd(s);x.setDate(x.getDate()+1);return ymd(x)};
const norm=s=>String(s||"").trim().toLowerCase().replace(/\s+/g,"_");
const st=(m,err)=>{$("status").textContent=m;$("status").className=err?"err":""};

const saved=load(K.cfg,{});
let cfg=Object.assign(JSON.parse(JSON.stringify(DEF)),saved);
// impostazioni salvate da una versione precedente: tipi vecchi convertiti e codici nuovi aggiunti
if(saved.codes&&saved.v!==DEF.v){
  for(const c of cfg.codes){if(c.t==="off"){c.t="day";c.l="Libero"}else if(c.t==="vac"){c.t="day";c.l="Vacanza"}}
  for(const d of DEF.codes){const c=cfg.codes.find(x=>norm(x.k)===norm(d.k));if(!c)cfg.codes.push({...d});else if(d.t!=="work"&&norm(d.k)!=="vuoto"&&c.t!=="work")Object.assign(c,d)}
  cfg.v=DEF.v;keep(K.cfg,cfg);
}
keep(K.cfg,cfg); // sempre salvata: anche Matt Run (stesso sito) legge orari e codici da qui
let learned=load(K.learn,[]);        // [{c:codice, s:disegno}]
let plan=null;                        // pagine lette dal PDF
let cur=load(K.last,null);            // {who, title, days:[{date,code,on,sig,img}]}

/* --- riconoscimento delle caselle --- */
const unpack=b=>{const r=atob(b);let s="";for(let j=0;j<324;j++)s+=(r.charCodeAt(j>>2)>>((j&3)*2))&3;return s};
const KNOWN=(window.TURNI_KNOWN||[]).map(([c,b])=>({c,s:unpack(b)}));
function recog(sig){
  if(!sig)return null;let best=null,bd=1e9;
  for(const k of learned.concat(KNOWN)){const d=TurniPDF.dist(sig,k.s);if(d<bd){bd=d;best=k}}
  return best&&bd<=4?best.c:null;
}
function cellImg(im){
  try{const w=im.width,h=im.height,d=im.data,ch=d.length>=w*h*4?4:3;const c=document.createElement("canvas");c.width=w;c.height=h;
    const x=c.getContext("2d"),id=x.createImageData(w,h);for(let i=0,j=0;i<w*h;i++,j+=ch){id.data.set([d[j],d[j+1],d[j+2],255],i*4)}
    x.putImageData(id,0,0);return c.toDataURL("image/png")}catch(e){return""}
}
// codice di una casella (anche divisa in due parti); "?n" = disegno sconosciuto
function cellCode(parts,unk){
  if(!parts.length)return"vuoto";
  return parts.map(p=>{const c=recog(p.sig);if(c)return c;unk.push(p);return"?"}).join("+");
}

/* --- impostazioni --- */
const look=k=>cfg.codes.find(c=>norm(c.k)===norm(k));
function renderCfg(){
  $("name").value=cfg.name;$("title").value=cfg.title;
  const sel=c=>`<select aria-label="Tipo" data-f="t">${[["work","Turno"],["day","Giorno intero"],["skip","Salta"]].map(([v,t])=>`<option value="${v}"${c.t===v?" selected":""}>${t}</option>`).join("")}</select>`;
  $("codes").innerHTML=cfg.codes.map((c,i)=>`<div class="c" data-i="${i}">
    <input type="text" aria-label="Codice" value="${esc(c.k)}" data-f="k">${sel(c)}
    <div class="cv">${c.t==="work"?`<input type="time" aria-label="Inizio" value="${esc(c.s)}" data-f="s"><input type="time" aria-label="Fine" value="${esc(c.e)}" data-f="e">`
      :c.t==="day"?`<input type="text" aria-label="Nome nel calendario" value="${esc(c.l)}" data-f="l">`:`<span class="hint">Non va nel calendario</span>`}</div>
    <button class="x" aria-label="Rimuovi codice">×</button></div>`).join("");
  $("learned").innerHTML=learned.length?learned.map((l,i)=>`<div data-i="${i}">${l.img?`<img class="cell" src="${esc(l.img)}" alt="">`:""}<b>${esc(l.c)}</b><button class="x" aria-label="Dimentica">×</button></div>`).join(""):`<span class="hint">Nessuno.</span>`;
}
function readCfg(){
  cfg.name=$("name").value.trim();cfg.title=$("title").value.trim()||"Lavoro";
  document.querySelectorAll(".c").forEach(r=>{const c=cfg.codes[r.dataset.i];r.querySelectorAll("[data-f]").forEach(el=>{
    c[el.dataset.f]=el.value.trim()});
    if(c.t==="work"){c.s=c.s||"07:00";c.e=c.e||"15:30"}else if(c.t==="day")c.l=c.l||"Libero"});
}
const saveCfg=()=>keep(K.cfg,cfg);
$("codes").addEventListener("click",e=>{if(e.target.classList.contains("x")){readCfg();cfg.codes.splice(e.target.closest(".c").dataset.i,1);saveCfg();renderCfg();renderDays()}});
$("codes").addEventListener("change",e=>{readCfg();if(e.target.dataset.f==="t")renderCfg();saveCfg();renderDays()});
$("addc").onclick=()=>{readCfg();cfg.codes.push({k:"",t:"work",s:"07:00",e:"15:30"});renderCfg()};
$("save").onclick=()=>{readCfg();$("saved").textContent=saveCfg()?"Salvate":"Non salvate";renderCfg();renderDays()};
$("learned").addEventListener("click",e=>{if(!e.target.classList.contains("x"))return;learned.splice(e.target.closest("[data-i]").dataset.i,1);keep(K.learn,learned);renderCfg();if(plan)showPerson()});
$("name").addEventListener("change",()=>{if($("name").value.trim()===cfg.name)return;readCfg();saveCfg();if(plan)showPerson()});

/* --- PDF --- */
let pdfReady=null;
function pdfLib(){
  if(pdfReady)return pdfReady;
  pdfReady=new Promise((ok,ko)=>{const s=document.createElement("script");s.src="vendor/pdf.min.js";
    s.onload=()=>{pdfjsLib.GlobalWorkerOptions.workerSrc="vendor/pdf.worker.min.js";ok(pdfjsLib)};
    s.onerror=()=>{pdfReady=null;ko(new Error("lettore PDF non disponibile"))};document.head.appendChild(s)});
  return pdfReady;
}
async function openPdf(file){
  if(!file)return;
  // il telefono a volte passa il file senza nome né tipo (WhatsApp, Drive…): si guarda il contenuto
  let data;try{data=new Uint8Array(await file.arrayBuffer())}catch(e){st("Non riesco ad aprire il file. Salvalo prima nel telefono (Download) e riprova.",true);return}
  const head=new TextDecoder("latin1").decode(data.subarray(0,1024));
  if(!head.includes("%PDF")){st("Questo file non è un PDF. Serve il PDF del piano turni.",true);return}
  st("Leggo il piano…");$("pick").classList.add("hide");
  try{
    const lib=await pdfLib();
    plan=await TurniPDF.parsePlan(lib,data);
    if(!plan.length||!plan.some(p=>p.rows.length)){plan=null;st("In questo PDF non trovo la griglia dei turni.",true);return}
    $("dropT").textContent="Piano caricato";$("dropS").textContent=(plan[0].title||"")+" · tocca per cambiarlo";
    showPerson();
  }catch(e){plan=null;st("Non riesco a leggere il PDF: "+(e&&e.message||"file non valido")+".",true)}
}
$("file").onchange=e=>{openPdf(e.target.files[0]);e.target.value=""};
$("drop").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("file").click()}});
["dragover","drop"].forEach(t=>$("drop").addEventListener(t,e=>{e.preventDefault();if(t==="drop")openPdf(e.dataTransfer.files[0])}));

function allRows(){return plan.flatMap(p=>p.rows.map(r=>({...r,days:p.days})))}
function showPerson(){
  readCfg();const rows=allRows();
  if(!cfg.name){showNames(rows);st("Scrivi il tuo nome qui sopra, oppure toccalo nell'elenco.");return}
  let best=null,bs=0;for(const r of rows){const s=TurniPDF.nameScore(cfg.name,r.name);if(s>bs){bs=s;best=r}}
  if(!best||bs<1){showNames(rows);st('Non trovo "'+cfg.name+'" nel piano. Tocca il tuo nome qui sotto.',true);$("out").classList.add("hide");return}
  $("pick").classList.add("hide");
  const t=today(),old=new Map((cur&&cur.who===best.name?cur.days:[]).map(d=>[d.date,d]));
  cur={who:best.name,title:plan[0].title||"",days:best.days.map((d,i)=>{
    const unk=[],code=cellCode(best.cells[i],unk),u=unk[0],prev=old.get(d.date);
    return{date:d.date,code:prev&&prev.edited?prev.code:code,edited:!!(prev&&prev.edited),on:prev?prev.on:d.date>=t,sig:u?u.sig:null,img:u&&u.im?cellImg(u.im):""}})};
  keep(K.last,stripImgs(cur));
  // turni di ogni persona letta, mese dopo mese (letti anche da Matt Run sullo stesso sito)
  const P=load(K.people,{}),mine=P[cur.who]||{};for(const d of cur.days)mine[d.date]=d.code;P[cur.who]=mine;keep(K.people,P);
  st("Fatto: "+cur.days.length+" giorni letti dal piano. Ora tocca «Carica nel calendario» qui sotto.");passo=0;if($("carica"))caricaLabel();renderDays();
}
const stripImgs=c=>({...c,days:c.days.map(d=>({...d,img:d.code.includes("?")?d.img:""}))});
function showNames(rows){
  const ns=[...new Set(rows.map(r=>r.name))],key=ns.join("|");
  // stesso elenco: non ridisegnare, altrimenti un tocco in corso va perso
  if($("names").dataset.key!==key){$("names").dataset.key=key;$("names").innerHTML=ns.map(n=>`<button type="button">${esc(n)}</button>`).join("")}$("pick").classList.toggle("hide",!ns.length);
}
$("names").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;$("name").value=b.textContent;readCfg();saveCfg();showPerson()});

/* --- elenco dei giorni --- */
function resolve(code){
  const whole=look(code);if(whole)return kind(whole);
  const parts=String(code).split("+").map(s=>s.trim()).filter(Boolean),r=parts.map(p=>look(p));
  if(!parts.length||parts.includes("?"))return{cls:"unk",txt:"Simbolo da riconoscere"};
  // casella divisa (es. FL + puntino): conta prima il turno, poi il giorno intero
  const w=r.find(c=>c&&c.t==="work");if(w)return kind(w);
  const d=r.find(c=>c&&c.t==="day");if(d)return kind(d);
  if(r.every(c=>c&&c.t==="skip"))return kind(r[0]);
  return{cls:"unk",txt:"Codice da impostare"};
}
function kind(c){
  if(c.t==="skip")return{cls:"skip",txt:"Saltato"};
  if(c.t==="day")return{cls:"day",txt:c.l||"Libero",l:c.l||"Libero"};
  if(!c.s||!c.e)return{cls:"unk",txt:"Codice da impostare"};
  return{cls:"",txt:c.s+"–"+c.e,c};
}

function renderDays(){
  if(!cur||!cur.days.length){$("out").classList.add("hide");return}
  const t=today();let w=0,o=0,u=0;
  $("outT").textContent="Turni di "+cur.who;
  $("days").innerHTML=cur.days.map((d,i)=>{const r=resolve(d.code),dt=pd(d.date);
    if(d.on){if(r.cls==="unk")u++;else if(r.cls==="day")o++;else if(r.cls==="")w++}
    return`<div class="d${d.date<t?" past":""}" data-i="${i}">
      <input type="checkbox" aria-label="Includi ${esc(d.date)}"${d.on?" checked":""}>
      <span class="dt">${WD[dt.getDay()]} ${dt.getDate()}.${dt.getMonth()+1}<small>${d.date<t?"passato":""}</small></span>
      ${d.img?`<img class="cell" src="${esc(d.img)}" alt="Casella del piano">`:"<span></span>"}
      <input type="text" aria-label="Codice del ${esc(d.date)}" value="${esc(d.code)}">
      <span class="res ${r.cls}">${esc(r.txt)}</span></div>`}).join("");
  $("sum").innerHTML=`<span><b>${w}</b>turni</span><span><b>${o}</b>liberi e altri giorni</span>`+(u?`<span style="color:var(--acc)"><b style="color:var(--acc)">${u}</b>da impostare</span>`:"");
  renderLearn();$("out").classList.remove("hide");
}
// simboli mai visti: chiedi una volta che codice sono
function renderLearn(){
  const seen=new Map();for(const d of cur.days)if(d.code.includes("?")&&d.sig&&!seen.has(d.sig))seen.set(d.sig,d.img);
  if(!seen.size){$("learn").classList.add("hide");return}
  $("learn").innerHTML=`<b>Caselle nuove</b><p class="hint" style="margin:2px 0 0">Scrivi che codice è (es. 7, FL, puntino, orologio). Lo ricorderò per le prossime volte.</p>`+
    [...seen].map(([s,img],i)=>`<div class="lq" data-s="${i}">${img?`<img class="cell" src="${esc(img)}" alt="Casella sconosciuta">`:"<span></span>"}<input type="text" aria-label="Codice di questa casella"><button type="button">Ok</button></div>`).join("");
  $("learn").dataset.sigs=JSON.stringify([...seen.keys()]);$("learn").classList.remove("hide");
}
$("learn").addEventListener("click",e=>{
  if(e.target.tagName!=="BUTTON")return;const row=e.target.closest(".lq"),c=row.querySelector("input").value.trim();if(!c)return;
  const sig=JSON.parse($("learn").dataset.sigs)[row.dataset.s],img=(cur.days.find(d=>d.sig===sig)||{}).img||"";
  learned.push({c,s:sig,img});keep(K.learn,learned);
  for(const d of cur.days)if(d.sig===sig&&!d.edited)d.code=d.code.replace("?",c);
  keep(K.last,stripImgs(cur));renderCfg();renderDays();
});
$("days").addEventListener("change",e=>{const r=e.target.closest(".d");if(!r)return;const d=cur.days[r.dataset.i];
  if(e.target.type==="checkbox")d.on=e.target.checked;else{d.code=e.target.value.trim();d.edited=true}keep(K.last,stripImgs(cur));renderDays()});
$("all").onclick=()=>{const on=!cur.days.every(d=>d.on);cur.days.forEach(d=>d.on=on);keep(K.last,stripImgs(cur));renderDays();$("all").textContent=on?"Togli tutti":"Seleziona tutti"};
$("future").onclick=()=>{const t=today();cur.days.forEach(d=>d.on=d.date>=t);keep(K.last,stripImgs(cur));renderDays()};

/* --- calendario (.ics) --- */
// i giorni con codici da impostare non bloccano: vengono saltati e segnalati
const skipped=r=>r.skip?" "+r.skip+(r.skip===1?" giorno con codice da impostare saltato.":" giorni con codici da impostare saltati."):"";
// due file separati, da importare in due calendari: lavoro (verde) e liberi/vacanze (giallo)
const KINDS={work:{name:"lavoro",cal:"Turni lavoro",color:"green",label:"turni di lavoro"},free:{name:"liberi",cal:"Turni liberi",color:"gold",label:"giorni liberi e vacanze"}};
function buildIcs(kind){
  readCfg();const K2=KINDS[kind];let out=[];const bad=[];
  for(const d of cur.days){if(!d.on)continue;const r=resolve(d.code);
    if(r.cls==="unk"){bad.push(d.date);continue}if(r.cls==="skip")continue;
    if(r.cls==="day"){out.push({date:d.date,allDay:true,summary:r.l});continue}
    const end=r.c.e<=r.c.s?nextDay(d.date):d.date;
    out.push({date:d.date,start:d.date+"T"+r.c.s,end:end+"T"+r.c.e,summary:cfg.title+" · turno "+d.code});
  }
  out=out.filter(ev=>kind==="free"?ev.allDay:!ev.allDay);
  if(!out.length)return{err:"Nessun giorno tra i "+K2.label+" selezionati."};
  const f=s=>s.replace(/[-:]/g,""),now=new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z",who=norm(cur.who);
  const L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//I miei turni//IT","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:"+K2.cal,"COLOR:"+K2.color,
  "BEGIN:VTIMEZONE","TZID:Europe/Zurich","BEGIN:DAYLIGHT","TZOFFSETFROM:+0100","TZOFFSETTO:+0200","TZNAME:CEST","DTSTART:19700329T020000","RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU","END:DAYLIGHT",
  "BEGIN:STANDARD","TZOFFSETFROM:+0200","TZOFFSETTO:+0100","TZNAME:CET","DTSTART:19701025T030000","RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU","END:STANDARD","END:VTIMEZONE"];
  for(const ev of out){L.push("BEGIN:VEVENT","UID:turni-"+ev.date+"-"+who+"@miei-turni","DTSTAMP:"+now,"SUMMARY:"+ev.summary.replace(/[\\,;]/g," "),"COLOR:"+K2.color);
    if(ev.allDay)L.push("DTSTART;VALUE=DATE:"+f(ev.date),"DTEND;VALUE=DATE:"+f(nextDay(ev.date)),"TRANSP:TRANSPARENT");
    else L.push("DTSTART;TZID=Europe/Zurich:"+f(ev.start)+"00","DTEND;TZID=Europe/Zurich:"+f(ev.end)+"00");
    L.push("END:VEVENT")}
  L.push("END:VCALENDAR");
  return{name:"turni-"+K2.name+"-"+out[0].date.slice(0,7)+".ics",text:L.join("\r\n"),n:out.length,skip:bad.length};
}
function download(kind){const r=buildIcs(kind);if(r.err){st(r.err,true);return}
  const url=URL.createObjectURL(new Blob([r.text],{type:"text/calendar"})),a=document.createElement("a");
  a.href=url;a.download=r.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  st(r.n+" "+KINDS[kind].label+" nel file "+r.name+". Aprilo e scegli il calendario "+(kind==="work"?"verde":"giallo")+"."+(kind==="work"?skipped(r):""))}
async function share(kind){const r=buildIcs(kind);if(r.err){st(r.err,true);return}
  const file=new File([r.text],r.name,{type:"text/calendar"});
  try{await navigator.share({files:[file],title:KINDS[kind].cal});st("File condiviso: "+KINDS[kind].label+"."+(kind==="work"?skipped(r):""))}catch(e){if(e&&e.name!=="AbortError")st("Condivisione non riuscita: usa il pulsante colorato.",true)}}
document.querySelectorAll("[data-ics]").forEach(b=>b.onclick=()=>(b.dataset.share?share:download)(b.dataset.ics));
try{if(navigator.canShare&&navigator.canShare({files:[new File(["x"],"t.ics",{type:"text/calendar"})]}))document.querySelectorAll("[data-share]").forEach(b=>b.classList.remove("hide"))}catch(e){}

// un solo pulsante: primo tocco i turni, secondo tocco i liberi
let passo=0;const canSh=()=>{try{return!!(navigator.canShare&&navigator.canShare({files:[new File(["x"],"t.ics",{type:"text/calendar"})]}))}catch(e){return false}};
function caricaLabel(){const b=$("carica");b.classList.toggle("due",passo===1);b.classList.toggle("fatto",passo===2);
  b.textContent=passo===0?"📅 Carica nel calendario":passo===1?"📅 Ora carica i giorni liberi":"✓ Fatto · carica di nuovo"}
$("carica").onclick=async()=>{const kind=passo===1?"free":"work";const r=buildIcs(kind);
  if(r.err){st(r.err,true);if(kind==="work"){passo=1;caricaLabel()}else{passo=2;caricaLabel()}return}
  if(canSh()){try{await navigator.share({files:[new File([r.text],r.name,{type:"text/calendar"})],title:KINDS[kind].cal})}
    catch(e){if(e&&e.name==="AbortError"){st("Annullato: tocca di nuovo il pulsante.",true);return}download(kind)}}
  else download(kind);
  st((kind==="work"?"Turni di lavoro":"Giorni liberi")+": "+r.n+" giorni inviati al calendario."+(kind==="work"?skipped(r)+" Ora tocca di nuovo il pulsante per i giorni liberi.":" Finito!"));
  passo=passo===0?1:2;caricaLabel()};
/* --- avvio --- */
// turni caricati da un link (#importa=…): per esempio presi dal calendario, prima di avere il PDF
function importFromHash(){if(!location.hash.startsWith("#importa="))return;
  try{
    const b=location.hash.slice(9).replace(/-/g,"+").replace(/_/g,"/"),j=JSON.parse(decodeURIComponent(escape(atob(b))));
    const ok=s=>typeof s==="string"&&s.length<60;
    if(!ok(j.who)||!j.days||typeof j.days!=="object")throw 0;
    for(const c of Array.isArray(j.codes)?j.codes:[])if(ok(c.k)&&["work","day","skip"].includes(c.t)&&!look(c.k))
      cfg.codes.push(c.t==="work"?{k:c.k,t:"work",s:String(c.s).slice(0,5),e:String(c.e).slice(0,5)}:c.t==="day"?{k:c.k,t:"day",l:String(c.l||"Libero").slice(0,40)}:{k:c.k,t:"skip"});
    saveCfg();
    const P=load(K.people,{}),mine=P[j.who]||{};let n=0;
    for(const[d,c]of Object.entries(j.days))if(/^\d{4}-\d{2}-\d{2}$/.test(d)&&ok(c)){mine[d]=c;n++}
    P[j.who]=mine;keep(K.people,P);
    history.replaceState(null,"",location.pathname);renderCfg();
    // mostra subito i turni del link (non quelli dell'ultimo PDF)
    const t=today(),first=Object.keys(j.days).sort()[0],ds=Object.keys(mine).filter(d=>d>=first).sort();
    cur={who:j.who,title:"Turni dal link",days:ds.map(d=>({date:d,code:mine[d],edited:false,on:d>=t,sig:null,img:""}))};
    keep(K.last,stripImgs(cur));renderDays();
    st(n+(n===1?" giorno":" giorni")+" di turni di "+j.who+" caricati dal link. Matt Run li usa già; il PDF del piano li aggiornerà.");
  }catch(e){st("Link dei turni non valido.",true)}
}
renderCfg();renderDays();
if(cur)st("Ultimi turni letti. Carica un nuovo PDF per aggiornarli.");
importFromHash();addEventListener("hashchange",importFromHash);
// PDF condiviso da un'altra app (Android: Condividi → I miei turni)
if(new URLSearchParams(location.search).has("shared")&&"caches"in window){
  caches.open("turni-share").then(async c=>{const r=await c.match("shared.pdf");if(!r)return;const b=await r.blob();await c.delete("shared.pdf");
    history.replaceState(null,"",location.pathname);openPdf(new File([b],"piano.pdf",{type:"application/pdf"}))}).catch(()=>{});
}
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
}
