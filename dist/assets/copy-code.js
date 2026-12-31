for(const button of document.querySelectorAll('.copy-snippet')){
 const label=button.textContent;
 button.onclick=async()=>{
  try{
   await navigator.clipboard.writeText(button.nextElementSibling.textContent);
   button.textContent=button.dataset.ok;
  }catch{button.textContent=button.dataset.error}
  setTimeout(()=>button.textContent=label,2000);
 };
}
