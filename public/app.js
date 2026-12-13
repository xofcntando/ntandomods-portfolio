(function(){
  var $=function(s){return document.querySelector(s)}, $$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
  var y=$('#y'); if(y) y.textContent=new Date().getFullYear();

  // theme toggle
  var root=document.documentElement, tb=$('#theme');
  function icon(){ if(tb) tb.textContent = root.dataset.theme==='light' ? '\u{1F319}' : '\u2600\uFE0F'; }
  icon();
  if(tb) tb.addEventListener('click',function(){
    root.dataset.theme = root.dataset.theme==='light' ? 'dark' : 'light';
    try{localStorage.setItem('nm_theme',root.dataset.theme)}catch(e){}
    icon();
  });

  // project filter + search
  var f='all', q='';
  function apply(){
    var shown=0;
    $$('#grid .card').forEach(function(c){
      var ok=(f==='all'||c.dataset.cat===f)&&(!q||c.textContent.toLowerCase().indexOf(q)>-1);
      c.style.display=ok?'':'none'; if(ok) shown++;
    });
    var e=$('#empty'); if(e) e.hidden=shown>0;
  }
  $$('#chips .chip').forEach(function(b){b.addEventListener('click',function(){
    $$('#chips .chip').forEach(function(x){x.classList.remove('on')}); b.classList.add('on'); f=b.dataset.f; apply();
  })});
  var s=$('#search'); if(s) s.addEventListener('input',function(){q=s.value.trim().toLowerCase();apply()});

  // live status
  function loadStatus(){
    fetch('/api/status',{cache:'no-store'}).then(function(r){return r.json()}).then(function(d){
      var up=0,known=0;
      d.services.forEach(function(sv){
        var b=document.querySelector('.badge[data-id="'+sv.id+'"]'); if(!b) return;
        if(sv.up===null){return}
        known++; if(sv.up) up++;
        b.className='badge '+(sv.up?'up':'down');
        b.querySelector('em').textContent = sv.up ? 'online'+(sv.ms?' \u00B7 '+sv.ms+'ms':'') : 'offline';
      });
      var lt=$('#live-text'), l=$('#live');
      if(lt && known){ lt.textContent = up+' of '+known+' services online right now'; l.classList.toggle('bad', up<known); l.classList.add('ready'); }
      else if(lt) lt.textContent='Checking our services...';
      if(known<d.services.length) setTimeout(loadStatus,4000);
    }).catch(function(){});
  }
  if($('#live')||document.querySelector('.badge')||$('#rows')===null&&false){loadStatus(); setInterval(loadStatus,60000);}

  // reveal on scroll
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.12});
    $$('.card,.steps li,.why li,details').forEach(function(el){el.classList.add('rv');io.observe(el)});
  }

  // contact form -> server (falls back to email app)
  var form=$('#form');
  if(form){
    var pt=new URLSearchParams(location.search).get('type'); if(pt&&form.elements.type) form.elements.type.value=pt;
    form.addEventListener('submit',function(e){
      e.preventDefault(); var d=new FormData(form), fm=$('#fm')||form.querySelector('.hint'), btn=form.querySelector('button[type=submit]');
      var payload={name:d.get('name'),contact:d.get('contact'),type:d.get('type'),msg:d.get('msg'),website:d.get('website')||'',source:location.pathname};
      function mail(){var body='Name: '+payload.name+'\nContact: '+payload.contact+'\nProject type: '+payload.type+'\n\n'+payload.msg;
        location.href='mailto:Ntandomods@gozora.site?subject='+encodeURIComponent('Project enquiry: '+payload.type)+'&body='+encodeURIComponent(body)}
      btn.disabled=true; if(fm){fm.textContent='Sending...';fm.className='msg'}
      fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}).then(function(r){return r.json().then(function(j){return[r.status,j]})}).then(function(x){
        btn.disabled=false;
        if(x[0]===200){form.reset();if(fm){fm.className='msg ok';fm.textContent='Thank you! We received your enquiry and will reply soon.'}}
        else if(x[0]===503){if(fm)fm.textContent='Opening your email app instead...';mail()}
        else if(fm){fm.className='msg bad';fm.textContent=x[1].error||'Something went wrong.'}
      }).catch(function(){btn.disabled=false;mail()});
    });
  }

  // mobile menu
  var mb=$('#menu'), nv=$('#nav');
  if(mb&&nv){ mb.addEventListener('click',function(){var o=nv.classList.toggle('open');mb.setAttribute('aria-expanded',o)});
    nv.addEventListener('click',function(e){if(e.target.closest('a'))nv.classList.remove('open')}); }

  // newsletter
  var nl=$('#nl');
  if(nl) nl.addEventListener('submit',function(e){
    e.preventDefault(); var m=$('#nlm'); m.className='msg'; m.textContent='...';
    fetch('/api/subscribe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:nl.elements.email.value,website:nl.elements.website.value})}).then(function(r){return r.json()}).then(function(j){
      if(j.ok){nl.reset();m.className='msg ok';m.textContent='Subscribed. Thank you!'}else{m.className='msg bad';m.textContent=j.error||'Could not subscribe.'}
    }).catch(function(){m.className='msg bad';m.textContent='Network error.'});
  });

  // optional WhatsApp button (set WHATSAPP_NUMBER on the server)
  fetch('/api/site/config').then(function(r){return r.json()}).then(function(c){
    if(!c.whatsapp) return;
    var link='https://wa.me/'+c.whatsapp+'?text='+encodeURIComponent('Hi');
    var a=document.createElement('a');a.href=link;a.target='_blank';a.rel='noopener';a.className='wa-float';a.setAttribute('aria-label','Chat with our WhatsApp bot');a.title='Chat with our WhatsApp bot';a.innerHTML='&#128172;';document.body.appendChild(a);
  }).catch(function(){});

  // copy email
  var cp=$('#copy'); if(cp) cp.addEventListener('click',function(e){
    e.preventDefault();
    var done=function(){cp.textContent='Copied!';setTimeout(function(){cp.textContent='Ntandomods@gozora.site (copy)'},1500)};
    if(navigator.clipboard) navigator.clipboard.writeText('Ntandomods@gozora.site').then(done); else done();
  });

  // back to top
  var tp=$('#top-btn');
  if(tp){ window.addEventListener('scroll',function(){tp.hidden=window.scrollY<600},{passive:true});
    tp.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'})}); }

  // PWA install + service worker
  var dp; window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();dp=e;var i=$('#install');if(i)i.hidden=false});
  var ib=$('#install'); if(ib) ib.addEventListener('click',function(){if(dp){dp.prompt();dp=null;ib.hidden=true}});
  if('serviceWorker' in navigator) window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})});
})();
