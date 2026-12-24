const DB_NAME="wardrobe-personal", DB_VERSION=1;
let db, items=[], outfits=[], activeFilter="Todos", selected=new Set(), currentImage=null;
const $=id=>document.getElementById(id);
const categories=["Abrigos","Chaquetas / cazadoras","Sobrecamisas","Camisas","Camisetas","Jerséis / sudaderas","Pantalones","Pantalones cortos","Calzado","Accesorios"];
function categoryForLegacyItem(x){
 const n=norm(x.name||"");
 if(categories.includes(x.category))return x.category;
 if(x.category==="Calzado"||x.category==="Accesorios")return x.category;
 if(/sobrecamisa/.test(n))return "Sobrecamisas";
 if(/abrigo|parka|plumifero|anorak/.test(n))return "Abrigos";
 if(/cazadora|bomber|chaqueta|blazer|americana/.test(n))return "Chaquetas / cazadoras";
 if(/camisa/.test(n))return "Camisas";
 if(/camiseta|henley|top/.test(n))return "Camisetas";
 if(/jersey|sudadera|hoodie|punto|cardigan|cardigan|polo/.test(n))return "Jerséis / sudaderas";
 if(/bermuda|short|pantalon corto/.test(n))return "Pantalones cortos";
 if(/pantalon|vaquero|jean|chino|jogger/.test(n))return "Pantalones";
 if(x.category==="Partes de abajo")return "Pantalones";
 if(x.category==="Partes de arriba")return "Camisetas";
 return x.category||"Camisetas";
}
async function migrateCategories(){
 let changed=false;
 for(const item of items){const next=categoryForLegacyItem(item);if(item.category!==next){item.category=next;await put("items",item);changed=true;}}
 return changed;
}
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains("items"))d.createObjectStore("items",{keyPath:"id"});if(!d.objectStoreNames.contains("outfits"))d.createObjectStore("outfits",{keyPath:"id"});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function store(name,mode="readonly"){return db.transaction(name,mode).objectStore(name)}
function all(name){return new Promise((res,rej)=>{const r=store(name).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
function put(name,value){return new Promise((res,rej)=>{const r=store(name,"readwrite").put(value);r.onsuccess=()=>res();r.onerror=()=>rej(r.error);});}
function del(name,id){return new Promise((res,rej)=>{const r=store(name,"readwrite").delete(id);r.onsuccess=()=>res();r.onerror=()=>rej(r.error);});}
function uid(){return crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(16).slice(2)}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function imageURL(blob){return blob?URL.createObjectURL(blob):""}
function refresh(){renderCloset();renderPicker();renderSaved();renderStats();if(!$("suggestionsPage").classList.contains("hidden"))renderSuggestions();}
function renderCloset(){
 let list=items.filter(x=>activeFilter==="Todos"||x.category===activeFilter);
 const sort=$("sortSelect").value;
 list.sort((a,b)=>sort==="name"?a.name.localeCompare(b.name):sort==="category"?a.category.localeCompare(b.category):b.created-a.created);
 $("itemCount").textContent=`${list.length} ${list.length===1?"PRENDA":"PRENDAS"}`;
 $("clothingGrid").innerHTML=list.map(x=>cardHTML(x,false)).join("");
 $("emptyCloset").classList.toggle("show",items.length===0);
}
function cardHTML(x,pick){
 const src=imageURL(x.image);
 return `<article class="product-card ${pick?"pick-card":""} ${pick&&selected.has(x.id)?"chosen":""}" ${pick?`data-pick="${x.id}"`:""}>
 <div class="product-photo">${src?`<img src="${src}" alt="${esc(x.name)}">`:`<span class="photo-placeholder">＋</span>`}${pick?`<span class="pick-indicator">${selected.has(x.id)?"✓":"＋"}</span>`:""}</div>
 <div class="product-info"><p class="product-name">${esc(x.name)}</p><p class="product-meta">${esc(x.category)}${x.color?" · "+esc(x.color):""}</p>
 ${pick?"":`<div class="product-actions"><button class="text-action" data-edit="${x.id}">EDITAR</button><button class="text-action delete-action" data-delete="${x.id}">ELIMINAR</button></div>`}</div></article>`;
}
function renderPicker(){ $("outfitPicker").innerHTML=items.map(x=>cardHTML(x,true)).join("")||`<p class="canvas-empty">Añade prendas a tu armario para empezar a combinar.</p>`;renderSelection();}
function renderSelection(){
 const chosen=items.filter(x=>selected.has(x.id));
 $("selectedCount").textContent=`${chosen.length} SELECCIONADAS`;
 $("outfitSelection").innerHTML=chosen.length?chosen.map(x=>`<div class="selected-item">${x.image?`<img src="${imageURL(x.image)}" alt="${esc(x.name)}">`:""}<button class="remove-selected" data-unpick="${x.id}">×</button></div>`).join(""):`<p class="canvas-empty">Selecciona prendas del catálogo para construir tu conjunto.</p>`;
}
function renderSaved(){
 $("savedGrid").innerHTML=outfits.map(o=>{const its=o.itemIds.map(id=>items.find(x=>x.id===id)).filter(Boolean);return `<article class="outfit-card"><div class="outfit-thumbs">${its.slice(0,6).map(x=>x.image?`<img src="${imageURL(x.image)}" alt="">`:`<div class="thumb-empty">＋</div>`).join("")}</div><h3>${esc(o.name)}</h3><p>${its.length} prendas${o.notes?" · "+esc(o.notes):""}</p><div class="product-actions"><button class="text-action" data-delete-outfit="${o.id}">ELIMINAR</button></div></article>`}).join("");
 $("emptySaved").classList.toggle("show",outfits.length===0);
}
function renderStats(){$("statItems").textContent=items.length;$("statOutfits").textContent=outfits.length;$("statCategories").textContent=new Set(items.map(x=>x.category)).size;}
function navigate(page){
 document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));
 $(page+"Page").classList.remove("hidden");
 const titles={closet:["Armario","Todas tus prendas, en un solo lugar."],suggestions:["Sugerencias","Looks creados con tu propia colección."],outfits:["Outfits","Construye combinaciones con tu colección."],saved:["Guardados","Tus looks favoritos."],profile:["Mi perfil","Tu colección, tus datos, tus reglas."]};
 $("pageTitle").textContent=titles[page][0];$("pageSubtitle").textContent=titles[page][1];if(page==="suggestions")renderSuggestions();
}
function openItem(){currentImage=null;$("itemForm").reset();$("imagePreview").hidden=true;$("uploadText").textContent="AÑADIR FOTOGRAFÍA";$("itemDialog").showModal();}
function fileToBlob(file){return new Promise((resolve,reject)=>{if(!file)return resolve(null);const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{const max=1400,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{URL.revokeObjectURL(url);resolve(blob||file)},"image/jpeg",.86)};img.onerror=()=>{URL.revokeObjectURL(url);resolve(file)};img.src=url;});}
$("itemImage").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;currentImage=await fileToBlob(f);const p=$("imagePreview");p.src=imageURL(currentImage);p.hidden=false;$("uploadText").textContent="FOTOGRAFÍA AÑADIDA";});
$("itemForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("itemName").value.trim();if(!name)return;const item={id:uid(),name,category:$("itemCategory").value,color:$("itemColor").value.trim(),brand:$("itemBrand").value.trim(),season:$("itemSeason").value,image:currentImage,created:Date.now()};await put("items",item);items=await all("items");$("itemDialog").close();refresh();toast("Prenda añadida al armario");});
$("closeItem").onclick=()=>$("itemDialog").close();$("quickAdd").onclick=openItem;$("emptyAdd").onclick=openItem;
$("categoryFilters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;activeFilter=b.dataset.filter;document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("selected",x===b));renderCloset();});
$("sortSelect").onchange=renderCloset;
$("clothingGrid").addEventListener("click",async e=>{const d=e.target.closest("[data-delete]");if(d&&confirm("¿Eliminar esta prenda?")){await del("items",d.dataset.delete);items=await all("items");selected.delete(d.dataset.delete);refresh();toast("Prenda eliminada");}const ed=e.target.closest("[data-edit]");if(ed){const x=items.find(i=>i.id===ed.dataset.edit);if(!x)return;const n=prompt("Nombre de la prenda:",x.name);if(n===null)return;if(n.trim()){x.name=n.trim();await put("items",x);items=await all("items");refresh();toast("Prenda actualizada");}}});
$("outfitPicker").addEventListener("click",e=>{const c=e.target.closest("[data-pick]");if(!c)return;const id=c.dataset.pick;selected.has(id)?selected.delete(id):selected.add(id);renderPicker();});
$("outfitSelection").addEventListener("click",e=>{const b=e.target.closest("[data-unpick]");if(b){selected.delete(b.dataset.unpick);renderPicker();}});
$("saveOutfit").onclick=()=>{if(!selected.size){toast("Selecciona al menos una prenda");return}$("outfitForm").reset();$("outfitDialog").showModal();};
$("closeOutfit").onclick=()=>$("outfitDialog").close();
$("outfitForm").addEventListener("submit",async e=>{e.preventDefault();const o={id:uid(),name:$("outfitName").value.trim(),notes:$("outfitNotes").value.trim(),itemIds:[...selected],created:Date.now()};await put("outfits",o);outfits=await all("outfits");selected.clear();$("outfitDialog").close();refresh();navigate("saved");toast("Outfit guardado");});
$("savedGrid").addEventListener("click",async e=>{const b=e.target.closest("[data-delete-outfit]");if(b&&confirm("¿Eliminar este outfit?")){await del("outfits",b.dataset.deleteOutfit);outfits=await all("outfits");renderSaved();renderStats();toast("Outfit eliminado");}});
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
// Local outfit suggestion engine: uses only garments already stored in IndexedDB.
const suggestionState={shown:[],cycle:0};
function norm(v=""){return String(v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");}
function garmentKind(x){const n=norm(x.name),c=x.category;
 if(c==="Calzado")return "shoe";
 if(c==="Accesorios")return "accessory";
 if(c==="Pantalones"||c==="Pantalones cortos"||/pantalon|vaquero|jean|chino|bermuda|short/.test(n))return "bottom";
 if(["Abrigos","Chaquetas / cazadoras","Sobrecamisas"].includes(c)||/cazadora|bomber|sobrecamisa|chaqueta|abrigo|parka|plumifero|blazer/.test(n))return "outer";
 if(["Camisas","Camisetas","Jerséis / sudaderas"].includes(c)||/camiseta|sudadera|jersey|polo|henley|camisa|top|hoodie/.test(n))return "top";
 return "other";
}
function colorFamily(x){const c=norm(x.color+" "+x.name);if(/marino|azul/.test(c))return "blue";if(/verde|oliva/.test(c))return "green";if(/marron|camel|beige|crudo|blanco roto|arena|taupe/.test(c))return "earth";if(/gris/.test(c))return "grey";if(/negro/.test(c))return "black";if(/burdeos|rojo/.test(c))return "red";if(/blanco/.test(c))return "white";return "neutral";}
function seasonOK(x,season){if(season==="all"||season==="auto")return true;const s=norm(x.season||"todo el ano");if(season==="warm")return !s.includes("otono")||s.includes("todo el ano");return !s.includes("primavera")||s.includes("todo el ano");}
function colorScore(a,b){const x=colorFamily(a),y=colorFamily(b);if(x===y)return 1;if([x,y].includes("white")||[x,y].includes("neutral"))return 3;if((x==="blue"&&["earth","grey","black"].includes(y))||(y==="blue"&&["earth","grey","black"].includes(x)))return 3;if((x==="earth"&&["green","grey","black"].includes(y))||(y==="earth"&&["green","grey","black"].includes(x)))return 3;if((x==="red"&&["grey","blue","black","earth"].includes(y))||(y==="red"&&["grey","blue","black","earth"].includes(x)))return 2;return 0;}
function suggestionCandidates(profile,season){
 const usable=items.filter(x=>seasonOK(x,season));
 const tops=usable.filter(x=>garmentKind(x)==="top"),bottoms=usable.filter(x=>garmentKind(x)==="bottom"),outers=usable.filter(x=>garmentKind(x)==="outer"),shoes=usable.filter(x=>garmentKind(x)==="shoe");
 const results=[];
 for(const top of tops)for(const bottom of bottoms){
  if(colorScore(top,bottom)===0)continue;
  let outerChoices=profile==="C"?[null]:[...outers,null];
  for(const outer of outerChoices){if(outer&&colorScore(outer,bottom)===0)continue;
   let shoeChoices=shoes.length?[...shoes,null]:[null];
   for(const shoe of shoeChoices){if(shoe&&colorScore(shoe,bottom)===0)continue;
    const chosen=[top,bottom,outer,shoe].filter(Boolean);if(new Set(chosen.map(x=>x.id)).size!==chosen.length)continue;
    let score=colorScore(top,bottom)+ (outer?colorScore(outer,bottom):0)+(shoe?colorScore(shoe,bottom):0);
    const names=chosen.map(x=>norm(x.name)).join(" ");
    if(profile==="A"){if(outer)score+=3;if(/jersey|polo/.test(names))score+=2;if(/pantalon pinza|pantalon traje/.test(names))score+=2;if(/sudadera/.test(norm(top.name)))score-=2;}
    if(profile==="B"){if(outer)score+=2;if(/sobrecamisa|cazadora/.test(names))score+=1;}
    if(profile==="C"){if(/sudadera|camiseta/.test(norm(top.name)))score+=3;if(!outer)score+=2;}
    results.push({items:chosen,score,profile});
   }
  }
 }
 results.sort((a,b)=>b.score-a.score);
 const unique=[],seen=new Set();for(const r of results){const key=r.items.map(x=>x.id).sort().join("|");if(!seen.has(key)){seen.add(key);unique.push(r);}}
 return unique;
}
function renderSuggestions(){
 const profile=$("suggestionProfile").value,season=$("suggestionSeason").value;
 const pool=suggestionCandidates(profile,season);const result=$("suggestionResults");
 const filtered=pool.filter(x=>!suggestionState.shown.includes(x.items.map(i=>i.id).sort().join("|")));
 const picks=(filtered.length?filtered:pool).slice(0,4);suggestionState.shown=picks.map(x=>x.items.map(i=>i.id).sort().join("|"));
 if(!picks.length){result.innerHTML='<div class="suggestion-empty">Todavía no hay suficientes prendas compatibles para crear conjuntos de este perfil. Añade alguna prenda de arriba o de abajo y vuelve a probar.</div>';}
 else result.innerHTML=picks.map((r,i)=>{const label=profile==="A"?"CASUAL ELEGANTE":profile==="B"?"INFORMAL":"CASUAL CÓMODO";const reason=profile==="A"?"Una combinación cuidada de prendas versátiles, con una capa exterior cuando está disponible.":profile==="B"?"Un conjunto relajado que mantiene una apariencia coordinada.":"Una propuesta sencilla y cómoda con prendas de uso diario.";return `<article class="suggestion-card"><div class="suggestion-card-head"><div><h3>Propuesta ${i+1}</h3><p class="reason">${reason}</p></div><span class="suggestion-tag">${label}</span></div><div class="suggestion-items">${r.items.map(x=>`<div class="suggestion-item">${x.image?`<img src="${imageURL(x.image)}" alt="${esc(x.name)}">`:'<div class="suggestion-placeholder">＋</div>'}<strong>${esc(x.name)}</strong><span>${esc(x.color||x.category)}</span></div>`).join("")}</div></article>`}).join("");
 const missing=[];if(!items.some(x=>garmentKind(x)==="shoe"))missing.push("calzado: no hay zapatos registrados, así que los looks se generan sin sugerir zapatos concretos");if(!items.some(x=>/sobrecamisa/.test(norm(x.name))))missing.push("sobrecamisa: ampliaría las opciones del perfil informal");if(!items.some(x=>/camiseta/.test(norm(x.name))&&/negro|crudo|gris/.test(norm(x.color))))missing.push("camisetas negras, grises o crudas: darían más combinaciones de capas");if(!items.some(x=>/vaquero/.test(norm(x.name))&&/oscuro|azul/.test(norm(x.color))))missing.push("vaquero oscuro: sería una base muy versátil");
 $("wardrobeGaps").textContent=missing.length?"Oportunidades detectadas: "+missing.join("; ")+".":"Tu colección ya cubre varias bases. Añade más prendas solo si quieres ampliar la variedad de combinaciones.";
}
$("suggestionProfile").addEventListener("change",()=>{suggestionState.shown=[];renderSuggestions();});
$("suggestionSeason").addEventListener("change",()=>{suggestionState.shown=[];renderSuggestions();});
$("refreshSuggestions").addEventListener("click",()=>{suggestionState.shown=[];renderSuggestions();});

function blobToData(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)});}
function dataToBlob(data){if(!data)return null;const [head,body]=data.split(",");const mime=(head.match(/:(.*?);/)||[])[1]||"image/jpeg";const bin=atob(body);const arr=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);return new Blob([arr],{type:mime});}
$("exportData").onclick=async()=>{const exportItems=await Promise.all(items.map(async x=>({...x,image:x.image?await blobToData(x.image):null})));const payload={app:"WARDROBE",version:1,exportedAt:new Date().toISOString(),items:exportItems,outfits};const blob=new Blob([JSON.stringify(payload)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`wardrobe-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(url);toast("Copia de seguridad exportada");};
$("importData").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(data.app!=="WARDROBE"||!Array.isArray(data.items)||!Array.isArray(data.outfits))throw new Error("Formato no válido");if(!confirm("La importación sustituirá el contenido actual de este armario. ¿Continuar?"))return;const tx=db.transaction(["items","outfits"],"readwrite");tx.objectStore("items").clear();tx.objectStore("outfits").clear();for(const x of data.items)tx.objectStore("items").put({...x,image:dataToBlob(x.image)});for(const o of data.outfits)tx.objectStore("outfits").put(o);tx.oncomplete=async()=>{items=await all("items");outfits=await all("outfits");selected.clear();refresh();toast("Copia restaurada correctamente");};tx.onerror=()=>toast("No se pudo importar la copia");}catch(err){alert("No se ha podido importar: "+err.message)}e.target.value="";});

// PIN local: stores only a PBKDF2 hash and salt, never the PIN itself.
const PIN_KEY="wardrobe-pin-v1";let pinDigits="",pinMode="unlock",pendingPin="";
const pinGate=$("pinGate"),pinMessage=$("pinMessage");
function pinMsg(s,error=false){pinMessage.textContent=s;pinMessage.classList.toggle("error",error);}
function pinDots(){ $("pinDots").querySelectorAll("i").forEach((d,i)=>d.classList.toggle("filled",i<pinDigits.length));}
function pinModeSet(mode){
 pinMode=mode;pinDigits="";pinDots();
 $("pinTitle").textContent=mode==="setup"?"Crea tu PIN":mode==="confirm"?"Confirma tu PIN":"Introduce tu PIN";
 $("pinEyebrow").textContent=mode==="setup"?"CONFIGURACIÓN INICIAL":"ACCESO PRIVADO";
 $("pinDescription").textContent=mode==="setup"?"Elige seis números para proteger tu armario.":mode==="confirm"?"Escribe de nuevo los seis números.":"Desbloquea tu armario personal.";
 pinMsg(mode==="setup"?"Evita fechas de nacimiento o números fáciles.":"Usa seis números.");
}
function hex(bytes){return [...bytes].map(b=>b.toString(16).padStart(2,"0")).join("");}
function unhex(s){return new Uint8Array(s.match(/.{1,2}/g).map(x=>parseInt(x,16)));}
async function makePinHash(pin,saltHex){
 const salt=saltHex?unhex(saltHex):crypto.getRandomValues(new Uint8Array(16));
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:180000,hash:"SHA-256"},key,256);
 return {salt:hex(salt),hash:hex(new Uint8Array(bits))};
}
function sameHash(a,b){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
function unlockPin(){pinGate.classList.add("hidden");}
async function submitPin(){
 if(pinDigits.length!==6){pinMsg("Introduce los seis números.",true);return;}
 try{
  if(pinMode==="setup"){pendingPin=pinDigits;pinModeSet("confirm");return;}
  if(pinMode==="confirm"){
   if(!sameHash(pinDigits,pendingPin)){pendingPin="";pinModeSet("setup");pinMsg("Los PIN no coinciden. Prueba otra vez.",true);return;}
   localStorage.setItem(PIN_KEY,JSON.stringify(await makePinHash(pinDigits)));pendingPin="";unlockPin();return;
  }
  const saved=JSON.parse(localStorage.getItem(PIN_KEY)||"null");
  if(!saved){pinModeSet("setup");return;}
  const result=await makePinHash(pinDigits,saved.salt);
  if(sameHash(result.hash,saved.hash))unlockPin();else{pinDigits="";pinDots();pinMsg("PIN incorrecto. Inténtalo de nuevo.",true);}
 }catch(e){pinMsg("No se pudo verificar el PIN en este navegador.",true);}
}
document.querySelector(".pin-keypad").addEventListener("click",e=>{
 const b=e.target.closest("[data-pin]");if(!b)return;const a=b.dataset.pin;
 if(a==="clear"){pinDigits=pinDigits.slice(0,-1);pinDots();return;}
 if(a==="enter"){submitPin();return;}
 if(pinDigits.length<6){pinDigits+=a;pinDots();if(pinDigits.length===6)setTimeout(submitPin,120);}
});
pinGate.classList.remove("hidden");
if(!window.crypto?.subtle){pinMsg("Este navegador no permite verificar el PIN de forma segura.",true);}
else pinModeSet(localStorage.getItem(PIN_KEY)?"unlock":"setup");

(async()=>{try{db=await openDB();items=await all("items");outfits=await all("outfits");await migrateCategories();items=await all("items");refresh();if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});}catch(e){console.error(e);alert("No se pudo iniciar el almacenamiento local de esta aplicación.");}})();
