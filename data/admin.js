/* Admin dashboard (loaded only for the site owner). Every number and text comes from users' own documents, so all of it is escaped or turned into a number. */
window.ADMIN=function(el,api){
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),N=x=>{x=+x;return isFinite(x)&&x>0?Math.round(x):0},O=x=>x&&typeof x==="object"?x:{};
const P=api.parts,DAY=864e5,nf=n=>n.toLocaleString("en"),pct=(c,n)=>n?Math.min(100,Math.round(c/n*100)):0;
const dk=t=>{const d=new Date(t);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const days=n=>Array.from({length:n},(_,i)=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-(n-1-i));return dk(d)});
const dLab=k=>{const a=k.split("-");return+a[2]+"/"+ +a[1]};
const date=t=>t?new Date(t).toLocaleDateString("ar",{day:"numeric",month:"long",year:"numeric"}):"—";
const ago=t=>{if(!t)return"—";const m=Math.max(0,(Date.now()-t)/6e4|0);if(m<5)return"هلأ";if(m<60)return"قبل "+m+" دقيقة";const h=m/60|0;if(h<24)return h===1?"قبل ساعة":h===2?"قبل ساعتين":"قبل "+h+(h<11?" ساعات":" ساعة");const d=h/24|0;return d===1?"قبل يوم":d===2?"قبل يومين":d<31?"قبل "+d+(d<11?" أيام":" يوم"):date(t)};
let U=[],sort="la",dir=-1,find="",openId="",pf="all",at=0;

function read(f,id){let j={};try{j=O(JSON.parse(f.j.stringValue))}catch(e){}
 const u={id,nm:(f.nm||{}).stringValue||"",em:(f.em||{}).stringValue||"",c:N((f.c||{}).integerValue),la:N((f.la||{}).integerValue),p:{},d:{},q:0,ok:0,w:0,fc:0,ex:[]};
 for(const p in P){const x=O(j[p]),t={};for(const k in P[p].T){const a=O(O(x.t)[k]),n=N(a[0]),c=Math.min(n,N(a[1]));if(n){t[k]=[n,c];u.q+=n;u.ok+=c}}
  u.p[p]={t,u:N(x.u),m:N(x.m)};u.w+=N(x.w);
  (Array.isArray(x.ex)?x.ex:[]).slice(0,6).forEach(e=>{e=O(e);u.ex.push({d:N(e.d),t:String(e.t||"").slice(0,80),p:Math.min(100,N(e.p)),n:N(e.n)})})}
 const D=O(j.d);for(const k in D)if(/^\d{4}-\d\d-\d\d$/.test(k)){const a=O(D[k]);u.d[k]=[N(a[0]),N(a[1]),N(a[2])];u.fc+=N(a[2])}
 u.ex.sort((a,b)=>b.d-a.d);const l=[];for(const p in P)for(const k in u.p[p].t)l.push([p,k,...u.p[p].t[k]]);
 u.top=l.slice().sort((a,b)=>b[2]-a[2])[0];u.weak=l.filter(x=>x[2]>=5).sort((a,b)=>a[3]/a[2]-b[3]/b[2])[0];
 u.q7=days(7).reduce((s,k)=>s+(u.d[k]?u.d[k][0]:0),0);u.acc=pct(u.ok,u.q);return u}
const on=(u,k)=>dk(u.la)===k||!!(u.d[k]&&(u.d[k][0]||u.d[k][2]));
const tn=x=>x?P[x[0]].T[x[1]]:"—";
const hb=(name,v,mx,txt,tip)=>`<div class="ah" data-tip="${esc(tip)}"><span>${esc(name)}</span><i><b style="width:${mx?Math.max(1.5,v/mx*100):0}%"></b></i><em>${esc(txt)}</em></div>`;
function cols(ks,f,unit,label){const v=ks.map(f),mx=Math.max(1,...v),top=v.indexOf(Math.max(...v)),n=ks.length;
 return`<div class="ac" role="img" aria-label="${esc(label+": "+ks.map((k,i)=>dLab(k)+" "+v[i]).join("، "))}">${ks.map((k,i)=>`<div data-tip="${esc(dLab(k)+" · "+nf(v[i])+" "+unit)}"><span>${v[i]&&(i===top||i===n-1)?nf(v[i]):""}</span><b style="height:${v[i]?Math.max(3,v[i]/mx*100):0}%"></b></div>`).join("")}</div><div class="ax" aria-hidden="true">${ks.map((k,i)=>`<span>${(n-1-i)%2?"":dLab(k)}</span>`).join("")}</div>`}
const tile=(v,l,s)=>`<div class="stat"><b>${v}</b><span>${l}</span><small>${s}</small></div>`;

function interests(){const r=[];for(const p in P)if(pf==="all"||pf===p)for(const k in P[p].T){let q=0,ok=0,n=0;U.forEach(u=>{const a=u.p[p].t[k];if(a){q+=a[0];ok+=a[1];n++}});if(q)r.push({n:P[p].T[k]+(pf==="all"?" · "+P[p].n:""),q,ok,u:n})}
 r.sort((a,b)=>b.q-a.q);const mx=r[0]?r[0].q:0;
 return r.length?r.slice(0,12).map(x=>hb(x.n,x.q,mx,nf(x.q),`${x.n}: ${nf(x.q)} إجابة من ${x.u} مستخدم، الدقة ${pct(x.ok,x.q)}%`)).join(""):`<p class="muted">لسا ما حدا حلّ أسئلة هون.</p>`}
function detail(u){const ks=days(14);return`<div class="adg">
 <div><h3>نشاطه آخر 14 يوم</h3>${cols(ks,k=>u.d[k]?u.d[k][0]:0,"سؤال","الأسئلة كل يوم")}</div>
 <div><h3>اهتماماته</h3>${Object.keys(P).map(p=>{const t=u.p[p].t,k=Object.keys(t).sort((a,b)=>t[b][0]-t[a][0]);return k.length?`<p class="muted">${P[p].n}: ${nf(u.p[p].u)} سؤال مختلف، والنماذج اللي خلّصها ${u.p[p].m}</p>`+k.slice(0,6).map(x=>hb(P[p].T[x],t[x][0],t[k[0]][0],t[x][0]+" · "+pct(t[x][1],t[x][0])+"%",`${P[p].T[x]}: ${t[x][0]} إجابة، الدقة ${pct(t[x][1],t[x][0])}%`)).join(""):""}).join("")||`<p class="muted">لسا ما حلّ أسئلة.</p>`}</div>
 <div><h3>آخر جلساته</h3>${u.ex.length?`<ul class="ael">${u.ex.slice(0,6).map(e=>`<li><b>${esc(e.t)}</b><span>${e.p}% من ${e.n} سؤال · ${ago(e.d)}</span></li>`).join("")}</ul>`:`<p class="muted">لسا ما خلّص جلسة.</p>`}
 <p class="muted">غلطات مستنّية مراجعة: ${nf(u.w)}<br>كروت راجعها بآخر 30 يوم: ${nf(u.fc)}</p></div></div>`}
const COL=[["nm","المستخدم"],["la","آخر نشاط"],["q7","هالأسبوع"],["q","كل الإجابات"],["acc","الدقة"],["top","أكتر اهتمام"],["weak","أضعف موضوع"],["c","تاريخ التسجيل"]];
function table(){const f=find.trim().toLowerCase(),key=u=>sort==="top"||sort==="weak"?tn(u[sort]):sort==="nm"?(u.nm||u.em).toLowerCase():u[sort];
 const r=U.filter(u=>!f||(u.nm+" "+u.em).toLowerCase().includes(f)).sort((a,b)=>{const x=key(a),y=key(b);return(typeof x==="string"?x.localeCompare(y,"ar"):x-y)*dir});
 if(!r.length)return`<p class="muted">${U.length?"ما في مستخدم بهاد الاسم.":"لسا ما حدا سجّل. أول ما يسجّل حدا بيطلع هون."}</p>`;
 return`<div class="atw"><table class="at"><thead><tr>${COL.map(([k,n])=>`<th aria-sort="${sort===k?dir>0?"ascending":"descending":"none"}"><button data-as="${k}">${n}${sort===k?dir>0?" ↑":" ↓":""}</button></th>`).join("")}</tr></thead><tbody>${r.map(u=>`<tr class="${openId===u.id?"on":""}"><td><button class="aun" data-au="${esc(u.id)}" aria-expanded="${openId===u.id}"><b>${esc(u.nm||"بدون اسم")}</b><small dir="ltr">${esc(u.em)}</small></button></td><td>${ago(u.la)}</td><td>${nf(u.q7)}</td><td>${nf(u.q)}</td><td>${u.q?u.acc+"%":"—"}</td><td>${esc(tn(u.top))}</td><td>${esc(tn(u.weak))}</td><td>${date(u.c)}</td></tr>${openId===u.id?`<tr class="adr"><td colspan="${COL.length}">${detail(u)}</td></tr>`:""}`).join("")}</tbody></table></div>`}
function draw(){const t=dk(Date.now()),w=days(7),ks=days(14),sum=(k,i)=>U.reduce((s,u)=>s+(u.d[k]?u.d[k][i]:0),0);
 const q=U.reduce((s,u)=>s+u.q,0),ok=U.reduce((s,u)=>s+u.ok,0),pq=p=>U.reduce((s,u)=>s+Object.values(u.p[p].t).reduce((a,x)=>a+x[0],0),0),pu=p=>U.filter(u=>Object.keys(u.p[p].t).length).length;
 el.innerHTML=`<div class="ahd"><div><h1>لوحة المتابعة</h1><p class="muted">آخر تحديث ${new Date(at).toLocaleTimeString("ar",{hour:"numeric",minute:"2-digit"})}</p></div><button class="btn ghost" data-ar="1">تحديث</button></div>
 <div class="stats ast">${tile(nf(U.length),"مستخدم مسجّل",nf(U.filter(u=>u.c>Date.now()-7*DAY).length)+" جديد بآخر 7 أيام")}${tile(nf(U.filter(u=>on(u,t)).length),"نشيط اليوم",nf(U.filter(u=>w.some(k=>on(u,k))).length)+" بآخر 7 أيام")}${tile(nf(sum(t,0)),"سؤال انحلّ اليوم",nf(w.reduce((s,k)=>s+sum(k,0),0))+" بآخر 7 أيام")}${tile(q?pct(ok,q)+"%":"—","متوسط الدقة",nf(q)+" إجابة بالمجمل")}</div>
 <div class="a2"><div class="card"><h2>الأسئلة المحلولة كل يوم</h2>${cols(ks,k=>sum(k,0),"سؤال","الأسئلة كل يوم")}</div><div class="card"><h2>المستخدمين النشيطين كل يوم</h2>${cols(ks,k=>U.filter(u=>on(u,k)).length,"مستخدم","المستخدمين كل يوم")}</div></div>
 <div class="card"><div class="ahd"><h2>شو بيهتموا فيه</h2><div class="chips">${[["all","الكل"],...Object.keys(P).map(p=>[p,P[p].n])].map(([k,n])=>`<button class="chip" data-ap="${k}" aria-pressed="${pf===k}">${n}</button>`).join("")}</div></div>
 <p class="muted">أكتر المواضيع حلّاً، بعدد الإجابات. ${Object.keys(P).map(p=>`${P[p].n}: ${nf(pq(p))} إجابة من ${pu(p)} مستخدم`).join(" · ")}</p><div id="aint">${interests()}</div></div>
 <div class="card"><div class="ahd"><h2>المستخدمين</h2><input id="afind" type="search" placeholder="دوّر بالاسم أو الإيميل" aria-label="دوّر بالاسم أو الإيميل" value="${esc(find)}"></div><p class="muted">اكبس على اسم المستخدم لتشوف تفاصيله.</p><div id="atab">${table()}</div></div><div id="atip" role="status" hidden></div>`}
async function load(){el.innerHTML=`<div class="card"><p class="muted">عم يجيب بيانات المستخدمين…</p></div>`;
 try{U=(await api.list()).map(d=>read(d.fields||{},d.name.split("/").pop()));at=Date.now();draw()}
 catch(e){const un=!api.verified();el.innerHTML=`<div class="card"><h2>${un?"أكّد إيميلك أول":"ما قدرت أجيب البيانات"}</h2><p class="muted">${un?"اللوحة بتفتح بعد ما تأكد إيميلك: افتح الرسالة اللي وصلتك واكبس الرابط، وبعدها ارجع لهون.":e.code==="NET"?"ما في اتصال بالنت.":"الخدمة رفضت الطلب ("+esc(e.code)+")."}</p><div class="row"><button class="btn" data-ar="1">جرّب كمان مرة</button>${un?`<button class="btn ghost" data-ao="1">افتح حسابي</button>`:""}</div></div>`}}
const tip=e=>{const t=el.querySelector("#atip");if(!t)return;const x=e.target.closest&&e.target.closest("[data-tip]");if(!x||e.type==="pointerleave"){t.hidden=true;return}t.textContent=x.dataset.tip;t.hidden=false;const r=t.getBoundingClientRect();t.style.left=Math.max(8,Math.min(innerWidth-r.width-8,e.clientX-r.width/2))+"px";t.style.top=Math.max(8,e.clientY-r.height-14)+"px"};
el.onpointermove=el.onpointerdown=el.onpointerleave=tip;
el.onclick=e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset,T=()=>el.querySelector("#atab").innerHTML=table();
 if(d.ar)return load();if(d.ao)return api.open();
 if(d.ap){pf=d.ap;el.querySelectorAll("[data-ap]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.ap===pf));el.querySelector("#aint").innerHTML=interests();return}
 if(d.as){if(sort===d.as)dir=-dir;else{sort=d.as;dir=["nm","top","weak"].includes(sort)?1:-1}T();el.querySelector(`[data-as=${sort}]`).focus();return}
 if(d.au){openId=openId===d.au?"":d.au;T()}};
el.oninput=e=>{if(e.target.id==="afind"){find=e.target.value;el.querySelector("#atab").innerHTML=table()}};
return load()};
