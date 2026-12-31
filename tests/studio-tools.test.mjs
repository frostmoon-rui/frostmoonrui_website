import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {validateDocument,locales,articleDate,foodArticle,notebookTopics} from '../shared/site-schema.js';
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
async function fixture(documentResult){
 const storage=new Map(),elements=new Map(),events={},bodyClasses=new Set(),confirmations=[];
 function connect(n){if(!n||typeof n!=='object')return;n.connected=true;if(n.pendingId)elements.set(n.pendingId,n);for(const child of n.children||[])connect(child);}
 function node(tag='DIV'){const n={tagName:tag.toUpperCase(),children:[],events:{},attributes:{},hidden:false,disabled:false,value:'',textContent:'',classList:{toggle(){},contains:()=>false},append(...items){this.children.push(...items);if(this.connected)items.forEach(connect);},before(...items){if(this.connected)items.forEach(connect);},replaceChildren(...items){this.children=items;},querySelectorAll(){const found=[];const visit=n=>{for(const child of n.children||[])if(child&&typeof child==='object'){if(child.tagName==='DETAILS')found.push(child);visit(child);}};visit(this);return found;},setAttribute(key,value){this.attributes[key]=value;},addEventListener(key,callback){this.events[key]=callback;},click(){return this.events.click?.({});}};Object.defineProperty(n,'id',{set(value){n.pendingId=value;if(n.connected)elements.set(value,n);},get(){return n.pendingId;}});return n;}
 const document={createElement:node,getElementById:id=>{if(!elements.has(id)){if(['studio-check','studio-restore','studio-connection','studio-repository-state'].includes(id))return null;const n=node();n.connected=true;n.id=id;}return elements.get(id);},body:{classList:{contains:key=>bodyClasses.has(key)}},querySelectorAll:()=>[],addEventListener:(key,callback)=>{events[key]=callback;}};
 class MutationObserver{constructor(callback){events.theme=callback;}observe(){}}
 const source=read('dist/assets/studio.js').replace(/^import[^\n]*\n/gm,'');
 const result=await vm.runInNewContext('(async()=>{'+source+';return {state,busy,preview,loadDocument,verifyRepository,friendly,renderFields,editorViews,localDraft};})()',{document,window:{addEventListener(){}},MutationObserver,setTimeout,clearTimeout,localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},validateDocument,locales,articleDate,foodArticle,notebookTopics,t:key=>key,locale:'en',structuredClone,AbortSignal,requestAnimationFrame:callback=>callback(),confirm:message=>{confirmations.push(message);return result?.allowConfirm??true;},fetch:async (url,options)=>({ok:true,json:async()=>url.includes('/document?')?(typeof documentResult==='function'?documentResult(url,options):documentResult):{authenticated:false,configured:true}})});
 const original=JSON.parse(read('content/site.json'));Object.assign(result.state,{value:structuredClone(original),original:structuredClone(original),canPublish:true});document.getElementById('studio-preview-page').value='home';document.getElementById('studio-editor').hidden=false;result.allowConfirm=true;result.busy(false);
 return {...result,elements,events,bodyClasses,confirmations,original,context:result};
}
test('nested disclosures and editor scroll survive form rebuilding',async()=>{
 const s=await fixture();s.renderFields();const host=s.elements.get('studio-fields');
 const details=host.querySelectorAll();const nested=details.find(n=>n._fieldPath==='["home","en"]');assert.ok(nested);nested.open=true;host.scrollTop=640;host.scrollLeft=7;
 s.renderFields();assert.equal(host.querySelectorAll().find(n=>n._fieldPath===nested._fieldPath).open,true);assert.equal(host.scrollTop,640);assert.equal(host.scrollLeft,7);
 host.querySelectorAll()[0].open=false;s.renderFields();assert.equal(host.querySelectorAll()[0].open,false);
});
test('each document retains its own layout instead of inheriting another form',async()=>{
 const s=await fixture();s.renderFields();const host=s.elements.get('studio-fields');host.scrollTop=410;host.querySelectorAll()[0].open=false;
 s.state.key='room';s.state.value=JSON.parse(read('content/about-secret.json'));s.renderFields();assert.equal(host.scrollTop,0);assert.equal(host.querySelectorAll()[0].open,true);host.scrollTop=210;
 s.state.key='site';s.state.value=s.original;s.renderFields();assert.equal(host.scrollTop,410);assert.equal(host.querySelectorAll()[0].open,false);
});
test('checking a draft validates locally without publishing or clearing dirty state',async()=>{const s=await fixture();s.state.dirty=true;await s.elements.get('studio-check').click();assert.equal(s.elements.get('studio-status').textContent,'Draft is valid. Nothing has been published.');assert.equal(s.state.dirty,true);assert.equal(s.confirmations.length,0);});
test('invalid JSON is reported and remains available for correction',async()=>{const s=await fixture();s.state.json=true;s.elements.get('studio-json').value='{broken';await s.elements.get('studio-check').click();assert.match(s.elements.get('studio-status').textContent,/Review the draft/);assert.equal(s.elements.get('studio-json').value,'{broken');});
test('restore requires confirmation for dirty drafts and deep-clones the loaded version',async()=>{const s=await fixture();s.state.dirty=true;s.state.value.displayName='Draft name';s.context.allowConfirm=false;await s.elements.get('studio-restore').click();assert.equal(s.state.value.displayName,'Draft name');s.context.allowConfirm=true;await s.elements.get('studio-restore').click();assert.deepEqual(s.state.value,s.original);assert.equal(s.state.dirty,false);s.state.value.displayName='Another draft';assert.equal(s.state.original.displayName,s.original.displayName);});
test('busy state disables new tools and prevents restore during publication',async()=>{const s=await fixture();s.busy(true);assert.equal(s.elements.get('studio-check').disabled,true);assert.equal(s.elements.get('studio-restore').disabled,true);s.state.value.displayName='In progress';await s.elements.get('studio-restore').click();assert.equal(s.state.value.displayName,'In progress');});
test('sandboxed preview follows the active light and dark theme',async()=>{const s=await fixture();s.preview();assert.match(s.elements.get('studio-preview').srcdoc,/color-scheme:light/);s.bodyClasses.add('dark');s.events.theme();assert.match(s.elements.get('studio-preview').srcdoc,/color-scheme:dark/);assert.match(s.elements.get('studio-preview').srcdoc,/#17262e/);});
test('save shortcut stores a local draft without uploading',async()=>{
 const s=await fixture();let clicks=0,prevented=0;
 s.elements.get('studio-save').click=()=>{clicks++;};
 s.state.sha='a'.repeat(40);s.state.dirty=true;s.state.value.displayName='Draft name';
 s.events.keydown({ctrlKey:true,key:'s',preventDefault(){prevented++;}});
 assert.equal(clicks,0);assert.equal(prevented,1);
 assert.equal(JSON.parse(s.localDraft('site').raw).displayName,'Draft name');
});
test('public fallback loads the current document but disables saving with an actionable reason',async()=>{const original=JSON.parse(read('content/site.json'));const s=await fixture({value:original,sha:'a'.repeat(40),access:{mode:'public',canPublish:false,warningCode:'github-token-invalid',upstreamStatus:401}});await s.loadDocument('site');assert.equal(s.state.value.displayName,original.displayName);assert.equal(s.state.canPublish,false);assert.equal(s.elements.get('studio-save').disabled,true);assert.match(s.elements.get('studio-status').textContent,/Publishing is disabled/);assert.match(s.elements.get('studio-status').textContent,/GitHub HTTP 401/);assert.doesNotMatch(s.elements.get('studio-status').textContent,/uncertain|remote service did not confirm/i);});
test('authenticated reload restores saving without changing the loaded document',async()=>{const original=JSON.parse(read('content/site.json'));const s=await fixture({value:original,sha:'a'.repeat(40),access:{mode:'authenticated',canPublish:true}});s.state.canPublish=false;await s.loadDocument('site');assert.equal(s.state.canPublish,true);assert.equal(s.elements.get('studio-save').disabled,false);});
test('read errors do not use uncertain-publication guidance',async()=>{const s=await fixture();assert.match(s.friendly({status:502,code:'github-permission',upstreamStatus:403}),/Contents permission/);assert.doesNotMatch(s.friendly({status:502,code:'github-network'}),/uncertain|Check GitHub before retrying/);});
test('failed initialization cannot enable edit, import, export or save before a document exists',async()=>{const s=await fixture();s.state.value=null;s.state.original=null;s.busy(false);for(const id of ['studio-save','studio-check','studio-restore','studio-export','studio-import'])assert.equal(s.elements.get(id).disabled,true);assert.equal(s.elements.get('studio-connection').disabled,false);assert.equal(s.elements.get('studio-reload').disabled,false);});
test('deployed snapshots are editable and exportable but never directly publishable',async()=>{const value=JSON.parse(read('content/site.json'));const s=await fixture({value,sha:'a'.repeat(40),access:{mode:'deployed',canPublish:false,attempts:3,warningCode:'github-network'}});await s.loadDocument('site');assert.match(s.elements.get('studio-status').textContent,/deployed snapshot/);assert.equal(s.elements.get('studio-save').disabled,true);assert.equal(s.elements.get('studio-export').disabled,false);assert.equal(s.elements.get('studio-fields').disabled,false);});
test('strict connection verification retains unsaved JSON text and the original baseline',async()=>{const value=JSON.parse(read('content/site.json'));const s=await fixture({value,sha:'a'.repeat(40),access:{mode:'authenticated',canPublish:true}});s.state.sha='a'.repeat(40);s.state.dirty=true;s.state.json=true;s.elements.get('studio-json').value='{unfinished JSON';s.state.canPublish=false;await s.verifyRepository();assert.equal(s.state.dirty,true);assert.equal(s.state.json,true);assert.equal(s.elements.get('studio-json').value,'{unfinished JSON');assert.equal(s.state.canPublish,true);});
test('verification cannot silently rebase a dirty draft onto a changed remote revision',async()=>{const value=JSON.parse(read('content/site.json'));const s=await fixture({value,sha:'b'.repeat(40),access:{mode:'authenticated',canPublish:true}});s.state.sha='a'.repeat(40);s.state.dirty=true;s.state.value.displayName='Keep my draft';await s.verifyRepository();assert.equal(s.state.value.displayName,'Keep my draft');assert.equal(s.state.sha,'a'.repeat(40));assert.equal(s.state.canPublish,false);assert.match(s.elements.get('studio-status').textContent,/changed elsewhere/);});
test('uncertain client publication blocks repeated writes until explicitly reconciled',async()=>{let writes=0;const value=JSON.parse(read('content/site.json'));const s=await fixture((url,options)=>{if(options.method==='PUT'){writes++;throw Error('fixture reply lost');}return {value,sha:'b'.repeat(40),access:{mode:'authenticated',canPublish:true}};});s.state.sha='a'.repeat(40);s.state.dirty=true;await s.elements.get('studio-save').click();assert.equal(writes,1);assert.equal(s.state.writeUncertain,true);assert.equal(s.elements.get('studio-save').disabled,true);await s.elements.get('studio-save').click();assert.equal(writes,1);await s.verifyRepository();assert.equal(s.state.writeUncertain,false);assert.equal(s.state.sha,'b'.repeat(40));assert.equal(s.state.dirty,false);assert.equal(writes,1);assert.match(s.elements.get('studio-status').textContent,/No additional write/);});
test('an unresolved write cannot be retried merely because an old revision can be read',async()=>{const value=JSON.parse(read('content/site.json'));const s=await fixture({value,sha:'a'.repeat(40),access:{mode:'authenticated',canPublish:true}});s.state.sha='a'.repeat(40);s.state.writeUncertain=true;s.state.saveIntent={key:'site',value:{...value,displayName:'Unknown outcome'}};s.state.dirty=true;await s.verifyRepository();assert.equal(s.state.writeUncertain,true);assert.equal(s.state.canPublish,false);assert.equal(s.state.dirty,true);});

test('incomplete food drafts retain the collection preview and escape the article text',async()=>{
 const s=await fixture();
 const original=JSON.parse(read('content/food-spots.json'));
 const value=structuredClone(original);
 value.spots.push({name:'',city:'',lng:null,lat:null,note:'<img src=x onerror=alert(1)>'});
 Object.assign(s.state,{key:'food',value,original});
 s.preview();
 const frame=s.elements.get('studio-preview');
 assert.match(frame.srcdoc,/Review the draft fields before publishing/);
 assert.match(frame.srcdoc,/My original food collection/);
 assert.match(frame.srcdoc,/&lt;img src=x onerror=alert\(1\)&gt;/);
 assert.doesNotMatch(frame.srcdoc,/<img src=x/);
 await s.elements.get('studio-check').click();
 assert.match(s.elements.get('studio-status').textContent,/Invalid venue coordinates/);
 Object.assign(value.spots.at(-1),{name:'New cafe',city:'Shanghai',lng:121,lat:31});
 s.preview();
 assert.match(frame.srcdoc,/<h2>New cafe<\/h2>/);
 assert.doesNotMatch(frame.srcdoc,/Review the draft fields before publishing/);
});

test('closed field groups mount their inputs once when expanded',async()=>{
 const s=await fixture();
 s.renderFields();
 const group=s.elements.get('studio-fields').querySelectorAll().find(item=>item._fieldPath==='["home","en"]');
 assert.equal(group.open,false);
 assert.equal(group.children.length,1);
 group.open=true;
 group.events.toggle();
 assert.ok(group.children.length>1);
 const mounted=group.children.length;
 group.open=false;
 group.events.toggle();
 group.open=true;
 group.events.toggle();
 assert.equal(group.children.length,mounted);
 s.renderFields();
 const restored=s.elements.get('studio-fields').querySelectorAll().find(item=>item._fieldPath===group._fieldPath);
 assert.equal(restored.open,true);
 assert.equal(restored.children.length,mounted);
});

test('archive separates category navigation from sorted article titles',()=>{
 const feed=JSON.parse(read('dist/food-map/index.json'));
 for(const locale of locales){
  const archive=read(`dist/${locale}/notes/index.html`);
  assert.ok(archive.includes(`/${locale}/notes/category/food/`));
  assert.doesNotMatch(archive,/class="category-articles"/);
  const page=read(`dist/${locale}/notes/category/food/index.html`);
  const cards=[...page.matchAll(/<li><a href="[^"]*notes\/food\/[^"]+">[\s\S]*?<\/li>/g)];
  assert.equal(cards.length,feed.spots.length);
  const dates=cards.map(([card])=>card.match(/datetime="([^"]+)"/)?.[1]??'');
  assert.deepEqual(dates,dates.toSorted((a,b)=>Number(Boolean(a))-Number(Boolean(b))||b.localeCompare(a)));
 }
});

test('food article dates preserve legacy dates until explicitly cleared',()=>{
 assert.deepEqual(foodArticle({note:'A meal\n----2026/8/2'}),{note:'A meal',date:'2026-08-02'});
 assert.deepEqual(foodArticle({note:'A meal\n----2026/8/2',date:''}),{note:'A meal',date:''});
 const original=JSON.parse(read('content/food-spots.json'));
 const invalid=structuredClone(original);
 if(invalid.spots.length){
  invalid.spots[0].date='2026-02-30';
  assert.throws(()=>validateDocument('food',invalid,original),/valid article date/);
 }
});

test('a shared membership appears once per category and links back to all its topics',()=>{
 for(const locale of locales){
  const prefix=`dist/${locale}`;
  const mapPath=`/${locale}/notes/a-map-with-boundaries/`;
  const projectPath=`/${locale}/projects/#food-atlas`;
  for(const key of ['software','maps']){
   const index=read(`${prefix}/notes/category/${key}/index.html`);
   assert.ok(index.includes(`<li><a href="${mapPath}">`));
   assert.ok(index.includes(`<li><a href="${projectPath}">`));
  }
  const article=read(`${prefix}/notes/a-map-with-boundaries/index.html`);
  for(const key of ['software','maps'])assert.ok(article.includes(`/${locale}/notes/category/${key}/`));
  assert.ok(article.includes('class="notebook-related"'));
  assert.ok(read(`${prefix}/projects/index.html`).includes('id="food-atlas"'));
 }
});

test('the shared category editor sets several topics without rewriting article content',async()=>{
 const s=await fixture();
 const value=JSON.parse(read('content/taxonomy.json'));
 Object.assign(s.state,{key:'taxonomy',value,original:structuredClone(value)});
 s.renderFields();
 const find=(node,predicate)=>predicate(node)?node:(node.children||[]).map(child=>find(child,predicate)).find(Boolean);
 const group=find(s.elements.get('studio-fields'),node=>node.tagName==='FIELDSET'&&node.children[0]?.textContent==='Bot technical notes');
 const option=group.children.find(node=>node.children[1]?.textContent==='Hardware').children[0];
 option.checked=true;
 option.events.change();
 assert.deepEqual(Array.from(s.state.value.members['notes/a-quieter-bot']),['software','automation','hardware']);
 option.checked=false;
 option.events.change();
 assert.deepEqual(Array.from(s.state.value.members['notes/a-quieter-bot']),['software','automation']);
 assert.throws(()=>validateDocument('taxonomy',{schemaVersion:1,members:{'notes/example':['maps','maps']}}),/distinct categories/);
});

test('localized notebook listings and project headings agree with detail dates',()=>{
 for(const locale of locales){
  const projects=read('dist/'+locale+'/projects/index.html');
  const seen=new Set();
  for(const key of Object.keys(notebookTopics)){
   const category=read('dist/'+locale+'/notes/category/'+key+'/index.html');
   const dates=[];
   for(const [,href,row] of category.matchAll(/<li><a href="([^"]+)">([\s\S]*?)<\/a>/g)){
    const date=row.match(/<time datetime="([^"]+)"/)?.[1];
    assert.ok(date,href);
    const pair=html=>[...html.matchAll(/<time datetime="([^"]+)"/g)].map(m=>m[1]).slice(0,2);
    assert.equal(pair(row).length,2);
    assert.ok(pair(row)[0]>=pair(row)[1]);
    assert.equal(new Date(date).toISOString().slice(0,10),date);
    dates.push(date);
    const id=href.split('#')[1];
    if(id)seen.add(id);
    const detail=id?projects.split('id="'+id+'"')[1].split('</section>')[0]:read('dist'+href+'index.html');
    assert.deepEqual(pair(detail),pair(row),href);
   }
   assert.deepEqual(dates,dates.toSorted().reverse());
  }
  assert.equal(seen.size,(projects.match(/class="project-row"/g)??[]).length);
 }
});

test('publication dates survive rebuilds and only changed entries advance across languages',async()=>{
 const {notebookDates}=await import('../scripts/notebook.mjs');
 const source={en:[{path:'notes/sample',body:'a'},{path:'projects',body:'<section id="demo"><h2>Demo</h2></section>'}]};
 source.ja=structuredClone(source.en);
 const build=(old,day)=>notebookDates(source,new Map(),old,'2026-12-'+day);
 const original=build({},11);
 assert.deepEqual(build(original,12),original);
 source.ja[0].body='b';
 source.en.push({path:'notes/new',body:'new'});
 const next=build(original,13);
 assert.equal(next['notes/sample'].updated,'2026-12-13');
 assert.equal(next['notes/sample'].first,'2026-12-11');
 assert.equal(next['notes/new'].first,'2026-12-13');
 assert.deepEqual(next['projects#demo'],original['projects#demo']);
 source.en[1].body=source.en[1].body.replace('Demo','Edited');
 const project=build(next,14)['projects#demo'];
 assert.equal(project.first,'2026-12-11');
 assert.equal(project.updated,'2026-12-14');
});
