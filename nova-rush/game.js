const $ = id => document.getElementById(id)
const panel = document.querySelector('dialog')
const format = n => String(n).padStart(6,'0')
const read = key => {try {return localStorage.getItem('nova.'+key)} catch {return null}}
const store = (key,v) => {try {localStorage.setItem('nova.'+key,v)} catch {}}
let muted=read('mute')==='true', best=Number(read('best'))||0
let audio, master, nextBeat, beat
const motion = matchMedia('(prefers-reduced-motion:reduce)')
function soundInit() {
  if (!window.AudioContext || muted) return
  if (!audio) {
    audio=new AudioContext()
    master=audio.createGain()
    master.connect(audio.destination)
    master.gain.value=.38
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{})
}
function note(hz, end, length, volume=.2, delay=0, type='triangle') {
  if(!audio||muted||audio.state!=='running')return
  const osc=audio.createOscillator(), amp=audio.createGain()
  let at=audio.currentTime+delay
  osc.type=type
  osc.frequency.setValueAtTime(hz,at)
  osc.frequency.exponentialRampToValueAtTime(end,at+length)
  amp.gain.setValueAtTime(.0001,at)
  amp.gain.exponentialRampToValueAtTime(volume,at+.008)
  amp.gain.exponentialRampToValueAtTime(.0001,at+length)
  osc.connect(amp)
  amp.connect(master)
  osc.start(at)
  osc.stop(at+length+.02)
}
function chime(hz) {
  note(hz,hz,.124,.13,0,'square')
  note(hz*1.5,hz*1.5,.19,.12,.085,'square')
}
function music(dt) {
  nextBeat-=dt
  if(nextBeat>0)return
  nextBeat+=.142-pace()*.023
  const root=[110,87.31,130.81,98][Math.floor(beat/16)%4]
  const n=root*[2,3,4,5,6,4,3,4][beat%8]
  if(beat%2===0)note(root,root,.26,.16,0,'triangle')
  if(beat%4===0)note(136,32,.16,.23,0,'sine')
  if(beat%4===2)note(5400,1800,.052,.025)
  if(beat%2||run.turbo>0)note(n,n,.23,.053,0,'square')
  beat++
}
function updateIcon(id,active,title,shortcut) {
  const el=$(id)
  el.classList.toggle('alt',active)
  el.setAttribute('aria-label',title)
  el.title=title+' ('+shortcut+')'
}
function soundUI() {
  updateIcon('audio',muted,muted?'Ligar som':'Desligar som','M')
}
$('audio').onclick=()=>{
  muted=!muted
  store('mute',muted)
  soundInit()
  if(master)master.gain.value=muted?0:.38
  if(!muted)chime(520)
  soundUI()
}
$('full').hidden=!document.fullscreenEnabled
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{$('full').hidden=true}
}
document.addEventListener('fullscreenchange',()=>{
  const full=!!document.fullscreenElement
  updateIcon('full',full,full?'Sair da tela cheia':'Tela cheia','F')
})
let mode='home', run, time=0, distance=0, transition=0, last=0
let hold=null, toastTime=0
function newRun() {
  return {
    elapsed:0, next:.35, stage:1, rows:[], particles:[], stars:0,
    lives:3, points:0, prevBest:best, target:0, x:0, bank:0,
    invincible:0, turbo:0, shake:0, lastStar:0, totalRows:0
  }
}
function pace() {
  return clamp(run.elapsed/105,0,1)
}
function hud() {
  $('score').textContent=format(run.points)
  for(let i=0;i<3;i++)$('lives').children[i].classList.toggle('lost',i>=run.lives)
  $('lives').setAttribute('aria-label',run.lives+' vidas')
  const turbo=run.turbo>0
  $('power').classList.toggle('turbo',turbo)
  $('powerText').textContent=turbo?'TURBO':(run.stars%10)+'/10'
  let percent=turbo?run.turbo*20:(run.stars%10)*10
  $('meter').firstElementChild.style.clipPath='inset(0 '+(100-percent)+'% 0 0)'
}
function showMessage(text,color='#fff',duration=1.15){
  $('toast').textContent=text
  $('toast').style.color=color
  toastTime=duration
}
function switchMode(value) {
  mode=value
  hold=null
  document.body.dataset.mode=value
  if(panel.open)panel.close()
  const home=value==='home'||value==='help'
  $('home').hidden=!home
  $('best').hidden=!home
  $('record').textContent=format(best)
  $('scoreboard').hidden=$('power').hidden=home
  $('steer').hidden=$('pause').hidden=value!=='play'
  $('toast').hidden=value!=='play'
  if(value==='play'||value==='home'){
    document.activeElement?.blur()
    return
  }
  $('heading').textContent={help:'COMO JOGAR',pause:'JOGO PAUSADO',end:'FIM DE JOGO'}[value]
  $('rules').hidden=value!=='help'
  $('result').hidden=value==='help'
  $('action').textContent={help:'JOGAR',pause:'CONTINUAR',end:'JOGAR DE NOVO'}[value]
  if(!home) {
    $('points').textContent=format(run.points)
    $('stats').textContent=run.stars+(run.stars===1?' estrela':' estrelas')+'  •  '+Math.floor(run.elapsed)+' s  •  Nível '+run.stage
    $('high').textContent=value==='end'&&run.points>run.prevBest?'NOVO RECORDE!':'RECORDE '+format(best)
  }
  panel.showModal()
  panel.scrollTop=0
}
function start() {
  soundInit()
  run=newRun()
  nextBeat=.3
  beat=0
  transition=mode==='end'?1:0
  switchMode('play')
  hud()
  showMessage('')
  chime(392)
  note(784,784,.26,.18,.18,'square')
}
function pause(){
  if(mode==='play')switchMode('pause')
}
function resume(){
  soundInit()
  switchMode('play')
  last=performance.now()
}
function goHome(){
  transition=0
  switchMode('home')
  draw()
}
function finish(){
  store('best',best)
  switchMode('end')
  ;[392,330,262,196].forEach((n,i)=>note(n,n,.45,.14,i*.16,'square'))
}
$('pause').onclick=pause
$('start').onclick=start
$('help').onclick=()=>switchMode('help')
$('action').onclick=()=>mode==='pause'?resume():start()
$('back').onclick=goHome
panel.addEventListener('cancel',e=>{
  e.preventDefault()
  if(mode==='pause')resume()
  else goHome()
})
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('pagehide',()=>{if(run)store('best',best)})
function shift(dir){
  let target=clamp(run.target+dir,-2,2)
  if(run.target!==target)note(166,284,.077,.093)
  run.target=target
}
function steer(dir,token) {
  if(mode!=='play')return
  hold={dir,token,delay:.29}
  shift(dir)
}
function release(token) {
  if(hold?.token===token)hold=null
}
const directions={ArrowLeft:-1,ArrowRight:1,KeyA:-1,KeyD:1}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return
  const code=e.code
  if(directions[code]&&mode==='play'){
    e.preventDefault()
    if(!e.repeat)steer(directions[code],code)
    return
  }
  if(e.repeat)return
  if(code==='KeyM')$('audio').click()
  if(code==='KeyF'&&!$('full').hidden)$('full').click()
  if(code==='Escape'&&mode==='play') {e.preventDefault();pause();return}
  if(code==='KeyP'||code==='Space'&&document.activeElement.tagName!=='BUTTON'){
    e.preventDefault()
    if(mode==='play')pause()
    else if(mode==='pause')resume()
    else if(code==='Space')start()
  }else if(code==='Enter'&&mode==='home'&&document.activeElement.tagName!=='BUTTON')start()
})
window.addEventListener('keyup',e=>release(e.code))
for (const el of [canvas,$('left'),$('right')]) {
  el.addEventListener('pointerdown',e=>{
    if(mode!=='play'||e.button!==0)return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    steer(e.clientX<innerWidth/2?-1:1,e.pointerId)
  })
  el.addEventListener('lostpointercapture',e=>release(e.pointerId))
  el.addEventListener('contextmenu',e=>e.preventDefault())
}
$('left').onclick=e=>{if(e.detail===0)shift(-1)}
$('right').onclick=e=>{if(e.detail===0)shift(1)}
// Every row has a guaranteed safe star within one lane of the previous one.
function spawn(){
  const n=run.totalRows++
  let lane=run.lastStar
  if(n>0) {
    let delta=Math.random()<.18?0:Math.random()<.5?-1:1
    lane=Math.abs(lane+delta)>2?lane-delta:lane+delta
  }
  run.lastStar=lane
  const pool=[-2,-1,0,1,2].filter(x=>x!==lane)
  const count=n<2?1:n<8?1+(n%2):2+(Math.random()<pace()*.82?1:0)
  const pieces=[{lane,kind:'star'}]
  for(let i=0;i<count;i++)pieces.push({lane:pool.splice(Math.floor(Math.random()*pool.length),1)[0],kind:'rock'})
  run.rows.push({z:0,pieces,passed:false})
}
function burst(lane,color,text) {
  for(let j=0;j<(motion.matches?4:18);j++) {
    let angle=Math.random()*TAU
    let v=40+Math.random()*95
    run.particles.push({x:mid+lane*pitch,y:shipY,dx:Math.cos(angle)*v,dy:Math.sin(angle)*v,life:.32+Math.random()*.28,color})
  }
  if(text)run.particles.push({x:mid+lane*pitch,y:shipY-34,dx:0,dy:-48,life:.65,color,text})
}
function hit(obj){
  const star=obj.kind==='star'
  if(Math.abs(run.x-obj.lane)>(star ? .55 : .44))return
  if(star){
    run.stars++
    run.points+=100
    obj.gone=true
    burst(obj.lane,'#ffed62','+100')
    chime(660+run.stars%10*32)
    if(run.stars%10===0){
      run.turbo=5
      run.invincible=0
      showMessage('TURBO!','#76ffff')
      note(260,1390,.5,.28)
    }
  }else if(run.turbo>0){
    obj.gone=true
    burst(obj.lane,'#78ffff','+50')
    run.points+=50
    note(236,72,.19,.22,0,'sawtooth')
  }else if(run.invincible<=0){
    obj.gone=true
    run.lives--
    run.invincible=1.6
    run.shake=.26
    burst(obj.lane,'#ff8553')
    showMessage('-1 VIDA','#ffacac',.8)
    note(155,28,.36,.31,0,'sawtooth')
  }
}
function tick(dt) {
  const wasTurbo=run.turbo>0, prevPoints=run.points, prevLives=run.lives
  music(dt)
  if(hold) {
    hold.delay-=dt
    if(hold.delay<=0){shift(hold.dir);hold.delay=.15}
  }
  const dx=run.target-run.x
  run.x+=clamp(dx,-dt*9,dt*9)
  run.bank=lerp(run.bank,clamp(dx*3,-1,1),Math.min(1,dt*17))
  run.elapsed+=dt
  transition=Math.min(1,transition+dt*1.32)
  let speed=pace()
  distance+=dt*(3.1+speed*2.3)
  run.shake=Math.max(0,run.shake-dt)
  run.invincible=Math.max(0,run.invincible-dt)
  run.turbo=Math.max(0,run.turbo-dt)
  const level=Math.min(8,Math.floor(run.elapsed/15)+1)
  if(run.stage!==level){
    run.stage=level
    if(toastTime<0)showMessage('NÍVEL '+level,'#ffe170')
    chime(490)
  }
  run.next-=dt
  if(run.next<=0){
    spawn()
    run.next+=1.04-.48*speed
  }
  for(let row of run.rows) {
    row.z+=dt*(.365+.26*speed)
    if(row.z>=1&&!row.passed){
      row.passed=true
      for(let obj of row.pieces)hit(obj)
      if(run.points>best){best=run.points;store('best',best)}
      if(run.lives===0){hud();finish();return}
    }
  }
  run.rows=run.rows.filter(row=>row.z<1.31)
  run.particles=run.particles.filter(p=>p.life>0)
  for(let p of run.particles){
    p.x+=dt*p.dx
    p.y+=dt*p.dy
    p.life-=dt
  }
  toastTime-=dt
  if(toastTime>=-dt)$('toast').style.opacity=clamp(toastTime*4,0,1)
  if(wasTurbo||prevPoints!==run.points||prevLives!==run.lives)hud()
}
function drawRow(row) {
  let p=row.z/(1.93-.93*row.z)
  const y=horizon+(shipY-horizon)*p
  const width=pitch*(.12+.88*p)
  for(const item of row.pieces){
    if(item.gone)continue
    let x=mid+item.lane*width
    const star=item.kind==='star'
    let size=Math.max(8,width*(star ? .5 : .69))
    if(y-size>H)continue
    if(!row.passed){
      ctx.fillStyle='#08062299'
      ctx.beginPath()
      ctx.ellipse(x,y+size*.58,size*.53,size*.125,0,0,TAU)
      ctx.fill()
    }
    if(star){
      glow(ctx,x,y,size*1.18,'#ffce00d4')
      sprite('star',x,y,size*(1+.07*Math.sin(time*9)))
    }else{
      const tail=size*.74
      for(let i=0;i<3;i++){
        let u=(i-1)*size*.18
        strip(x+u,y,x+u-(x-mid)*.06,y-tail*(1+.15*Math.sin(time*22+i*4)),size*.17,'#ff653c99')
      }
      sprite('rock',x,y,size,time*.83+item.lane*1.8)
    }
  }
}
function draw() {
  const menu=mode==='home'||mode==='help'
  const mix=transition*transition*(3-2*transition)
  ctx.save()
  if(!menu&&run.shake>0&&!motion.matches)ctx.translate(Math.round(Math.sin(time*100)*run.shake*12),0)
  drawScene(time,distance,mix,!menu&&run.turbo>0)
  const idle=motion.matches?0:Math.sin(time*2.75)*2
  const size=lerp(Math.min(106,W()*.44),Math.min(72,pitch*.87),mix)
  if(menu){
    craft(mid,shipY+idle,size,0,time,false,false)
  }else{
    const x=mid+run.x*pitch
    if(mix===1) {
      if(run.turbo>0 && !motion.matches) {
        for(let i=1;i<=24;i++){
          let d=(3*time+i*.618)%1
          let angle=i*2.4
          let vx=Math.sin(angle)*W()*.66, vy=Math.cos(angle)*H*.72
          const extent=.55+.43*d
          const cx=mid+vx*extent, cy=horizon+vy*extent
          strip(cx,cy,cx+.12*vx,cy+.12*vy,1,'#a6fcff88')
        }
      }
      ctx.fillStyle='#0e062ca8'
      ctx.beginPath()
      ctx.ellipse(x,shipY+size*.37,size*.46,size*.09,0,0,TAU)
      ctx.fill()
      for(let i=run.rows.length-1;i>=0;i--)if(!run.rows[i].passed)drawRow(run.rows[i])
    }
    craft(x,shipY+idle*.43,size,run.bank,time,run.turbo>0,run.invincible>0)
    for(let row of run.rows)if(row.passed)drawRow(row)
    for(let f of run.particles) {
      ctx.globalAlpha=clamp(f.life*4,0,1)
      ctx.fillStyle=f.color
      if(f.text) {
        ctx.font='10px Arcade, monospace'
        ctx.textAlign='center'
        ctx.lineWidth=3
        ctx.strokeStyle='#170c31'
        const x=clamp(f.x,22,W()-22)
        ctx.strokeText(f.text,x,f.y)
        ctx.fillText(f.text,x,f.y)
      }else ctx.fillRect(Math.round(f.x),Math.round(f.y),3,3)
    }
    ctx.globalAlpha=1
  }
  ctx.restore()
}
function loop(now) {
  const dt=clamp((now-last)/1000,0,.05)
  last=now
  if(mode==='play') {
    time+=dt
    tick(dt)
    draw()
  }else if(mode==='home'&&!motion.matches) {
    time+=dt
    distance+=dt*.52
    draw()
  }
  requestAnimationFrame(loop)
}
resize()
soundUI()
switchMode('home')
loaded.then(()=>{
  draw()
  window.addEventListener('resize',()=>{resize();draw()})
  requestAnimationFrame(loop)
})
