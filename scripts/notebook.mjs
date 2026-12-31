import {createHash} from 'node:crypto';
import {notebookTopics,articleDate} from '../shared/site-schema.js';
import {escape} from './i18n.mjs';

const icons={food:'◎',software:'⌘',hardware:'◇',maps:'⊕',automation:'↻',uncategorized:'·'};
export const topicPaths=Object.keys(notebookTopics).map(key=>'notes/category/'+key);
const topicHref=key=>'/notes/category/'+key+'/';
const projectSection=/<section\b[^>]*\bid\s*=\s*(['"])([a-z0-9-]+)\1[^>]*>([\s\S]*?)<\/section>/gi;

// Store only public route identifiers, dates and content fingerprints in dist.
export function notebookDates(source,foodNotes,previous,today){
 const parts=new Map();
 function add(id,value,initial){
  if(!parts.has(id))parts.set(id,{values:[],initial});
  parts.get(id).values.push(value);
 }
 for(const lang of Object.keys(source).sort()){
  for(const page of source[lang]){
   if(page.path.startsWith('notes/')){
    add(page.path,[lang,page.title,page.description,page.label,page.body],articleDate(page));
   }
   if(page.path==='projects')for(const [,q,id,body] of page.body.matchAll(projectSection)){
    add('projects#'+id,[lang,body.replace(/<span class="number">.*?<\/span>/,'')]);
   }
  }
 }
 for(const [id,n] of foodNotes){
  add(id,[n.venue,n.translated,n.localLanguage,n.localNote,n.date],n.date);
 }
 const records={};
 for(const [id,{values,initial}] of [...parts].sort(([a],[b])=>a<b?-1:a>b?1:0)){
  const hash=createHash('sha256').update(JSON.stringify(values)).digest('hex');
  const old=previous[id];
  const first=old?.first||initial||today;
  const last=old?.hash && old.hash!==hash?today:old?.updated||today;
  const updated=[first,last,old?.updated||first].sort().at(-1);
  for(const date of [first,updated]){
   if(new Date(date).toISOString().slice(0,10)!==date)throw new Error('Invalid notebook date for '+id);
  }
  records[id]={first,updated,hash};
 }
 return records;
}

export function buildNotebook(pages,foodNotes,assignments,text,time,locale,records){
 const topicsFor=key=>assignments[key]?.length?assignments[key]:['uncategorized'];
 const articles=pages.filter(page=>page.path.startsWith('notes/')).map(page=>({
  id:page.path,href:'/'+page.path+'/',title:page.title,date:records[page.path].updated,topics:topicsFor(page.path),kind:'Article'
 }));
 const projectsPage=pages.find(page=>page.path==='projects');
 const projects=[...projectsPage.body.matchAll(projectSection)].flatMap(([,q,id,body])=>{
  const heading=body.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i);
  if(!heading)return [];
  const key='projects#'+id;
  return [{id:key,href:'/projects/#'+id,title:heading[1].replace(/<[^>]*>/g,'').trim(),date:records[key].updated,topics:topicsFor(key),kind:'Project'}];
 });
 const venues=[...foodNotes].map(([path,{venue,date,categories}])=>({
  id:path,href:'/'+path+'/',title:venue.name,date:records[path].updated,topics:[...new Set(['food',...categories])],kind:'Article'
 }));
 const all=[...articles,...projects,...venues];
 const entries=new Map(all.map(entry=>[entry.id,entry]));
 const byTopic=new Map(Object.keys(notebookTopics).map(key=>[key,all.filter(entry=>entry.topics.includes(key))
  .sort((a,b)=>Number(Boolean(b.date))-Number(Boolean(a.date))||b.date.localeCompare(a.date)||a.title.localeCompare(b.title,locale))]));
 const categoryNav=(keys,current)=>keys.length?`<nav class="notebook-topics" aria-label="${escape(text('Categories'))}">${keys.map(key=>`<a href="${topicHref(key)}"${key===current?' aria-current="page"':''}>${escape(text(notebookTopics[key]))}</a>`).join('')}</nav>`:'';
 const visibleTopics=[...byTopic.keys()].filter(key=>key!=='uncategorized'||byTopic.get(key).length);
 const indexLinks=visibleTopics.map(key=>[key,byTopic.get(key)]).map(([key,list])=>`<a class="category-link" href="${topicHref(key)}"><span aria-hidden="true">${icons[key]}</span><strong>${escape(text(notebookTopics[key]))}</strong><span class="category-count">${list.length}</span></a>`).join('');
 const directoryTitle=text('Categories');
 const sections=[{path:'notes',title:directoryTitle,body:`<nav class="category-grid" aria-label="${escape(directoryTitle)}">${indexLinks}</nav>`}];
 for(const [key,list] of byTopic){
  const rows=list.map(entry=>`<li><a href="${entry.href}"><span>${escape(entry.title)} <small class="notebook-kind">${escape(text(entry.kind))}</small></span>${time(entry.id)}<span aria-hidden="true">↗</span></a>${categoryNav(entry.topics.filter(topic=>topic!==key))}</li>`).join('');
  const body=`<div class="notebook-category-navigation"><a class="text-link" href="/notes/">${escape(directoryTitle)} ↗</a>${categoryNav(visibleTopics.includes(key)?visibleTopics:[...visibleTopics,key],key)}</div>`+
   (rows?`<ul class="category-articles">${rows}</ul>`:`<p>${escape(text('No entries in this category yet.'))}</p>`);
  sections.push({path:'notes/category/'+key,title:text(notebookTopics[key]),body});
 }
 function relatedMarkup(entry){
  if(!entry)return '';
  const related=new Map();
  for(const topic of entry.topics){
   const list=byTopic.get(topic);
   const index=list.findIndex(other=>other.id===entry.id);
   for(const neighbor of [list[index+1],list[index-1]]){
    if(neighbor)related.set(neighbor.id,neighbor);
   }
  }
  if(!related.size)return '';
  const links=[...related.values()].slice(0,3).map(item=>`<li><a class="text-link" href="${item.href}">${escape(item.title)} ↗</a></li>`).join('');
  return `<section class="notebook-related"><h2>${escape(text('Related articles and projects'))}</h2><ul>${links}</ul></section>`;
 }
 return {
  sections,
  topics:id=>categoryNav(entries.get(id)?.topics??[]),
  related:id=>relatedMarkup(entries.get(id)),
  decorateProjects:body=>{
   const ordered=[...body.matchAll(projectSection)].sort((a,b)=>
    records['projects#'+b[2]].updated.localeCompare(records['projects#'+a[2]].updated));
   let index=0;
   return body.replace(projectSection,()=>{
   const [section,q,id,content]=ordered[index++];

   const entry=entries.get('projects#'+id);
   return entry?section.replace(content,()=>content.replace(/<span class="number">[0-9]+<\/span>/,
    ()=>`<span class="number">${String(index).padStart(2,'0')}</span>`).replace('</h2>',()=>'</h2>'+time(entry.id)).replace(/<\/div>\s*$/i,close=>categoryNav(entry.topics)+close)):section;
   });
  }
 };
}
