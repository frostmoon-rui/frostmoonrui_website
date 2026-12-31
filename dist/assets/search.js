const norm=s=>s.normalize('NFKC').toLowerCase();
export function rank(rows,value){
 const q=norm(value).trim();
 return rows.map(r=>{
  const name=norm(r.title),full=norm([name,...r.tags,r.summary].join(' '));
  let i=0;
  const fuzzy=[...q].every(c=>{const j=name.indexOf(c,i);i=j+1;return j>=0});
  return [r,name.startsWith(q)?4:name.includes(q)?3:q.split(/\s+/).every(w=>full.includes(w))?2:fuzzy?1:0];
 }).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
}
let dialog;
export async function openSearch(lang){
 if(dialog?.open)return;
 if(!dialog){
  if(!document.querySelector('link[href="/assets/search.css"]')){
   const css=document.createElement('link');
   css.rel='stylesheet';
   css.href='/assets/search.css';
   document.head.append(css);
  }
  const res=await fetch('/data/search.'+lang+'.json');
  if(!res.ok)throw Error('Search index unavailable');
  const {rows,labels:[label,empty,close]}=await res.json();
  if(dialog)return;
  dialog=document.createElement('dialog');
  dialog.className='site-find';
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-label',label);
  const input=document.createElement('input'),exit=document.createElement('button'),list=document.createElement('div');
  input.placeholder=label;
  input.setAttribute('aria-label',label);
  input.setAttribute('role','combobox');
  input.setAttribute('aria-expanded','true');
  input.setAttribute('aria-controls','find-list');
  list.id='find-list';
  list.setAttribute('role','listbox');
  exit.textContent=close;
  exit.onclick=()=>dialog.close();
  let index;
  function select(n){
   const a=list.children;
   if(!a.length)return;
   index=(n+a.length)%a.length;
   Array.from(a).forEach((row,i)=>row.setAttribute('aria-selected',i===index));
   input.setAttribute('aria-activedescendant',a[index].id);
   a[index].scrollIntoView({block:'nearest'});
  }
  input.oninput=()=>{
   list.replaceChildren();
   input.removeAttribute('aria-activedescendant');
   for(const r of rank(rows,input.value)){
    const a=document.createElement('a'),small=document.createElement('small');
    a.id='hit-'+list.children.length;
    a.href=r.path;
    a.setAttribute('role','option');
    a.tabIndex=-1;
    a.textContent=r.title;
    small.textContent=r.summary;
    a.append(small);
    a.onclick=()=>dialog.close();
    list.append(a);
   }
   if(!list.children.length)list.textContent=empty;
   select(0);
  };
  input.onkeydown=e=>{
   if(e.isComposing)return;
   if(['ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault();
    select(index+(e.key==='ArrowDown'?1:-1));
   }
   if(e.key==='Enter')list.children[index]?.click();
  };
  dialog.append(input,exit,list);
  document.body.append(dialog);
 }
 const prev=document.activeElement;
 dialog.onclose=()=>prev?.focus();
 dialog.showModal();
 const field=dialog.querySelector('input');
 field.focus();
 field.select();
 field.oninput();
}
