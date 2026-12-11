(function(){
  var CITIES=[["Toshkent","01"],["Toshkent viloyati","10"],["Sirdaryo","20"],["Jizzax","25"],["Samarqand","30"],["Farg'ona","40"],["Namangan","50"],["Andijon","60"],["Qashqadaryo","70"],["Surxondaryo","75"],["Buxoro","80"],["Navoiy","85"],["Xorazm","90"],["Qoraqalpog'iston","95"]];
  var FUELS=["Benzin","Metan","Gibrid","Elektr","Dizel"];
  var TRANS=["Avtomat","Mexanika"];
  var BODIES=["Sedan","Xetchbek","Krossover","Miniven"];
  var DRIVES=["Oldingi","Orqa","To'liq"];
  var COLORS=["Oq","Qora","Kumush","Kulrang","Qizil","Ko'k","Yashil","Jigarrang"];
  var FEATURES=["Konditsioner","ABS","Havo yostiqlari","Orqa kamera","Parktronik","Lyuk","Charm salon","Isitiladigan o'rindiq","Multimedia","Kruiz-kontrol","Keyless","Elektr oynalar"];
  var STORE="yolavto:";

  var ls={
    get:function(k,d){try{var v=localStorage.getItem(STORE+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
    set:function(k,v){try{localStorage.setItem(STORE+k,JSON.stringify(v));return true}catch(e){return false}}
  };
  var tokens=ls.get("tokens",{}); if(!tokens||typeof tokens!=="object"||Array.isArray(tokens))tokens={};
  var favs=ls.get("fav",[]); if(!Array.isArray(favs))favs=[];
  var cmp=ls.get("cmp",[]); if(!Array.isArray(cmp))cmp=[];
  var cfg={bot:"",usd_uzs:12800,telegram:false};
  var DATA=[];
  var rate=Number(ls.get("rate",0))||12800;
  var f=blankFilters();
  var newPhotos=[];
  var lastFocus=null;

  function blankFilters(){return {q:"",brand:"",city:"",fuel:"",trans:"",body:"",year:"",pmin:"",price:"",km:"",credit:false,exch:false,owner:false,sort:"new",favOnly:false,mineOnly:false}}
  var $=function(id){return document.getElementById(id)};
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]})}
  function all(){return DATA}
  function byId(id){for(var i=0;i<DATA.length;i++){if(DATA[i].id===id)return DATA[i]}return null}
  function usd(n){return "$"+num(n)}
  function num(n){return Math.round(n).toLocaleString("en-US").replace(/,/g," ")}
  function mln(u){return (u*rate/1e6).toFixed(1).replace(".",",")+" mln so'm"}
  function title(c){return c.brand+" "+c.model}
  function plateCode(city){for(var i=0;i<CITIES.length;i++){if(CITIES[i][0]===city)return CITIES[i][1]}return "01"}
  function ageDays(c){return c.days||0}
  function ago(d){return d<=0?"Bugun":d===1?"Kecha":d<7?d+" kun oldin":Math.floor(d/7)+" hafta oldin"}
  function sellerOf(c){return c.seller||{name:"Sotuvchi",type:"Egasi"}}

  function api(path,opts){
    return fetch(path,opts).then(function(r){
      return r.json().catch(function(){return {}}).then(function(j){
        if(!r.ok)throw new Error(j.error||("Server xatosi ("+r.status+")"));
        return j;
      });
    });
  }
  function toast(msg){
    var t=$("toast");t.textContent=msg;t.hidden=false;
    clearTimeout(toast._t);toast._t=setTimeout(function(){t.hidden=true},2600);
  }
  function copyText(txt,okMsg){
    function fb(){
      try{
        var ta=document.createElement("textarea");ta.value=txt;ta.setAttribute("readonly","");
        ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();
        var ok=document.execCommand("copy");document.body.removeChild(ta);
        toast(ok?okMsg:"Nusxalab bo'lmadi, matnni qo'lda belgilang");
      }catch(e){toast("Nusxalab bo'lmadi, matnni qo'lda belgilang")}
    }
    try{navigator.clipboard.writeText(txt).then(function(){toast(okMsg)},fb)}catch(e){fb()}
  }

  /* ---- Telegram havolalari ---- */
  function botLink(c,label,cls){
    if(!cfg.bot)return "";
    return `<a class="btn ${cls||"tg"}" href="https://t.me/${encodeURIComponent(cfg.bot)}?start=L${c.id}" target="_blank" rel="noopener">${label}</a>`;
  }
  function infoText(c){
    var s=sellerOf(c);
    return [
      "🚗 "+title(c)+", "+c.year+" yil",
      "💵 "+usd(c.price)+" (≈ "+mln(c.price)+")"+(c.negotiable?" · kelishiladi":""),
      "📍 "+c.city+" · "+num(c.km)+" km · "+c.fuel+" · "+c.trans,
      "⚙️ "+(c.engine||"")+(c.hp?", "+c.hp+" ot kuchi":"")+(c.drive?" · "+c.drive+" yuritma":""),
      "👤 "+s.name+" ("+s.type+")",
      "📞 "+c.phone
    ].join("\n");
  }
  function shareUrl(c){
    var page=location.origin+"/";
    return "https://t.me/share/url?url="+encodeURIComponent(page)+"&text="+encodeURIComponent(infoText(c));
  }
  function renderTgHead(){
    $("tg-head").innerHTML=cfg.bot?`<a class="btn tg" href="https://t.me/${encodeURIComponent(cfg.bot)}" target="_blank" rel="noopener">Telegram bot</a>`:"";
  }

  /* ---- ikonlar va rasm ---- */
  var heartFull='<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-4.6-9.3-9.2C1.2 8.6 3 5 6.5 5c2 0 3.7 1.1 5.5 3 1.8-1.9 3.5-3 5.5-3C21 5 22.8 8.6 21.3 11.8 19 16.4 12 21 12 21z"/></svg>';
  var heartLine='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-4.6-9.3-9.2C1.2 8.6 3 5 6.5 5c2 0 3.7 1.1 5.5 3 1.8-1.9 3.5-3 5.5-3C21 5 22.8 8.6 21.3 11.8 19 16.4 12 21 12 21z"/></svg>';
  var cam='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/></svg>';
  function photoHtml(c,i){
    var p=c.photos||[];
    if(p.length)return `<img src="${esc(p[i]||p[0])}" alt="${esc(title(c))}, ${i+1}-rasm" loading="lazy">`;
    return `<div class="ph">${cam}<span>Foto qo'shilmagan</span></div>`;
  }
  function plateHtml(c){return `<span class="plate" title="${esc(c.city)} davlat raqami kodi"><b>UZ</b><span>${plateCode(c.city)}</span></span>`}

  function fillSelect(el,first,items){
    el.innerHTML=(first?`<option value="">${first}</option>`:"")+items.map(function(i){
      var v=Array.isArray(i)?i[0]:i;return `<option value="${esc(v)}">${esc(v)}</option>`;
    }).join("");
  }
  function brandList(){var s={};all().forEach(function(c){s[c.brand]=1});return Object.keys(s).sort()}
  function initControls(){
    fillSelect($("f-city"),"Hammasi",CITIES);fillSelect($("f-fuel"),"Hammasi",FUELS);
    fillSelect($("f-trans"),"Hammasi",TRANS);fillSelect($("f-body"),"Hammasi",BODIES);
    fillSelect($("a-city"),"",CITIES);fillSelect($("a-fuel"),"",FUELS);fillSelect($("a-trans"),"",TRANS);
    fillSelect($("a-body"),"",BODIES);fillSelect($("a-drive"),"",DRIVES);fillSelect($("a-color"),"",COLORS);
    $("a-feat").innerHTML=FEATURES.map(function(x,i){return `<label class="check"><input type="checkbox" id="a-ft${i}" value="${esc(x)}"> ${esc(x)}</label>`}).join("");
    fillSelect($("f-brand"),"Hammasi",[]);
  }
  function refreshBrands(){
    var cur=$("f-brand").value, bl=brandList();
    fillSelect($("f-brand"),"Hammasi",bl);
    $("f-brand").value=bl.indexOf(cur)>=0?cur:"";
    f.brand=$("f-brand").value;
    $("brands").innerHTML=bl.map(function(b){return `<option value="${esc(b)}"></option>`}).join("");
  }

  /* ---- filtr va ro'yxat ---- */
  function filtered(){
    var q=f.q.trim().toLowerCase();
    var list=all().filter(function(c){
      if(q&&(title(c)+" "+c.year).toLowerCase().indexOf(q)<0)return false;
      if(f.brand&&c.brand!==f.brand)return false;
      if(f.city&&c.city!==f.city)return false;
      if(f.fuel&&c.fuel!==f.fuel)return false;
      if(f.trans&&c.trans!==f.trans)return false;
      if(f.body&&c.body!==f.body)return false;
      if(f.year&&c.year<Number(f.year))return false;
      if(f.pmin&&c.price<Number(f.pmin))return false;
      if(f.price&&c.price>Number(f.price))return false;
      if(f.km&&c.km>Number(f.km))return false;
      if(f.credit&&!c.credit)return false;
      if(f.exch&&!c.exchange)return false;
      if(f.owner&&sellerOf(c).type!=="Egasi")return false;
      if(f.favOnly&&favs.indexOf(c.id)<0)return false;
      if(f.mineOnly&&!c.mine)return false;
      return true;
    });
    var s=f.sort;
    list.sort(function(a,b){
      if(s==="price-asc")return a.price-b.price;
      if(s==="price-desc")return b.price-a.price;
      if(s==="year-desc")return b.year-a.year||a.km-b.km;
      if(s==="km-asc")return a.km-b.km;
      return ageDays(a)-ageDays(b)||b.id-a.id;
    });
    return list;
  }

  function cardHtml(c){
    var isFav=favs.indexOf(c.id)>=0, inCmp=cmp.indexOf(c.id)>=0, n=(c.photos||[]).length, s=sellerOf(c);
    return `<article class="card">
      <div class="pic">
        <button class="pic-open" type="button" data-open="${c.id}" aria-label="${esc(title(c))} e'lonini ochish">${photoHtml(c,0)}</button>
        ${plateHtml(c)}
        ${c.mine?'<span class="badge">Sizniki</span>':""}
        ${n>1?`<span class="pill">${n} ta foto</span>`:""}
        <button class="fav" type="button" data-fav="${c.id}" aria-pressed="${isFav}" aria-label="Saralanganlarga qo'shish: ${esc(title(c))}">${isFav?heartFull:heartLine}</button>
      </div>
      <div class="info">
        <h3>${esc(title(c))}</h3>
        <div class="row"><div class="price">${usd(c.price)}<small>≈ ${mln(c.price)}</small></div>${c.negotiable?'<span class="tag">Kelishiladi</span>':""}</div>
        <div class="sub">${c.year} yil · ${num(c.km)} km · ${esc(c.city)}</div>
        <div class="sub">${esc(c.engine||"")}${c.hp?(c.engine?", ":"")+c.hp+" ot kuchi":""}</div>
        <div class="tags"><span class="tag">${esc(c.fuel)}</span><span class="tag">${esc(c.trans)}</span>${c.credit?'<span class="tag ok">Kredit</span>':""}${c.exchange?'<span class="tag ok">Almashtirish</span>':""}</div>
        <div class="sub">${esc(s.type)} · ${ago(ageDays(c))} · ${c.views||0} ko'rish</div>
        <div class="acts">
          <button class="btn" type="button" data-open="${c.id}">Batafsil</button>
          <button class="btn" type="button" data-cmp="${c.id}" aria-pressed="${inCmp}">Taqqoslash</button>
        </div>
      </div></article>`;
  }

  function render(){
    var list=filtered(), mineN=DATA.filter(function(c){return c.mine}).length;
    $("count").textContent=list.length+" ta e'lon";
    if(list.length){var avg=list.reduce(function(s,c){return s+c.price},0)/list.length;$("avg").textContent="o'rtacha narx "+usd(avg)}else $("avg").textContent="";
    $("fav-n").textContent=favs.length;$("cmp-n").textContent=cmp.length;$("mine-n").textContent=mineN;
    $("mine-only").hidden=!mineN&&!f.mineOnly;
    $("fav-only").setAttribute("aria-pressed",String(f.favOnly));
    $("mine-only").setAttribute("aria-pressed",String(f.mineOnly));
    $("grid").innerHTML=list.length?list.map(cardHtml).join(""):
      `<div class="empty"><strong>Mos e'lon topilmadi</strong><span style="color:var(--muted)">Filtrlarni yumshatib ko'ring yoki hammasini tozalang.</span><button class="btn" type="button" data-reset>Filtrlarni tozalash</button></div>`;
  }

  function load(){
    $("grid").innerHTML='<div class="empty">Yuklanmoqda...</div>';
    return Promise.all([api("/api/config"),api("/api/listings")]).then(function(r){
      cfg=r[0];rate=Number(ls.get("rate",0))||cfg.usd_uzs||12800;
      DATA=r[1].listings||[];
      DATA.forEach(function(c){c.mine=!!tokens[c.id]});
      favs=favs.filter(function(id){return byId(id)});cmp=cmp.filter(function(id){return byId(id)});
      $("rate").value=rate;refreshBrands();renderTgHead();render();
    }).catch(function(e){
      $("grid").innerHTML=`<div class="empty"><strong>Server bilan aloqa yo'q</strong><span style="color:var(--muted)">${esc(e.message)}</span><button class="btn" type="button" data-reload>Qayta urinish</button></div>`;
    });
  }

  function toggleFav(id){var i=favs.indexOf(id);if(i>=0)favs.splice(i,1);else favs.push(id);ls.set("fav",favs);render()}
  function toggleCmp(id){
    var i=cmp.indexOf(id);
    if(i>=0)cmp.splice(i,1);
    else{if(cmp.length>=3){toast("Taqqoslash uchun eng ko'pi bilan 3 ta moshina tanlanadi");return}cmp.push(id)}
    ls.set("cmp",cmp);render();
  }

  /* ---- modal boshqaruvi ---- */
  function anyOpen(){return Array.prototype.some.call(document.querySelectorAll(".overlay"),function(o){return !o.hidden})}
  function openOv(id){
    if(!anyOpen())lastFocus=document.activeElement;
    var o=$(id);o.hidden=false;
    var cl=o.querySelector(".close");if(cl)cl.focus();
  }
  function closeOv(o){
    o.hidden=true;
    if(!anyOpen()&&lastFocus&&lastFocus.focus){try{lastFocus.focus()}catch(e){}}
  }
  function closeTop(){
    var open=Array.prototype.filter.call(document.querySelectorAll(".overlay"),function(o){return !o.hidden});
    if(open.length)closeOv(open[open.length-1]);
  }

  /* ---- tafsilot oynasi ---- */
  function openDetail(id){
    var c=byId(id);if(!c)return;
    c.views=(c.views||0)+1;
    api("/api/view/"+id,{method:"POST"}).catch(function(){});
    var s=sellerOf(c), photos=c.photos||[], cur=0;
    var spec=[["Yili",c.year],["Probeg",num(c.km)+" km"],["Dvigatel",(c.engine||"-")+(c.hp?", "+c.hp+" ot kuchi":"")],["Yoqilg'i",c.fuel],["Uzatma",c.trans],["Yuritma",c.drive||"-"],["Kuzov",c.body||"-"],["Rangi",c.color],["Egalari",(c.owners||1)+" ta"],["Viloyat",c.city+" ("+plateCode(c.city)+")"],["E'lon",ago(ageDays(c))+" · "+(c.views||0)+" ko'rish"]];
    var similar=all().filter(function(x){return x.id!==c.id&&(x.brand===c.brand||x.body===c.body)})
      .sort(function(a,b){return Math.abs(a.price-c.price)-Math.abs(b.price-c.price)}).slice(0,3);
    var fav=favs.indexOf(c.id)>=0, inCmp=cmp.indexOf(c.id)>=0;
    $("detail-body").innerHTML=`
      <div class="detail">
        <div>
          <div class="gal-main" id="g-main"><div id="g-img" style="width:100%;height:100%">${photoHtml(c,0)}</div>${plateHtml(c)}
            ${photos.length>1?'<button class="gal-nav prev" type="button" id="g-prev" aria-label="Oldingi rasm">&#8249;</button><button class="gal-nav next" type="button" id="g-next" aria-label="Keyingi rasm">&#8250;</button>':""}
          </div>
          ${photos.length>1?`<div class="thumbs" id="g-thumbs">${photos.map(function(p,i){return `<button type="button" data-th="${i}" aria-label="${i+1}-rasm" aria-current="${i===0}"><img src="${esc(p)}" alt=""></button>`}).join("")}</div>`:""}
          <div class="seller">
            <div class="who"><div class="avatar" aria-hidden="true">${esc(s.name.charAt(0).toUpperCase())}</div><div><strong>${esc(s.name)}</strong><div class="sub">${esc(s.type)} · ${esc(c.city)}</div></div></div>
            <div class="phone"><code id="d-phone">${esc(c.phone)}</code></div>
            <div class="btns">
              <a class="btn primary" href="tel:${esc(c.phone.replace(/[^+\d]/g,""))}">Qo'ng'iroq qilish</a>
              <button class="btn" type="button" id="d-copy">Raqamni nusxalash</button>
              ${c.tg?`<a class="btn tg" href="https://t.me/${encodeURIComponent(c.tg)}" target="_blank" rel="noopener">Sotuvchiga Telegramda yozish</a>`:""}
            </div>
          </div>
        </div>
        <div>
          <h2 style="font-size:26px;margin-bottom:6px;padding-right:80px">${esc(title(c))}</h2>
          <div class="row" style="margin-bottom:12px"><div class="price">${usd(c.price)}<small>≈ ${mln(c.price)}</small></div>
            <div class="tags">${c.negotiable?'<span class="tag">Kelishiladi</span>':""}${c.credit?'<span class="tag ok">Kredit mumkin</span>':""}${c.exchange?'<span class="tag ok">Almashtirish mumkin</span>':""}</div></div>
          <dl class="specs">${spec.map(function(r){return `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`}).join("")}</dl>
          ${(c.features&&c.features.length)?`<div class="chips" aria-label="Jihozlar">${c.features.map(function(x){return `<span>${esc(x)}</span>`}).join("")}</div>`:""}
          <p style="color:var(--muted);margin:12px 0 0;white-space:pre-line">${esc(c.desc||"Tavsif kiritilmagan.")}</p>
          <div class="btns" style="margin-top:14px">
            <button class="btn primary" type="button" id="d-lead">Ariza qoldirish</button>
            ${botLink(c,"Telegram botda ochish")}
            <a class="btn" href="${shareUrl(c)}" target="_blank" rel="noopener">Telegramda ulashish</a>
            <button class="btn" type="button" id="d-share-copy">Ma'lumotni nusxalash</button>
            <button class="btn" type="button" id="d-fav" aria-pressed="${fav}">${fav?"Saralanganlardan olib tashlash":"Saralanganlarga qo'shish"}</button>
            <button class="btn" type="button" id="d-cmp" aria-pressed="${inCmp}">${inCmp?"Taqqoslashdan olib tashlash":"Taqqoslashga qo'shish"}</button>
            ${c.mine?'<button class="btn danger" type="button" id="d-del">E\'lonni o\'chirish</button>':""}
          </div>
          <div class="panel" id="lead-panel" hidden>
            <strong>Ariza qoldirish</strong>
            <label>Ismingiz <input id="l-name" autocomplete="name"></label>
            <label>Telefon <input id="l-phone" type="tel" placeholder="+998 90 123 45 67" autocomplete="tel"></label>
            <label>Qulay vaqt <select id="l-time"><option>Istalgan vaqtda</option><option>Ertalab (9:00–12:00)</option><option>Tushdan keyin (12:00–17:00)</option><option>Kechqurun (17:00–21:00)</option></select></label>
            <label>Izoh <textarea id="l-note" placeholder="Masalan: ko'rishga kelmoqchiman, kreditga olaman"></textarea></label>
            <div class="err" id="l-err" role="alert"></div>
            <div class="btns"><button class="btn primary" type="button" id="l-send">Arizani yuborish</button><button class="btn" type="button" id="l-cancel">Bekor qilish</button></div>
          </div>
          <div class="panel" id="lead-done" hidden>
            <div class="ok-msg" id="l-done-msg"></div>
          </div>
        </div>
      </div>
      <div class="calc">
        <h3 style="font-size:18px">Kredit kalkulyatori</h3>
        <div class="row3">
          <label>Boshlang'ich to'lov: <b id="c-down-v">30%</b><input id="c-down" type="range" min="10" max="70" step="5" value="30"></label>
          <label>Muddat<select id="c-term"><option value="12">12 oy</option><option value="24">24 oy</option><option value="36" selected>36 oy</option><option value="48">48 oy</option><option value="60">60 oy</option></select></label>
          <label>Yillik foiz (%)<input id="c-rate" type="number" inputmode="decimal" min="0" max="60" step="0.5" value="${esc(cfg.credit_rate||22)}"></label>
        </div>
        <div class="result" aria-live="polite">
          <div class="sub">Oylik to'lov</div>
          <div class="big" id="c-pay"></div>
          <div class="line"><span>Boshlang'ich to'lov</span><span id="c-dp"></span></div>
          <div class="line"><span>Kredit summasi</span><span id="c-loan"></span></div>
          <div class="line"><span>Foizga ortiqcha to'lov</span><span id="c-over"></span></div>
          <div class="line"><span>Jami to'lov</span><span id="c-total"></span></div>
        </div>
        <p class="sub" style="margin:0">Hisob-kitob taxminiy: teng oylik to'lovli (annuitet) usul. Aniq shartlarni bank bilan tekshiring.</p>
      </div>
      ${similar.length?`<div style="margin-top:18px"><h3 style="font-size:18px">O'xshash e'lonlar</h3><div class="similar">${similar.map(function(x){return `<button type="button" data-sim="${x.id}"><strong>${esc(title(x))}</strong><span class="sub">${x.year} yil · ${num(x.km)} km</span><span style="font-weight:600">${usd(x.price)}</span></button>`}).join("")}</div></div>`:""}`;

    function calc(){
      var down=Number($("c-down").value), n=Number($("c-term").value), yr=Math.max(0,Number($("c-rate").value)||0);
      var loan=c.price*(1-down/100), r=yr/100/12;
      var pay=r===0?loan/n:loan*r/(1-Math.pow(1+r,-n));
      $("c-down-v").textContent=down+"%";
      $("c-pay").textContent=usd(pay)+" / oy";
      $("c-dp").textContent=usd(c.price*down/100)+" · "+mln(c.price*down/100);
      $("c-loan").textContent=usd(loan)+" · "+mln(loan);
      $("c-over").textContent=usd(pay*n-loan)+" · "+mln(pay*n-loan);
      $("c-total").textContent=usd(pay*n+c.price*down/100)+" · "+mln(pay*n+c.price*down/100);
    }
    ["c-down","c-term","c-rate"].forEach(function(i){$(i).addEventListener("input",calc)});
    calc();

    function show(i){
      if(!photos.length)return;
      cur=(i+photos.length)%photos.length;
      $("g-img").innerHTML=photoHtml(c,cur);
      var th=document.querySelectorAll("#g-thumbs button");
      Array.prototype.forEach.call(th,function(b,k){b.setAttribute("aria-current",String(k===cur))});
    }
    if(photos.length>1){
      $("g-prev").addEventListener("click",function(){show(cur-1)});
      $("g-next").addEventListener("click",function(){show(cur+1)});
      $("g-thumbs").addEventListener("click",function(e){var b=e.target.closest("[data-th]");if(b)show(Number(b.getAttribute("data-th")))});
    }
    $("d-copy").addEventListener("click",function(){copyText(c.phone,"Raqam nusxalandi")});
    $("d-share-copy").addEventListener("click",function(){copyText(infoText(c),"E'lon ma'lumoti nusxalandi")});
    $("d-fav").addEventListener("click",function(){toggleFav(c.id);openDetail(c.id)});
    $("d-cmp").addEventListener("click",function(){toggleCmp(c.id);openDetail(c.id)});
    var del=$("d-del");
    if(del){
      var armed=false;
      del.addEventListener("click",function(){
        if(!armed){armed=true;del.textContent="Ha, o'chirish";return}
        del.disabled=true;
        api("/api/listings/"+c.id,{method:"DELETE",headers:{"X-Token":tokens[c.id]||""}}).then(function(){
          delete tokens[c.id];ls.set("tokens",tokens);
          favs=favs.filter(function(x){return x!==c.id});cmp=cmp.filter(function(x){return x!==c.id});
          ls.set("fav",favs);ls.set("cmp",cmp);
          closeOv($("ov-detail"));toast("E'lon o'chirildi");return load();
        }).catch(function(e){del.disabled=false;armed=false;del.textContent="E'lonni o'chirish";toast(e.message)});
      });
    }
    $("d-lead").addEventListener("click",function(){$("lead-done").hidden=true;$("lead-panel").hidden=false;$("l-name").focus()});
    $("l-cancel").addEventListener("click",function(){$("lead-panel").hidden=true});
    $("l-send").addEventListener("click",function(){
      var name=$("l-name").value.trim(), phone=$("l-phone").value.trim(), err=$("l-err"), btn=this;
      if(name.length<2){err.textContent="Ismingizni kiriting.";return}
      if(phone.replace(/\D/g,"").length<9){err.textContent="Telefon raqamini to'liq kiriting, masalan +998 90 123 45 67.";return}
      err.textContent="";btn.disabled=true;
      api("/api/leads",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({listing_id:c.id,name:name,phone:phone,time:$("l-time").value,note:$("l-note").value.trim()})})
        .then(function(res){
          $("lead-panel").hidden=true;$("lead-done").hidden=false;
          $("l-done-msg").textContent=res.telegram?"Ariza yuborildi. Menejer Telegram orqali xabar oldi va tez orada siz bilan bog'lanadi.":"Ariza qabul qilindi. Menejer tez orada siz bilan bog'lanadi.";
          btn.disabled=false;
        }).catch(function(e){err.textContent=e.message;btn.disabled=false});
    });
    openOv("ov-detail");
    render();
  }

  /* ---- taqqoslash ---- */
  function openCompare(){
    var items=cmp.map(byId).filter(Boolean);
    var body=$("cmp-body");
    if(items.length<2){
      body.innerHTML=`<h2 style="font-size:22px;margin-bottom:10px">Taqqoslash</h2><p style="color:var(--muted)">Taqqoslash uchun kamida 2 ta moshinani kartadagi "Taqqoslash" tugmasi bilan tanlang (eng ko'pi 3 ta).${items.length?` Hozir ${items.length} ta tanlangan.`:""}</p>`;
      openOv("ov-cmp");return;
    }
    var minP=Math.min.apply(null,items.map(function(c){return c.price}));
    var maxY=Math.max.apply(null,items.map(function(c){return c.year}));
    var minK=Math.min.apply(null,items.map(function(c){return c.km}));
    var rows=[
      ["Narx",function(c){return usd(c.price)+" ("+mln(c.price)+")"},function(c){return c.price===minP}],
      ["Yili",function(c){return c.year},function(c){return c.year===maxY}],
      ["Probeg",function(c){return num(c.km)+" km"},function(c){return c.km===minK}],
      ["Dvigatel",function(c){return (c.engine||"-")+(c.hp?", "+c.hp+" ot kuchi":"")}],
      ["Yoqilg'i",function(c){return c.fuel}],["Uzatma",function(c){return c.trans}],
      ["Yuritma",function(c){return c.drive||"-"}],["Kuzov",function(c){return c.body||"-"}],
      ["Rangi",function(c){return c.color}],["Egalari",function(c){return (c.owners||1)+" ta"}],
      ["Viloyat",function(c){return c.city}],
      ["Kredit",function(c){return c.credit?"Mumkin":"Yo'q"}],["Almashtirish",function(c){return c.exchange?"Mumkin":"Yo'q"}],
      ["Jihozlar soni",function(c){return (c.features||[]).length}],
      ["Sotuvchi",function(c){var s=sellerOf(c);return s.name+" ("+s.type+")"}]
    ];
    body.innerHTML=`<h2 style="font-size:22px;margin-bottom:12px;padding-right:80px">Taqqoslash</h2>
      <div class="tablewrap"><table class="cmp"><thead><tr><th></th>${items.map(function(c){return `<th style="color:var(--ink)">${esc(title(c))}</th>`}).join("")}</tr></thead><tbody>
      ${rows.map(function(r){return `<tr><th>${r[0]}</th>${items.map(function(c){return `<td${r[2]&&r[2](c)?' class="best"':""}>${esc(r[1](c))}</td>`}).join("")}</tr>`}).join("")}
      <tr><th></th>${items.map(function(c){return `<td><div class="btns"><button class="btn small" type="button" data-open-cmp="${c.id}">Ochish</button><button class="btn small" type="button" data-rm-cmp="${c.id}">Olib tashlash</button></div></td>`}).join("")}</tr>
      </tbody></table></div>
      <p class="sub" style="margin:10px 0 0">Yashil rangda eng arzon narx, eng yangi yil va eng kam probeg ajratilgan.</p>`;
    openOv("ov-cmp");
  }

  /* ---- hodisalar ---- */
  document.addEventListener("click",function(e){
    var t=e.target;
    var el=t.closest("[data-fav]");if(el){toggleFav(Number(el.getAttribute("data-fav")));return}
    el=t.closest("[data-cmp]");if(el){toggleCmp(Number(el.getAttribute("data-cmp")));return}
    el=t.closest("[data-open]");if(el){openDetail(Number(el.getAttribute("data-open")));return}
    el=t.closest("[data-sim]");if(el){openDetail(Number(el.getAttribute("data-sim")));$("ov-detail").scrollTop=0;return}
    el=t.closest("[data-open-cmp]");if(el){closeOv($("ov-cmp"));openDetail(Number(el.getAttribute("data-open-cmp")));return}
    el=t.closest("[data-rm-cmp]");if(el){toggleCmp(Number(el.getAttribute("data-rm-cmp")));openCompare();return}
    if(t.closest("[data-reset]")){resetAll();return}
    if(t.closest("[data-reload]")){load();return}
    el=t.closest("[data-close]");if(el){closeOv(el.closest(".overlay"));return}
    if(t.classList.contains("overlay")){closeOv(t)}
  });
  document.addEventListener("keydown",function(e){
    if(e.key==="Escape")closeTop();
    if(!$("ov-detail").hidden&&$("g-next")&&(e.key==="ArrowRight"||e.key==="ArrowLeft")&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){
      $(e.key==="ArrowRight"?"g-next":"g-prev").click();
    }
  });

  function bind(id,key,evt){$(id).addEventListener(evt||"input",function(){f[key]=this.value;render()})}
  bind("q","q");bind("f-brand","brand","change");bind("f-city","city","change");bind("f-fuel","fuel","change");
  bind("f-trans","trans","change");bind("f-body","body","change");bind("f-year","year");bind("f-pmin","pmin");
  bind("f-price","price");bind("f-km","km");bind("sort","sort","change");
  $("f-credit").addEventListener("change",function(){f.credit=this.checked;render()});
  $("f-exch").addEventListener("change",function(){f.exch=this.checked;render()});
  $("f-dealer").addEventListener("change",function(){f.owner=this.checked;render()});
  $("fav-only").addEventListener("click",function(){f.favOnly=!f.favOnly;render()});
  $("mine-only").addEventListener("click",function(){f.mineOnly=!f.mineOnly;render()});
  $("open-cmp").addEventListener("click",openCompare);
  function resetAll(){
    f=blankFilters();
    ["q","f-brand","f-city","f-fuel","f-trans","f-body","f-year","f-pmin","f-price","f-km"].forEach(function(i){$(i).value=""});
    ["f-credit","f-exch","f-dealer"].forEach(function(i){$(i).checked=false});
    $("sort").value="new";render();
  }
  $("reset").addEventListener("click",resetAll);
  $("rate").addEventListener("input",function(){var v=Number(this.value);if(v>=1000){rate=v;ls.set("rate",rate);render()}});

  /* ---- e'lon qo'shish ---- */
  function renderPrev(){
    $("a-prev").innerHTML=newPhotos.map(function(p,i){return `<div class="pv"><img src="${p}" alt="${i+1}-rasm"><button type="button" data-rm-photo="${i}" aria-label="${i+1}-rasmni olib tashlash">&times;</button></div>`}).join("");
  }
  $("a-prev").addEventListener("click",function(e){
    var b=e.target.closest("[data-rm-photo]");if(b){newPhotos.splice(Number(b.getAttribute("data-rm-photo")),1);renderPrev()}
  });
  function resizeFile(file,cb){
    var rd=new FileReader();
    rd.onload=function(){
      var img=new Image();
      img.onload=function(){
        var max=1000,w=img.width,h=img.height,k=Math.min(1,max/Math.max(w,h));
        var cv=document.createElement("canvas");cv.width=Math.round(w*k);cv.height=Math.round(h*k);
        cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
        cb(cv.toDataURL("image/jpeg",0.78));
      };
      img.onerror=function(){cb(null)};
      img.src=rd.result;
    };
    rd.onerror=function(){cb(null)};
    rd.readAsDataURL(file);
  }
  $("a-photos").addEventListener("change",function(){
    var files=Array.prototype.slice.call(this.files||[]), input=this, room=6-newPhotos.length;
    if(files.length>room)toast("Ko'pi bilan 6 ta rasm qo'shiladi");
    files=files.slice(0,Math.max(0,room));
    var left=files.length;
    if(!left){input.value="";return}
    files.forEach(function(file){
      if(!/^image\//.test(file.type)){left--;if(left<=0){renderPrev();input.value=""}return}
      resizeFile(file,function(d){
        if(d)newPhotos.push(d);
        left--;if(left<=0){renderPrev();input.value=""}
      });
    });
  });
  $("open-add").addEventListener("click",function(){$("a-err").textContent="";openOv("ov-add");$("a-brand").focus()});
  $("add-form").addEventListener("submit",function(e){
    e.preventDefault();
    var form=this, err=$("a-err"), btn=$("a-submit");
    var brand=$("a-brand").value.trim(), model=$("a-model").value.trim();
    var year=Number($("a-year").value), price=Number($("a-price").value), km=Number($("a-km").value);
    var phone=$("a-phone").value.trim(), sname=$("a-seller").value.trim();
    if(!brand||!model){err.textContent="Marka va modelni kiriting.";return}
    if(!(year>=1990&&year<=2030)){err.textContent="Yilni 1990 va 2030 oralig'ida kiriting.";return}
    if(!(price>=500)){err.textContent="Narxni dollarda kiriting (kamida 500).";return}
    if($("a-km").value===""||!(km>=0)){err.textContent="Probegni kilometrda kiriting.";return}
    if(sname.length<2){err.textContent="Ismingizni kiriting.";return}
    if(phone.replace(/\D/g,"").length<9){err.textContent="Telefon raqamini to'liq kiriting, masalan +998 90 123 45 67.";return}
    var feats=FEATURES.filter(function(x,i){return $("a-ft"+i).checked});
    var body={brand:brand,model:model,year:year,price:price,km:km,city:$("a-city").value,fuel:$("a-fuel").value,trans:$("a-trans").value,
      color:$("a-color").value,body:$("a-body").value,engine:$("a-engine").value.trim(),hp:Number($("a-hp").value)||0,drive:$("a-drive").value,
      owners:Number($("a-owners").value),features:feats,seller:{name:sname,type:$("a-stype").value},phone:phone,tg:$("a-tg").value.trim(),
      negotiable:$("a-neg").checked,exchange:$("a-exch").checked,credit:$("a-credit").checked,
      desc:$("a-desc").value.trim(),photos:newPhotos.slice()};
    err.textContent="";btn.disabled=true;btn.textContent="Yuborilmoqda...";
    api("/api/listings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}).then(function(res){
      tokens[res.id]=res.token;ls.set("tokens",tokens);
      newPhotos=[];renderPrev();form.reset();
      closeOv($("ov-add"));resetAll();toast("E'lon joylandi");return load();
    }).catch(function(e){err.textContent=e.message}).then(function(){btn.disabled=false;btn.textContent="E'lonni joylash"});
  });

  initControls();
  load();
})();
