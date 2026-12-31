const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const plain=s=>s.replace(/<[^>]*>/g,' ').replaceAll('&amp;','&').replace(/\s+/g,' ').trim();
const origin='https://frostmoonrui.com';
export function reading(lang,t,records,members,resources,write){
 const rows=[],posts=[];
 const add=(id,title,summary,path,date)=>{
  const tags=(members[id]||(id.startsWith('notes/food/')?['food']:['uncategorized'])).map(k=>t(k[0].toUpperCase()+k.slice(1)));
  rows.push({title,summary:Array.from(plain(summary)).slice(0,185).join(''),path,tags});
  if(date)posts.push({...rows.at(-1),date:date.updated+'T00:00:00+08:00'});
 };
 function decorate(html,route,alias){
  if(/<meta\b[^>]*\bnoindex\b/i.test(html)||/^(studio|legacy|about-secret|__studio)\//.test(route))return html;
  const prefix='/'+lang+'/';
  const feed=(alias?'/':prefix)+'feed.xml';
  const sub='<a href="'+feed+'">'+xml(t('Subscribe via Atom'))+'</a>';
  const btn='<button type="button" class="find-open" data-retry="'+xml(t('Search unavailable. Try again.'))+'" aria-haspopup="dialog">'+xml(t('Search site'))+'</button>';
  html=html.replace('</head>','<link rel="alternate" type="application/atom+xml" href="'+feed+'"></head>')
   .replace('<button class="theme-button mobile-theme"',btn+'<button class="theme-button mobile-theme"')
   .replace('<button class="theme-button"',btn+'<button class="theme-button"')
   .replace('</footer>',sub+'</footer>');
  if(route==='notes/')html=html.replace('</h1>','</h1>'+sub);
  if(route==='resources/'){
   let i=0;
   html=html.replace(/<article class="resource-card" data-resource>/g,m=>{
    const r=resources.links[i++];
    if(!alias&&!/\/(?:studio|legacy|about-secret|__studio)(?:\/|$)/i.test(r.url))rows.push({title:r.name,summary:r.description[lang],tags:[t(r.category)],path:prefix+'resources/#resource-'+r.id});
    return m.slice(0,-1)+' id="resource-'+r.id+'">';
   });
  }
  if(!alias&&route==='projects/')for(const [,id,title,p] of html.matchAll(/<section class="project-row" id="([^"]+)">.*?<h2>(.*?)<\/h2>.*?<p>(.*?)<\/p>/gs))
   add('projects#'+id,plain(title),p,prefix+'projects/#'+id);
  const key=route.slice(0,-1);
  if(!route.startsWith('notes/')||!records[key])return html;
  return html.replace(/(<main\b[^>]*>[\s\S]*?<h1[^>]*>)(.*?)<\/h1>([\s\S]*?)(<\/main>)/,(_,start,title,body,end)=>{
   let [article,...rest]=body.split('<section class="notebook-related">');
   if(!alias)add(key,plain(title),article.match(/<div [^>]*white-space:pre-wrap[^>]*>(.*?)<\/div>/s)?.[1]||article.match(/<p class="lead"[^>]*>(.*?)<\/p>/s)?.[1]||plain(article),prefix+route,records[key]);
   const headings=[...article.matchAll(/<h2\b([^>]*)>(.*?)<\/h2>/gs)];
   let toc='';
   if(headings.length>=2){
    const links=[];
    article=article.replace(/<h2\b([^>]*)>(.*?)<\/h2>/gs,(_,attrs,label)=>{
     const old=attrs.match(/\bid="([^"]+)"/)?.[1],id=old||'part-'+(links.length+1);
     links.push('<li><a href="#'+id+'">'+plain(label).replaceAll('&','&amp;')+'</a></li>');
     return '<h2'+attrs+(old?'':' id="'+id+'"')+'>'+label+'</h2>';
    });
    const words=plain(article);
    const mins=Math.ceil(['zh','ja'].includes(lang)?words.replace(/\s/g,'').length/400:words.split(/\s+/).length/210);
    toc='<details class="article-toc"><summary>'+xml(t('Contents'))+' · '+xml(t('{count} min read').replace('{count}',mins))+'</summary><ol>'+links.join('')+'</ol></details>';
   }
   if(/<pre><code\b/.test(article)){
    article=article.replace(/<pre><code\b/g,'<button class="copy-snippet" type="button" aria-live="polite" data-ok="'+xml(t('Copied'))+'" data-error="'+xml(t('Copy failed'))+'">'+xml(t('Copy code'))+'</button><pre><code');
    article+='<script type="module" src="/assets/copy-code.js"></script>';
   }
   return start+title+'</h1>'+toc+[article,...rest].join('<section class="notebook-related">')+end;
  });
 }
 function emit(){
  write('data/search.'+lang+'.json',JSON.stringify({rows,labels:['Search site','No matches','Close search'].map(t)})+'\n');
  posts.sort((a,b)=>b.date.localeCompare(a.date));
  for(const prefix of lang==='en'?['/','/en/']:['/'+lang+'/']){
   const url=origin+prefix+'feed.xml';
   const items=posts.map(p=>'<entry><title>'+xml(p.title)+'</title><id>'+origin+p.path+'</id><link href="'+origin+p.path+'"/><updated>'+p.date+'</updated><summary>'+xml(p.summary)+'</summary></entry>').join('\n');
   write(prefix.slice(1)+'feed.xml','<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="'+lang+'"><title>Frostmoon / '+xml(t('Blog articles'))+'</title><id>'+url+'</id><link rel="self" href="'+url+'"/><link href="'+origin+prefix+'notes/"/><updated>'+posts[0].date+'</updated><author><name>frostmoon-rui</name></author>\n'+items+'\n</feed>\n');
  }
 }
 return {decorate,emit};
}
