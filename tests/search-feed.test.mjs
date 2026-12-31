import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rank} from '../dist/assets/search.js';
import {reading} from '../scripts/reading.mjs';
const read=p=>readFileSync('dist/'+p,'utf8');
const langs=['en','ru','zh','ja'];
const forbidden=/\/(?:studio|about-secret|legacy|__studio)\//i;
const paths=[];
for(const l of langs){
 const data=read('data/search.'+l+'.json');
 const {rows}=JSON.parse(data);
 paths.push(rows.map(r=>r.path.slice(3)));
 test(l+' localized results, fragments and public pages',()=>{
  assert.doesNotMatch(data,forbidden);
  assert.equal(new Set(rows.map(r=>r.path)).size,rows.length);
  for(const type of ['/notes/food/','/projects/#','/resources/#'])assert.ok(rows.some(r=>r.path.includes(type)));
  for(const r of rows){
   assert.ok(r.title&&r.tags.length&&r.summary&&r.path.startsWith('/'+l+'/'),r.path);
   const [page,id]=r.path.split('#');
   const h=read(page.slice(1)+'index.html');
   assert.doesNotMatch(h,/<meta[^>]*noindex/);
   if(id)assert.ok(h.includes('id="'+id+'"'),id);
   assert.ok(h.includes('application/atom+xml'));
   assert.equal(h.includes('copy-code.js'),h.includes('<pre><code'));
  }
  assert.ok(rank(rows,'gmnbt').length);
 });
 test(l+' Atom and sections',()=>{
  const feed=read(l+'/feed.xml');
  assert.doesNotMatch(feed,forbidden);
  assert.match(feed,/<feed xmlns="http:\/\/www.w3.org\/2005\/Atom"/);
  assert.equal(feed.split('<entry>').length-1,rows.filter(r=>r.path.includes('/notes/')).length);
  for(const [,date] of feed.matchAll(/<updated>(.*?)<\/updated>/g))assert.ok(Date.parse(date));
  const h=read(l+'/notes/pi-gmn-panel/index.html');
  const toc=h.match(/<details class="article-toc">(.*?)<\/details>/s)[1];
  assert.match(toc,/<summary>.*\d+/);
  const ids=Array.from(toc.matchAll(/href="#([^"]+)"/g),m=>m[1]);
  assert.ok(ids.length>=2);
  for(const id of ids)assert.ok(h.includes('<h2 id="'+id+'"'));
  assert.deepEqual(ids,Array.from(read('en/notes/pi-gmn-panel/index.html').matchAll(/href="#(part-\d+)"/g),m=>m[1]));
 });
}
test('lazy search and matching locales',()=>{
 for(const list of paths)assert.deepEqual(list,paths[0]);
 const h=read('index.html');
 assert.doesNotMatch(h,/search\.(?:js|en\.json)|i18n\.js/);
 assert.equal(h.split('class="find-open"').length,3);
 const js=read('assets/site.bundle.js');
 assert.match(js,/import\('\/assets\/search\.js'\)/);
 assert.doesNotMatch(js,/\/data\/search\./);
 assert.ok(Buffer.byteLength(js)<28000);
 assert.match(read('feed.xml'),/https:\/\/frostmoonrui.com\/feed.xml/);
});
test('escape XML and attach clipboard only to code',()=>{
 const files={};
 const r=reading('en',x=>x,{'notes/a':{updated:'2026-12-31'}},{},{},(p,s)=>files[p]=s);
 const html='<main><h1>A &amp; B</h1><p class="lead">C &amp; D</p><pre><code>sample</code></pre></main>';
 assert.equal(r.decorate('<meta name="robots" content="noindex">'+html,'notes/a/').includes('copy-code'),false);
 assert.match(r.decorate(html,'notes/a/'),/copy-code.js/);
 r.emit();
 assert.match(files['feed.xml'],/<title>A &amp; B<\/title>/);
 assert.match(files['feed.xml'],/<summary>C &amp; D<\/summary>/);
});
