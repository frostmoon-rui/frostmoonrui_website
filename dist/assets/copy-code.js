for(const button of document.querySelectorAll('.copy-snippet')){
 const label=button.textContent;
 let timer=0;
 button.onclick=async()=>{
  clearTimeout(timer);
  try{
   await navigator.clipboard.writeText(button.nextElementSibling.textContent);
   button.textContent=button.dataset.ok;
  }catch{button.textContent=button.dataset.error;}
  timer=setTimeout(()=>{button.textContent=label;timer=0;},2000);
 };
}
