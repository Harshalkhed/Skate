import * as THREE from 'three'
import { Skater }          from './Skater.js'
import { TrackGenerator } from './TrackGenerator.js'
import { ParticleSystem }  from './ParticleSystem.js'

// ── Constants ──────────────────────────────────────────────────────────────────
const BASE_SPEED  = 12
const MAX_SPEED   = 32
const ACCEL_RATE  = 0.010   // per meter
const HIT_ZONE_Z  = 0.9     // collision window depth
const COMBO_DECAY = 2.2     // seconds

const TRICK_PTS   = { ollie:50, kickflip:180, heelflip:180, coin:80 }
const MAX_COMBO   = 8

const STATE = { TITLE:'title', PLAYING:'playing', PAUSED:'paused', DEAD:'dead' }

// ── Screen Shake ───────────────────────────────────────────────────────────────
class Screenshake {
  constructor(camera) { this.camera = camera; this._t = 0; this._mag = 0; this._origin = camera.position.clone() }
  shake(mag = 0.18, dur = 0.25) { this._mag = mag; this._t = dur }
  update(dt) {
    if (this._t <= 0) return
    this._t -= dt
    const s = this._mag * (this._t > 0 ? Math.random() - 0.5 : 0)
    this.camera.position.x += s
    this.camera.position.y += s * 0.5
  }
}

// ── Speed Lines (canvas overlay) ──────────────────────────────────────────────
class SpeedLines {
  constructor() {
    this.canvas  = document.getElementById('speed-lines')
    this.ctx     = this.canvas.getContext('2d')
    this.lines   = Array.from({length:30}, () => this._newLine())
    this._resize()
    window.addEventListener('resize', () => this._resize())
  }
  _resize() {
    this.canvas.width  = window.innerWidth
    this.canvas.height = window.innerHeight
  }
  _newLine() {
    return {
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      len: 30 + Math.random() * 80,
      speed: 400 + Math.random() * 600,
      alpha: Math.random() * 0.4 + 0.05
    }
  }
  update(dt, speedFraction) {
    if (speedFraction < 0.3) { this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height); return }
    this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height)
    this.ctx.strokeStyle = 'rgba(255,255,255,'
    for (const l of this.lines) {
      l.y += l.speed * dt * speedFraction
      if (l.y > this.canvas.height + l.len) { Object.assign(l, this._newLine()); l.y = -l.len }
      this.ctx.beginPath()
      this.ctx.strokeStyle = `rgba(255,255,255,${l.alpha * speedFraction})`
      this.ctx.lineWidth = 1
      this.ctx.moveTo(l.x, l.y)
      this.ctx.lineTo(l.x + 1, l.y + l.len * speedFraction)
      this.ctx.stroke()
    }
  }
}

// ── Game ───────────────────────────────────────────────────────────────────────
class Game {
  constructor() {
    this.state       = STATE.TITLE
    this.score       = 0
    this.distance    = 0
    this.speed       = BASE_SPEED
    this.combo       = 1
    this.comboTimer  = 0
    this.trickCD     = 0
    this._deadTimer  = 0
    this.highScore   = +localStorage.getItem('skhi') || 0

    this._initRenderer()
    this._initScene()
    this._initSystems()
    this._initHUD()
    this._initInput()
    this._loop()
  }

  // ── Renderer ─────────────────────────────────────────────────────────────────
  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference:'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.setSize(innerWidth, innerHeight)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type    = THREE.PCFSoftShadowMap
    this.renderer.toneMapping       = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    this.renderer.outputColorSpace   = THREE.SRGBColorSpace
    document.getElementById('c').appendChild(this.renderer.domElement)
    window.addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(innerWidth, innerHeight)
    })
  }

  // ── Scene ────────────────────────────────────────────────────────────────────
  _initScene() {
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x08080f)
    this.scene.fog = new THREE.FogExp2(0x08080f, 0.028)

    this.camera = new THREE.PerspectiveCamera(60, innerWidth/innerHeight, 0.1, 80)
    this.camera.position.set(0, 3.0, 6.8)
    this.camera.lookAt(0, 0.9, -1)

    this._shake = new Screenshake(this.camera)

    // Lighting
    const hemi = new THREE.HemisphereLight(0x1a2050, 0x060608, 0.7)
    this.scene.add(hemi)

    this._sun = new THREE.DirectionalLight(0xfff5e0, 1.9)
    this._sun.position.set(5, 14, 8)
    this._sun.castShadow = true
    this._sun.shadow.mapSize.set(1024, 1024)
    this._sun.shadow.camera.left  = -7;  this._sun.shadow.camera.right = 7
    this._sun.shadow.camera.top   =  7;  this._sun.shadow.camera.bottom= -7
    this._sun.shadow.camera.near  = 0.5; this._sun.shadow.camera.far   = 35
    this._sun.shadow.bias = -0.001
    this.scene.add(this._sun)

    const fill = new THREE.DirectionalLight(0x3355cc, 0.4)
    fill.position.set(-5, 8, 4); this.scene.add(fill)

    const back = new THREE.DirectionalLight(0xff4400, 0.25)
    back.position.set(0, 3, -10); this.scene.add(back)
  }

  // ── Systems ──────────────────────────────────────────────────────────────────
  _initSystems() {
    this.track     = new TrackGenerator(this.scene)
    this.skater    = new Skater(this.scene)
    this.particles = new ParticleSystem(this.scene)
    this.speedLines = new SpeedLines()
    this.skater.lane = 1
  }

  // ── HUD wiring ───────────────────────────────────────────────────────────────
  _initHUD() {
    this._scoreEl   = document.getElementById('score-val')
    this._distEl    = document.getElementById('dist-val')
    this._hiEl      = document.getElementById('hi-val')
    this._trickEl   = document.getElementById('trick-pop')
    this._comboEl   = document.getElementById('combo-pop')
    this._speedBar  = document.getElementById('speed-bar')
    this._dots      = [0,1,2].map(i => document.getElementById(`dot${i}`))
    this._flipZone  = document.getElementById('flip-zone')
    this._pauseBtn  = document.getElementById('btn-pause')
    this._pauseScoreEl = document.getElementById('pause-score')
    this._pauseDistEl  = document.getElementById('pause-dist')
    this._pauseSpeedEl = document.getElementById('pause-speed')
    this._pauseBestEl  = document.getElementById('pause-best')
    this._setHi(this.highScore)
    this._updateDots()
    // title screen starts visible (no 'hidden' class in HTML), over screen starts hidden
  }

  // ── Input ─────────────────────────────────────────────────────────────────────
  _initInput() {
    // Keys
    window.addEventListener('keydown', e => {
      if (!e.repeat) this._onKey(e.code)
    })

    // Touch
    let tx=0, ty=0, tt=0
    window.addEventListener('touchstart', e => {
      tx = e.touches[0].clientX; ty = e.touches[0].clientY; tt = Date.now()
    }, {passive:true})
    window.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - tx
      const dy = e.changedTouches[0].clientY - ty
      const dt = Date.now() - tt
      if (dt > 350) return
      if (Math.abs(dx) < 15 && Math.abs(dy) < 15) { this._onKey('Space'); return }
      if (Math.abs(dx) > Math.abs(dy))
        this._onKey(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
      else
        this._onKey(dy > 0 ? 'ArrowDown' : 'Space')
    }, {passive:true})

    // Buttons
    document.getElementById('btn-play').onclick   = () => this._startGame()
    document.getElementById('btn-retry').onclick  = () => this._startGame()
    document.getElementById('btn-menu').onclick   = () => {
      this._showScreen('screen-title'); this.state = STATE.TITLE
    }
    document.getElementById('btn-pause').onclick  = () => this._pause()
    document.getElementById('btn-resume').onclick = () => this._resume()
    document.getElementById('btn-exit-menu').onclick = () => {
      this._resume()
      this._showScreen('screen-title')
      this.state = STATE.TITLE
    }
  }

  _onKey(code) {
    if (code === 'Escape' || code === 'KeyP') {
      if (this.state === STATE.PLAYING) { this._pause(); return }
      if (this.state === STATE.PAUSED)  { this._resume(); return }
    }
    if (this.state === STATE.PAUSED) return
    if (this.state !== STATE.PLAYING) {
      if (code === 'Space' || code === 'ArrowUp') this._startGame()
      return
    }
    switch(code) {
      case 'ArrowLeft': case 'KeyA':
        this.skater.moveLeft(); this._updateDots(); break
      case 'ArrowRight': case 'KeyD':
        this.skater.moveRight(); this._updateDots(); break
      case 'Space': case 'ArrowUp': case 'KeyW':
        if (!this.skater.isJumping) { this.skater.jump(); this._scoreTrick('ollie') }
        break
      case 'ArrowDown': case 'KeyS':
        this.skater.slide(); break
      case 'KeyQ':
        if (this.skater.isJumping && this.trickCD <= 0) {
          this.skater.kickflip(); this._scoreTrick('kickflip'); this.trickCD = 0.25
        }
        break
      case 'KeyE':
        if (this.skater.isJumping && this.trickCD <= 0) {
          this.skater.heelflip(); this._scoreTrick('heelflip'); this.trickCD = 0.25
        }
        break
    }
  }

  // ── Pause / Resume ────────────────────────────────────────────────────────────
  _pause() {
    if (this.state !== STATE.PLAYING) return
    this.state = STATE.PAUSED
    if (this._pauseBtn)      this._pauseBtn.classList.remove('visible')
    if (this._flipZone)      this._flipZone.classList.remove('air')
    // populate panel stats
    if (this._pauseScoreEl) this._pauseScoreEl.textContent = Math.floor(this.score).toLocaleString()
    if (this._pauseDistEl)  this._pauseDistEl.textContent  = Math.floor(this.distance) + 'm'
    if (this._pauseSpeedEl) this._pauseSpeedEl.textContent = Math.round(this.speed * 3.6)
    if (this._pauseBestEl)  this._pauseBestEl.textContent  = Math.floor(this.highScore).toLocaleString()
    this._showScreen('screen-pause')
  }

  _resume() {
    if (this.state !== STATE.PAUSED) return
    this._last = performance.now()   // reset dt so no time-jump on resume
    this.state = STATE.PLAYING
    if (this._pauseBtn) this._pauseBtn.classList.add('visible')
    this._showScreen(null)
  }

  // ── Game flow ─────────────────────────────────────────────────────────────────
  _startGame() {
    this.state      = STATE.PLAYING
    this.score      = 0
    this.distance   = 0
    this.speed      = BASE_SPEED
    this.combo      = 1
    this.comboTimer = 0
    this.trickCD    = 0
    this._deadTimer = 0
    this._lastMilestone = 0

    this.track.reset()
    this.skater.destroy()
    this.skater = new Skater(this.scene)
    this.skater.lane = 1

    this._setScore(0); this._setDist(0); this._setHi(this.highScore)
    if (this._flipZone) this._flipZone.classList.remove('air')
    if (this._pauseBtn) this._pauseBtn.classList.add('visible')
    this._showScreen(null)
    // Show keyboard hints on non-touch devices
    if (window.matchMedia('(pointer:fine)').matches) {
      document.getElementById('ctrl-hint').style.display = 'flex'
    }
    document.getElementById('trick-pop').classList.remove('show')
    this._updateDots()
  }

  _die() {
    if (this.state !== STATE.PLAYING) return
    this.state      = STATE.DEAD
    if (this._pauseBtn) this._pauseBtn.classList.remove('visible')
    this._deadTimer = 1.6
    this.skater.die()
    this._shake.shake(0.22, 0.4)
    this.particles.crashBurst(this.skater.root?.position.clone() ?? new THREE.Vector3())

    // Flash
    const flash = document.getElementById('crash-flash')
    flash.style.opacity = '1'
    setTimeout(() => flash.style.opacity = '0', 180)

    // Save hi
    if (this.score > this.highScore) { this.highScore = this.score; localStorage.setItem('skhi', Math.floor(this.score)) }
  }

  _scoreTrick(type) {
    const pts = (TRICK_PTS[type] || 50) * this.combo
    this.score += pts
    if (type !== 'ollie') { this.combo = Math.min(MAX_COMBO, this.combo + 1) }
    this.comboTimer = COMBO_DECAY
    this._showTrick(type, pts)
    this._setScore(this.score)
    this.particles.burst(this.skater.root?.position.clone() ?? new THREE.Vector3(),
      type === 'ollie' ? 0xffffff : 0xff6b35, type === 'ollie' ? 10 : 16)
  }

  // ── Collisions ────────────────────────────────────────────────────────────────
  _checkCollisions() {
    const hb  = this.skater.getHitbox()
    const obs = this.track.getObstacles()
    for (const o of obs) {
      if (o.worldZ < -HIT_ZONE_Z || o.worldZ > HIT_ZONE_Z) continue
      if (Math.abs(hb.x - o.laneX) >= hb.hw + o.hitW / 2) continue

      if (o.type === 'coin') {
        const dy = Math.abs((hb.y) - 0.85)
        if (dy < 0.6) {
          this.track.collectCoin(o)
          const pts = TRICK_PTS.coin * this.combo
          this.score += pts
          this.combo  = Math.min(MAX_COMBO, this.combo + 1)
          this.comboTimer = COMBO_DECAY
          this._showTrick('COIN ✦', pts)
          this._setScore(this.score)
          this.particles.coinBurst(o.mesh.getWorldPosition(new THREE.Vector3()))
        }
        continue
      }

      // Obstacle: check Y clearance
      if (hb.y - hb.hh > o.hitH + 0.10) continue           // jumped over
      if (o.type === 'slide' && this.skater.isSliding) continue // ducked under
      this._die(); return
    }
  }

  // ── Main loop ─────────────────────────────────────────────────────────────────
  _loop() {
    requestAnimationFrame(() => this._loop())
    const now = performance.now()
    const dt  = Math.min((now - (this._last||now)) / 1000, 0.05)
    this._last = now

    switch(this.state) {
      case STATE.TITLE:   this._updateTitle(dt);   break
      case STATE.PLAYING: this._updatePlaying(dt); break
      case STATE.PAUSED:  /* frozen — no update */ break
      case STATE.DEAD:    this._updateDead(dt);    break
    }
    this.particles.update(dt)
    this.renderer.render(this.scene, this.camera)
  }

  _updateTitle(dt) {
    const t = this._last / 1000
    this.camera.position.x = Math.sin(t * 0.25) * 1.5
    this.camera.position.y = 3.0 + Math.sin(t * 0.12) * 0.3
    this.camera.lookAt(0, 0.9, -3)
    this.skater.update(dt)
    this.speedLines.update(dt, 0)
  }

  _updatePlaying(dt) {
    // Speed ramp
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.distance * ACCEL_RATE)
    const speedFrac = (this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)

    // World moves
    this.track.update(dt, this.speed)
    this.distance += this.speed * dt
    this.score    += this.speed * dt * 0.4
    this._setScore(this.score); this._setDist(this.distance)
    this._speedBar.style.width = (speedFrac * 100).toFixed(1) + '%'

    // Combo decay
    if (this.comboTimer > 0) { this.comboTimer -= dt; if (this.comboTimer <= 0) this.combo = 1 }
    if (this.trickCD > 0) this.trickCD -= dt

    // Skater + camera
    this.skater.update(dt)
    this.camera.position.x  = THREE.MathUtils.lerp(this.camera.position.x, this.skater.laneX * 0.18, 0.06)
    this.camera.position.y  = 3.0 + Math.sin(this._last/800) * 0.035
    this.camera.lookAt(this.skater.laneX * 0.25, 0.9, -1.5)
    this._shake.update(dt)

    // Sun follows skater X
    this._sun.target.position.set(this.skater.laneX, 0, -5)
    this._sun.target.updateMatrixWorld()

    this._checkCollisions()
    this.speedLines.update(dt, speedFrac)
    if (this._flipZone) this._flipZone.classList.toggle('air', this.skater.isJumping)

    // Milestone every 100m
    const m = Math.floor(this.distance / 100) * 100
    if (m > 0 && m !== this._lastMilestone) {
      this._lastMilestone = m
      this._flashMilestone(m + 'm!')
    }
  }

  _updateDead(dt) {
    this.skater.update(dt)
    this._deadTimer -= dt
    if (this._deadTimer <= 0 && this.state === STATE.DEAD) {
      this.state = STATE.DEAD  // keep state but show screen
      this._deadTimer = 9999
      this._showGameOver()
    }
    this.speedLines.update(dt, 0)
  }

  // ── HUD helpers ───────────────────────────────────────────────────────────────
  _setScore(n) { this._scoreEl.textContent = Math.floor(n).toLocaleString() }
  _setDist(m)  { this._distEl.textContent  = Math.floor(m) + 'm' }
  _setHi(n)    { this._hiEl.textContent    = Math.floor(n).toLocaleString() }
  _updateDots() {
    this._dots.forEach((d,i) => d?.classList.toggle('active', i === this.skater.lane))
  }

  _showTrick(name, pts) {
    clearTimeout(this._trickTO)
    const label = name === 'ollie' ? 'OLLIE' : name === 'kickflip' ? 'KICKFLIP ✦' : name === 'heelflip' ? 'HEELFLIP ✦' : name
    this._trickEl.innerHTML = `${label} <span>+${Math.floor(pts).toLocaleString()}</span>`
    this._trickEl.classList.add('show')
    if (this.combo > 1) {
      this._comboEl.textContent = `x${this.combo} COMBO`; this._comboEl.classList.add('show')
    }
    this._trickTO = setTimeout(() => {
      this._trickEl.classList.remove('show')
      this._comboEl.classList.remove('show')
    }, 700)
  }

  _flashMilestone(text) {
    const el = document.getElementById('milestone')
    if(!el) return
    el.textContent = '🏁 ' + text; el.classList.add('show')
    setTimeout(() => el.classList.remove('show'), 2000)
  }

  _showGameOver() {
    document.getElementById('over-score').textContent = Math.floor(this.score).toLocaleString()
    document.getElementById('over-dist').textContent  = Math.floor(this.distance) + 'm'
    document.getElementById('over-best').textContent  = Math.floor(this.highScore).toLocaleString()
    const isNew = this.score >= this.highScore && this.score > 0
    document.getElementById('new-best-badge').style.display = isNew ? 'block' : 'none'
    const msgs = ['Keep grinding!','Bail city!','So close!','Nice run!','Try again!','Almost had it!','Get back up!']
    document.getElementById('over-msg').textContent = msgs[Math.floor(Math.random()*msgs.length)]
    this._showScreen('screen-over')
  }

  _showScreen(id) {
    ;['screen-title','screen-over','screen-pause'].forEach(s => {
      document.getElementById(s)?.classList.toggle('hidden', s !== id)
    })
  }
}

// ── Boot ────────────────────────────────────────────────────────────────────────
window._game = new Game()
