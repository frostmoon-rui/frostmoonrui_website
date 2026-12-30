export const locales=['zh','en','ru','ja'];
export const documents={site:'content/site.json',room:'content/about-secret.json',taxonomy:'content/taxonomy.json','resources':'content/resources.json','pages-en':'content/pages.json','pages-zh':'content/pages.zh.json','pages-ru':'content/pages.ru.json','pages-ja':'content/pages.ja.json',food:'content/food-spots.json',ui:'content/ui.json'};
export const notebookTopics=Object.freeze({
 food:'Food',software:'Software',hardware:'Hardware',maps:'Maps',automation:'Automation',uncategorized:'Uncategorized'
});
const fail=message=>{throw new Error(message);};
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
function text(value,max=4000){if(typeof value!=='string'||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))fail('Invalid text');}
function translated(value){if(!object(value)||Object.keys(value).sort().join(',')!==[...locales].sort().join(','))fail('All four languages are required');for(const code of locales)text(value[code]);}
export function publicUrl(value,{mail=false}={}){text(value,1000);if(mail&&/^mailto:[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value))return value;let url;try{url=new URL(value);}catch{fail('Expected an HTTPS URL');}if(url.protocol!=='https:'||url.username||url.password)fail('Expected a public HTTPS URL');return url.href;}
function collection(value,max=50){if(!Array.isArray(value)||value.length>max)fail('Invalid collection');}
function ids(rows){const values=rows.map(p=>p.id);if(values.some(id=>typeof id!=='string'||!/^[a-z0-9-]{1,60}$/.test(id))||new Set(values).size!==values.length)fail('Use unique lowercase item IDs');}
function fields(value,allowed){if(!object(value)||Object.keys(value).some(key=>!allowed.includes(key)))fail('Unexpected document field');}
export function validateSite(site){
 fields(site,['schemaVersion','displayName','appearance','home','about','contacts','friends']);
 if(!object(site)||site.schemaVersion!==1)fail('Expected site schemaVersion 1');text(site.displayName,80);
 fields(site.appearance,['accent','highlight','radius','motion']);fields(site.home,locales);fields(site.about,locales);
 const a=site.appearance;if(!object(a)||!/^#[0-9a-f]{6}$/i.test(a.accent)||!/^#[0-9a-f]{6}$/i.test(a.highlight)||!Number.isInteger(a.radius)||a.radius<0||a.radius>32||typeof a.motion!=='boolean')fail('Invalid appearance settings');
 for(const code of locales){const home=site.home?.[code],about=site.about?.[code];fields(home,['eyebrow','title','description']);fields(about,['title','intro','sections']);for(const key of ['eyebrow','title','description'])text(home[key]);text(about.title);text(about.intro);collection(about.sections,20);for(const section of about.sections){fields(section,['title','text']);text(section.title,200);text(section.text,12000);}}
 collection(site.contacts,12);ids(site.contacts);for(const item of site.contacts){fields(item,['id','url','label','note']);publicUrl(item.url,{mail:true});translated(item.label);translated(item.note);}
 collection(site.friends,40);ids(site.friends);for(const item of site.friends){fields(item,['id','name','url','linksUrl','description','avatar']);text(item.name,100);publicUrl(item.url);publicUrl(item.linksUrl);translated(item.description);if(item.avatar!==undefined&&!/^\/assets\/companions\/[a-z0-9-]+\.(?:png|jpg|jpeg|webp|gif|ico)$/.test(item.avatar))fail('Invalid companion avatar');}
 return site;
}
export function validateHtml(html){
 text(html,60000);const allowed=new Set('p h1 h2 h3 h4 h5 h6 strong em b i u s a ul ol li blockquote pre code br hr span div section figure figcaption img'.split(' '));
 const token=/<[^>]*>/g;let cursor=0,match;
 while((match=token.exec(html))){if(html.slice(cursor,match.index).includes('<'))fail('Malformed HTML');cursor=token.lastIndex;const tag=match[0].match(/^<(\/?)([a-z][a-z0-9]*)([\s\S]*?)\/?\s*>$/i);if(!tag||!allowed.has(tag[2].toLowerCase()))fail('Unsupported HTML tag');if(tag[1]&&tag[3].trim())fail('Invalid closing tag');let attrs=tag[3],position=0;const attr=/\s+([a-z][a-z0-9-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;let pair;while((pair=attr.exec(attrs))){if(attrs.slice(position,pair.index).trim())fail('Invalid HTML attribute');position=attr.lastIndex;const key=pair[1].toLowerCase(),value=pair[2]??pair[3];if(tag[2].toLowerCase()==='img'){
  if(!(['alt','title'].includes(key)&&!/[<>]/.test(value)
    ||key==='src'&&/^\/assets\/(?:ip2369|cm4-home|xiaoai-gemini|gmn-panel)\/[a-zA-Z0-9_-]+\.(?:png|svg)$/.test(value)
    ||['width','height'].includes(key)&&/^[1-9][0-9]{0,4}$/.test(value)
    ||key==='loading'&&value==='lazy'))fail('Unsupported image attribute');
  continue;
 }if(!['class','id','href','title','target','rel'].includes(key)||/[<>]/.test(value))fail('Unsupported HTML attribute');if(key==='href'){if(value.startsWith('/')&&!value.startsWith('//')&&!/[\\\s]/.test(value)){}else if(value.startsWith('#')){}else publicUrl(value,{mail:true});}if(key==='target'&&!['_blank','_self'].includes(value))fail('Invalid link target');}if(attrs.slice(position).trim())fail('Unquoted HTML attribute');}
 if(html.slice(cursor).includes('<'))fail('Malformed HTML');return html;
}
const originalNotebookPaths=new Set(['notes/a-quieter-bot','notes/recovering-a-prototype','notes/a-map-with-boundaries']);
const foodDateSuffix=/\s*[-—]{2,}\s*(\d{4})[/-](\d{1,2})[/-](\d{1,2})\s*$/;
function validDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000'))return false;
 const date=new Date(value);
 return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value;
}
function validateArticleDate(value){
 if(value!==undefined&&value!==''&&!validDate(value))fail('Use a valid article date');
}
export function foodCountryCode(value){
 if(value===undefined||value==='')return '';
 if(typeof value!=='string'||!/^\s*[a-z]{2}\s*$/i.test(value))fail('Use a two-letter country or region code');
 return value.trim().toUpperCase();
}
export function foodLanguage(value){
 if(value===undefined||value==='')return '';
 if(typeof value!=='string'||value.length>35)fail('Use a valid local language code');
 try{return Intl.getCanonicalLocales(value.trim())[0]||'';}catch{fail('Use a valid local language code');}
}
export function foodArticle(spot){
 const note=spot.note??'';
 const match=foodDateSuffix.exec(note);
 const legacy=match?.slice(1).map(part=>part.padStart(2,'0')).join('-');
 return validDate(legacy)?{date:spot.date??legacy,note:note.slice(0,match.index)}:{date:spot.date??'',note};
}
export function articleDate(page){
 return page.date??(originalNotebookPaths.has(page.path)?'2026-10-18':'');
}
function validateTopics(value){
 if(!Array.isArray(value)||new Set(value).size!==value.length||value.some(key=>typeof key!=='string'||key==='uncategorized'||!Object.hasOwn(notebookTopics,key)))fail('Select valid, distinct categories');
}
export function validateDocument(key,value,previous){
 if(!Object.hasOwn(documents,key))fail('Unknown editable document');
 if(key==='site')validateSite(value);
 else if(key==='room'){fields(value,['schemaVersion','entries']);if(value.schemaVersion!==1)fail('Invalid room version');fields(value.entries,locales);for(const code of locales){const entry=value.entries[code];fields(entry,['title','intro','sections']);text(entry.title,200);text(entry.intro,4000);collection(entry.sections,40);for(const section of entry.sections){fields(section,['title','text']);text(section.title,200);text(section.text,12000);}}}
 else if(key==='taxonomy'){
  fields(value,['schemaVersion','members']);
  if(value.schemaVersion!==1||!object(value.members))fail('Invalid category assignments');
  for(const [route,topics] of Object.entries(value.members)){
   if(!/^(?:notes\/[a-z0-9-]+|projects#[a-z0-9-]+)$/.test(route))fail('Invalid category assignments');
   validateTopics(topics);
  }
 }
 else if(key==='resources'){fields(value,['schemaVersion','links']);if(value.schemaVersion!==1)fail('Invalid resource version');collection(value.links,100);ids(value.links);for(const link of value.links){fields(link,['id','name','url','category','description']);text(link.name,100);publicUrl(link.url);text(link.category,100);translated(link.description);}}
 else if(key.startsWith('pages-')){collection(value,100);if(!previous||JSON.stringify(value.map(p=>p.path))!==JSON.stringify(previous.map(p=>p.path)))fail('Keep page paths unchanged; edit existing pages here');for(const page of value){fields(page,['path','title','label','description','body','date']);validateArticleDate(page.date);for(const field of ['title','label','description'])text(page[field]);validateHtml(page.body);}}
 else if(key==='ui'){fields(value,locales);if(!previous)fail('Invalid UI catalog');const keys=Object.keys(previous.en).sort().join('\n');for(const code of locales){if(!object(value[code])||Object.keys(value[code]).sort().join('\n')!==keys)fail('Keep all translation keys');for(const [key,item] of Object.entries(value[code])){text(item,12000);if(/[<>]/.test(item))fail('UI translations must be plain text');if(JSON.stringify(item.match(/\{\w+\}/g)||[])!==JSON.stringify(key.match(/\{\w+\}/g)||[]))fail('Keep translation placeholders');}}}
 else if(key==='food'){fields(value,['schema','schemaVersion','generator','owner','site','coordinateSystem','generatedAt','spots']);for(const field of ['schema','generator','owner','site'])if(JSON.stringify(value[field])!==JSON.stringify(previous?.[field]))fail('Keep food metadata unchanged');if(value.schemaVersion!==1||value.coordinateSystem!=='GCJ-02'||!Number.isFinite(Date.parse(value.generatedAt)))fail('Invalid food feed');collection(value.spots,5000);for(const spot of value.spots){fields(spot,['id','name','city','address','lng','lat','coordinateSystem','category','notebookCategories','note','date','countryCode','localLanguage','localNote','articleUrl','amapUrl','price','rating','source']);for(const field of ['name','city','address','category'])if(spot[field]!==undefined){text(spot[field],500);if(/[\x00-\x1f]/.test(spot[field]))fail('Invalid public food text');}if(typeof spot.name!=='string'||typeof spot.city!=='string'||!spot.name.trim()||!spot.city.trim()||!Number.isFinite(spot.lng)||!Number.isFinite(spot.lat)||Math.abs(spot.lng)>180||Math.abs(spot.lat)>90)fail('Invalid venue coordinates');validateArticleDate(spot.date);if(spot.notebookCategories!==undefined)validateTopics(spot.notebookCategories);foodCountryCode(spot.countryCode);const localLanguage=foodLanguage(spot.localLanguage);if(spot.localNote!==undefined){text(spot.localNote,12000);if(spot.localNote.trim()&&!localLanguage)fail('Enter a language code for the local translation');}if(spot.note!==undefined)text(spot.note,12000);for(const field of ['articleUrl','amapUrl'])if(spot[field]!==undefined&&spot[field]!=='')publicUrl(spot[field]);if(spot.coordinateSystem&&spot.coordinateSystem!=='GCJ-02')fail('Expected GCJ-02');if(spot.source&&spot.source.jsonUrl!=='https://frostmoonrui.com/food-map/index.json')fail('Do not republish imported venues');for(const [field,max] of [['price',1000000],['rating',5]])if(spot[field]!=null&&(!Number.isFinite(spot[field])||spot[field]<0||spot[field]>max))fail('Invalid '+field);}}
 return value;
}

// Snap legacy numeric appearance settings to the shared corner scale.
export function surfaceCornerRadius(size) {
  return !size ? 0 : size <= 6 ? 8 : size <= 16 ? 18 : size <= 28 ? 32 : 44;
}
