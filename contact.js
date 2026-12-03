(() => {
  const lang=document.documentElement.lang;
  window.track?.('contact_view/'+lang);
  document.getElementById('copy-email').onclick=async()=>{
    const address='horami.cinema25@gmail.com';
    const status=document.getElementById('copy-status');
    try{
      await navigator.clipboard.writeText(address);
      status.textContent=lang==='ja'?'コピーしました。':'Copied.';
      window.track?.('contact_copy/email/'+lang);
    }catch{
      const range=document.createRange();
      range.selectNodeContents(document.querySelector('.method .address'));
      const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
      status.textContent=lang==='ja'?'選択したアドレスをコピーしてください。':'Copy the selected address.';
    }
  };
})();
