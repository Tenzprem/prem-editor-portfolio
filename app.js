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
 // The reel carries its own titles here, so the large name steps aside.
 const titles=[[12.2,16.7],[93.4,111.7]],hero=$('.hero')
 function update(){
  const duration=film.duration||125.416
  hero.classList.toggle('reel-title',titles.some(([from,to])=>film.currentTime>=from&&film.currentTime<to))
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
let shortFeed
const shelf=$('#short .short-shelf')
if(shelf){
 const rail=shelf.querySelector('.vertical'),cards=[...rail.children],tabs=[...$('#short').querySelectorAll('[data-filter]')]
 const id=card=>card.dataset.play||card.dataset.id
 // The feed always opens on the first chosen clip, also after a reload in the same tab.
 const spotlight=cards.find(card=>!library.shortTail.includes(id(card)))
 function select(key){
  tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.filter===key)))
  cards.forEach(card=>card.hidden=key==='all'?card!==spotlight:!card.dataset.tags.split(' ').includes(key))
  shelf.classList.toggle('discover',key==='all');rail.scrollLeft=0
  history.replaceState({...history.state,short:key},'')
 }
 tabs.forEach(tab=>tab.onclick=()=>select(tab.dataset.filter))
 select(tabs.some(tab=>tab.dataset.filter===history.state?.short)?history.state.short:'all')
}
document.querySelectorAll('[data-filter]').forEach(btn=>{
 if(btn.closest('#short'))return
 const area=btn.closest('section'),key=btn.dataset.filter
 function filter(){
  area.querySelectorAll('[data-filter]').forEach(el=>el.setAttribute('aria-pressed',el===btn))
  area.querySelectorAll('[data-tags]').forEach(el=>el.hidden=key==='all'?el.hasAttribute('data-extra'):!el.dataset.tags.split(' ').includes(key))
 }
 btn.onclick=()=>{filter();history.replaceState({...history.state,[area.id||'all']:key},'')}
 if(history.state?.[area.id||'all']===key)filter()
})
const modal=$('dialog'),stage=$('#screen'),backup=$('#backup'),statusEl=$('#status')
let group,index,origin,shortMode=false
const shortDetails=$('#short-details'),swipeHelp=$('#swipe-help')
let lastSwipe=0, soundWanted=true, soundBlocked=false, reloaded=false, guideTimer, slot, ticker
const soundButton=$('#short-sound'),guide=$('.swipe-coach')
function soundState(muted){
 const label=muted?tr('Unmute','เปิดเสียง'):tr('Mute','ปิดเสียง')
 soundButton.setAttribute('aria-label',label);soundButton.setAttribute('aria-pressed',String(!muted))
 soundButton.querySelector('span').textContent=muted?label:''
}
function setSound(session,on){
 if(!session)return
 session.muted=!on
 try{if(session.provider==='mp4')session.media.muted=!on;else if(session.provider==='tiktok')tiktokCommand(session,on?'unMute':'mute');else if(session.fb)on?session.fb.unmute():session.fb.mute();else if(session.yt)on?session.yt.unMute():session.yt.mute()}catch{}
 soundState(!on)
}
function playMedia(session,on=true){
 if(!session)return
 try{if(session.provider==='mp4')on?session.media.play().catch(()=>{}):session.media.pause();else if(session.provider==='tiktok')tiktokCommand(session,on?'play':'pause');else if(session.fb)on?session.fb.play():session.fb.pause();else if(session.yt)on?session.yt.playVideo():session.yt.pauseVideo()}catch{}
}
function position(session){
 try{
  if(session.provider==='mp4')return[session.media.currentTime,session.media.duration]
  if(session.provider==='tiktok')return session.time||[0,0]
  if(session.fb)return[session.fb.getCurrentPosition(),session.fb.getDuration()]
  if(session.yt)return[session.yt.getCurrentTime(),session.yt.getDuration()]
 }catch{}
 return[0,0]
}
soundButton.onclick=()=>{
 soundWanted=soundButton.getAttribute('aria-pressed')!=='true'
 setPaused(false)
 setSound(playback,soundWanted)
 playMedia(playback)
 if(soundWanted&&playback?.started&&playback.provider!=='mp4'){playback.retried=playback.asked=true;playback.probe=Date.now()}
}
function setPaused(on){
 if(playback)playback.paused=on
 modal.classList.toggle('is-paused',on)
}
// One clock for every provider. It drops the poster once the picture moves and recovers when a phone refuses sound.
function watchShort(session){
 clearInterval(ticker)
 let last=0,still=0,age=0,movedAt=0
 ticker=setInterval(()=>{
  if(!currentPlayback(session)){clearInterval(ticker);return}
  const [now,length]=position(session)
  age+=250
  if(now>last+.02||now<last-.5){still=0;if(now>.05&&!session.started){session.started=true;movedAt=age;session.poster?.remove();modal.classList.remove('is-stuck')}}
  else still+=250
  last=now
  $('#short-progress').style.transform='scaleX('+(length?Math.min(1,now/length):0)+')'
  if(session.paused)return
  if(session.manual){if(age===9000)session.poster?.remove();return}
  if(!session.started){
   if(age>=2500&&!session.muted&&!session.forced){session.forced=true;setSound(session,false);playMedia(session)}
   // A provider sometimes fails to load. Try once more before offering the original post.
   if(age===6000&&!reloaded){reloaded=true;show(group[index]);return}
   if(age===6000){modal.classList.add('is-stuck');session.poster?.remove()}
   return
  }
  // Embedded players may start muted, so ask for sound once after the picture moves.
  if(session.provider!=='mp4'&&soundWanted&&!soundBlocked&&!session.retried&&age-movedAt>=500){session.retried=true;session.probe=Date.now();still=0;setSound(session,true)}
  if(session.probe){
   if(still===500)playMedia(session)
   else if(still>=1500){
    session.probe=0;still=0;soundBlocked=true
    setSound(session,false);playMedia(session)
    // Some phones only allow sound after a tap inside the player itself, so let the next tap reach it.
    if(session.asked){
     document.activeElement?.blur?.();modal.classList.add('touch-controls')
     soundButton.querySelector('span').textContent=tr('Tap the clip for sound','แตะที่คลิปเพื่อเปิดเสียง')
     later(session,()=>{modal.classList.remove('touch-controls');soundState(session.muted)},7000)
    }
   }else if(Date.now()-session.probe>4000)session.probe=0
  }
  if(modal.classList.contains('touch-controls')&&document.activeElement?.tagName==='IFRAME'){
   modal.classList.remove('touch-controls');modal.focus({preventScroll:true})
   session.asked=false;session.probe=Date.now();still=0
   setSound(session,true);playMedia(session)
  }
 },250)
}
function hideGuide(){clearTimeout(guideTimer);guide.hidden=true}
function showGuide(){hideGuide();guide.hidden=false;guideTimer=setTimeout(hideGuide,4200)}
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
function clearTransition(){stage.querySelectorAll('.slide').forEach(el=>{if(el!==slot){el.querySelectorAll('iframe').forEach(f=>f.src='about:blank');el.remove()}});slot?.getAnimations().forEach(a=>a.cancel());if(slot)slot.style.transform='';stage.querySelectorAll('.peek').forEach(el=>el.remove())}
const localized=value=>value?.[th?'th':'en']||''
// Chosen clips, then the rest in a new random order on each visit, then the clips kept for last.
function shortQueue(){
 if(shortFeed)return shortFeed
 const ordered=[...document.querySelectorAll('#short .vertical > [data-play], #short .vertical > [data-id]')].map(el=>el.dataset.play||el.dataset.id)
 const ids=ordered.length?ordered:library.shortOrder,org=id=>library.shortInfo[id].organization.en
 const tail=ids.filter(id=>library.shortTail.includes(id)),shown=ids.filter(id=>!library.shortTail.includes(id))
 const lead=shown.slice(0,library.shortLead),rest=shown.slice(library.shortLead)
 // Reshuffle until no organization follows itself. A cap keeps any future clip list safe.
 for(let tries=0;tries<100;tries++){
  for(let i=rest.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
  const line=[...lead.slice(-1),...rest,...tail.slice(0,1)]
  if(line.every((id,i)=>!i||org(id)!==org(line[i-1])))break
 }
 return shortFeed=[...lead,...rest,...tail]
}
function updateShortInfo(k){
 const info=library.shortInfo[k]
 shortDetails.hidden=!shortMode
 swipeHelp.hidden=!shortMode
 $('#short-progress').hidden=!shortMode
 soundButton.hidden=!shortMode
 modal.classList.toggle('short-viewer',shortMode)
 if(!shortMode)return
 $('#short-organization').textContent=localized(info.organization)
 $('#short-credit').textContent=[localized(info.role),info.year?tr('Year ','ปีผลิต ')+info.year:tr('Year not confirmed','ยังไม่ยืนยันปีผลิต')].join(' · ')
 $('#short-category').textContent=localized(info.category)+(info.logo==='logo-looke.webp'?' · '+localized(info.project):'')
 $('#short-counter').textContent=(index+1)+' / '+group.length
 $('#short-title').textContent=localized(library.videos[k].title)
 const logo=$('#short-logo'),mark=$('#short-initial')
 logo.hidden=!info.logo;mark.hidden=!!info.logo
 mark.textContent=(info.organization.en.match(/[a-z0-9]/i)||[''])[0].toUpperCase()
 if(info.logo){logo.src='assets/'+info.logo;logo.alt=''}
 else logo.removeAttribute('src')
}
function showBlockedShort(k){
 const v=library.videos[k],info=library.shortInfo[k]
 const card=document.createElement('div')
 card.className='short-blocked'
 const asset=v.thumbnail||info.artwork||info.logo
 if(asset){const image=document.createElement('img');image.src='assets/'+asset;image.alt='';card.append(image)}
 const content=document.createElement('div')
 const title=document.createElement('strong');title.textContent=tr('TikTok','TikTok')
 const retry=document.createElement('button');retry.type='button';retry.className='retry-embed';retry.textContent=tr('Try embedded player','ลองเล่นในเว็บ')
 retry.onclick=()=>show(k,false,true)
 content.append(title,retry);card.append(content);slot.append(card)
 statusEl.textContent=tr('This post currently opens on TikTok. Swipe to continue browsing.','คลิปนี้เปิดดูบน TikTok ได้ ปัดเพื่อดูคลิปถัดไป')
}
// One active playback session. Asynchronous provider callbacks must belong to it.
let playback=null,playbackSerial=0,fbReady=null,ytReady=null
function currentPlayback(session){return playback===session}
function later(session,fn,ms){session.timers.push(setTimeout(()=>{if(currentPlayback(session))fn()},ms))}
function tiktokCommand(session,type){
 const frame=session.media
 if(frame?.contentWindow)frame.contentWindow.postMessage({'x-tiktok-player':true,type},'https://www.tiktok.com')
}
function stopPlayback(keep=false){
 const old=playback
 playback=null
 clearInterval(ticker)
 if(old){
  old.timers.forEach(clearTimeout)
  old.subscriptions?.forEach(sub=>{try{sub.release()}catch{}})
  playMedia(old,false)
  if(!keep)try{old.yt?.destroy()}catch{}
 }
 stage.querySelectorAll('video').forEach(v=>v.pause())
 if(keep===true)return
 stage.querySelectorAll('video').forEach(v=>{v.removeAttribute('src');v.load()})
 stage.querySelectorAll('iframe').forEach(f=>{f.src='about:blank';f.remove()})
 stage.replaceChildren()
}
function facebookSDK(){
 if(fbReady)return fbReady
 fbReady=new Promise((resolve,reject)=>{
  if(window.FB?.XFBML){resolve(window.FB);return}
  window.fbAsyncInit=()=>resolve(window.FB)
  const script=document.createElement('script')
  script.async=true;script.crossOrigin='anonymous'
  script.src='https://connect.facebook.net/en_US/sdk.js#xfbml=1&version=v3.2'
  script.onerror=()=>reject(new Error('Facebook SDK unavailable'))
  document.head.append(script)
  setTimeout(()=>reject(new Error('Facebook SDK timeout')),9000)
 })
 return fbReady
}
function youtubeSDK(){
 if(ytReady)return ytReady
 ytReady=new Promise((resolve,reject)=>{
  if(window.YT?.Player){resolve(window.YT);return}
  window.onYouTubeIframeAPIReady=()=>resolve(window.YT)
  const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true
  script.onerror=reject;document.head.append(script)
  setTimeout(()=>reject(new Error('YouTube API timeout')),9000)
 })
 return ytReady
}
function playLocal(session,el){
 el.play().catch(()=>{
  if(!currentPlayback(session)||session.paused)return
  session.muted=el.muted=true;el.play().catch(()=>{});if(shortMode)soundState(true)
 })
}
// Facebook's iPhone player loads the clip but ignores play(). Show it at once with sound ready, so one tap on its own play button starts it.
const facebookNeedsTap=/iPhone|iPod/.test(navigator.userAgent)
function mountFacebook(session,v){
 // Public social-plugin SDK provides the supported player.play()/pause() API.
 const box=document.createElement('div');box.className='fb-slot';slot.prepend(box)
 facebookSDK().then(FB=>{
  if(!currentPlayback(session))return
  const id='fb-short-'+session.serial
  const plugin=document.createElement('div');plugin.className='fb-video';plugin.id=id
  plugin.dataset.href=v.canonicalUrl;plugin.dataset.width=String(Math.max(220,Math.round(box.clientWidth)))
  plugin.dataset.autoplay='true';plugin.dataset.allowfullscreen='true'
  const ready=msg=>{
   if(msg.type!=='video'||msg.id!==id)return
   FB.Event.unsubscribe('xfbml.ready',ready)
   if(!currentPlayback(session)){try{msg.instance.pause()}catch{};return}
   session.fb=msg.instance
   setSound(session,soundWanted&&(session.manual||!soundBlocked&&!session.forced))
   if(session.manual)later(session,()=>session.poster?.remove(),300)
   else if(!session.paused)playMedia(session)
  }
  FB.Event.subscribe('xfbml.ready',ready)
  session.subscriptions.push({release:()=>FB.Event.unsubscribe('xfbml.ready',ready)})
  box.append(plugin);FB.XFBML.parse(box)
 }).catch(()=>{
  if(!currentPlayback(session))return
  box.remove()
  const iframe=document.createElement('iframe');iframe.title=localized(v.title);iframe.allow='autoplay; encrypted-media; fullscreen';iframe.allowFullscreen=true
  iframe.src=source(v);session.media=iframe;slot.prepend(iframe)
 })
}
window.addEventListener('message',event=>{
 const session=playback
 if(!session||session.provider!=='tiktok'||event.origin!=='https://www.tiktok.com'||event.source!==session.media?.contentWindow)return
 const data=event.data
 if(!data||data['x-tiktok-player']!==true)return
 if(data.type==='onPlayerReady'){
  setSound(session,soundWanted&&!soundBlocked&&!session.forced)
  if(!session.paused)playMedia(session)
 }
 if(data.type==='onCurrentTime'&&data.value)session.time=[data.value.currentTime||0,data.value.duration||0]
})
function show(k,preview=false,forceEmbed=false,keep=false){
 const v=library.videos[k]
 const series=origin?.closest('.collection')
 shortMode=Boolean(library.shortInfo?.[k]);
 group=shortMode?shortQueue():series?[...series.querySelectorAll('[data-play]')].map(btn=>btn.dataset.play):library.groups.find(g=>g.includes(k))
 index=group.indexOf(k)
 $('#now').textContent=v.title[th?'th':'en']
 updateShortInfo(k)
 $('#prev').hidden=$('#next').hidden=group.length===1
 stopPlayback(keep)
 modal.classList.remove('touch-controls','is-paused','is-stuck','tap-to-play')
 slot=document.createElement('div');slot.className='slide';stage.append(slot)
 const local=preview||v.provider==='mp4'
 const el=document.createElement(local?'video':'iframe')
 stage.style.setProperty('--ratio',v.provider==='instagram'&&!preview?0.74:v.aspect.split('/').reduce((a,b)=>a/b))
 if(local){el.controls=!shortMode;el.loop=shortMode;el.autoplay=true;el.playsInline=true;el.muted=preview||(shortMode&&!soundWanted);if(shortMode&&v.thumbnail)el.poster='assets/'+v.thumbnail}
 else{el.title=$('#now').textContent;el.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';el.allowFullscreen=true}
 const manual=shortMode&&!local&&v.provider==='facebook'&&facebookNeedsTap
 const session={serial:++playbackSerial,provider:local?'mp4':v.provider,media:el,timers:[],subscriptions:[],started:false,muted:!soundWanted,manual}
 playback=session
 if(shortMode){soundState(preview||!soundWanted);if(local)el.addEventListener('volumechange',()=>{if(currentPlayback(session))soundState(el.muted||el.volume===0)})}
 if(shortMode&&v.thumbnail){const poster=document.createElement('img');poster.className='poster';poster.src='assets/'+v.thumbnail;poster.alt='';slot.append(poster);session.poster=poster}
 if(shortMode&&v.embedStatus==='blocked'&&!preview&&!forceEmbed){showBlockedShort(k)}
 else if(shortMode&&!local&&v.provider==='facebook'){mountFacebook(session,v)}
 else{
  el.src=preview?'assets/'+v.preview:source(v)
  if(shortMode&&v.provider==='youtube')el.src+='&controls=0&enablejsapi=1&origin='+encodeURIComponent(location.origin)
  if(shortMode&&v.provider==='tiktok')el.src+='&loop=1&controls=0&music_info=0&description=0&rel=0&play_button=0&timestamp=0&progress_bar=0&fullscreen_button=0&volume_control=0&closed_caption=0'
  slot.prepend(el)
  if(local)playLocal(session,el)
  if(shortMode&&v.provider==='youtube'){
   youtubeSDK().then(YT=>{
    if(!currentPlayback(session))return
    session.yt=new YT.Player(el,{events:{onReady:event=>{
     if(!currentPlayback(session))return
     setSound(session,soundWanted&&!soundBlocked&&!session.forced)
     if(!session.paused)playMedia(session)
    }}})
   }).catch(()=>{})
  }
 }
 $('#short-progress').style.transform='scaleX(0)'
 modal.classList.toggle('tap-to-play',manual)
 if(shortMode&&!slot.querySelector('.short-blocked'))watchShort(session)
 const original=$('#original')
 original.hidden=!v.canonicalUrl
 original.href=v.canonicalUrl
 const platform={facebook:'Facebook',tiktok:'TikTok',instagram:'Instagram',youtube:'YouTube'}[v.provider]
 original.textContent=platform?tr('Open on '+platform+' ↗','เปิดบน '+platform+' ↗'):tr('Original post ↗','โพสต์ต้นฉบับ ↗')
 backup.hidden=!v.preview||v.embedStatus==="blocked"
 backup.textContent=preview?tr('Original player','เครื่องเล่นต้นฉบับ'):tr('Silent preview','ดูตัวอย่างเงียบ')
 backup.onclick=()=>show(k,!preview)
 if(shortMode&&v.provider==='tiktok'&&v.embedStatus==='playing'){
  backup.hidden=false
  backup.textContent=tr('Reload clip','โหลดคลิปใหม่')
  backup.onclick=()=>show(k,false,true)
 }
 statusEl.textContent=v.notice?[v.notice,v.usage].map(x=>x[th?'th':'en']).join(' · '):preview?tr('Silent excerpt from the original portfolio','ตัวอย่างวิดีโอแบบไม่มีเสียง'):v.embedStatus==='playing'?'':tr('Playback may be restricted. Press play in the embedded player or try the next clip.','ถ้าคลิปไม่เล่น ลองเปิดโพสต์ต้นฉบับ')
 if(shortMode&&v.embedStatus==='blocked')statusEl.textContent=tr('Playback may be limited by TikTok. Swipe to continue.','ถ้าคลิปไม่เล่น ปัดดูคลิปถัดไปหรือเปิดบน TikTok')
 el.onerror=()=>statusEl.textContent=tr('Playback unavailable','ไม่สามารถเล่นวิดีโอนี้ได้')
}
function openClip(k,keep){
 const v=library.videos[k]
 reloaded=false
 show(k,!!v.preview&&v.embedStatus!=='playing',false,keep)
}
document.querySelectorAll('[data-play],[data-short-open]').forEach(btn=>btn.addEventListener('click',e=>{
 if(btn.dataset.shortOpen){if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault()}
 origin=btn
 openClip(btn.dataset.play||btn.dataset.shortOpen);modal.showModal();(shortMode?modal:$('.close')).focus();if(shortMode)showGuide()
}))
// The clip follows the finger, then the next one slides in, as in a phone feed.
function moveShort(step,from=0){
 if(!shortMode||!modal.open||Date.now()-lastSwipe<320)return
 lastSwipe=Date.now()
 hideGuide();clearTransition()
 const next=group[(index+step+group.length)%group.length]
 if(calm()){openClip(next);return}
 const old=slot,height=stage.clientHeight,timing={duration:260,easing:'cubic-bezier(.2,.75,.25,1)',fill:'forwards'}
 openClip(next,true)
 slot.animate([{transform:`translateY(${step*height+from}px)`},{transform:'none'}],{...timing,fill:'none'})
 old.animate([{transform:`translateY(${from}px)`},{transform:`translateY(${-step*height}px)`}],timing).finished.then(()=>{old.querySelectorAll('iframe').forEach(f=>f.src='about:blank');old.remove()}).catch(()=>{})
}
let touchStart=null
const swipeSurface=$('.swipe-surface')
function peek(dy){
 const step=dy<0?1:-1
 let card=stage.querySelector('.peek')
 if(!card||+card.dataset.step!==step){
  card?.remove();card=document.createElement('img');card.className='peek';card.alt='';card.dataset.step=step
  const v=library.videos[group[(index+step+group.length)%group.length]];if(v.thumbnail)card.src='assets/'+v.thumbnail
  stage.append(card)
 }
 slot.style.transform=`translateY(${dy}px)`
 card.style.transform=`translateY(${dy+step*stage.clientHeight}px)`
}
function settle(from){
 stage.querySelector('.peek')?.remove();slot.style.transform=''
 if(from&&!calm())slot.animate([{transform:`translateY(${from}px)`},{transform:'none'}],{duration:180,easing:'ease-out'})
}
modal.addEventListener('touchstart',e=>{
 touchStart=shortMode&&e.touches.length===1&&!e.target.closest('button,a')?{x:e.touches[0].clientX,y:e.touches[0].clientY,at:Date.now()}:null
},{passive:true})
modal.addEventListener('touchmove',e=>{
 if(!touchStart||!slot)return
 const dx=e.touches[0].clientX-touchStart.x,dy=e.touches[0].clientY-touchStart.y
 if(!touchStart.drag&&Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){touchStart.drag=true;hideGuide()}
 if(touchStart.drag){if(e.cancelable)e.preventDefault();if(!calm())peek(dy)}
},{passive:false})
modal.addEventListener('touchend',e=>{
 if(!touchStart)return
 const start=touchStart,dy=e.changedTouches[0].clientY-start.y
 touchStart=null
 if(!start.drag)return
 if(e.cancelable)e.preventDefault()
 const quick=Math.abs(dy)>45&&Date.now()-start.at<350
 if((quick||Math.abs(dy)>stage.clientHeight*.18)&&Date.now()-lastSwipe>=320)moveShort(dy<0?1:-1,dy)
 else settle(dy)
},{passive:false})
swipeSurface.addEventListener('click',()=>{
 if(!shortMode||!playback)return
 hideGuide()
 // A stuck clip may still start from its own play button, so the next tap goes to the player.
 if(modal.matches('.is-stuck,.tap-to-play')){const session=playback;modal.classList.add('touch-controls');later(session,()=>modal.classList.remove('touch-controls'),7000);return}
 const paused=!playback.paused
 setPaused(paused);playMedia(playback,!paused)
})
modal.addEventListener('touchcancel',()=>{if(touchStart?.drag)settle();touchStart=null})
modal.addEventListener('wheel',e=>{
 if(shortMode&&Math.abs(e.deltaY)>18){e.preventDefault();moveShort(e.deltaY>0?1:-1)}
},{passive:false})

$('#prev').onclick=()=>shortMode?moveShort(-1):openClip(group[(index+group.length-1)%group.length])
$('#next').onclick=()=>shortMode?moveShort(1):openClip(group[(index+1)%group.length])
$('.close').onclick=()=>{stopPlayback();modal.close()}
modal.addEventListener('cancel',()=>stopPlayback())
window.addEventListener('pagehide',()=>stopPlayback())
modal.onclose=()=>{hideGuide();modal.classList.remove('touch-controls','is-paused','is-stuck','tap-to-play');stopPlayback();slot=null;$('#short-progress').hidden=true;shortMode=false;shortDetails.hidden=swipeHelp.hidden=true;modal.classList.remove('short-viewer');origin?.focus({preventScroll:true})}
modal.onkeydown=e=>{
 if(shortMode&&e.key===' '&&!e.target.closest('button,a')){e.preventDefault();swipeSurface.click();return}
 if(shortMode&&['ArrowUp','ArrowDown','PageUp','PageDown'].includes(e.key)){e.preventDefault();moveShort(['ArrowDown','PageDown'].includes(e.key)?1:-1);return}
 if(e.key==='Tab'){
  const first=$('.close'),last=[...modal.querySelectorAll('button:not([hidden]),video,iframe,a:not([hidden])')].filter(el=>el.getClientRects().length).pop()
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

// Keep the main navigation available after the opening film.
if(document.body.classList.contains('index')){
 const header=document.querySelector('header')
 const hero=document.querySelector('.hero')
 const syncHeader=()=>header.classList.toggle('is-floating',hero.getBoundingClientRect().bottom<0)
 window.addEventListener('scroll',syncHeader,{passive:true})
 window.addEventListener('resize',syncHeader)
 syncHeader()
}
