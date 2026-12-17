// A low-resolution landscape, with a separate layer for the moving track.
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d', { alpha: false })
const sky = document.createElement('canvas')
const ink = sky.getContext('2d')
const H = 432, SKY = 270, TAU = 2 * Math.PI
const W = () => canvas.width
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const lerp = (a, b, t) => a + (b - a) * t
const randomizer = seed => () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
const pictures = {}
const loaded = Promise.all(['ship', 'rock', 'star', 'heart'].map(name => {
  const img = pictures[name] = new Image()
  img.src = name + '.png'
  return img.decode()
}))
let twinkles = [], streaks = [], pitch, mid, horizon, shipY
function gradient(c, top, bottom, colors) {
  let g = c.createLinearGradient(0, top, 0, bottom)
  colors.forEach(([pos, color]) => g.addColorStop(pos, color))
  return g
}
function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0,7) + '00')
  c.fillStyle = g
  c.fillRect(x-r, y-r, 2*r, 2*r)
}
function landscape() {
  const rand = randomizer(331)
  let w = W()
  sky.width = w
  sky.height = SKY + 1
  ink.fillStyle = gradient(ink,0,SKY,[
    [0,'#070721'], [.26,'#1c1550'], [.46,'#412185'], [.59,'#8538bc'],
    [.73,'#e650a2'], [.83,'#ff7666'], [1,'#ffb451']
  ])
  ink.fillRect(0,0,w,SKY+1)
  for (let i=0; i<w/3; i++) {
    let x=rand()*w, y=60 + Math.sin(4+x/79)*28 + rand()*75
    glow(ink,x,y,10+rand()*52,rand()>.45?'#b422f30c':'#022ac411')
  }
  twinkles = []
  for(let i=0; i<w*.86; i++){
    let x=rand()*w|0,y=rand()*195|0
    if (rand()<.10) twinkles.push([x,y,rand()*TAU,rand()])
    else {
      ink.fillStyle = ['#b0d9ff','#eacfff','#ffa4e7','#8ba5ff'][i%4]
      ink.globalAlpha = (.3+.7*rand())*(1-y/280)
      ink.fillRect(x,y,1,1)
    }
  }
  ink.globalAlpha=1
  let sun = Math.min(75, w*.255)
  glow(ink,mid,SKY-24,sun*2.4,'#ff7424f5')
  glow(ink,mid,SKY-24,sun*1.28,'#ffbe3efa')
  // Layered cloud banks, with a lit bottom edge.
  function cloud(x,y,r,shade,light) {
    const parts = Array.from({length:16},()=>[rand()*1.8-.9,.05+rand()*.19])
    for(let u=-r;u<=r;u++) {
      let a=u/r
      let h=0
      for (const [b,d] of parts) {
        h=Math.max(h, Math.sqrt(Math.max(0, d*d-(a-b)*(a-b)*.6))*(1-b*b))
      }
      h = Math.floor((h + (1-a*a)*.025)*r)
      if(h<1) continue
      let end=y+Math.floor(r*.026*(1-a*a))
      ink.fillStyle=shade
      ink.fillRect(x+u,y-h,1,h+end-y)
      if(rand()>.18) {
        ink.fillStyle=light
        ink.fillRect(x+u,end-1,1,1)
      }
    }
  }
  for (let i=0;i<42;i++){
    let side = i%2 ? -1 : 1
    let x=Math.floor(mid+side*(sun*.9+rand()*w*.52))
    let y=Math.floor(148 + rand()*72 - 42*Math.abs(x-mid)/w)
    let r=Math.floor((14+rand()*73)*Math.min(1,w/440))
    cloud(x,y,r, y<158?'#5726a7aa':'#a4339f99', y<158?'#c450cf':'#ff7e92')
  }
  for(let i=0;i<210;i++){
    let x=rand()*w|0,y=(rand()*93+147)|0
    ink.fillStyle=['#ffafb877','#ff835577','#ff4c6877','#8e369d66'][i%4]
    ink.fillRect(x,y,1+rand()*w*.08|0,rand()<.76?1:2)
  }
  let sy=SKY-Math.round(sun*.40)
  ink.fillStyle=gradient(ink,sy-sun,SKY,[[0,'#fffec5'],[.35,'#ffdf52'],[.68,'#ff8441'],[1,'#ff3972']])
  for(let y=-sun|0;y<=SKY-sy;y++){
    let d=(y/sun + 1)
    if (d>.50 && (d-.5)%(.13) < (d-.45)*.073)continue
    let r=Math.round(Math.sqrt(Math.max(0,sun*sun-y*y)))
    ink.fillRect(mid-r,sy+y,2*r,1)
  }
  // Subdivided mountain ridges. Light comes from the center of the valley.
  function range(side, anchors, palette, rough, seed) {
    let rnd = randomizer(seed)
    let len=Math.ceil(w*.5), heights=[]
    function edge(x0,y0,x1,y1) {
      if (x1-x0<=1) {heights[x0]=Math.round(y0);return}
      let x=(x0+x1)>>1
      let y=(y0+y1)/2 + (rnd()-.5)*rough*Math.pow(x1-x0,.76)
      edge(x0,y0,x,y)
      edge(x,y,x1,y1)
    }
    const factor=Math.min(1,w/600)*.34+.66
    for(let i=1;i<anchors.length;i++) {
      let [a,b]=anchors[i-1], [u,v]=anchors[i]
      edge(Math.floor(a*len),b*factor,Math.floor(u*len),v*factor)
    }
    const [dark,base,light,rim]=palette
    for (let j=0;j<len;j++){
      let x=mid+side*j, h=heights[j], y=SKY-h
      if(h<=0) continue
      ink.fillStyle=dark
      ink.fillRect(x,y,1,h+1)
      let slope=(h-(heights[Math.max(j-5,0)]||0))/5
      let lit=clamp(slope+.24,0,1)
      let ridge= h*(.12+lit*.53)*(.76+rnd()*.36)
      ink.fillStyle=base
      ink.fillRect(x,y,1,Math.floor(ridge))
      if (lit>.3) {
        let limit=Math.floor(lit*(.18*h+2)*(.5+rnd()))
        ink.fillStyle=light
        ink.fillRect(x,y,1,limit)
        ink.fillStyle=rim
        ink.fillRect(x,y,1,Math.min(3,limit))
      }
      if (lit>.4 && h>7) {
        for(let i=0;i<4;i++){
          let depth=h*rnd()*.65
          ink.fillStyle=i===0?light:base
          ink.fillRect(Math.round(x-side*depth*.7),Math.round(y+depth),2,2)
        }
      }
    }
  }
  for(let s of [-1,1]){
    range(s,[[0,2],[.09,13],[.17,9],[.27,37],[.31,30],[.45,60],[.58,36],[.82,105],[1,84]],
      ['#ae3179','#c23880','#ee4e7e','#ff8e67'],.99,88+s)
    range(s, s<0?[[0,-1],[.12,5],[.26,25],[.32,20],[.49,71],[.57,51],[.74,108],[.91,55],[1,101]]:
      [[0,-1],[.16,10],[.23,28],[.35,21],[.51,66],[.60,55],[.79,120],[.92,80],[1,86]],
      ['#551b76','#792389','#b83295','#fc638d'],.91,522+s)
    range(s,s<0?[[0,-7],[.29,7],[.41,24],[.57,17],[.72,58],[.8,41],[.97,124],[1,108]]:
      [[0,-9],[.22,7],[.37,18],[.43,14],[.66,59],[.77,37],[.87,72],[1,108]],
      ['#251254','#391572','#6d24a0','#c344bd'],1.04,744+s)
    range(s,[[0,-8],[.37,0],[.54,16],[.62,11],[.82,42],[.9,36],[1,69]],
      ['#100c36','#1c1049','#3e1974','#772d96'],.87,9+s)
  }
  // Pinpricks of city lights along the foothills
  for(let side of [-1,1]){
    for(let i=0; i<w/3; i++){
      let u=rand(), x=mid+side*(.055+u*.445)*w|0
      let h=Math.floor(rand()*(4+u*10))
      ink.fillStyle= u>.35?'#100b31':'#45165b'
      ink.fillRect(x, SKY-h, 3,h+1)
      if(rand()>.4){
        ink.fillStyle=['#f063cd','#958fff','#ff956d'][i%3]
        ink.fillRect(x, SKY-h+1,1,1)
      }
    }
  }
  glow(ink,mid,SKY,48,'#ff80948c')
  streaks = Array.from({length:22},()=>[rand(),rand(),rand()])
}
function resize() {
  canvas.height=H
  canvas.width=Math.max(1,2*Math.round(H*innerWidth/innerHeight/2))
  ctx.imageSmoothingEnabled=false
  mid=W()/2
  pitch=Math.min(H*.203,W()*.18)
  landscape()
}
function strip(x1,y1,x2,y2,size,color) {
  ctx.strokeStyle=color
  ctx.lineWidth=size
  ctx.beginPath()
  ctx.moveTo(x1,y1)
  ctx.lineTo(x2,y2)
  ctx.stroke()
}
function skyLights(t) {
  for(const [x,y,d,s] of twinkles){
    const lum=Math.sin(t*2+d)
    const size=s>.82?2:1
    ctx.globalAlpha=.68+.30*lum
    ctx.fillStyle=s<.5?'#eacfff':'#96edff'
    if(lum>.05) {
      ctx.fillRect(x-size,y,size*2+1,1)
      ctx.fillRect(x,y-size,1,size*2+1)
    }
    ctx.fillStyle='#fff'
    ctx.fillRect(x,y,1,1)
  }
  ctx.globalAlpha=1
  for (let i=0;i<3;i++) {
    let p=(t*.34+i*.41+.1)%1
    if(p>.32)continue
    let x=Math.floor(W()*[.29,.99,.75][i]-p*186)
    let y=Math.floor(11+38*i+p*109)
    for(let j=0;j<40;j++){
      ctx.globalAlpha=(1-j/40)*Math.sin(p*9.8)
      ctx.fillStyle=j<3?'#fffaff':'#ff8fee'
      ctx.fillRect(x+j,y-Math.round(.58*j),1,j<5?2:1)
    }
    ctx.globalAlpha=1
  }
}
function road(distance, play, turbo) {
  let w=W(), h=H-horizon, depth=lerp(100,H*.815-horizon,play)
  ctx.fillStyle=gradient(ctx,horizon,H,[[0,'#7a216a'],[.13,'#381759'],[.65,'#160d35'],[1,'#0b0922']])
  ctx.fillRect(0,horizon,w,h)
  let band= k => pitch*k*(.12+.88*h/depth)
  function trapezoid(a,b,color) {
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.moveTo(mid+a*pitch*.12,horizon)
    ctx.lineTo(mid+b*pitch*.12,horizon)
    ctx.lineTo(mid+band(b),H)
    ctx.lineTo(mid+band(a),H)
    ctx.fill()
  }
  trapezoid(-2.5,2.5,'#0b092456')
  for(let i=-16.5;i<=16.5;i++) {
    const edge=Math.abs(i)===2.5
    let c=edge?'#ff43bf':Math.abs(i)<2.5?'#9357ff':'#c432c3'
    if(turbo)c='#43fff0'
    ctx.globalAlpha=edge ? .9 : .57
    strip(mid+i*pitch*.12,horizon,mid+band(i),H,edge?1.7:.76,c)
    if(edge) {
      ctx.globalAlpha=.24
      strip(mid+i*pitch*.12,horizon,mid+band(i),H,5,c)
      strip(mid+i*pitch*.12,horizon,mid+band(i*1.05),H,1,c)
    }
  }
  ctx.globalAlpha=1
  for(let i=0; i<17; i++){
    let p=(i+distance%1)/17
    let y=horizon+Math.floor(h*.164*p/(1.159-p))
    ctx.fillStyle=turbo?'#17aebb':'#9d2da8'
    ctx.fillRect(0,y,w,1)
  }
  ctx.fillStyle=gradient(ctx,horizon,horizon+26,[[0,'#ff69a3aa'],[1,'#fc66a000']])
  ctx.fillRect(0,horizon,w,26)
  glow(ctx,mid,horizon,57,'#ff8648aa')
  for(let [x,a,b] of streaks) {
    let p=(distance*.08+b)%1, y=horizon+p*p*h
    let dx=(x<.5?-1:1)*(2.6+a*3.4)*pitch
    let start=mid+dx*(.12+.88*(y-horizon)/depth)
    strip(start,y,start+dx*.09*p,y+depth*.10*p,1.6,p>.4?'#ff72d6':'#b44ca7')
  }
}
function drawScene(time, distance, play, turbo) {
  horizon=Math.round(lerp(SKY,Math.round(.35*H),play))
  shipY=lerp(.555,.815,play)*H
  const offset=horizon-SKY
  ctx.drawImage(sky,0,offset)
  ctx.save()
  ctx.translate(0,offset)
  skyLights(time)
  ctx.restore()
  road(distance,play,turbo)
}
function sprite(name,x,y,w,rotation=0) {
  const img=pictures[name]
  const h=Math.round(w*img.height/img.width)
  ctx.save()
  ctx.translate(Math.round(x),Math.round(y))
  if(rotation)ctx.rotate(rotation)
  ctx.drawImage(img,-Math.round(w/2),-Math.round(h/2),Math.round(w),h)
  ctx.restore()
}
function craft(x,y,size,bank,t,boost,flash) {
  let u=size/85
  ctx.save()
  ctx.translate(Math.round(x),Math.round(y))
  ctx.rotate(bank*.143)
  ctx.scale(u*(1-.11*Math.abs(bank)),u)
  if(flash)ctx.globalAlpha=.45+.35*Math.sin(t*40)
  for(let i=-1; i<=1; i++){
    let ex=i*17,ey=i?19:24
    let len=(i?11:16)*(boost?2.4:1)+Math.round(Math.sin(t*44+i)*2)
    glow(ctx,ex,ey+5,16,boost?'#ff9d40e0':'#199dffe0')
    for(let j=0;j<len;j++){
      let r=Math.ceil((1-j/len)*5)
      ctx.fillStyle=boost?'#ff4d2d':'#4153ff'
      ctx.fillRect(ex-r,ey+j,r*2+1,1)
      if(r>1){
        ctx.fillStyle=boost?'#ffb823':'#22eaff'
        ctx.fillRect(ex-r+1,ey+j,r*2-1,1)
      }
      if(r>3) {
        ctx.fillStyle='#fff'
        ctx.fillRect(ex-2,ey+j,5,1)
      }
    }
  }
  ctx.drawImage(pictures.ship,-42,-27)
  if(boost||flash){
    ctx.strokeStyle=boost?'#93ffff':'#ffd4fd'
    ctx.lineWidth=1.5
    ctx.beginPath()
    ctx.arc(0,3,46+Math.sin(t*9)*1.5,0,TAU)
    ctx.stroke()
  }
  ctx.restore()
}
