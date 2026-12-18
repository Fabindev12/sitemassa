"""Uno Macquemm • Mini Dev. Executado no navegador pelo Brython."""
from browser import document as doc, window as win

canvas = doc.select_one('canvas')
ctx = canvas.getContext('2d')
painel = doc.select_one('dialog')
carro = doc['uno']
pneu = doc.select_one('#rules img[src="pneu.png"]')
galao = doc.select_one('#power img')
seno = win.Math.sin
sorte = win.Math.random
TAU = 6.283185307
H = 432
modo = 'home'
audio = None
segurando = None
reduzir = win.matchMedia('(prefers-reduced-motion: reduce)').matches
# Carrega uma vez e reutiliza o áudio em todas as coletas.
grito = None
tocando = None


def receber(buffer):
    global grito
    grito = buffer


def carregar(dados):
    audio.decodeAudioData(dados, receber)


def ktchau(ritmo):
    global tocando
    if mudo or audio is None:
        return
    if grito is None:
        nota(660, .14, .045, 0, 'square')
        return
    if tocando is not None:
        tocando.stop()
    tocando = audio.createBufferSource()
    tocando.buffer = grito
    # O grito acompanha a velocidade para terminar antes do próximo galão.
    tocando.playbackRate.value = max(1, grito.duration / (1.0 - .47 * ritmo))
    volume = audio.createGain()
    volume.gain.value = .62
    tocando.connect(volume)
    volume.connect(audio.destination)
    tocando.start()




def ler(chave, padrao):
    try:
        return win.localStorage.getItem('nova.' + chave) or padrao
    except Exception:
        return padrao


def salvar(chave, valor):
    try:
        win.localStorage.setItem('nova.' + chave, str(valor))
    except Exception:
        pass


recorde = int(ler('best', '0'))
mudo = ler('mute', 'false') == 'true'


def ligar():
    global audio
    if not mudo and hasattr(win, 'AudioContext'):
        if audio is None:
            audio = win.AudioContext.new()
            win.fetch("ktchau.wav?v=original").then(lambda resposta: resposta.arrayBuffer()).then(carregar)
        audio.resume()


def nota(freq, dur=.16, volume=.06, atraso=0, onda='triangle', fim=None):
    if mudo or audio is None:
        return
    agora = audio.currentTime + atraso
    osc = audio.createOscillator()
    ganho = audio.createGain()
    osc.type = onda
    osc.frequency.setValueAtTime(freq, agora)
    osc.frequency.exponentialRampToValueAtTime(fim or freq, agora + dur)
    ganho.gain.setValueAtTime(volume, agora)
    ganho.gain.exponentialRampToValueAtTime(.0001, agora + dur)
    osc.connect(ganho)
    ganho.connect(audio.destination)
    osc.start(agora)
    osc.stop(agora + dur + .01)


def icone(nome, ativo, texto):
    doc[nome].classList.toggle('alt', ativo)
    doc[nome].title = texto
    doc[nome].setAttribute('aria-label', texto)


def som(evento=None):
    global mudo
    if evento is not None:
        mudo = not mudo
        if mudo and tocando is not None:
            tocando.stop()
        salvar('mute', str(mudo).lower())
        ligar()
        nota(520)
    icone('audio', mudo, 'Ligar som' if mudo else 'Desligar som')


def tela(evento):
    if doc.fullscreenElement:
        doc.exitFullscreen()
    elif doc.fullscreenEnabled:
        doc.documentElement.requestFullscreen()


def limitar(x, menor, maior):
    return min(maior, max(menor, x))


class Partida:
    def __init__(self):
        self.tempo = self.pontos = self.galoes = self.turbo = 0
        self.faixa = self.x = self.inclinacao = self.protecao = 0
        self.batida = self.ritmo = self.distancia = self.ultima = 0
        self.total = self.aviso = self.repetir = 0
        self.ondas = []
        self.efeitos = []
        self.proxima = .35
        self.vidas = 3
        self.nivel = 1
        self.anterior = recorde

    def nova_onda(self, ritmo):
        # Sempre existe um caminho seguro até o próximo galão.
        if self.total and sorte() > .18:
            passo = 1 if sorte() < .5 else -1
            if abs(self.ultima + passo) > 2:
                passo = -passo
            self.ultima += passo
        livres = [i for i in range(-2, 3) if i != self.ultima]
        quantidade = 1 if self.total < 2 else 1 + self.total % 2
        if self.total >= 8:
            quantidade = 2 + int(sorte() < ritmo * .82)
        itens = {self.ultima: True}
        for _ in range(quantidade):
            itens[livres.pop(int(sorte() * len(livres)))] = False
        self.ondas.append([0, itens])
        self.total += 1

    def mensagem(self, texto):
        doc['toast'].textContent = texto
        self.aviso = 1.1

    def colisao(self, itens):
        global recorde
        for faixa, premio in list(itens.items()):
            if abs(self.x - faixa) > (.55 if premio else .44):
                continue
            if premio:
                self.galoes += 1
                self.pontos += 100
                ktchau(min(1, self.tempo / 105))
                if self.galoes % 10 == 0:
                    self.turbo = 5
                    self.protecao = 0
                    self.mensagem('TURBO!')
                    nota(260, .52, .12, fim=1400)
            elif self.turbo:
                self.pontos += 50
                nota(320, .2, fim=70)
            elif not self.protecao:
                self.vidas -= 1
                self.protecao = 1.6
                self.mensagem('-1 VIDA')
                nota(155, .36, .1, 0, 'sawtooth', 28)
            else:
                continue
            del itens[faixa]
            self.efeitos.append([faixa, .65, '+100' if premio else '+50' if self.turbo else ''])
            if self.pontos > recorde:
                recorde = self.pontos
                salvar('best', recorde)
            placar()
            if not self.vidas:
                mudar('end')
                for i, n in enumerate([392, 330, 262, 196]):
                    nota(n, .45, .06, i * .16)
            break

    def atualizar(self, dt):
        self.tempo += dt
        ritmo = min(1, self.tempo / 105)
        self.distancia += dt * (3.1 + ritmo * 2.3)
        if segurando:
            self.repetir -= dt
            if self.repetir <= 0:
                mover(segurando[0])
                self.repetir = .15
        delta = self.faixa - self.x
        self.x += limitar(delta, -9 * dt, 9 * dt)
        self.inclinacao += (limitar(delta * 3, -1, 1) - self.inclinacao) * min(1, dt * 17)
        self.protecao = max(0, self.protecao - dt)
        if self.turbo:
            self.turbo = max(0, self.turbo - dt)
            placar()
        self.aviso -= dt
        doc['toast'].style.opacity = limitar(self.aviso * 4, 0, 1)
        nivel = min(8, 1 + int(self.tempo / 15))
        if nivel != self.nivel:
            self.nivel = nivel
            if self.aviso < 0:
                self.mensagem('NÍVEL ' + str(nivel))
        self.batida -= dt
        if self.batida <= 0:
            self.batida += .142 - ritmo * .023
            i = self.ritmo
            base = [110, 87.31, 130.81, 98][i // 16 % 4]
            if i % 2 == 0:
                nota(base, .26)
            if i % 4 == 0:
                nota(136, .16, .09, onda='sine', fim=32)
            if i % 2 or self.turbo:
                nota(base * [2,3,4,5,6,4,3,4][i % 8], .23, .02, onda='square')
            self.ritmo += 1
        self.proxima -= dt
        if self.proxima <= 0:
            self.nova_onda(ritmo)
            self.proxima += 1.04 - .48 * ritmo
        for onda in self.ondas:
            antes = onda[0]
            onda[0] += dt * (.365 + .26 * ritmo)
            if antes < 1 <= onda[0]:
                self.colisao(onda[1])
        self.ondas = [o for o in self.ondas if o[0] < 1.31]
        for efeito in self.efeitos:
            efeito[1] -= dt
        self.efeitos = [e for e in self.efeitos if e[1] > 0]


j = Partida()


def placar():
    doc['score'].textContent = str(j.pontos).zfill(6)
    for i, img in enumerate(doc.select('#lives img')):
        img.classList.toggle('lost', i >= j.vidas)
    doc['lives'].setAttribute('aria-label', f'{j.vidas} vidas')
    doc['power'].classList.toggle('turbo', j.turbo > 0)
    doc['powerText'].textContent = 'TURBO' if j.turbo else f'{j.galoes % 10}/10'
    carga = j.turbo * 20 if j.turbo else j.galoes % 10 * 10
    doc.select_one('#meter i').style.clipPath = f'inset(0 {100-carga}% 0 0)'


def mudar(novo):
    global modo, segurando
    modo = novo
    segurando = None
    doc.body.setAttribute('data-mode', novo)
    if painel.open:
        painel.close()
    menu = novo in ('home', 'help')
    for nome in ('home', 'best'):
        doc[nome].hidden = not menu
    for nome in ('scoreboard', 'power'):
        doc[nome].hidden = menu
    for nome in ('steer', 'pause', 'toast'):
        doc[nome].hidden = novo != 'play'
    doc['record'].textContent = str(recorde).zfill(6)
    if novo in ('play', 'home'):
        doc.activeElement.blur()
        return
    doc['heading'].textContent = {'help':'COMO JOGAR','end':'FIM DE JOGO','pause':'JOGO PAUSADO'}[novo]
    doc['action'].textContent = {'help':'JOGAR','end':'JOGAR DE NOVO','pause':'CONTINUAR'}[novo]
    doc['rules'].hidden = not menu
    doc['result'].hidden = menu
    doc['points'].textContent = str(j.pontos).zfill(6)
    unidade = 'galão' if j.galoes == 1 else 'galões'
    doc['stats'].textContent = f'{j.galoes} {unidade} • {int(j.tempo)} s • Nível {j.nivel}'
    doc['high'].textContent = 'NOVO RECORDE!' if novo == 'end' and recorde > j.anterior else 'RECORDE ' + str(recorde).zfill(6)
    painel.showModal()
    painel.scrollTop = 0


def iniciar(evento=None):
    global j
    ligar()
    if modo != 'pause':
        j = Partida()
        doc['toast'].textContent = ''
        nota(392)
        nota(784, atraso=.13)
    placar()
    mudar('play')


def pausar(evento=None):
    if modo == 'play':
        mudar('pause')


def cancelar(ev):
    ev.preventDefault()
    if modo == 'pause':
        iniciar()
    else:
        mudar('home')


def mover(direcao):
    j.faixa = limitar(j.faixa + direcao, -2, 2)
    nota(166, .078, .03, fim=280)


def pressionar(direcao, chave):
    global segurando
    segurando = (direcao, chave)
    j.repetir = .29
    mover(direcao)


def soltar(chave):
    global segurando
    if segurando and segurando[1] == chave:
        segurando = None


def toque(ev):
    if modo == 'play' and ev.button == 0:
        ev.preventDefault()
        ev.currentTarget.setPointerCapture(ev.pointerId)
        pressionar(-1 if ev.clientX < win.innerWidth / 2 else 1, ev.pointerId)


def teclado(ev):
    if ev.repeat or ev.ctrlKey or ev.altKey or ev.metaKey:
        return
    tecla = ev.code
    direcoes = {'ArrowLeft':-1,'KeyA':-1,'ArrowRight':1,'KeyD':1}
    if tecla in direcoes and modo == 'play':
        ev.preventDefault()
        pressionar(direcoes[tecla], tecla)
    elif tecla == 'KeyM':
        som(ev)
    elif tecla == 'KeyF':
        tela(ev)
    elif tecla == 'Escape' and modo == 'play':
        ev.preventDefault()
        pausar()
    elif tecla == 'KeyP' or (tecla in ('Enter','Space') and doc.activeElement.tagName != 'BUTTON'):
        ev.preventDefault()
        if modo == 'play':
            pausar()
        elif modo == 'pause' or tecla != 'KeyP':
            iniciar()


def ajustar(ev=None):
    global largura, meio, faixa
    largura = 2 * round(H * win.innerWidth / win.innerHeight / 2)
    canvas.setAttribute('width', str(largura))
    canvas.setAttribute('height', str(H))
    meio = largura / 2
    faixa = min(H * .203, largura * .18)


def profundidade(z):
    return z / (1.93 - .93 * z)


def oval(x, y, rx, ry, cor, borda=False):
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU)
    if borda:
        ctx.strokeStyle = cor
        ctx.lineWidth = 1.5
        ctx.stroke()
    else:
        ctx.fillStyle = cor
        ctx.fill()


def desenhar():
    menu = modo in ('home', 'help')
    p = 0 if menu else min(1, j.tempo * 1.32)
    p = p * p * (3 - 2 * p)
    ctx.clearRect(0, 0, largura, H)
    doc['street'].style.transform = f'scale({1 + .22*p})'
    topo = H * (.515 - .107 * p)
    y = H * (.59 + .225 * p)
    fundo = y - topo
    tam = min(160, largura * .66) * (1-p) + min(84, faixa * .96) * p
    x = meio if menu else meio + j.x * min(faixa, (meio - tam * .52) / 2)
    altura = tam * carro.naturalHeight / (carro.naturalWidth or 880)
    giro = 0 if menu or reduzir else j.inclinacao * 3
    carro.style.width = f'{tam/largura*100}%'
    carro.style.transform = f'translate({(x-meio)*100/tam-50}%,{(y-H/2)*100/altura-50}%) rotate({giro}deg)'
    carro.style.opacity = .62 + .26*seno(j.tempo*38) if not menu and j.protecao and not reduzir else 1
    if p:
        ctx.globalAlpha = p
        ctx.strokeStyle = '#80ffff' if j.turbo else '#fff9eaa8'
        for i in range(10):
            z = (i + j.distancia % 1) * .126
            a, b = profundidade(z), profundidade(z + .046)
            ctx.lineWidth = .45 + 1.5 * a
            ctx.beginPath()
            for pista in (-1.5, -.5, .5, 1.5):
                dx = pista * faixa
                ctx.moveTo(meio + dx*(.12+.88*a), topo + fundo*a)
                ctx.lineTo(meio + dx*(.12+.88*b), topo + fundo*b)
            ctx.stroke()
        ctx.globalAlpha = 1
    oval(x, y + altura*.46, tam*.49, tam*.06, '#08041bc9')
    if menu:
        return
    if j.turbo or j.protecao:
        oval(x, y, tam*.56, tam*.44, '#93ffff' if j.turbo else '#ffd4fd', True)
    if p < 1:
        return
    for z, itens in reversed(j.ondas):
        d = profundidade(z)
        espaco = faixa * (.12 + .88*d)
        cy = topo + fundo*d
        for pista, premio in itens.items():
            cx = meio + pista * espaco
            lado = max(8, espaco * .7)
            oval(cx, cy + lado*.51, lado*.47, lado*.11, '#08062288')
            ctx.save()
            ctx.translate(cx, cy)
            if premio:
                ctx.shadowColor = '#ffee33'
                ctx.shadowBlur = lado * .32
                ctx.drawImage(galao, -lado*.38, -lado*.6, lado*.80, lado*1.1)
            else:
                if not reduzir:
                    ctx.rotate(j.tempo * 2.8 + pista)
                ctx.drawImage(pneu, -lado/2, -lado/2, lado, lado)
            ctx.restore()
    for pista, vida, texto in j.efeitos:
        cx = limitar(meio+pista*faixa, 22, largura-22)
        ctx.fillStyle = '#ffed62' if texto else '#ff8553'
        ctx.globalAlpha = min(1, vida*4)
        if not reduzir:
            for n in range(12):
                r = (.65-vida)*(45+n*5)
                ctx.fillRect(cx+r*seno(n*2.4), y+r*seno(n*2.4+1.57), 3, 3)
        ctx.font = '10px Arcade, monospace'
        ctx.textAlign = 'center'
        ctx.lineWidth = 3
        ctx.strokeStyle = '#170c31'
        ctx.strokeText(texto, cx, y-65+48*vida)
        ctx.fillText(texto, cx, y-65+48*vida)
    ctx.globalAlpha = 1


ultimo = 0
anterior = None


def quadro(agora):
    global ultimo, anterior
    dt = limitar((agora - ultimo)/1000, 0, .05)
    ultimo = agora
    if modo == 'play':
        j.atualizar(dt)
    estado = (modo, largura, j.tempo)
    if estado != anterior:
        desenhar()
        anterior = estado
    win.requestAnimationFrame(quadro)


doc['start'].bind('click', iniciar)
doc['action'].bind('click', iniciar)
doc['help'].bind('click', lambda ev: mudar('help'))
doc['back'].bind('click', lambda ev: mudar('home'))
doc['pause'].bind('click', pausar)
doc['audio'].bind('click', som)
doc['full'].hidden = not doc.fullscreenEnabled
doc['full'].bind('click', tela)
doc.bind('fullscreenchange', lambda ev: icone('full', bool(doc.fullscreenElement),
         'Sair da tela cheia' if doc.fullscreenElement else 'Tela cheia'))
painel.bind('cancel', cancelar)
win.bind('resize', ajustar)
win.bind('blur', pausar)
doc.bind('visibilitychange', lambda ev: pausar() if doc.hidden else None)
doc.bind('keydown', teclado)
doc.bind('keyup', lambda ev: soltar(ev.code))
for alvo in (canvas, doc['left'], doc['right']):
    alvo.bind('pointerdown', toque)
    alvo.bind('lostpointercapture', lambda ev: soltar(ev.pointerId))
    alvo.bind('contextmenu', lambda ev: ev.preventDefault())
doc['left'].bind('click', lambda ev: mover(-1) if not ev.detail else None)
doc['right'].bind('click', lambda ev: mover(1) if not ev.detail else None)
ajustar()
som()
mudar('home')
win.requestAnimationFrame(quadro)
