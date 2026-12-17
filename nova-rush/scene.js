const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d', { alpha: true })
const H = 432, TAU = 2 * Math.PI
const W = () => canvas.width
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const lerp = (a, b, t) => a + (b - a) * t
const pictures = {}
const car = document.getElementById('uno')
const loaded = Promise.all(['rock', 'star', 'heart'].map(name => {
  const img = pictures[name] = new Image()
  img.src = name + '.png'
  return img.decode()
}).concat(car.decode()))
let pitch, mid, horizon, carY
function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0,7) + '00')
  c.fillStyle = g
  c.fillRect(x-r, y-r, 2*r, 2*r)
}
function resize() {
  canvas.height=H
  canvas.width=Math.max(1,2*Math.round(H*innerWidth/innerHeight/2))
  ctx.imageSmoothingEnabled=false
  mid=W()/2
  pitch=Math.min(H*.203,W()*.18)
}
function strip(x1,y1,x2,y2,size,color) {
  ctx.strokeStyle=color
  ctx.lineWidth=size
  ctx.beginPath()
  ctx.moveTo(x1,y1)
  ctx.lineTo(x2,y2)
  ctx.stroke()
}
const street=document.getElementById('street')
function drawScene(time, distance, play, turbo) {
  ctx.clearRect(-10,0,W()+20,H)
  street.style.transform='scale('+(1+.22*play)+')'
  horizon=H*lerp(.515,.408,play)
  carY=H*lerp(.59,.815,play)
  if(!play)return
  // Project the markings with the same depth curve as the pickups.
  ctx.save()
  ctx.globalAlpha=play
  const depth=carY-horizon
  for(let i=0;i<10;i++){
    const z=(i+distance%1)*.126
    const near=z+.046
    const p=z/(1.93-.93*z), q=near/(1.93-.93*near)
    for(let lane=-1.5;lane<=1.5;lane++){
      strip(mid+lane*pitch*(.12+.88*p),horizon+depth*p,
            mid+lane*pitch*(.12+.88*q),horizon+depth*q,
            .45+1.5*p,turbo?'#80ffff':'#fff9eaa8')
    }
  }
  ctx.restore()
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
function drawCar(x,y,size,bank,t,boost,flash) {
  const height=size*car.naturalHeight/car.naturalWidth
  const ground=y+height*.466
  ctx.save()
  ctx.translate(x,ground)
  ctx.scale(size/100,size/100)
  ctx.fillStyle='#08041bc9'
  ctx.beginPath()
  ctx.ellipse(-2,-1,49,6,0,0,TAU)
  ctx.fill()
  ctx.scale(1,.16)
  glow(ctx,0,7,55,boost?'#00ffffef':'#08061ccc')
  ctx.restore()
  if(boost||flash){
    ctx.strokeStyle=boost?'#93ffff':'#ffd4fd'
    ctx.lineWidth=1.5
    ctx.beginPath()
    ctx.ellipse(x,y,size*.56,size*.44,0,0,TAU)
    ctx.stroke()
  }
  // Match the camera shake and steering without lowering the photo resolution.
  const dx=(x+ctx.getTransform().e-mid)*100/size
  const dy=(y-H/2)*100/height
  car.style.width=(size/W()*100)+'%'
  car.style.transform='translate('+(dx-50)+'%,'+(dy-50)+'%) rotate('+(bank*3)+'deg)'
  car.style.opacity=flash ? .60+.28*Math.sin(t*40) : 1
}
