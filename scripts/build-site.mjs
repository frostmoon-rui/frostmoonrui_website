import {reading} from './reading.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {runInNewContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
import {locales,htmlLanguages,escape,loadCatalog,localizeHtml,languagePath} from './i18n.mjs';
import {exportFood,foodNotePath} from './food-export.mjs';
import {documents,validateSite,validateDocument,surfaceCornerRadius,foodArticle,foodLanguage} from '../shared/site-schema.js';
import {resourcesBody,applicationBody,deskBody} from './community-pages.mjs';
import {secretPage} from './secret-page.mjs';
import {buildNotebook,topicPaths,notebookDates} from './notebook.mjs';
import {archivePages,archiveTitle,legacyGameTitles} from './legacy-archive.mjs';
import {applyChrome,aboutBody,friendsBody} from './site-chrome.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const hashText=text=>createHash('sha256').update(text.replace(/\r\n/g,'\n')).digest('hex').slice(0,12);
const compactCss=text=>text.replace(/\r\n/g,'\n').replace(/\/\*[\s\S]*?\*\//g,'').split('\n').map(line=>line.trim()).filter(Boolean).join('\n')+'\n';
function write(file,content){const destination=path.join(root,'dist',file);fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,content.replace(/\\n$/,'\n'));}

const catalog=loadCatalog(path.join(root,'content/ui.json'));
const site=validateSite(JSON.parse(read('content/site.json')));
const legacy=JSON.parse(read('content/legacy-archive.json'));
const room=validateDocument('room',JSON.parse(read('content/about-secret.json')));
const taxonomy=validateDocument('taxonomy',JSON.parse(read('content/taxonomy.json')));
const resources=validateDocument('resources',JSON.parse(read('content/resources.json')));
const english=JSON.parse(read('content/pages.json'));
const source={en:english};
for(const locale of locales.filter(code=>code!=='en')){
 source[locale]=JSON.parse(read(`content/pages.${locale}.json`));
 if(JSON.stringify(source[locale].map(p=>p.path))!==JSON.stringify(english.map(p=>p.path)))throw new Error(`Incomplete ${locale} article catalog`);
}

const food=JSON.parse(read('content/food-spots.json'));
const foodFeed=exportFood(food);
write('food-map/index.json',JSON.stringify(foodFeed,null,2)+'\n');

// Build generated CSS, i18n runtimes, and single-request site bundles before emitting HTML.
write('assets/appearance.css',`:root{--accent:${site.appearance.accent};--gold:${site.appearance.highlight};--surface-radius:${surfaceCornerRadius(site.appearance.radius)}px}.dark{--accent:color-mix(in srgb,${site.appearance.accent} 50%,white)}\n`);
write('assets/site-schema.js',read('shared/site-schema.js'));
const runtime=[
 '// Generated from the complete authored UI catalogs.',
 `export const catalog=${JSON.stringify(catalog)};`,
 "export const locale=typeof document==='undefined'?'en':(document.documentElement.dataset.locale||'en');",
 "export function translate(key,params={},code=locale){let text=catalog[code]?.[key]??catalog.en[key]??key;return text.replace(/\\{(\\w+)\\}/g,(_,name)=>Object.hasOwn(params,name)?String(params[name]):'{'+name+'}');}",
 ''
].join('\n');
write('assets/i18n.js',runtime);

function extractCatalogKeys(jsFiles){
 const keys=new Set();
 for(const jsFile of jsFiles){
  const code=read('dist/assets/'+jsFile);
  for(const [,literal] of code.matchAll(/'((?:\\.|[^'\\\r\n])*)'/g)){
   const key=literal.replace(/\\'/g,"'");
   if(Object.hasOwn(catalog.en,key))keys.add(key);
  }
 }
 return keys;
}
const coreKeySet=extractCatalogKeys(['site.js','motion.js','theme.js','companions.js','glass.js','entry.js','navigation.js']);
const coreKeys=[...coreKeySet].sort();
const coreCatalog=Object.fromEntries(locales.map(code=>[code,Object.fromEntries(coreKeys.map(key=>[key,catalog[code][key]]))]));

const publicKeySet=extractCatalogKeys(['site.js','motion.js','theme.js','companions.js','community.js','food-map.js','food-core.js','map-appearance.js']);
const externalFood=JSON.parse(read('dist/data/food.json'));
for(const spot of [...foodFeed.spots,...(externalFood.spots||[])]){
 if(spot.category&&Object.hasOwn(catalog.en,spot.category))publicKeySet.add(spot.category);
}
for(const fallbackCategory of ['Coffee','Drinks','Dessert','Noodles','Dining','Bakery','Snacks','Hotpot','BBQ','Tea']){
 if(Object.hasOwn(catalog.en,fallbackCategory))publicKeySet.add(fallbackCategory);
}
const publicKeys=[...publicKeySet].sort();
const publicCatalog=Object.fromEntries(locales.map(code=>[code,Object.fromEntries(publicKeys.map(key=>[key,catalog[code][key]]))]));
const publicRuntime=[
 '// Generated compact runtime catalog for public pages and food atlas.',
 `export const catalog=${JSON.stringify(publicCatalog)};`,
 "export const locale=typeof document==='undefined'?'en':(document.documentElement.dataset.locale||'en');",
 "export function translate(key,params={},code=locale){let text=catalog[code]?.[key]??catalog.en[key]??key;return text.replace(/\\{(\\w+)\\}/g,(_,name)=>Object.hasOwn(params,name)?String(params[name]):'{'+name+'}');}",
 ''
].join('\n');
write('assets/i18n-public.js',publicRuntime);

const sharedCssFiles=['site.css','polish.css','appearance.css','mobile.css','transitions.css','glass.css','community.css','entry.css','companions.css','frost.css','editorial.css'];
const siteBundleCss=sharedCssFiles.map(file=>compactCss(read('dist/assets/'+file))).join('');
write('assets/site.bundle.css',siteBundleCss);

const foodMapCssFiles=['food-map.css','atlas-polish.css','map-tools.css'];
const foodMapBundleCss=foodMapCssFiles.map(file=>compactCss(read('dist/assets/'+file))).join('');
write('assets/food-map.bundle.css',foodMapBundleCss);

const stripLeadingImports=code=>code.replace(/\r\n/g,'\n').replace(/^(?:import[^\n]*\n)+/,'');
const wrapModule=code=>`(()=>{\n${code.trim()}\n})();`;
const siteBundleJs=[
 '// Generated single-request public runtime bundle.',
 `const catalog=${JSON.stringify(coreCatalog)};`,
 "const locale=typeof document==='undefined'?'en':(document.documentElement.dataset.locale||'en');",
 "function translate(key,params={},code=locale){let text=catalog[code]?.[key]??catalog.en[key]??key;return text.replace(/\\{(\\w+)\\}/g,(_,name)=>Object.hasOwn(params,name)?String(params[name]):'{'+name+'}');}",
 'const t=translate;',
 wrapModule(read('dist/assets/entry.js').replace(/\r\n/g,'\n')),
 wrapModule(read('dist/assets/navigation.js').replace(/\r\n/g,'\n')),
 wrapModule(stripLeadingImports(read('dist/assets/theme.js'))),
 wrapModule(stripLeadingImports(read('dist/assets/motion.js'))),
 wrapModule(read('dist/assets/glass.js').replace(/\r\n/g,'\n').replace(/^export /gm,'')),
 wrapModule(stripLeadingImports(read('dist/assets/companions.js'))),
 wrapModule(stripLeadingImports(read('dist/assets/site.js'))),
 `if(typeof document!=='undefined'&&document.querySelector?.('.find-open')){
  const search=()=>import('/assets/search.js').then(m=>m.openSearch(locale)).catch(()=>alert(document.querySelector('.find-open').dataset.retry));
  document.querySelectorAll('.find-open').forEach(b=>b.addEventListener('click',search));
  document.addEventListener('keydown',e=>{
   if(e.isComposing||e.defaultPrevented||e.repeat||e.altKey)return;
   if(((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')||
    (e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.target.closest?.('input,textarea,select,[contenteditable]'))){
    e.preventDefault();search();
   }
  });
 }`,
 ''
].join('\n');
write('assets/site.bundle.js',siteBundleJs);

const versions={
 themeBaseCss:hashText(read('dist/assets/theme-base.css')),
 themeInitJs:hashText(read('dist/assets/theme-init.js')),
 siteCss:hashText(siteBundleCss),
 siteJs:hashText(siteBundleJs),
 foodMapCss:hashText(foodMapBundleCss),
 studioCss:hashText(read('dist/assets/studio.css')),
 legacyCss:hashText(read('dist/assets/legacy.css')),
};

const gameShell=read('templates/night-observatory.html');
const coOpShell=read('dist/play/astrofall/co-op/index.html');
const legacyCourse=read('dist/assets/legacy-platform-levels.js').split('const storageKey=')[0];
write('play/astrofall/co-op/legacy-platform-levels.mjs',legacyCourse.trimEnd()+'\n');
const coOpHash=createHash('sha256');
for(const file of ['client.mjs','motion.mjs','arena.mjs','style.css','legacy-arena.mjs','legacy-render.mjs','legacy-platform-levels.mjs','expansion-arena.mjs','expansion-maps.mjs','expansion-render.mjs']){
 coOpHash.update(read('dist/play/astrofall/co-op/'+file).replace(/\r\n/g,'\n'));
}
const coOpRevision=coOpHash.digest('hex').slice(0,12);
const coOpLegacyHeading={
 zh:'经典单人游戏',en:'Classic single-player games',
 ru:'Классические одиночные игры',ja:'クラシックな一人用ゲーム',
};
const gameWorker=read('templates/night-observatory-sw.js');
const gameManifest=JSON.parse(read('templates/night-observatory.webmanifest'));
const gameAssetPattern=/(href|src)="assets\/((?:exploration|icons)\/[^"]+)"/g;
const gameAssets=[...gameShell.matchAll(gameAssetPattern)].map(match=>match[2]);
const gameAssetRoot='dist/assets/night-observatory/';
const localeRuntime={window:{}};
runInNewContext(read(gameAssetRoot+'exploration/labels.js'),localeRuntime);
const gameLabels=localeRuntime.window.ObservatoryLabels;
const gameDescriptions={
 zh:'探索 92 间互通星室，也可以体验重力合作、坦克和多人竞速。',
 en:'Explore 92 connected rooms or play gravity co-op, tanks, and races with friends.',
 ru:'Исследуйте 92 комнаты или сыграйте с друзьями в гонки, танки и задачи с гравитацией.',
 ja:'92室を探索し、仲間と重力パズルや戦車対戦、レースで遊ぼう。',
};
const revisionHash=createHash('sha256');
for(const text of [gameShell,gameWorker,JSON.stringify(gameManifest),JSON.stringify(gameDescriptions)]){
 revisionHash.update(text.replace(/\r\n/g,'\n'));
}
for(const asset of gameAssets){
 const bytes=fs.readFileSync(path.join(root,gameAssetRoot,asset));
 revisionHash.update(/\.(?:js|css)$/.test(asset) ? bytes.toString('utf8').replace(/\r\n/g,'\n') : bytes);
}
const gameRevision=revisionHash.digest('hex').slice(0,12);
const gameAsset=asset=>'/assets/night-observatory/'+asset+'?v='+gameRevision;

function writeNightGame(prefix,locale){
 const labels=gameLabels[locale];
 const description=gameDescriptions[locale];
 const route=prefix+'play/astrofall/';
 const destination='/'+route;
 const article=languagePath(locale,'notes/astrofall-playtest/');
 const html=gameShell
  .replace('<html lang="en" data-locale="">','<html lang="'+htmlLanguages[locale]+'" data-locale="'+locale+'" data-locale-routing="path">')
  .replace(/<title>[^<]*<\/title>/,'<title>'+escape(labels.title)+'</title>')
  .replace(/(<meta name="description" content=")[^"]*/,(_,start)=>start+escape(description))
  .replace(gameAssetPattern,(_,attribute,asset)=>attribute+'="'+gameAsset(asset)+'"')
  .replace('href="/play/astrofall/co-op/"','href="/'+locale+'/play/astrofall/co-op/"')
  .replace('href="/en/notes/astrofall-playtest/"','href="'+article+'"');
 const firstPaint={
  'loader-title':labels.title,'loader-status':labels.loadSteps[0],'t-badge':labels.badge,
  't-main':labels.title,'t-sub':labels.sub,'btn-start':labels.start,'btn-continue':labels.cont,
  'btn-title-settings':labels.settings,'game-article':labels.gameArticle
 };
 write(route+'index.html',html.replace(/(id="([^"]+)"[^>]*>)[^<]*(?=<\/)/g,(text,open,id)=>
  Object.hasOwn(firstPaint,id) ? open+escape(firstPaint[id]) : text));
 write(route+'classic/index.html','<!doctype html><html lang="'+htmlLanguages[locale]+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url='+destination+'"><title>'+escape(labels.title)+'</title></head><body><a href="'+destination+'">'+escape(labels.title)+'</a></body></html>');
 write(route+'sw.js',gameWorker.replace('__REVISION__',gameRevision).replace('__PRECACHE__',JSON.stringify(gameAssets.map(gameAsset))));
 write(route+'manifest.webmanifest',JSON.stringify({...gameManifest,name:labels.title,short_name:labels.title,description,lang:htmlLanguages[locale],
  start_url:'./',icons:gameManifest.icons.map(icon=>({...icon,src:gameAsset(icon.src)}))},null,2)+'\n');
}
const home=read('templates/home.html');
const atlas=read('templates/food-map.html')
 .replace('<link rel="stylesheet" href="/assets/food-map.css">',`<link rel="stylesheet" href="/assets/food-map.bundle.css?v=${versions.foodMapCss}">`)
 .replace('<link rel="stylesheet" href="/assets/atlas-polish.css">','')
 .replace('<link rel="modulepreload" href="/assets/food-core.js">','<link rel="modulepreload" href="/assets/i18n-public.js"><link rel="modulepreload" href="/assets/food-core.js">');
const studioTemplate=read('templates/studio.html')
 .replace('<link rel="stylesheet" href="/assets/studio.css">',`<link rel="stylesheet" href="/assets/studio.css?v=${versions.studioCss}">`);
const notFound=read('templates/404.html');
const aside=home.match(/<aside class="sidebar"[^>]*>[\s\S]*?<\/aside>/)[0].replace('nav-link active','nav-link').replace(' aria-current="page"','').replace('href="#notes"','href="/#notes"');
const mobileNav=home.match(/<!--MOBILE_NAV_START-->([\s\S]*?)<!--MOBILE_NAV_END-->/)[1];
const footer=home.match(/<footer>[\s\S]*?<\/footer>/)[0];
function article(page){return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(page.title)} · Frostmoon</title><meta name="description" content="${escape(page.description)}"><meta name="theme-color" content="#f5f6f2"><link rel="canonical" href="https://frostmoonrui.com/${page.path}/"><link rel="icon" href="/assets/moon.svg" type="image/svg+xml"><link rel="stylesheet" href="/assets/site.css"><script src="/assets/site.js" defer></script></head><body><a class="skip" href="#main">Skip to content</a>${aside}<div class="page"><header class="topline"><a href="/">← BACK TO THE NOTEBOOK</a><a href="/food-map/">Food atlas ↗</a></header><main id="main" class="article-layout"><p class="eyebrow">${escape(page.label)}</p><h1>${escape(page.title)}</h1>${page.body}<p style="margin-top:45px"><a class="text-link" href="/">Back to the notebook ←</a></p></main>${footer}</div></body></html>\n`;}

const foodNotes=new Map();
const foodTranslations=JSON.parse(read('content/food-translations.json'));
for(const spot of food.spots){
 const [venue]=exportFood({...food,spots:[spot]}).spots;
 const original=spot.note??'';
 const translation=foodTranslations[venue.id];
 const translated=translation?.sourceHash===createHash('sha256').update(original).digest('hex')?translation:null;
 const articleInfo=foodArticle(spot);
 foodNotes.set(foodNotePath(venue.id),{venue,...articleInfo,categories:spot.notebookCategories??[],translated,localLanguage:foodLanguage(spot.localLanguage),localNote:spot.localNote??''});
}
// Only remove obsolete article files generated by this source collection.
for(const prefix of ['',...locales.map(locale=>`${locale}/`)]){
 const folder=path.join(root,'dist',prefix,'notes','food');
 if(!fs.existsSync(folder))continue;
 for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
  if(!entry.isDirectory()||!/^[a-f0-9]{24}$/.test(entry.name)||foodNotes.has(foodNotePath(entry.name)))continue;
  fs.rmSync(path.join(folder,entry.name,'index.html'),{force:true});
 }
}
const dateFile='data/notebook-dates.json';
const previousDates=JSON.parse(read('dist/'+dateFile));
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
const records=notebookDates(source,foodNotes,previousDates,today);
write(dateFile,JSON.stringify(records,null,2)+'\n');
for(const locale of locales){
 writeNightGame(locale+'/',locale);
 const [legacyJump,legacyPlatform]=legacyGameTitles(locale);
 write(locale+'/play/astrofall/co-op/index.html',coOpShell
  .replace('<html lang="en">','<html lang="'+htmlLanguages[locale]+'" data-locale="'+locale+'">')
  .replaceAll('Classic single-player games',escape(coOpLegacyHeading[locale]))
  .replace(/https:\/\/frostmoonrui\.com\/en\/legacy\/jump\/">Jump game/,languagePath(locale,'legacy/jump/')+'">'+escape(legacyJump))
  .replace(/https:\/\/frostmoonrui\.com\/en\/legacy\/platform\/">Platform game/,languagePath(locale,'legacy/platform/')+'">'+escape(legacyPlatform))
  .replace('href="./style.css"','href="/play/astrofall/co-op/style.css?v='+coOpRevision+'"')
  .replace('src="./client.mjs"','src="/play/astrofall/co-op/client.mjs?v='+coOpRevision+'"'));
 if(locale==='en')writeNightGame('',locale);
 const roomHtml=secretPage(room,site,locale,catalog,versions);
 write(`${locale}/about-secret/index.html`,roomHtml);
 if(locale==='en')write('about-secret/index.html',roomHtml);
 for(const page of archivePages(legacy,locale)){
  const html=article({...page,path:page.route.slice(0,-1)})
   .replace('<head>',`<head><meta name="robots" content="noindex, nofollow"><link rel="stylesheet" href="/assets/legacy.css?v=${versions.legacyCss}">`)
   .replace('class="article-layout"','class="article-layout legacy-layout"')
   .replace('<h1>',page.lang?`<h1 lang="${page.lang}">`:'<h1>')
   .replace('width=device-width,initial-scale=1',page.route==='legacy/platform/'?'width=device-width,initial-scale=1,viewport-fit=cover':'width=device-width,initial-scale=1');
  const navigationHtml=html.replace('<body>',`<body>${mobileNav}`)
   .replace('<script src="/assets/site.js" defer>','<script type="module" src="/assets/site.js">');
  const render=(options)=>applyChrome(localizeHtml(navigationHtml,locale,page.route,catalog,options),site,locale,page.route,catalog,versions);
  write(`${locale}/${page.route}index.html`,render());
  if(locale==='en')write(`${page.route}index.html`,render({defaultEntry:true}));
 }
 const text=key=>catalog[locale][key]||key;
 const credits=source[locale].find(p=>p.path==='about').body.replace(/^<p class="lead">[\s\S]*?<\/p>/,'');
 const ownerLinks=[
  ['https://ha.frostmoonrui.com',{zh:'Home Assistant',en:'Home Assistant',ru:'Home Assistant',ja:'Home Assistant'}],
  ['https://panel.frostmoonrui.com',{zh:'管理面板',en:'Management Panel',ru:'Панель управления',ja:'管理パネル'}],
 ].map(([url,labels])=>`<p><a class="text-link" href="${url}" target="_blank" rel="noopener noreferrer">${escape(labels[locale])} <span aria-hidden="true">↗</span></a></p>`).join('');
 const about=aboutBody(site,locale,catalog).replace('<section class="studio-entry">',`<section class="about-credits">${credits}</section>${ownerLinks}<p><a class="text-link" href="${languagePath(locale,'legacy/')}">${escape(archiveTitle[locale])} <span aria-hidden="true">›</span></a></p><section class="studio-entry">`);
 const extra=[{path:'about',title:site.about[locale].title,label:text('A LITTLE INTRODUCTION'),description:site.about[locale].intro,body:about},{path:'links',title:text('Good company, on the open web.'),label:text('MY COMPANIONS'),description:text('Independent corners of the web, and the people who keep them growing.'),body:friendsBody(site,locale,catalog)}];
 extra[1].body+=applicationBody(locale,catalog);
 extra.push({path:'resources',title:text('Recommended links'),label:text('Resource collection'),description:text('A small shelf of useful places.'),body:resourcesBody(resources,locale,catalog)});
 const dateFormat=new Intl.DateTimeFormat(htmlLanguages[locale],{dateStyle:'medium',timeZone:'UTC'});
 const listed={en:'First listed',zh:'首次收录',ja:'初掲載',ru:'На сайте с'}[locale];
 const updated={en:'Updated',zh:'最后更新',ja:'最終更新',ru:'Обновлено'}[locale];
 const stamp=(label,date)=>`<time datetime="${date}">${label} ${escape(dateFormat.format(new Date(date)))}</time>`;
 const time=id=>records[id]?`<span class="entry-dates">${stamp(updated,records[id].updated)}${stamp(listed,records[id].first)}</span>`:'';

 const reader=reading(locale,text,records,taxonomy.members,resources,write);
 const notebook=buildNotebook(source[locale],foodNotes,taxonomy.members,text,time,htmlLanguages[locale],records);
 const categoryPages=notebook.sections.map(page=>[page.path+'/',article({...page,label:text('Blog articles'),description:page.title})
  .replace('class="article-layout"','class="article-layout note-directory"')]);
 const venuePages=[...foodNotes].map(([route,{venue,note,date,translated,localLanguage,localNote}])=>{
  const country=venue.countryCode?new Intl.DisplayNames([htmlLanguages[locale]],{type:'region'}).of(venue.countryCode):'';
  const description=[country,venue.city,venue.address].filter(Boolean).join(' · ');
  const details=[['Price',venue.price],['Rating',venue.rating]].filter(([,value])=>value!=null)
   .map(([label,value])=>`<li>${escape(text(label))} · ${escape(value)}</li>`).join('');
  const localizedNote=translated?.[locale]??note;
  const localLabel=localLanguage?new Intl.DisplayNames([localLanguage],{type:'language'}).of(localLanguage):'';
  const body=`<p class="lead" lang="zh-CN">${escape(description)}</p>${time(route)}${notebook.topics(route)}`+
   (localizedNote.trim()?`<div lang="${translated?.[locale]?htmlLanguages[locale]:'zh-CN'}" style="white-space:pre-wrap">${escape(localizedNote)}</div>`:'')+
   (localLabel&&localNote.trim()?`<section lang="${escape(localLanguage)}"><h2>${escape(localLabel)}</h2><div style="white-space:pre-wrap">${escape(localNote)}</div></section>`:'')+
   (details?`<ul>${details}</ul>`:'')+
   (venue.amapUrl?`<p><a class="text-link" href="${escape(venue.amapUrl)}">${escape(text('Amap'))} ↗</a></p>`:'')+
   `<p><a class="text-link" href="/food-map/">${escape(text('Food atlas'))} ↗</a></p>`+notebook.related(route);
  return [route+'/',article({path:route,title:venue.name,label:text('Food atlas'),description,body})];
 });
 const pages=[['',home],...categoryPages,...venuePages,['food-map/',atlas],['404.html',notFound],['studio/',studioTemplate],...extra.map(p=>[p.path+'/',p.path==='about'?article(p).replace('class="article-layout"','class="article-layout about-layout"'):article(p)]),...source[locale].filter(p=>p.path!=='about').map(p=>[p.path+'/',article({...p,body:time(p.path)+notebook.topics(p.path)+(p.path==='projects'?notebook.decorateProjects(p.body):p.body)+notebook.related(p.path)}).replace('</main>',(['privacy','notes/a-map-with-boundaries'].includes(p.path)?'<p>Loading Amap contacts Amap servers; the security code stays on the server. OpenStreetMap remains an optional alternative.</p>':'')+'</main>')])];
 for(const [route,html] of pages){
  if(route.includes('..')||!/^([a-z0-9/-]+|404\.html)$/.test(route||'/')&&!foodNotes.has(route.slice(0,-1)))throw new Error('Invalid route');
  const leaf=route.endsWith('.html')?route:route+'index.html';
  const navigationHtml=html.includes('class="mobile-topbar"')?html:html.replace('<body>',`<body>${mobileNav}${html.includes('id="site-sidebar"')?'':`<div class="mobile-only-drawer">${aside}</div>`}`);
  let moduleHtml=navigationHtml.replace('<script src="/assets/site.js" defer>','<script type="module" src="/assets/site.js">');
  if(route==='studio/')moduleHtml=moduleHtml.replace('</section></main>',deskBody(locale,catalog)+'</section></main>');
  const render=(options)=>reader.decorate(applyChrome(localizeHtml(moduleHtml,locale,route,catalog,options),site,locale,route,catalog,versions),route,options?.defaultEntry);
  write(`${locale}/${leaf}`,render());
  if(locale==='en')write(leaf,render({defaultEntry:true}));
 }
 reader.emit();
}
for(const [key,file] of Object.entries(documents)){const content=read(file);const value=JSON.parse(content);validateDocument(key,value,value);write('__studio/'+key+'.json',content);}
write('data/site.json',JSON.stringify(site,null,2)+'\n');
write('data/bot-site.json',JSON.stringify({schemaVersion:1,origin:'https://frostmoonrui.com',pages:{home:'',about:'about/',friends:'links/',resources:'resources/',food:'food-map/',projects:'projects/'},locales,resources:resources.links},null,2)+'\n');
const routes=[...new Set(['','notes/',...topicPaths.map(route=>route+'/'),'food-map/','about/','links/','resources/',...english.map(p=>p.path+'/'),...[...foodNotes.keys()].map(route=>route+'/')])];
const urls=[...routes.map(route=>'https://frostmoonrui.com/'+route),...locales.flatMap(code=>routes.map(route=>'https://frostmoonrui.com'+languagePath(code,route)))];
write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url=>`<url><loc>${url}</loc></url>`).join('')}</urlset>\n`);
console.log(`Built ${locales.length} complete site languages, ${urls.length} public routes and localized 404 pages.`);
