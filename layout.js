// Keep IDs tied to the original copy before sorting or applying edits.
(()=>{
 const file=location.pathname.split('/').pop()||'index.html'
 const lang=document.documentElement.lang
 const nodes=[],counts=new Map()
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 const key=s=>{let n=2166136261;for(const c of s)n=Math.imul(n^c.codePointAt(0),16777619);return (n>>>0).toString(36)}
 while(walker.nextNode()){
  const node=walker.currentNode,el=node.parentElement,text=node.data.trim()
  if(!text||!/[A-Za-z0-9ก-๙]/.test(text)||el.closest('script,style,svg,.transport time,.rail-control,.count,.lang,.skip,#now,#status,#backup'))continue
  const container=el.closest('header,footer,dialog,section,.hero')
  const block=el.closest('[data-play],[data-id],[data-filter],.career a')
  const area=container?.id||container?.className||container?.tagName||''
  const base=key([area,block?.dataset.play||block?.dataset.id||block?.dataset.filter||block?.getAttribute('href')||'',el.tagName,text].join('|'))
  const n=counts.get(base)||0;counts.set(base,n+1)
  const id=file+'~'+base+'~'+n
  const align=el.closest('h1,h2,h3,h4,li>div>p,summary')||el
  nodes.push({node,el,align,original:node.data,text,id,area,shared:lang+'~'+key(text)})
 }
 const decks={}
 function deck(name,selector,targets){
  const items=[...document.querySelectorAll(selector)]
  if(!items.length)return
  decks[name]=items.map(el=>({el,id:el.dataset.play||el.querySelector('[data-play]')?.dataset.play||el.dataset.id,name:el.querySelector('h3,strong')?.textContent||el.textContent.trim(),pic:el.querySelector('img')?.getAttribute('src')}))
  decks[name].targets=targets
 }
 deck('selected','#work .panel',['.lead-row','.selection-grid'])
 deck('genres','.genre-grid .genre',['.genre-grid'])
 deck('rail','#rail .workcard',['#rail'])
 deck('short','#short .vertical button[data-play]',['.vertical'])
 deck('grid','.works .grid .workcard',['.grid'])
 const active=window.portfolioCustom||{}
 const mobile=matchMedia('(max-width: 700px)')
 let state=active
 const originalStyles=new Map()
 const properties={size:'font-size',weight:'font-weight',color:'color',align:'text-align',lines:'line-height',tracking:'letter-spacing',font:'font-family',italic:'font-style'}
 function set(el,k,value){
  if(!originalStyles.has(el))originalStyles.set(el,el.getAttribute('style'))
  el.style.setProperty(k,value,'important')
 }
 function styles(){
  for(const [el,css] of originalStyles)css===null?el.removeAttribute('style'):el.setAttribute('style',css)
  originalStyles.clear()
  for(const x of nodes){
   const common=state.edits?.[x.shared],item=state.edits?.[x.id]
   const text=item?.text??common?.text??x.text
   x.node.data=x.original.replace(x.text,()=>text)
   if(!common&&!item)continue
   const rule={...common?.all,...item?.all,...(mobile.matches?{...common?.mobile,...item?.mobile}:{})}
   if(text.includes('\n'))set(x.el,'white-space','pre-line')
   for(const [k,prop] of Object.entries(properties)){
    if(rule[k]===undefined)continue
    const el=k==='align'?x.align:x.el
    const value=rule[k]
    if(k==='align'){
     const display=getComputedStyle(el).display
     if(display.includes('flex'))set(el,'justify-content',({left:'flex-start',center:'center',right:'flex-end'})[value])
     if(display==='inline')set(el,'display','block')
     set(el,'width','100%')
    }
    if(k==='weight'&&value>=600)set(el,'font-synthesis','weight')
    set(el,prop,value+(k==='size'||k==='tracking'?'px':''))
   }
  }
 }
 function render(next,reorder=true){
  state=next
  if(reorder)for(const [name,items] of Object.entries(decks)){
   const order=state.order?.[name]||[]
   const sorted=[...items].sort((a,b)=>(order.indexOf(a.id)<0?999:order.indexOf(a.id))-(order.indexOf(b.id)<0?999:order.indexOf(b.id)))
   sorted.forEach(({el},i)=>{
    const parent=document.querySelector(items.targets[i===0?0:1]||items.targets[0])
    parent.append(el)
    if(name==='selected')el.querySelector('.count').firstChild.data=String(i+1).padStart(2,'0')
    if(name==='short'&&document.body.classList.contains('index')){
     el.toggleAttribute('data-extra',i>=4)
     el.hidden=i>=4
    }
   })
  }
  styles()
 }
 window.portfolioLayout={nodes,decks,render,file}
 mobile.addEventListener('change',styles)
 if(Object.keys(active).length)render(active)
})()
