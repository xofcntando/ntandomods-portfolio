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
  loadStatus(); setInterval(loadStatus,60000);

  // reveal on scroll
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.12});
    $$('.card,.steps li,.why li,details').forEach(function(el){el.classList.add('rv');io.observe(el)});
  }

  // contact form -> mailto
  var form=$('#form');
  if(form) form.addEventListener('submit',function(e){
    e.preventDefault(); var d=new FormData(form);
    var body='Name: '+d.get('name')+'\nContact: '+d.get('contact')+'\nProject type: '+d.get('type')+'\n\n'+d.get('msg');
    location.href='mailto:Ntandomods@gozora.site?subject='+encodeURIComponent('Project enquiry: '+d.get('type'))+'&body='+encodeURIComponent(body);
  });


  // domain checker
  var df=$('#dform');
  if(df) df.addEventListener('submit',function(e){
    e.preventDefault(); var out=$('#dresult'), v=$('#dname').value.trim();
    out.className='dresult'; out.textContent='Checking...';
    fetch('/api/domain?name='+encodeURIComponent(v)).then(function(r){return r.json()}).then(function(d){
      if(d.error){out.className='dresult bad';out.textContent=d.error;return}
      if(d.status==='available'){out.className='dresult ok';out.innerHTML='<b>'+d.domain+'</b> looks available. Register it for $30/year. <a href="#contact" class="pick" data-d="'+d.domain+'">Request it</a>'}
      else if(d.status==='taken'){out.className='dresult bad';out.innerHTML='<b>'+d.domain+'</b> is already taken. Try another name.'}
      else {out.className='dresult';out.textContent=d.message||'We could not confirm this one automatically. Send an enquiry and we will check it.'}
    }).catch(function(){out.className='dresult bad';out.textContent='Check failed. Try again.'});
  });
  document.addEventListener('click',function(e){
    var a=e.target.closest('a.pick,a[data-type]'); if(!a) return;
    var f=$('#form'); if(!f) return;
    if(a.dataset.type) f.elements.type.value=a.dataset.type; else f.elements.type.value='Domain registration';
    if(a.dataset.d) f.elements.msg.value='I would like to register '+a.dataset.d+'.';
  });

  // certificate verify
  var vf=$('#vform');
  if(vf) vf.addEventListener('submit',function(e){
    e.preventDefault(); var out=$('#vresult'), id=$('#vid').value.trim();
    out.className='dresult'; out.textContent='Checking...';
    fetch('/api/verify/'+encodeURIComponent(id)).then(function(r){return r.json()}).then(function(d){
      if(d.valid){out.className='dresult ok';out.innerHTML='Valid. <b>'+d.name+'</b>, '+d.title+', issued '+d.issued+' by '+d.issuer+'. <a href="'+d.file+'" download>Download</a>'}
      else {out.className='dresult bad';out.textContent='No certificate found with that number.'}
    }).catch(function(){out.className='dresult bad';out.textContent='Check failed. Try again.'});
  });
  if(location.hash.indexOf('#verify=')===0){var vi=$('#vid');if(vi){vi.value=decodeURIComponent(location.hash.slice(8));setTimeout(function(){vf.requestSubmit()},300)}}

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
