/* I miei turni: legge il PDF del piano nel telefono, trova la riga del nome e crea il file del calendario. */
{
const DEF={name:"",title:"Lavoro",codes:[
{k:"1",t:"work",s:"05:45",e:"14:15"},{k:"3",t:"work",s:"06:30",e:"15:00"},{k:"5",t:"work",s:"06:00",e:"14:30"},
{k:"6",t:"work",s:"06:30",e:"15:00"},{k:"9",t:"work",s:"07:00",e:"15:30"},{k:"18",t:"work",s:"07:00",e:"15:30"},
{k:"19",t:"work",s:"10:45",e:"19:15"},{k:"20",t:"work",s:"09:45",e:"18:45"},{k:"30",t:"work",s:"07:00",e:"15:30"},
{k:"39",t:"work",s:"10:45",e:"19:15"},{k:"puntino",t:"off"},{k:"due_puntini",t:"off"},{k:"barchetta",t:"off"},
{k:"campanella",t:"off"},{k:"vuoto",t:"off"},{k:"palma",t:"vac"}]};
const K={cfg:"turni-cfg",learn:"turni-learn",last:"turni-last"};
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

let cfg=Object.assign(JSON.parse(JSON.stringify(DEF)),load(K.cfg,{}));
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
  $("codes").innerHTML=cfg.codes.map((c,i)=>`<div class="c" data-i="${i}">
    <input type="text" aria-label="Codice" value="${esc(c.k)}" data-f="k">
    ${c.t==="work"?`<input type="time" aria-label="Inizio" value="${esc(c.s)}" data-f="s"><input type="time" aria-label="Fine" value="${esc(c.e)}" data-f="e">`
      :`<select aria-label="Tipo" data-f="t"><option value="off"${c.t==="off"?" selected":""}>Libero</option><option value="vac"${c.t==="vac"?" selected":""}>Vacanza</option><option value="work">Turno con orario</option></select>`}
    <button class="x" aria-label="Rimuovi codice">×</button></div>`).join("");
  $("learned").innerHTML=learned.length?learned.map((l,i)=>`<div data-i="${i}">${l.img?`<img class="cell" src="${esc(l.img)}" alt="">`:""}<b>${esc(l.c)}</b><button class="x" aria-label="Dimentica">×</button></div>`).join(""):`<span class="hint">Nessuno.</span>`;
}
function readCfg(){
  cfg.name=$("name").value.trim();cfg.title=$("title").value.trim()||"Lavoro";
  document.querySelectorAll(".c").forEach(r=>{const c=cfg.codes[r.dataset.i];r.querySelectorAll("[data-f]").forEach(el=>{
    if(el.dataset.f==="t"&&el.value==="work"){c.t="work";c.s=c.s||"07:00";c.e=c.e||"15:30"}else c[el.dataset.f]=el.value.trim()})});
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
  if(!(file.type==="application/pdf"||/\.pdf$/i.test(file.name||""))){st("Serve il PDF del piano turni.",true);return}
  st("Leggo il piano…");$("pick").classList.add("hide");
  try{
    const lib=await pdfLib();
    plan=await TurniPDF.parsePlan(lib,new Uint8Array(await file.arrayBuffer()));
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
  st("Fatto: "+cur.days.length+" giorni letti dal piano.");renderDays();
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
  const w=r.find(c=>c&&c.t==="work");if(w)return kind(w);
  if(r.some(c=>c&&c.t==="vac"))return{cls:"vac",txt:"Vacanza"};
  if(r.every(c=>c&&c.t==="off"))return{cls:"off",txt:"Libero"};
  return{cls:"unk",txt:"Codice senza orario"};
}
function kind(c){if(c.t==="off")return{cls:"off",txt:"Libero"};if(c.t==="vac")return{cls:"vac",txt:"Vacanza"};
  if(!c.s||!c.e)return{cls:"unk",txt:"Codice senza orario"};return{cls:"",txt:c.s+"–"+c.e,c}}

function renderDays(){
  if(!cur||!cur.days.length){$("out").classList.add("hide");return}
  const t=today();let w=0,o=0,v=0,u=0;
  $("outT").textContent="Turni di "+cur.who;
  $("days").innerHTML=cur.days.map((d,i)=>{const r=resolve(d.code),dt=pd(d.date);
    if(d.on){if(r.cls==="unk")u++;else if(r.cls==="off")o++;else if(r.cls==="vac")v++;else w++}
    return`<div class="d${d.date<t?" past":""}" data-i="${i}">
      <input type="checkbox" aria-label="Includi ${esc(d.date)}"${d.on?" checked":""}>
      <span class="dt">${WD[dt.getDay()]} ${dt.getDate()}.${dt.getMonth()+1}<small>${d.date<t?"passato":""}</small></span>
      ${d.img?`<img class="cell" src="${esc(d.img)}" alt="Casella del piano">`:"<span></span>"}
      <input type="text" aria-label="Codice del ${esc(d.date)}" value="${esc(d.code)}">
      <span class="res ${r.cls}">${esc(r.txt)}</span></div>`}).join("");
  $("sum").innerHTML=`<span><b>${w}</b>turni</span><span><b>${o}</b>liberi</span><span><b>${v}</b>vacanza</span>`+(u?`<span style="color:var(--acc)"><b style="color:var(--acc)">${u}</b>da sistemare</span>`:"");
  renderLearn();$("out").classList.remove("hide");
}
// simboli mai visti: chiedi una volta che codice sono
function renderLearn(){
  const seen=new Map();for(const d of cur.days)if(d.code.includes("?")&&d.sig&&!seen.has(d.sig))seen.set(d.sig,d.img);
  if(!seen.size){$("learn").classList.add("hide");return}
  $("learn").innerHTML=`<b>Caselle nuove</b><p class="hint" style="margin:2px 0 0">Scrivi che codice è (es. 7, FL, puntino). Lo ricorderò per le prossime volte.</p>`+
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
function buildIcs(){
  readCfg();const out=[],bad=[];
  for(const d of cur.days){if(!d.on)continue;const r=resolve(d.code);
    if(r.cls==="unk"){bad.push(d.date);continue}if(r.cls==="off")continue;
    if(r.cls==="vac"){out.push({date:d.date,allDay:true,summary:"Vacanza"});continue}
    const end=r.c.e<=r.c.s?nextDay(d.date):d.date;
    out.push({date:d.date,start:d.date+"T"+r.c.s,end:end+"T"+r.c.e,summary:cfg.title+" · turno "+d.code});
  }
  if(bad.length)return{err:"Prima sistema i giorni da sistemare ("+bad.length+") o togli la spunta."};
  if(!out.length)return{err:"Nessun turno da mettere nel calendario."};
  const f=s=>s.replace(/[-:]/g,""),now=new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z",who=norm(cur.who);
  const L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//I miei turni//IT","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:Turni",
  "BEGIN:VTIMEZONE","TZID:Europe/Zurich","BEGIN:DAYLIGHT","TZOFFSETFROM:+0100","TZOFFSETTO:+0200","TZNAME:CEST","DTSTART:19700329T020000","RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU","END:DAYLIGHT",
  "BEGIN:STANDARD","TZOFFSETFROM:+0200","TZOFFSETTO:+0100","TZNAME:CET","DTSTART:19701025T030000","RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU","END:STANDARD","END:VTIMEZONE"];
  for(const ev of out){L.push("BEGIN:VEVENT","UID:turni-"+ev.date+"-"+who+"@miei-turni","DTSTAMP:"+now,"SUMMARY:"+ev.summary.replace(/[\\,;]/g," "));
    if(ev.allDay)L.push("DTSTART;VALUE=DATE:"+f(ev.date),"DTEND;VALUE=DATE:"+f(nextDay(ev.date)),"TRANSP:TRANSPARENT");
    else L.push("DTSTART;TZID=Europe/Zurich:"+f(ev.start)+"00","DTEND;TZID=Europe/Zurich:"+f(ev.end)+"00");
    L.push("END:VEVENT")}
  L.push("END:VCALENDAR");
  return{name:"turni-"+out[0].date.slice(0,7)+".ics",text:L.join("\r\n"),n:out.length};
}
$("ics").onclick=()=>{const r=buildIcs();if(r.err){st(r.err,true);return}
  const url=URL.createObjectURL(new Blob([r.text],{type:"text/calendar"})),a=document.createElement("a");
  a.href=url;a.download=r.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  st(r.n+" eventi nel file "+r.name+". Aprilo per aggiungerli al calendario.")};
$("share").onclick=async()=>{const r=buildIcs();if(r.err){st(r.err,true);return}
  const file=new File([r.text],r.name,{type:"text/calendar"});
  try{await navigator.share({files:[file],title:"Turni"});st("File dei turni condiviso.")}catch(e){if(e&&e.name!=="AbortError")st("Condivisione non riuscita: usa Aggiungi al calendario.",true)}};
try{if(navigator.canShare&&navigator.canShare({files:[new File(["x"],"t.ics",{type:"text/calendar"})]}))$("share").classList.remove("hide")}catch(e){}

/* --- avvio --- */
renderCfg();renderDays();
if(cur)st("Ultimi turni letti. Carica un nuovo PDF per aggiornarli.");
// PDF condiviso da un'altra app (Android: Condividi → I miei turni)
if(new URLSearchParams(location.search).has("shared")&&"caches"in window){
  caches.open("turni-share").then(async c=>{const r=await c.match("shared.pdf");if(!r)return;const b=await r.blob();await c.delete("shared.pdf");
    history.replaceState(null,"",location.pathname);openPdf(new File([b],"piano.pdf",{type:"application/pdf"}))}).catch(()=>{});
}
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
}
