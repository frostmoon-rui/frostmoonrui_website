// Generated single-request public runtime bundle.
const catalog={"zh":{"A little hello for {name}.":"你好，{name}！","Avatar flips: {count}/3. About opens on the third click.":"头像已翻转 {count}/3 次，第三次打开隐藏空间。","Copy this address: https://frostmoonrui.com/":"请复制这个地址：https://frostmoonrui.com/","Flip the avatar and visit About":"点击头像翻转，累计三次打开隐藏空间。","Site link copied.":"网站链接已复制。","Use dark theme":"使用深色主题","Use light theme":"使用浅色主题"},"en":{"A little hello for {name}.":"Hi, {name}!","Avatar flips: {count}/3. About opens on the third click.":"Avatar flips: {count}/3. The room opens on the third click.","Copy this address: https://frostmoonrui.com/":"Copy this address: https://frostmoonrui.com/","Flip the avatar and visit About":"Flip the avatar. Three clicks open a hidden room.","Site link copied.":"Site link copied.","Use dark theme":"Use dark theme","Use light theme":"Use light theme"},"ru":{"A little hello for {name}.":"Привет, {name}!","Avatar flips: {count}/3. About opens on the third click.":"Перевороты: {count}/3. Комната откроется на третьем нажатии.","Copy this address: https://frostmoonrui.com/":"Скопируйте адрес: https://frostmoonrui.com/","Flip the avatar and visit About":"Переверните аватар. Три нажатия откроют скрытую комнату.","Site link copied.":"Ссылка на сайт скопирована.","Use dark theme":"Включить тёмную тему","Use light theme":"Включить светлую тему"},"ja":{"A little hello for {name}.":"こんにちは、{name}さん！","Avatar flips: {count}/3. About opens on the third click.":"アバターの回転：{count}/3。3回目に部屋が開きます。","Copy this address: https://frostmoonrui.com/":"このアドレスをコピー：https://frostmoonrui.com/","Flip the avatar and visit About":"アバターを3回クリックすると、隠れた部屋が開きます。","Site link copied.":"サイトのリンクをコピーしました。","Use dark theme":"ダークテーマを使う","Use light theme":"ライトテーマを使う"}};
const locale=typeof document==='undefined'?'en':(document.documentElement.dataset.locale||'en');
function translate(key,params={},code=locale){let text=catalog[code]?.[key]??catalog.en[key]??key;return text.replace(/\{(\w+)\}/g,(_,name)=>Object.hasOwn(params,name)?String(params[name]):'{'+name+'}');}
const t=translate;
(()=>{
// Initial entry is CSS-driven and self-dismisses even if scripts fail.
if(typeof document!=='undefined'){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let animation=null;
 function cancel(){if(reduced.matches||document.body.dataset.motion==='false'||document.visibilityState==='hidden'){animation?.cancel();animation=null;}}
 reduced.addEventListener('change',cancel);document.addEventListener('visibilitychange',cancel);
 new MutationObserver(cancel).observe(document.body,{attributes:true,attributeFilter:['data-motion']});
 window.addEventListener('pageshow',event=>{
  cancel();if(!event.persisted||reduced.matches||document.body.dataset.motion==='false')return;
  const intro=document.querySelector('.page-intro');if(!intro?.animate)return;
  animation=intro.animate([{opacity:.72,visibility:'visible',offset:0},{opacity:0,visibility:'hidden',offset:1}],{duration:180,easing:'ease-out',fill:'none'});
  animation.finished.catch(()=>{});
 });
}
})();
(()=>{
const sidebar=document.getElementById('site-sidebar');
const trigger=document.querySelector('.menu-toggle');
const scrim=document.querySelector('.nav-scrim');
if(sidebar&&trigger&&scrim){
 const mobile=matchMedia('(max-width: 680px)');let open=false,revision=0;
 document.documentElement.classList.add('nav-enhanced');
 function close(returnFocus=true){const closing=++revision;open=false;document.body.classList.remove('nav-open');trigger.setAttribute('aria-expanded','false');sidebar.inert=mobile.matches;sidebar.setAttribute('aria-hidden',String(mobile.matches));sidebar.removeAttribute('role');sidebar.removeAttribute('aria-modal');if(returnFocus&&mobile.matches)trigger.focus();setTimeout(()=>{if(!open&&closing===revision)scrim.hidden=true;},320);}
 function show(){if(!mobile.matches)return;revision++;open=true;scrim.hidden=false;sidebar.inert=false;sidebar.setAttribute('aria-hidden','false');sidebar.setAttribute('role','dialog');sidebar.setAttribute('aria-modal','true');trigger.setAttribute('aria-expanded','true');document.body.classList.add('nav-open');sidebar.querySelector('.drawer-close')?.focus();}
 trigger.addEventListener('click',()=>open?close():show());
 scrim.addEventListener('click',()=>close());sidebar.querySelector('.drawer-close')?.addEventListener('click',()=>close());
 sidebar.addEventListener('click',event=>{if(event.target.closest('a')&&!event.target.closest('.avatar-link'))close(false);});
 document.addEventListener('keydown',event=>{if(!open)return;if(event.key==='Escape'){event.preventDefault();close();return;}if(event.key==='Tab'){const targets=[...sidebar.querySelectorAll('a[href],button:not([disabled])')].filter(node=>node.getClientRects().length);const first=targets[0],last=targets.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}});
 mobile.addEventListener('change',()=>close(false));window.addEventListener('pageshow',()=>close(false));close(false);
}
})();
(()=>{
const buttons=[...document.querySelectorAll('.theme-button')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');let changing=false,activeTransition=null,activeAnimation=null,transitionSkipped=false;
function skip(){if(activeTransition&&!transitionSkipped){transitionSkipped=true;activeTransition.skipTransition?.();}}
function cancelMotion(){if(reduced.matches||document.body.dataset.motion==='false'||document.visibilityState==='hidden'){skip();activeAnimation?.cancel();}}
reduced.addEventListener?.('change',cancelMotion);document.addEventListener?.('visibilitychange',cancelMotion);
if(typeof MutationObserver!=='undefined')new MutationObserver(cancelMotion).observe(document.body,{attributes:true,attributeFilter:['data-motion']});
function apply(dark){const theme=dark?'dark':'light';document.body.classList.toggle('dark',dark);if(document.documentElement.dataset)document.documentElement.dataset.theme=theme;for(const meta of document.querySelectorAll('meta[name="theme-color"]'))meta.setAttribute('content',dark?'#17242d':'#f5f6f2');for(const button of buttons){button.setAttribute('aria-label',t(dark?'Use light theme':'Use dark theme'));button.setAttribute('aria-pressed',String(dark));}try{localStorage.setItem('frostmoon-theme',theme);}catch{}try{document.cookie='frostmoon_theme='+theme+'; Path=/; Max-Age=31536000; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');}catch{}}
let initial=document.documentElement.dataset?.theme;try{const saved=localStorage.getItem('frostmoon-theme');if(['dark','light'].includes(saved))initial=saved;}catch{}apply(initial==='dark');
for(const button of buttons)button.addEventListener('click',async event=>{
 if(changing)return;changing=true;const next=!document.body.classList.contains('dark');const moving=!reduced.matches&&document.body.dataset.motion!=='false'&&document.visibilityState!=='hidden';
 for(const item of buttons)item.disabled=true;
 try{
  if(moving&&document.startViewTransition){
   const rect=button.getBoundingClientRect(),x=event.clientX||rect.left+rect.width/2,y=event.clientY||rect.top+rect.height/2;
   const radius=Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)))+2;
   document.documentElement.style?.setProperty('--theme-x',x+'px');document.documentElement.style?.setProperty('--theme-y',y+'px');document.documentElement.style?.setProperty('--theme-radius',radius+'px');
   // Capture the untouched old page first; freeze color interpolation only inside the update.
   const transition=activeTransition=document.startViewTransition(()=>{document.documentElement.classList.add('theme-transition');document.documentElement.classList.toggle('theme-reverse',!next);apply(next);});
   transition.ready?.catch?.(()=>{});transition.finished?.catch?.(()=>{});transition.updateCallbackDone?.catch?.(()=>{});
   await transition.ready;
   if(reduced.matches||document.body.dataset.motion==='false'||document.visibilityState==='hidden'){skip();await transition.finished;return;}
   const small=`circle(0px at ${x}px ${y}px)`,large=`circle(${radius}px at ${x}px ${y}px)`;
   activeAnimation=document.documentElement.animate({clipPath:next?[small,large]:[large,small]},{duration:360,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards',pseudoElement:next?'::view-transition-new(root)':'::view-transition-old(root)'});await activeAnimation.finished;
   await transition.finished;
  }else{if(moving)document.documentElement.classList.add('theme-fade');apply(next);if(moving)await new Promise(resolve=>setTimeout(resolve,200));}
 }catch{skip();apply(next);try{await activeTransition?.finished;}catch{}}finally{activeTransition=activeAnimation=null;transitionSkipped=false;document.documentElement.classList.remove('theme-transition','theme-reverse','theme-fade');for(const item of buttons)item.disabled=false;changing=false;}
});
})();
(()=>{
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const allowed=()=>!reduced.matches&&document.body.dataset.motion!=='false';
let observer=null,avatarAnimation=null,navigating=false,avatarFlipping=false,avatarClicks=0;
const revealSelector='.note-card,.margin-card,.about-section,.friend-card,.contact-strip,.project-row,.about-credits,.friend-exchange,.studio-entry,.atlas-footnote';
function revealAll(){observer?.disconnect();observer=null;for(const node of document.querySelectorAll('.reveal-item'))node.classList.add('is-revealed');}
function syncMotion(){document.documentElement.dataset.motion=String(allowed());if(!allowed()){revealAll();avatarAnimation?.cancel();}}
syncMotion();document.body.classList.add('is-loaded');
if(allowed()&&'IntersectionObserver' in window){
 try{observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('is-revealed');setTimeout(()=>entry.target.classList.add('motion-settled'),280);observer?.unobserve(entry.target);}},{threshold:.01,rootMargin:'120px 0px'});const nodes=document.querySelectorAll(revealSelector);for(const [index,node] of [...nodes].entries()){node.style.setProperty('--reveal-delay',`${Math.min(index%4,3)*25}ms`);node.classList.add('reveal-item');observer.observe(node);}document.documentElement.classList.add('motion-ready');}catch{revealAll();}
 const hero=document.querySelector?.('.hero');if(hero)try{const visibility=new IntersectionObserver(entries=>{document.body.classList.toggle('hero-at-rest',!entries[0].isIntersecting);},{threshold:0});visibility.observe(hero);}catch{}
}
reduced.addEventListener?.('change',syncMotion);
if('MutationObserver' in window)new MutationObserver(syncMotion).observe(document.body,{attributes:true,attributeFilter:['data-motion']});
function syncVisibility(){document.body.classList.toggle('motion-paused',document.visibilityState==='hidden');}
document.addEventListener?.('visibilitychange',syncVisibility);syncVisibility();

document.querySelectorAll('.avatar-link').forEach(link=>link.addEventListener('click',async event=>{
 if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();if(navigating||avatarFlipping)return;avatarFlipping=true;link.setAttribute?.('data-flip-stage',String(avatarClicks+1));link.classList.add('is-flipping');
 try{const flipper=link.querySelector('.avatar-flipper');if(allowed()&&flipper?.animate){avatarAnimation=flipper.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(360deg)'}],{duration:460,iterations:1,easing:'cubic-bezier(.45,0,.55,1)'});await avatarAnimation.finished;}}catch{}finally{avatarAnimation=null;avatarFlipping=false;link.classList.remove('is-flipping');}
 avatarClicks++;document.querySelectorAll('.avatar-link').forEach(node=>node.setAttribute?.('aria-label',t('Avatar flips: {count}/3. About opens on the third click.',{count:avatarClicks})));
 if(avatarClicks<3)return;navigating=true;
 if(allowed()){document.body.classList.add('page-leaving');await new Promise(resolve=>setTimeout(resolve,120));}
 window.location.assign(link.href.replace(/\/about\/?(?:#.*)?$/,'/about-secret/'));
}));
window.addEventListener('pageshow',()=>{navigating=false;avatarFlipping=false;avatarClicks=0;document.body.classList.remove('page-leaving');document.querySelectorAll('.is-flipping').forEach(node=>node.classList.remove('is-flipping'));document.querySelectorAll('.avatar-link').forEach(node=>node.setAttribute?.('aria-label',t('Flip the avatar and visit About')));syncMotion();syncVisibility();});
document.querySelectorAll('[data-copy-site]').forEach(button=>button.addEventListener('click',async()=>{const status=button.parentElement.querySelector('.copy-status');try{await navigator.clipboard.writeText('https://frostmoonrui.com/');status.textContent=t('Site link copied.');}catch{status.textContent=t('Copy this address: https://frostmoonrui.com/');}}));
})();
(()=>{
// One delegated interaction layer also covers asynchronously rendered map links.
function tipPosition(x,y,width,height,viewportWidth,viewportHeight){
 const margin=12,gap=18;
 return {left:Math.max(margin,Math.min(x+gap,viewportWidth-width-margin)),top:Math.max(margin,y+gap+height>viewportHeight-margin?y-height-gap:y+gap)};
}
function glassPoint(x,y,rect){
 const px=Math.max(0,Math.min(1,(x-rect.left)/Math.max(1,rect.width))),py=Math.max(0,Math.min(1,(y-rect.top)/Math.max(1,rect.height)));
 return {x:px*100,y:py*100,rx:(.5-py)*4,ry:(px-.5)*4};
}
const navPaths={resources:'M5 3h14v18H5zM9 3v8l3-2 3 2V3M8 16h8',home:'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10',notes:'M5 3h14v18H5zM8 7h8M8 11h8M8 15h5',projects:'M8 7V4h8v3M3 7h18v14H3zM3 12h18M10 12v3h4v-3',map:'m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16'};
if(typeof document!=='undefined'){
 const fine=matchMedia('(hover:hover) and (pointer:fine)'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const selector='a[href]:not(.skip):not(.avatar-link):not(.wordmark),button:not(:disabled),summary,.import-button';
 const tip=document.createElement('div');tip.id='pointer-note';tip.className='pointer-note';tip.setAttribute('role','tooltip');tip.hidden=true;document.body.append(tip);
 let target=null,targetRect=null,timer=0,frame=0,point={x:0,y:0},description=null;
 const moving=()=>fine.matches&&!reduced.matches&&document.body.dataset.motion!=='false';
 function position(){const r=tip.getBoundingClientRect(),p=tipPosition(point.x,point.y,r.width,r.height,innerWidth,innerHeight);tip.style.left=p.left+'px';tip.style.top=p.top+'px';}
 function hide(){clearTimeout(timer);cancelAnimationFrame(frame);frame=0;tip.hidden=true;if(target){target.classList.remove('glass-tracking');for(const name of ['--pointer-x','--pointer-y','--press-x','--press-y'])target.style.removeProperty(name);if(description===null)target.removeAttribute('aria-describedby');else target.setAttribute('aria-describedby',description);}target=null;targetRect=null;description=null;}
 function show(element,x,y){
  hide();target=element;targetRect=element.getBoundingClientRect?.()??null;point={x,y};description=target.getAttribute('aria-describedby');
  // Native title text is retained in data for the custom delayed tooltip.
  if(target.hasAttribute('title')){target.dataset.hoverNote=target.getAttribute('title');target.removeAttribute('title');}
  timer=setTimeout(()=>{if(!target||!target.isConnected||target.disabled)return;const text=target.dataset.hoverNote||target.getAttribute('aria-label')||target.textContent.trim();if(!text)return;tip.textContent=text.replace(/[↗→←↓]/g,'').trim();tip.hidden=false;position();target.setAttribute('aria-describedby',[description,tip.id].filter(Boolean).join(' '));},500);
 }
 document.addEventListener('pointerover',event=>{if(!fine.matches||event.pointerType==='touch')return;const element=event.target.closest(selector);if(!element||element===target)return;show(element,event.clientX,event.clientY);});
 document.addEventListener('pointermove',event=>{if(!target||event.pointerType==='touch')return;point={x:event.clientX,y:event.clientY};if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(!target)return;if(moving()){const p=glassPoint(point.x,point.y,targetRect||target.getBoundingClientRect());target.classList.add('glass-tracking');target.style.setProperty('--pointer-x',p.x+'%');target.style.setProperty('--pointer-y',p.y+'%');target.style.setProperty('--press-x',p.rx+'deg');target.style.setProperty('--press-y',p.ry+'deg');}if(!tip.hidden)position();});},{passive:true});
 document.addEventListener('pointerout',event=>{if(target&&!target.contains(event.relatedTarget))hide();});
 document.addEventListener('focusin',event=>{const element=event.target.closest(selector);if(!element)return;const r=element.getBoundingClientRect();show(element,r.left,r.bottom);});
 document.addEventListener('focusout',hide);document.addEventListener('pointerdown',hide);document.addEventListener('keydown',event=>{if(event.key==='Escape')hide();});
 document.addEventListener('scroll',hide,true);window.addEventListener('resize',hide);window.addEventListener('pagehide',hide);document.addEventListener('visibilitychange',hide);reduced.addEventListener('change',hide);fine.addEventListener('change',hide);
 for(const link of document.querySelectorAll('.nav-link')){const host=link.querySelector('span');if(!host)continue;const path=link.getAttribute('href'),key=path.includes('resources')?'resources':path.includes('food-map')?'map':path.includes('projects')?'projects':path.includes('#notes')?'notes':'home';const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [name,value] of Object.entries({viewBox:'0 0 24 24',width:'19',height:'19',fill:'none',stroke:'currentColor','stroke-width':'1.5','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(name,value);const line=document.createElementNS('http://www.w3.org/2000/svg','path');line.setAttribute('d',navPaths[key]);svg.append(line);host.replaceChildren(svg);}
 for(const link of document.querySelectorAll('a[href]')){
  if(link.matches('.skip,.avatar-link,.wordmark,.nav-link,[data-site-language],.leaflet-control-attribution a')||link.querySelector('svg,img'))continue;
  const walker=document.createTreeWalker(link,NodeFilter.SHOW_TEXT);let text;while((text=walker.nextNode()))text.textContent=text.textContent.replace(/[↗→←↓]/g,'');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('action-icon');for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'16',height:'16',fill:'none',stroke:'currentColor','stroke-width':'1.5','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,value);
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',link.origin!==location.origin?'M14 3h7v7M21 3l-11 11M10 5H3v16h16v-7':'M4 12h16m-6-6 6 6-6 6');svg.append(path);link.append(svg);
 }
}
})();
(()=>{
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const nodes=[...document.querySelectorAll('.companion-greeting,.avatar-link')];
const pending=new Map();
const allowed=()=>!reduced.matches&&document.body.dataset.motion!=='false';
function reset(){for(const [node,timer] of pending){clearTimeout(timer);node.classList.remove('is-hugging');}pending.clear();}
if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{for(const entry of entries){entry.target.classList.toggle('is-resting',!entry.isIntersecting);if(!entry.isIntersecting&&pending.has(entry.target)){clearTimeout(pending.get(entry.target));pending.delete(entry.target);entry.target.classList.remove('is-hugging');}}},{threshold:.05});for(const node of nodes){node.classList.add('is-resting');observer.observe(node);}}
for(const button of document.querySelectorAll('.companion-greeting')){
 const image=button.querySelector('.companion-photo');if(image){image.addEventListener('error',()=>{image.hidden=true;});if(image.complete&&image.naturalWidth===0)image.hidden=true;}
 button.addEventListener('click',()=>{const status=document.getElementById('companion-status');if(status)status.textContent=t('A little hello for {name}.',{name:button.dataset.companion});if(!allowed()||pending.has(button))return;try{if(typeof navigator!=='undefined'&&navigator.vibrate)navigator.vibrate(18);}catch{}button.classList.add('is-hugging');pending.set(button,setTimeout(()=>{button.classList.remove('is-hugging');pending.delete(button);},1000));});
}
reduced.addEventListener('change',reset);new MutationObserver(reset).observe(document.body,{attributes:true,attributeFilter:['data-motion']});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')reset();});window.addEventListener('pagehide',reset);
})();
(()=>{
// The Worker serves the preferred language in the first HTML response.
// Persist explicit locale pages for the next unprefixed visit; never reload here.
try {
  const code=document.documentElement.dataset.locale;
  if(['zh','en','ru','ja'].includes(code)&&document.documentElement.dataset.defaultEntry!=='true'){
    document.cookie='frostmoon_language='+code+'; Path=/; Max-Age=31536000; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');
    localStorage.setItem('frostmoon-language',code);
  }
} catch {}
if(document.getElementById('resource-search')||document.getElementById('friend-apply-form')){
  import('./community.js').catch(()=>{});
}
const filterButtons=[...document.querySelectorAll('[data-filter]')];
if(filterButtons.length){
  import('./note-filter.js').then(({createNoteFilter})=>{
    const noteCards=[...document.querySelectorAll('.note-card')],noteFilter=createNoteFilter(noteCards),noteMotion=matchMedia('(prefers-reduced-motion: reduce)');
    filterButtons.forEach(button=>button.addEventListener('click',()=>{
      const choice=button.dataset.filter;
      filterButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
      const count=noteFilter.select(choice,!noteMotion.matches&&document.body.dataset.motion!=='false');
      const empty=document.querySelector('.filter-empty');if(empty)empty.hidden=count>0;
    }));
    noteMotion.addEventListener('change',()=>noteFilter.stop());
    new MutationObserver(()=>noteFilter.stop()).observe(document.body,{attributes:true,attributeFilter:['data-motion']});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')noteFilter.stop();});
    window.addEventListener('pagehide',()=>noteFilter.stop());
  }).catch(()=>{});
}
document.querySelectorAll('[data-site-language]').forEach(link => {
  const target=new URL(link.href);
  target.search=window.location.search;
  target.hash=window.location.hash;
  link.href=target.href;
  link.addEventListener('click',()=>{
    document.cookie='frostmoon_language='+link.dataset.siteLanguage+'; Path=/; Max-Age=31536000; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');
    try { localStorage.setItem('frostmoon-language',link.dataset.siteLanguage); } catch {}
  });
});
// Localized navigation links preserve the selected language without translation APIs.
})();
if(typeof document!=='undefined'&&document.querySelector?.('.find-open')){
  const search=()=>import('/assets/search.js').then(m=>m.openSearch(locale)).catch(()=>alert(document.querySelector('.find-open').dataset.retry));
  document.querySelectorAll('.find-open').forEach(b=>b.addEventListener('click',search));
  document.addEventListener('keydown',e=>{
   if(e.isComposing||e.defaultPrevented||e.repeat||e.altKey)return;
   if(((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')||
    (e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.target.closest?.('input,textarea,select,[contenteditable]'))){
    e.preventDefault();search();
   }
  });
 }
