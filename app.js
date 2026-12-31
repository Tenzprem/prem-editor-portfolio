const $=s=>document.querySelector(s),th=document.documentElement.lang==='th',tr=(en,thai)=>th?thai:en
const lang=$('.lang')
// Thai is the default. Keep language on all internal routes.
lang.onclick=()=>{localStorage.setItem('portfolioLocale',th?'en':'th');lang.hash=location.hash}
if(location.pathname.endsWith('/')&&th&&localStorage.getItem('portfolioLocale')==='en')location.replace('en-index.html'+location.hash)
const film=$('.cinema')
if(film){
 const toggle=$('#motion'),expand=$('#expand'),seek=$('.transport input'),time=$('.transport time')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let wanted=!reduce.matches,visible=true
 const clock=n=>[Math.floor(n/60),Math.floor(n%60)].map(v=>String(v).padStart(2,'0')).join(':')
 function sync(){
  if(wanted&&visible&&!document.hidden&&!$('dialog').open)film.play().catch(()=>{})
  else film.pause()
 }
 function update(){
  const duration=film.duration||125.416
  seek.max=duration;seek.value=film.currentTime
  seek.style.setProperty('--progress',(film.currentTime/duration*100)+'%')
  time.textContent=clock(film.currentTime)+' / '+clock(duration)
 }
 film.muted=true
 film.addEventListener('timeupdate',update)
 film.addEventListener('loadedmetadata',update)
 for(const event of ['play','pause'])film.addEventListener(event,()=>{
  toggle.classList.toggle('playing',!film.paused)
  toggle.setAttribute('aria-label',film.paused?tr('Play showreel','เล่นโชว์รีล'):tr('Pause showreel','พักโชว์รีล'))
 })
 toggle.onclick=()=>{wanted=film.paused;sync()}
 seek.oninput=()=>{film.currentTime=Number(seek.value);update()}
 expand.onclick=async()=>{
  if(film.requestFullscreen){
   try{await film.requestFullscreen();return}catch{}
  }
  if(film.webkitEnterFullscreen)film.webkitEnterFullscreen()
  else $('.hero').classList.toggle('screen-mode')
 }
 film.onfullscreenchange=()=>{film.controls=document.fullscreenElement===film}
 document.addEventListener('visibilitychange',sync)
 reduce.addEventListener('change',()=>{wanted=!reduce.matches;sync()})
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(film)
 new MutationObserver(sync).observe($('dialog'),{attributes:true,attributeFilter:['open']})
 sync()
}
document.querySelectorAll('[data-filter]').forEach(btn=>{
 const area=btn.closest('section'),key=btn.dataset.filter
 function filter(){
  area.querySelectorAll('[data-filter]').forEach(el=>el.setAttribute('aria-pressed',el===btn))
  area.querySelectorAll('[data-tags]').forEach(el=>el.hidden=key==='all'?el.hasAttribute('data-extra'):!el.dataset.tags.split(' ').includes(key))
 }
 btn.onclick=()=>{filter();history.replaceState({...history.state,[area.id||'all']:key},'')}
 if(history.state?.[area.id||'all']===key)filter()
})
const modal=$('dialog'),stage=$('#screen'),backup=$('#backup'),statusEl=$('#status')
let group,index,origin
function show(k,preview=false){
 const v=library.videos[k]
 const series=origin?.closest('.collection')
 group=series?[...series.querySelectorAll('[data-play]')].map(btn=>btn.dataset.play):library.groups.find(g=>g.includes(k))
 index=group.indexOf(k)
 $('#now').textContent=v.title[th?'th':'en']
 $('#prev').hidden=$('#next').hidden=group.length===1
 stage.replaceChildren()
 const local=preview||v.provider==='mp4'
 const el=document.createElement(local?'video':'iframe')
 stage.style.setProperty('--ratio',v.provider==='instagram'&&!preview?0.74:v.aspect.split('/').reduce((a,b)=>a/b))
 if(local){el.controls=true;el.autoplay=true;el.playsInline=true;el.muted=preview}
 else{el.title=$('#now').textContent;el.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';el.allowFullscreen=true}
 el.src=preview?'assets/'+v.preview:source(v)
 stage.append(el)
 $('#original').hidden=!v.canonicalUrl||v.embedStatus==='playing';$('#original').href=v.canonicalUrl
 backup.hidden=!v.preview||v.embedStatus==="blocked"
 backup.textContent=preview?tr('Original player','เครื่องเล่นต้นฉบับ'):tr('Silent preview','ดูตัวอย่างเงียบ')
 backup.onclick=()=>show(k,!preview)
 statusEl.textContent=v.notice?[v.notice,v.usage].map(x=>x[th?'th':'en']).join(' · '):preview?tr('Silent excerpt from the original portfolio','ตัวอย่างเงียบจากพอร์ตเดิม'):v.embedStatus==='playing'?'':tr('Playback may be restricted. Press play in the embedded player or try the next clip.','แพลตฟอร์มอาจจำกัดการเล่น ลองกดเล่นในกรอบวิดีโอหรือเลือกคลิปถัดไป')
 el.onerror=()=>statusEl.textContent=tr('Playback unavailable','ไม่สามารถเล่นวิดีโอนี้ได้')
}
function openClip(k){
 const v=library.videos[k]
 show(k,!!v.preview&&v.embedStatus!=='playing')
}
document.querySelectorAll('[data-play]').forEach(btn=>btn.onclick=async()=>{
 origin=btn
 openClip(btn.dataset.play);modal.showModal();$('.close').focus()
})
$('#prev').onclick=()=>openClip(group[(index+group.length-1)%group.length])
$('#next').onclick=()=>openClip(group[(index+1)%group.length])
$('.close').onclick=()=>modal.close()
modal.onclose=()=>{stage.replaceChildren();origin.focus({preventScroll:true})}
modal.onkeydown=e=>{
 if(e.key==='Tab'){
  const first=$('.close'),last=[...modal.querySelectorAll('button:not([hidden]),video,iframe,a:not([hidden])')].pop()
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 }
}

const stillMotion=matchMedia('(prefers-reduced-motion: reduce)')
let sample,delay,active
function stopSample(){
 clearTimeout(delay)
 if(sample instanceof HTMLVideoElement){sample.pause();sample.removeAttribute('src');sample.load()}
 sample?.remove()
 sample=active=null
}
function preview(el){
 if(stillMotion.matches||modal.open||!matchMedia('(hover:hover) and (pointer:fine)').matches)return
 stopSample()
 const v=library.videos[el.dataset.hover],box=el.querySelector('.frame')
 if(!box||!v||(!v.hover&&(v.provider!=='youtube'||v.embedStatus!=='playing')))return
 active=el
 delay=setTimeout(()=>{
  const player=document.createElement(v.hover?'video':'iframe')
  sample=player
  player.className='hover-film'
  player.tabIndex=-1
  player.setAttribute('aria-hidden','true')
  if(v.hover){
   player.defaultMuted=player.muted=true
   player.loop=player.playsInline=true
   player.onplaying=()=>player.classList.add('live')
   player.src='assets/'+v.hover
  }else{
   player.allow='autoplay; encrypted-media'
   player.title=v.title[th?'th':'en']
   player.onload=()=>player.classList.add('live')
   player.src=source(v)+'&mute=1'
  }
  box.append(player)
  if(v.hover)player.play().catch(()=>{if(sample===player)stopSample()})
 },175)
}
for(const el of document.querySelectorAll('[data-hover]')){
 el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')preview(el)})
 el.addEventListener('pointerleave',()=>{if(active===el)stopSample()})
 el.addEventListener('click',stopSample,{capture:true})
}
const visibility=new IntersectionObserver(entries=>{if(entries.some(x=>x.target===active&&!x.isIntersecting))stopSample()})
document.querySelectorAll('[data-hover]').forEach(el=>visibility.observe(el))
document.addEventListener('visibilitychange',stopSample)
window.addEventListener('pagehide',stopSample)
stillMotion.addEventListener('change',stopSample)
if(!stillMotion.matches){
 const reveals=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
  if(isIntersecting){target.classList.add('in');reveals.unobserve(target)}
 }),{rootMargin:'0px 0px 85px 0px'})
 document.querySelectorAll('.lead-row,.selection-grid .panel,#short,#categories,.bio,.career li,.credentials').forEach(el=>{
  if(el.getBoundingClientRect().top>innerHeight){el.classList.add('appear');reveals.observe(el)}
 })
}

// Keep the reading position on its own history entry, including each list's filter.
const returnKey='portfolio:outgoing:'+new URL('.',location.href).pathname
const plainClick=e=>!e.defaultPrevented&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey
const listLinks='main a.panel,main a.genre,main a.workcard,main a.textclip,.career a,.collection h2 a'
const links=()=>Array.from(document.querySelectorAll(listLinks))
function initReturn(){
 const backLinks=document.querySelectorAll('.return-link')
 let from=history.state?.portfolioFrom
 try{
  const ticket=JSON.parse(sessionStorage.getItem(returnKey))
  sessionStorage.removeItem(returnKey)
  // Only a click in this tab can opt into history navigation. Direct visits use the HTML link.
  if(!from&&ticket?.to===location.href&&Date.now()-ticket.time<60000&&history.length>1){
   from=ticket.from
   history.replaceState({...history.state,portfolioFrom:from},'')
  }
 }catch{} // Native navigation still works with storage disabled.
 if(from)for(const a of backLinks){
  a.href=from.href
  a.addEventListener('click',e=>{
   if(!plainClick(e))return
   e.preventDefault()
   history.go(-from.steps)
  })
 }
 document.addEventListener('click',e=>{
  if(!plainClick(e))return
  const a=e.target.closest('a')
  if(!a||a.target||a.origin!==location.origin)return
  const index=links().indexOf(a)
  let parent
  if(index>=0){
   const spot={index,href:a.href,top:a.getBoundingClientRect().top,y:scrollY}
   history.replaceState({...history.state,portfolioSpot:spot},'')
   parent={href:location.href,steps:1}
  }else if(from&&a.matches('.pager a,.lang')){
   parent={...from,steps:from.steps+1}
  }else return
  try{sessionStorage.setItem(returnKey,JSON.stringify({from:parent,to:a.href,time:Date.now()}))}catch{}
 })
}
initReturn()
window.addEventListener('pageshow',async e=>{
 const spot=history.state?.portfolioSpot
 if(!spot||(!e.persisted&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward'))return
 await document.fonts.ready
 requestAnimationFrame(()=>{
  const a=links()[spot.index]
  let top=spot.y
  if(a?.href===spot.href&&a.getClientRects().length){
   a.focus({preventScroll:true})
   top=scrollY+a.getBoundingClientRect().top-spot.top
  }
  window.scrollTo({top,behavior:'instant'})
 })
})
