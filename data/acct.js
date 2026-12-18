/* Accounts: e-mail + password sign-in (Firebase Auth) and progress sync between devices (Firestore), over plain REST, no library.
   The config in data/acct_cfg.js is public by design: data is protected by the Firestore rules (each user reads and writes only users/<own uid>).
   Sync = three-way merge: base (last synced copy) + this device + the cloud, so work done on two devices adds up instead of overwriting. */
(function(){
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),U=undefined,isO=x=>x&&typeof x==="object"&&!Array.isArray(x);
/* both sides changed the same thing: f decides. One side changed: that side wins (a deletion is a change too). */
const m3=(b,l,r,f)=>same(l,r)?l:same(l,b)?r:same(r,b)?l:l===U?r:r===U?l:f(b,l,r);
/* counters: the same new value on both sides means both sides counted, so they are added */
const mc=(b,l,r,f)=>same(l,b)?r:same(r,b)?l:l===U?r:r===U?l:f(b,l,r);
const obj=(f,M)=>(b,l,r)=>{M=M||m3;const o={};b=isO(b)?b:{};if(!isO(l))return r;if(!isO(r))return l;for(const k of new Set([...Object.keys(r),...Object.keys(l)])){const v=M(b[k],l[k],r[k],f);if(v!==U)o[k]=v}return o};
const num=(b,l,r)=>Math.max(0,(l||0)+(r||0)-(b||0)),uniq=(a,b,k)=>{const s=new Set();return a.concat(b).filter(x=>{const i=k(x);return!s.has(i)&&s.add(i)})};
const F={
 KH:obj((b,l,r)=>[num(b&&b[0],l[0],r[0]),num(b&&b[1],l[1],r[1])],mc),
 KM:obj((b,l,r)=>[Math.max(l[0],r[0]),l[1]]),
 KS:obj((b,l,r)=>{const n=x=>(x.ans||[]).filter(a=>a!=null).length,w=n(l)>n(r)||(n(l)===n(r)&&(l.d||0)>=(r.d||0))?l:r,o=w===l?r:l;
  if(!same(l.ids,r.ids)||!same(l.ord,r.ord))return w;return{...w,ans:w.ans.map((a,i)=>a!=null?a:o.ans[i]),seen:{...(o.seen||{}),...(w.seen||{})}}}),
 KA:(b,l,r)=>{const K=x=>x.d+"|"+x.k,inB=new Set((b||[]).map(K)),L=new Set((l||[]).map(K)),R=new Set((r||[]).map(K));
  return uniq(l||[],r||[],K).filter(x=>!inB.has(K(x))||(L.has(K(x))&&R.has(K(x)))).sort((x,y)=>y.d-x.d).slice(0,80)},
 KW:obj((b,l,r)=>({c:Math.max(l.c,r.c),t:Math.max(l.t||0,r.t||0)})),
 KDL:obj((b,l,r)=>{const o={...l,...r};b=b||{};["q","c","fc","dc","fcT"].forEach(k=>{if(l[k]!==U||r[k]!==U)o[k]=num(b[k],l[k],r[k])});["dn","lsk"].forEach(k=>{if(l[k]||r[k])o[k]=uniq(l[k]||[],r[k]||[],x=>x)});
  const p=m3(b.plan,l.plan,r.plan,(x,y,z)=>z);if(p)o.plan=p;return o},mc),
 HL:obj((b,l,r)=>m3(b,l,r,(x,y,z)=>uniq(y,z,x=>x.join()))),
 SB:obj((b,l,r)=>uniq(l||[],r||[],x=>x)),
 set:(b,l,r)=>b===U?r:l};
const KEYS={"pbank-hl-v1":F.HL,"pbank-studied-v1":F.SB,"pbank-ibox":F.set};
const V={KH:"board-v",KM:"models-v1",KS:"sessions-v1",KA:"attempts-v1",KW:"wrong-v1",KDL:"daily-v1"};
for(const p of["pbank","pimt"]){for(const k in V)KEYS[p+"-"+V[k]+(k==="KH"?(p==="pbank"?2:1):"")]=F[k];KEYS[p+"-dur"]=F.set;KEYS[p+"-level"]=F.set}
function merge(b,l,r){const o={};for(const k in KEYS){/* a cleared list is an empty one, so only entries changed after the clearing stay */if(isO(b[k])){if(l[k]===U)l={...l,[k]:{}};if(r[k]===U)r={...r,[k]:{}}}const v=(KEYS[k]===F.KH||KEYS[k]===F.KDL?mc:m3)(b[k],l[k],r[k],KEYS[k]);if(v!==U)o[k]=v}return o}

const LS=localStorage,get=k=>{try{return JSON.parse(LS.getItem(k))}catch(e){return null}},put=(k,v)=>{v==null?LS.removeItem(k):LS.setItem(k,JSON.stringify(v))};
const K_U="pbank-acct",K_B="pbank-acct-base",K_P="pbank-acct-pend",K_R="pbank-acct-reset",K_S="pbank-acct-stat";
const local=()=>{const o={};for(const k in KEYS){const v=get(k);if(v!=null)o[k]=v}return o};
const b64=u=>{let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const pack=async o=>b64(new Uint8Array(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()));
const unpack=async s=>s?JSON.parse(await new Response(new Blob([unb(s)]).stream().pipeThrough(new DecompressionStream("gzip"))).text()):{};

const C=window.ACFG||{},/* the copy inside claude.ai cannot reach the service, so no button there */
 ok=!!(C.key&&C.pid&&window.CompressionStream&&/github\.io$|^localhost$|^127\./.test(location.hostname));
const A=C.auth||"https://identitytoolkit.googleapis.com/v1/accounts",TK=C.tok||"https://securetoken.googleapis.com/v1/token",FS=(C.fs||"https://firestore.googleapis.com/v1")+`/projects/${C.pid}/databases/(default)/documents/users/`,FT=FS.replace(/users\/$/,"stats");
let app,S=get(K_U),tok=null,busy=null,timer=0,dirty=false,state="",last=0;
const err=(c,s)=>Object.assign(new Error(c),{code:c,status:s});
async function req(u,o){let r;try{r=await fetch(u,o)}catch(e){throw err("NET")}let j={};try{j=await r.json()}catch(e){}if(!r.ok){const e=j.error||{};throw err(String(e.message||r.status).split(" ")[0],e.status||r.status)}return j}
const auth=(m,b)=>req(`${A}:${m}?key=${C.key}`,{method:"POST",headers:{"Content-Type":"application/json","X-Firebase-Locale":"ar"},body:JSON.stringify(b)});
async function idTok(){if(tok&&tok.x>Date.now()+6e4)return tok.t;
 const j=await req(`${TK}?key=${C.key}`,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=refresh_token&refresh_token="+encodeURIComponent(S.rt)});
 S.rt=j.refresh_token;put(K_U,S);tok={t:j.id_token,x:Date.now()+j.expires_in*1e3};return tok.t}
const EXP=/^(TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_DISABLED|USER_NOT_FOUND|INVALID_ID_TOKEN)$/;

async function once(){
 const t=await idTok(),H={Authorization:"Bearer "+t,"Content-Type":"application/json"},uid=S.uid;
 let doc=null;try{doc=await req(FS+uid,{headers:H})}catch(e){if(e.status!=="NOT_FOUND"&&e.status!==404)throw e}
 const f=doc&&doc.fields||{},rp=f.d?f.d.bytesValue:"",r=await unpack(rp);
 const pend=get(K_P);if(pend&&f.w&&f.w.stringValue===pend.w){put(K_B,pend.b)}put(K_P,null);
 const bp=get(K_B)||"",b=await unpack(bp);app.save();const l=local();dirty=false;
 /* "start over" on this device clears the cloud copy too, whatever another device added before */
 const rs=get(K_R)||[],r0={...r};rs.forEach(k=>{delete b[k];delete r0[k]});
 const m=merge(b,l,r0),mp=await pack(m),lp=same(m,l)?mp:await pack(l);
 if(!same(m,r)){const w=Math.random().toString(36).slice(2)+Date.now().toString(36);
  if(mp.length*.75>1e6)throw err("TOO_BIG");
  put(K_P,{w,b:lp});
  await req(FS+uid+"?"+(doc?"currentDocument.updateTime="+encodeURIComponent(doc.updateTime):"currentDocument.exists=false"),{method:"PATCH",headers:H,body:JSON.stringify({fields:{d:{bytesValue:mp},w:{stringValue:w},t:{integerValue:String(Date.now())}}})});}
 if(!S||S.uid!==uid)return;
 if(same(get(K_R)||[],rs))put(K_R,null);
 /* base = what this device has already taken in: its own copy while a question is open, the merged copy once it is applied */
 if(app.idle()){const n=local(),z=merge(l,n,m);if(!same(z,n)){for(const k in KEYS)put(k,z[k]);app.reload()}put(K_B,mp)}else{put(K_B,lp);if(!same(m,l))later=true}
 put(K_P,null)}
/* stats/<uid>: a small study summary that only the site owner can read (see firestore.rules) */
async function stat(){if(!S||S.exp||!app||!app.stats)return;const s=S,j=JSON.stringify(app.stats()),k=get(K_S)||{};if(k.j===j&&k.n===s.nm&&Date.now()-k.t<18e5)return;
 try{const t=await idTok(),la=Date.now();await req(FT+"/"+s.uid,{method:"PATCH",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify({fields:{nm:{stringValue:s.nm||""},em:{stringValue:s.em},c:{integerValue:String(s.c||0)},la:{integerValue:String(la)},j:{stringValue:j}}})});if(S===s)put(K_S,{j,n:s.nm,t:la})}catch(e){}}
const isAdm=()=>!!(C.admin&&S&&!S.exp&&S.uid===C.admin);
async function list(){const go=async()=>{const o=[];let p="";do{const r=await req(FT+"?pageSize=300"+(p?"&pageToken="+encodeURIComponent(p):""),{headers:{Authorization:"Bearer "+await idTok()}});o.push(...(r.documents||[]));p=r.nextPageToken}while(p);return o};
 return go()}
/* names/<key> = {u: uid}: one account per username and per mailbox. The service lets only the first one create a key.
   Spelling variants count as the same: case, spaces, dots, marks, hamza; and dots or +tags in an e-mail. */
const FN=FS.replace(/users\/$/,"names/"),nkey=n=>"n."+n.normalize("NFKC").toLowerCase().replace(/[\p{M}\s._\u0640-]/gu,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632);
async function ekey(e){let[a,d]=e.trim().toLowerCase().split("@");a=a.split("+")[0];if(d==="googlemail.com")d="gmail.com";if(d==="gmail.com")a=a.replace(/\./g,"");
 return"e."+[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(a+"@"+d)))].map(x=>x.toString(16).padStart(2,"0")).join("")}
const holder=async k=>{try{return(await req(FN+encodeURIComponent(k)+"?key="+C.key)).fields.u.stringValue}catch(e){if(e.status==="NOT_FOUND"||e.status===404)return"";throw e}};
const FL=FS.replace(/users\/$/,"login/"),hd=t=>({Authorization:"Bearer "+t,"Content-Type":"application/json"});
/* login/<name key> = {u,e}: lets a username stand in for the e-mail at sign-in */
const setLogin=(t,u,k,e)=>req(FL+encodeURIComponent(k),{method:"PATCH",headers:hd(t),body:JSON.stringify({fields:{u:{stringValue:u},e:{stringValue:e}}})}),
 dropLogin=(t,k)=>req(FL+encodeURIComponent(k),{method:"DELETE",headers:hd(t)}).catch(()=>{}),
 byName=async n=>{try{return(await req(FL+encodeURIComponent(nkey(n))+"?key="+C.key)).fields.e.stringValue}catch(e){if(e.status==="NOT_FOUND"||e.status===404)return"";throw e}};
const claim=async(t,u,k)=>{try{await req(FN+encodeURIComponent(k)+"?currentDocument.exists=false",{method:"PATCH",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify({fields:{u:{stringValue:u}}})});return true}catch(e){if(e.code==="NET")throw e;const h=await holder(k);if(!h)throw e;return h===u}};
const release=(t,k)=>req(FN+encodeURIComponent(k),{method:"DELETE",headers:{Authorization:"Bearer "+t}}).catch(()=>{});
/* accounts made before this check, or cut off half-way, take their keys on the next save */
async function reserve(){const s=S;if(!s||s.exp)return;const k=s.nm?nkey(s.nm):"";if(s.rk===k+"!2")return;try{const t=await idTok();await claim(t,s.uid,await ekey(s.em));if(k&&!await claim(t,s.uid,k)){app.toast("اسم المستخدم «"+s.nm+"» محجوز لحساب تاني. غيّره من حسابك.");return}if(k)await setLogin(t,s.uid,k,s.em);if(S===s){s.rk=k+"!2";put(K_U,s)}}catch(e){}}
async function seen(){const u=(await auth("lookup",{idToken:await idTok()})).users[0],v=!!u.emailVerified,n=u.displayName||"",c=+u.createdAt||0;if(S&&(v!==!!S.vf||n!==(S.nm||"")||c!==S.c)){if(v&&!S.vf)tok=null;/* the old token still says "not confirmed" */S.vf=v;S.nm=n;S.c=c;put(K_U,S);paint();return true}}
const gate=on=>document.documentElement.classList.toggle("gate",on);

/* ---------- questions ----------
   bank/meta + bank/<version>-<n>: readable only with a signed-in account. A copy is kept on the device (IndexedDB) so it opens fast and offline; signing out deletes it. */
/* drawings and boards: ink/<uid>, a gzip copy next to the progress document, merged by the page (newest wins per paragraph or board) */
const FI=FS.replace(/users\/$/,"ink/");
const ink={async get(){if(!ok||!S||S.exp||!app)return null;try{const d=await req(FI+S.uid,{headers:{Authorization:"Bearer "+await idTok()}});return await unpack(d.fields.d.bytesValue)}catch(e){if(e.status==="NOT_FOUND"||e.status===404)return{};throw e}},
 async put(o){if(!ok||!S||S.exp)return;const p=await pack(o);if(p.length*.75>1e6)throw err("TOO_BIG");await req(FI+S.uid,{method:"PATCH",headers:{Authorization:"Bearer "+await idTok(),"Content-Type":"application/json"},body:JSON.stringify({fields:{d:{bytesValue:p}}})})}};
const FB=FS.replace(/users\/$/,"bank/"),DBN="pbank-bank";
const idb=(m,f)=>new Promise((res,rej)=>{const r=indexedDB.open(DBN,1);r.onupgradeneeded=()=>r.result.createObjectStore("s");r.onerror=()=>rej(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction("s",m),q=f(t.objectStore("s"));t.oncomplete=()=>{d.close();res(q.result)};t.onerror=t.onabort=()=>{d.close();rej(t.error)}}});
const bget=async i=>(await req(FB+i,{headers:{Authorization:"Bearer "+await idTok()}})).fields,meta=async()=>{const f=await bget("meta");return{v:f.v.stringValue,n:+f.n.integerValue}};
async function pull(m){m=m||await meta();const u=(await Promise.all(Array.from({length:m.n},(_,i)=>bget(m.v+"-"+i)))).map(f=>unb(f.d.bytesValue)),c={v:m.v,u};try{await idb("readwrite",s=>s.put(c,"b"))}catch(e){}return c}
const open1=async c=>JSON.parse(await new Response(new Blob(c.u).stream().pipeThrough(new DecompressionStream("gzip"))).text());
let booting=null;
/* the app opens only after the e-mail is confirmed (the rules refuse the questions before that); the owner account is exempt in both places */
const held=()=>!!S&&!S.vf&&!isAdm();
async function holdOn(H,m,b){let net=false;if(held())try{await seen()}catch(e){if(EXP.test(e.code))return false;net=e.code==="NET"}
 if(!S)return true;const v=$("#ldv"),w=held();v.hidden=!w;if(w){H.add("load");m.textContent="";b.classList.add("hide");$("#ldve").textContent=S.em;$("#ldvn").textContent=net?MSG.NET:""}return w}
const unl=()=>["QB","QBI","QT","LS","LSEN","LSI","XC","XE","GLOSS"].forEach(k=>{try{delete window[k]}catch(e){}});
function boot(){return booting||(booting=(async()=>{const H=document.documentElement.classList,m=$("#ldgm"),b=$("#ldgr");H.add("load");
 if(await holdOn(H,m,b)){booting=null;return false}
 m.textContent="عم يفتح الأسئلة…";b.classList.add("hide");
 let c=null,src=null;try{c=await idb("readonly",s=>s.get("b"));if(c)src=await open1(c)}catch(e){c=null}
 try{if(!src)src=await open1(await pull())}catch(e){booting=null;
  if(EXP.test(e.code)&&S){S.exp=1;put(K_U,S);set("exp");m.textContent="انتهت جلستك. ادخل كمان مرة.";open()}else{tok=null;m.textContent=e.code==="NET"?"ما في اتصال بالنت. الأسئلة بتنزل أول مرة بس، وبعدها بتفتح بدون نت.":"ما قدرت أفتح الأسئلة ("+(e.code||e.name)+").";b.classList.remove("hide")}return false}
 src.forEach(x=>{const s=document.createElement("script");s.textContent=x;document.head.append(s);s.remove()});
 H.remove("load");window.BOOT();unl();paint();
 if(c&&!S.exp)meta().then(m=>m.v!==c.v&&pull(m).then(()=>app.toast("نزلت نسخة محدّثة من الأسئلة. حدّث الصفحة لتشوفها."))).catch(()=>{});
 return true})())}
const start1=()=>boot().then(r=>{if(r){if(S.exp)set("exp");sync()}});
let later=false,due=0;
function sync(){if(!ok||!S||S.exp||!app)return Promise.resolve(false);if(busy)return busy.then(()=>dirty?sync():state==="ok");clearTimeout(timer);timer=0;set("sync");
 busy=(async()=>{try{for(let i=0;;i++){try{later=false;await once();break}catch(e){if(i<4&&(e.status==="FAILED_PRECONDITION"||e.status==="ALREADY_EXISTS"||e.status==="ABORTED"))continue;throw e}}last=Date.now();set("ok");stat();reserve();return true}
 catch(e){dirty=true;if(EXP.test(e.code)&&S){S.exp=1;put(K_U,S);set("exp")}else{set(e.code==="NET"?"off":"err");clearTimeout(timer);timer=setTimeout(sync,6e4)}return false}finally{busy=null}})();return busy}
/* leaving the page or switching apps saves at once, so nothing waits on a button */
const flush=()=>{if(dirty&&ok&&S&&!S.exp&&app)sync()};
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")flush()});addEventListener("pagehide",flush);
function touch(k){if(!ok||!S||S.exp||!(k in KEYS))return;dirty=true;const w=C.wait||(/sessions/.test(k)?2e4:2500),at=Date.now()+w;if(!timer||at<due){clearTimeout(timer);due=at;timer=setTimeout(()=>{timer=0;sync()},w)}paint()}
const PULL=()=>{if(S&&!S.exp&&!app&&held()){if(!$("#ldv").hidden)start1();return}if(S&&(dirty||later||Date.now()-last>(C.pull||3e4)))sync()};
function wipe(){for(const k in KEYS)LS.removeItem(k);["pbank-ink-v1","pbank-tool-v1",K_U,K_B,K_P,K_R,K_S].forEach(k=>LS.removeItem(k))}

/* ---------- screens ---------- */
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const MSG={NAME_TAKEN:"اسم المستخدم محجوز. اختار اسم تاني.",EMAIL_EXISTS:"هاد الإيميل إله حساب من قبل. ادخل فيه من «دخول».",INVALID_LOGIN_CREDENTIALS:"الإيميل (أو اسم المستخدم) أو كلمة السر غلط.",INVALID_PASSWORD:"الإيميل (أو اسم المستخدم) أو كلمة السر غلط.",EMAIL_NOT_FOUND:"الإيميل (أو اسم المستخدم) أو كلمة السر غلط.",INVALID_EMAIL:"الإيميل مش مكتوب صح.",WEAK_PASSWORD:"كلمة السر ضعيفة، خلّيها 8 أحرف أو أكتر.",PASSWORD_DOES_NOT_MEET_REQUIREMENTS:"كلمة السر ضعيفة، زيد أرقام وأحرف كبيرة.",TOO_MANY_ATTEMPTS_TRY_LATER:"محاولات كتير. استنى كم دقيقة وجرّب.",USER_DISABLED:"هاد الحساب موقوف.",NET:"ما في اتصال بالخدمة. تأكد من النت وجرّب كمان مرة."};
const say=e=>MSG[e.code]||"صار خطأ ("+e.code+"). جرّب كمان مرة.";
let mode="in",note="",bad=false,wait=false,ask="",em="",nm="",D;
const ago=()=>last?new Date(last).toLocaleTimeString("ar",{hour:"numeric",minute:"2-digit"}):"";
const ST=()=>({sync:"عم يحفظ…",ok:dirty?"في تغييرات رح تنحفظ بعد لحظات":"✓ كل شي محفوظ بحسابك · "+ago(),off:"بدون نت. حلّك محفوظ عالجهاز وبينرفع لما يرجع النت.",err:"ما زبط الحفظ. رح يحاول كمان مرة لحاله.",exp:""}[state]||"");
function set(s){state=s;paint()}
function paint(){document.dispatchEvent(new Event("acctpaint"));const b=$("#acb");if(!b)return;$("#admnav").hidden=!isAdm();b.classList.toggle("on",!!S&&!S.exp);b.classList.toggle("al",!!S&&(!!S.exp||state==="err"));b.querySelector("span").textContent=S?S.nm||"حسابي":"دخول";const s=D&&D.querySelector("#acst");if(s)s.textContent=ST()}
/* username: shown in the header and the account; kept in the sign-in service, so it follows the account to every device */
const NM=/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} ._-]{1,19}$/u,BADNM="اسم المستخدم من حرفين لـ 20 حرف: أحرف وأرقام ومسافة و _ بس.";
const nmIn=v=>`<label>اسم المستخدم<input id="acnm" type="text" dir="auto" autocomplete="nickname" maxlength="20" required value="${esc(v||"")}"></label>`;
const rename=(t,n)=>auth("update",{idToken:t,displayName:n,returnSecureToken:false});
const guest=()=>{const l=local();return["pbank-board-v2","pimt-board-v1"].reduce((n,k)=>n+Object.keys(l[k]||{}).length,0)};
function draw(){const g=S?0:guest(),n=note?`<p class="acn ${bad?"bad":"good"}" role="alert">${esc(note)}</p>`:"",X=`<button class="acx" data-ac="close" aria-label="إغلاق">✕</button>`;
 const pw=(id,ac,lb)=>`<label>${lb}<span class="acp"><input id="${id}" type="password" dir="ltr" autocomplete="${ac}" required ${ac==="new-password"?'minlength="8"':""}><button type="button" data-ac="eye">إظهار</button></span></label>`;
 if(S&&!S.exp){D.innerHTML=`${X}<h2>${esc(S.nm||"حسابي")}</h2><p class="acm" dir="ltr">${esc(S.em)}</p><p class="muted" id="acst">${ST()}</p>${n}
  ${S.vf?"":`<p class="acv">إيميلك مش مأكّد لسا. افتح الرسالة اللي وصلتك واكبس الرابط. <button class="acl" data-ac="verify">ابعتها كمان مرة</button></p>`}
  ${ask==="nm"?`<form id="acf" data-f="nm">${nmIn(S.nm)}<div class="row"><button class="btn" ${wait?"disabled":""}>احفظ الاسم</button><button type="button" class="btn ghost" data-ac="noask">رجوع</button></div></form>`
  :ask==="del"?`<form id="acf" data-f="del"><p><b>حذف الحساب بيمسح كل تقدّمك من السحابة ومن هاد الجهاز، وما بيرجع.</b></p>${pw("acpw","current-password","اكتب كلمة السر للتأكيد")}<div class="row"><button class="btn warn" ${wait?"disabled":""}>احذف حسابي نهائياً</button><button type="button" class="btn ghost" data-ac="noask">لا، خلّيه</button></div></form>`
  :ask==="out"?`<p><b>في حل لسا ما انرفع لحسابك.</b> إذا طلعت هلأ رح يضيع.</p><div class="row"><button class="btn warn" data-ac="outf">اطلع وضيّعه</button><button class="btn ghost" data-ac="noask">خلّيني</button></div>`
  :`<div class="aca"><button class="btn" data-ac="sync" ${wait?"disabled":""}>احفظ هلأ</button><button class="btn ghost" data-ac="out" ${wait?"disabled":""}>تسجيل خروج</button><button class="acl" data-ac="nm">${S.nm?"تغيير اسم المستخدم":"ضيف اسم مستخدم"}</button><button class="acl" data-ac="chpw">تغيير كلمة السر</button><button class="acl d" data-ac="del">حذف الحساب</button></div><p class="muted acs">تسجيل الخروج بيشيل تقدّمك من هاد الجهاز، وبيضل محفوظ بحسابك.</p>`}`;return}
 if(S&&S.exp){D.innerHTML=`${X}<h2>ادخل كمان مرة</h2><p class="muted">انتهت جلستك. حلّك محفوظ على هاد الجهاز، وبينرفع أول ما تدخل.</p>${n}<form id="acf" data-f="in"><label>الإيميل<input id="acem" type="email" dir="ltr" value="${esc(S.em)}" readonly></label>${pw("acpw","current-password","كلمة السر")}<button type="button" class="acl acf" data-ac="forgot">هل نسيت كلمة السر؟</button><button class="btn" ${wait?"disabled":""}>${wait?"لحظة…":"دخول"}</button></form>`;return}
 if(mode==="fg"){D.innerHTML=`${X}<h2>هل نسيت كلمة السر؟</h2><p class="muted">اكتب إيميلك وبنبعتلك رابط تختار منه كلمة سر جديدة.</p>${n}<form id="acf" data-f="fg"><label>الإيميل أو اسم المستخدم<input id="acem" type="text" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false" required value="${esc(em)}"></label><button class="btn" ${wait?"disabled":""}>ابعتلي الرابط</button></form><button class="acl" data-ac="in">رجوع للدخول</button>`;return}
 const up=mode==="up";D.innerHTML=`${X}<div class="act2" role="group" aria-label="دخول أو حساب جديد"><button data-ac="in" aria-pressed="${!up}">دخول</button><button data-ac="up" aria-pressed="${up}">حساب جديد</button></div>
 <p class="muted">${up?"اعمل حساب بإيميلك، وتقدّمك بيفتح معك على أي جهاز.":"ادخل بإيميلك وكمّل من وين وقفت."}</p>${n}
 <form id="acf" data-f="${up?"up":"in"}">${up?nmIn(nm):""}<label>${up?"الإيميل":"الإيميل أو اسم المستخدم"}<input id="acem" type="${up?"email":"text"}" dir="ltr" autocomplete="${up?"email":"username"}" autocapitalize="none" spellcheck="false" required value="${esc(em)}"></label>${pw("acpw",up?"new-password":"current-password",up?"كلمة السر (8 أحرف أو أكتر)":"كلمة السر")}${up?pw("acpw2","new-password","كلمة السر كمان مرة"):`<button type="button" class="acl acf" data-ac="forgot">هل نسيت كلمة السر؟</button>`}
 ${g?`<label class="ack"><input type="checkbox" id="acg" checked><span>ضيف الحل الموجود على هاد الجهاز (${g} سؤال) لحسابي. إذا شلتها بينمسح عن الجهاز.</span></label>`:""}
 <button class="btn" ${wait?"disabled":""}>${wait?"لحظة…":up?"اعمل الحساب":"دخول"}</button>${up?`<p class="muted" style="margin:0">إدارة الموقع بتشوف اسمك وإيميلك ونشاطك الدراسي.</p>`:""}</form>`}
function tell(m,b){note=m;bad=!!b;draw()}
async function entered(j,vf,keep,name,c){const again=S&&S.exp;
 if(!again){if(!keep){if(app)app.drop();for(const k in KEYS)LS.removeItem(k)}put(K_B,null);put(K_P,null)}
 S={uid:j.localId,em:j.email,rt:j.refreshToken,vf,nm:name||"",c:c||0};put(K_U,S);tok={t:j.idToken,x:Date.now()+j.expiresIn*1e3};gate(false);if(!app){D.close();if(!await boot())return false}else if(!again)app.reload();note="";em="";nm="";draw();const r=await sync();if(!again&&r&&(name||vf)){D.close();app.home();app.toast("أهلاً"+(name?" "+name:"")+"! "+(vf?"تقدّمك جاهز على هاد الجهاز.":"إذا لسا ما أكدت إيميلك، افتح الرسالة اللي وصلتك واكبس الرابط."))}else if(!D.open)D.showModal();return r}
async function submit(f){const v=i=>(D.querySelector(i)||{}).value||"",e=v("#acem").trim(),p=v("#acpw"),g=D.querySelector("#acg"),keep=!g||g.checked;const N=v("#acnm").replace(/\s+/g," ").trim();if(e)em=e;if(f==="up")nm=N;
 if((f==="up"||f==="nm")&&!NM.test(N))return tell(BADNM,1);
 if(f==="up"){if(p.length<8)return tell(MSG.WEAK_PASSWORD,1);if(p!==v("#acpw2"))return tell("كلمتين السر مش زي بعض.",1)}
 wait=true;note="";D.querySelectorAll("button.btn").forEach(b=>b.disabled=true);
 try{
  if(f==="nm"){const t=await idTok(),o=S.nm?nkey(S.nm):"",k=nkey(N);if(!await claim(t,S.uid,k))throw err("NAME_TAKEN");await rename(t,N);await setLogin(t,S.uid,k,S.em).catch(()=>{});if(o&&o!==k)await dropLogin(t,o);S.rk="";if(o&&o!==k&&await holder(o)===S.uid)await release(t,o);S.nm=N;put(K_U,S);ask="";wait=false;paint();stat();return tell("تم حفظ اسم المستخدم.")}
  if(f==="fg"){try{const E=e.includes("@")?e:await byName(e);if(!E)throw err("EMAIL_NOT_FOUND");await auth("sendOobCode",{requestType:"PASSWORD_RESET",email:E})}catch(x){if(x.code!=="EMAIL_NOT_FOUND")throw x}wait=false;return tell("إذا الإيميل إله حساب، وصله رابط هلأ. شوف كمان البريد المزعج (Spam).")}
  if(f==="del"){const j=await auth("signInWithPassword",{email:S.em,password:p,returnSecureToken:true});if(busy)await busy;if(S.nm)await dropLogin(j.idToken,nkey(S.nm));for(const k of[await ekey(S.em),S.nm&&nkey(S.nm)])if(k)await release(j.idToken,k);await req(FT+"/"+S.uid,{method:"DELETE",headers:{Authorization:"Bearer "+j.idToken}});await req(FI+S.uid,{method:"DELETE",headers:{Authorization:"Bearer "+j.idToken}}).catch(()=>{});await req(FS+S.uid,{method:"DELETE",headers:{Authorization:"Bearer "+j.idToken}});await auth("delete",{idToken:j.idToken});leave();return}
  if(f==="up"){const ek=await ekey(e),nk=nkey(N);if(await holder(nk))throw err("NAME_TAKEN");if(await holder(ek))throw err("EMAIL_EXISTS");const j=await auth("signUp",{email:e,password:p,returnSecureToken:true});let nn=N;try{await claim(j.idToken,j.localId,ek);if(!await claim(j.idToken,j.localId,nk))throw 0;await rename(j.idToken,N);await setLogin(j.idToken,j.localId,nk,j.email||e).catch(()=>{})}catch(x){nn=""}auth("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:j.idToken}).catch(()=>{});const r=await entered(j,false,keep,nn,Date.now());wait=false;return tell("تم! حسابك جاهز."+(nn?"":" بس اسم المستخدم ما انحفظ، ضيفه من هون.")+(r||!app?"":" بس لسا ما زبط الحفظ، رح يحاول لحاله."),!r&&app)}
  const E=e.includes("@")?e:await byName(e);if(!E)throw err("INVALID_LOGIN_CREDENTIALS");const j=await auth("signInWithPassword",{email:E,password:p,returnSecureToken:true});if(S&&S.exp&&j.localId!==S.uid)throw err("OTHER_ACCOUNT");
  let vf=true,cr=0,un=j.displayName||"";try{const u=await auth("lookup",{idToken:j.idToken});vf=!!u.users[0].emailVerified;un=u.users[0].displayName||un;cr=+u.users[0].createdAt}catch(x){}
  const r=await entered(j,vf,keep,un,cr);wait=false;tell(r?"أهلاً"+(un?" "+un:"")+"! تقدّمك جاهز على هاد الجهاز.":"دخلت، بس لسا ما زبط يجيب تقدّمك. رح يحاول لحاله.",!r)
 }catch(x){wait=false;tell(say(x),1)}}
async function leave(){if(app)app.drop();S=null;wipe();await new Promise(y=>{setTimeout(y,1500);try{const r=indexedDB.deleteDatabase(DBN);r.onsuccess=r.onerror=y}catch(e){y()}});location.reload()}
async function act(a,b){
 if(a==="close")return D.close();if(a==="eye"){const i=b.previousElementSibling,s=i.type==="password";i.type=s?"text":"password";b.textContent=s?"إخفاء":"إظهار";return}
 if(a==="in"||a==="up"){const i=$("#acem");if(i)em=i.value;const k=$("#acnm");if(k)nm=k.value;mode=a;return tell("")}
 if(a==="forgot"){const i=$("#acem");if(i)em=i.value;if(S)return act("chpw");mode="fg";return tell("")}
 if(a==="noask"){ask="";return tell("")}if(a==="nm"){ask="nm";return tell("")}if(a==="del"){ask="del";return tell("")}if(a==="outf")return leave();
 if(a==="sync"){wait=true;draw();await sync();wait=false;return tell("")}
 if(a==="out"){if(!app&&!guest())return leave();wait=true;draw();dirty=true;const r=await sync();wait=false;if(r)return leave();ask="out";return tell("")}
 try{if(a==="chpw"){await auth("sendOobCode",{requestType:"PASSWORD_RESET",email:S.em});return tell("بعتنالك رابط على إيميلك تختار منه كلمة سر جديدة.")}
  if(a==="verify"){await auth("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:await idTok()});return tell("انبعتت. شوف كمان البريد المزعج (Spam).")}}catch(x){tell(say(x),1)}}
async function open(m){note="";ask="";if(m)mode=m;draw();if(!D.open)D.showModal();if(S&&!S.exp)try{if(await seen()&&!ask&&!wait)draw()}catch(e){}}
let adm=null;
async function admin(el){if(!isAdm())return app.home();if(adm)return adm(el);el.innerHTML="";const s=document.createElement("script");s.src="data/admin.js?v=2";s.onload=()=>{adm=e=>window.ADMIN(e,{list,parts:app.parts});if(isAdm())adm(el)};s.onerror=()=>{el.textContent="ما قدرت أفتح اللوحة. تأكد من النت وجرّب كمان مرة."};document.head.append(s)}
window.ACCT={who:()=>S&&!S.exp?(S.nm||S.em.split("@")[0]):"",merge,touch,admin,ink,reset(ks){if(S){put(K_R,[...new Set([...(get(K_R)||[]),...ks])]);touch(ks[0])}},ready(a){app=a},start(files){const b=$("#acb");if(!ok){b.remove();const H=document.documentElement.classList;if(H.contains("load")&&!S)return files();H.remove("load");H.add("gate");document.querySelectorAll("[data-acopen]").forEach(x=>{x.disabled=true;x.textContent="حدّث المتصفح لتقدر تدخل"});return}
 gate(!S);document.addEventListener("click",e=>{const x=e.target.closest("[data-acopen]");if(x)open(x.dataset.acopen)});
 /* signed in or out in another tab */
 addEventListener("storage",e=>{if(e.key===K_U&&!e.newValue===!!S){if(app)app.drop();location.reload()}});
 D=document.createElement("dialog");D.id="acd";D.setAttribute("aria-label","الحساب");document.body.append(D);b.hidden=false;b.onclick=e=>{e.stopPropagation();open(S?"":"in")};
 D.addEventListener("keydown",e=>e.stopPropagation());D.addEventListener("click",e=>{e.stopPropagation();if(e.target===D)return D.close();const x=e.target.closest("[data-ac]");if(x)act(x.dataset.ac,x)});
 D.addEventListener("submit",e=>{e.preventDefault();submit(e.target.dataset.f)});
 paint();$("#ldgr").onclick=start1;
 $("#ldvc").onclick=async()=>{const n=$("#ldvn");n.textContent="لحظة…";await start1();if(held()&&!n.textContent)n.textContent="لسا ما تأكد. افتح الرسالة واكبس الرابط، وبعدها جرّب."};
 $("#ldvs").onclick=async()=>{const n=$("#ldvn");n.textContent="لحظة…";try{await auth("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:await idTok()});n.textContent="انبعتت رسالة جديدة."}catch(e){n.textContent=say(e)}};
 /* wrong address: the unconfirmed account (never opened, so empty) is removed, and its username is free again */
 $("#ldvo").onclick=async()=>{const s=S;$("#ldvn").textContent="لحظة…";try{const k=await idTok();await auth("delete",{idToken:k});for(const x of[await ekey(s.em),s.nm&&nkey(s.nm)])if(x)await release(k,x)}catch(e){}leave()};
 /* no copying, printing or saving; typing fields and the contact address stay normal. This stops the ordinary ways only */
 const free=e=>e.target.closest&&e.target.closest("input,textarea,footer,#acd"),no=e=>{if(free(e))return;e.preventDefault();if(app)app.toast("النسخ والطباعة مقفولين بهالموقع.")};
 ["copy","cut"].forEach(k=>document.addEventListener(k,no,true));["contextmenu","dragstart"].forEach(k=>document.addEventListener(k,e=>{if(!free(e))e.preventDefault()},true));
 document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&/^(KeyS|KeyP|KeyU)$/.test(e.code)){e.preventDefault();e.stopPropagation();no(e)}},true);
 if(S)start1();
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"){if(dirty)sync()}else PULL()});addEventListener("online",()=>{if(S)sync()});addEventListener("focus",PULL)},
 idle(){if(later&&app&&app.idle())sync()}};
})();
