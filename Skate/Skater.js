import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const M   = (c,r=0.75,m=0.0) => new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m})
const BOX = (w,h,d,mat) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat)
  mesh.castShadow = true
  return mesh
}
const GRP = (name) => { const g = new THREE.Group(); g.name = name; return g }

// ─────────────────────────────────────────────────────────────────────────────
// COORDINATE SYSTEM
//   World Y = up
//   World -Z = forward (direction of travel, away from camera)
//   World +X = right
//
// SKATE STANCE
//   Both feet point along +X / -X (perpendicular to travel direction)
//   Left foot (-X side) is the FRONT foot (closer to nose of board)
//   Body faces -Z (forward)
//   Board nose points toward -Z
//
// HEIGHT STACK (world units, root at y=0 = road surface)
//   Wheel bottom:  y = 0
//   Wheel top:     y = 0.144
//   Deck top:      y = 0.160   ← DECK_TOP
//   Shoe bottom:   y = 0.160   (sits on deck)
//   Shoe top:      y = 0.250
//   Knee:          y = 0.550
//   Hip:           y = 0.660
//   Waist:         y = 0.660
//   Shoulder:      y = 1.020
//   Chin:          y = 1.080
//   Head top:      y = 1.380
// ─────────────────────────────────────────────────────────────────────────────
const DECK_TOP = 0.160

function buildProc() {
  const root = GRP('skaterRoot')

  // ──────────────────────────────────────────────────────────────────────────
  // SKATEBOARD
  // Board runs along Z axis (nose = -Z, tail = +Z)
  // Bottom of wheels at y = 0
  // ──────────────────────────────────────────────────────────────────────────
  const boardGrp = GRP('board')

  // Deck — centre at y = 0.105, top ≈ DECK_TOP
  const deck = BOX(0.46, 0.055, 0.96, M(0x222222))
  deck.position.y = 0.105
  boardGrp.add(deck)

  // Griptape stripe (dark)
  const grip = BOX(0.44, 0.008, 0.92, M(0x111111, 1.0))
  grip.position.y = DECK_TOP + 0.001
  boardGrp.add(grip)

  // Coloured stripe down the middle of deck
  const stripe = BOX(0.10, 0.009, 0.80, M(0xff6b35, 0.8))
  stripe.position.y = DECK_TOP + 0.002
  boardGrp.add(stripe)

  // Trucks & wheels
  const truckM = M(0xaab8c8, 0.3, 0.8)
  const wheelM = M(0xeeeeee, 0.85)
  const wheelMeshes = []

  ;[0.30, -0.30].forEach(tz => {
    // Truck hanger
    const axG = new THREE.CylinderGeometry(0.022, 0.022, 0.50, 8)
    axG.rotateZ(Math.PI / 2)
    const ax = new THREE.Mesh(axG, truckM)
    ax.position.set(0, 0.062, tz)
    ax.castShadow = true
    boardGrp.add(ax)

    // Truck base plate
    const baseG = new THREE.BoxGeometry(0.10, 0.02, 0.12)
    const base  = new THREE.Mesh(baseG, truckM)
    base.position.set(0, 0.108, tz)
    boardGrp.add(base)

    // Four wheels
    ;[-0.22, 0.22].forEach(wx => {
      const wG = new THREE.CylinderGeometry(0.072, 0.072, 0.052, 14)
      wG.rotateZ(Math.PI / 2)
      const w = new THREE.Mesh(wG, wheelM)
      w.position.set(wx, 0.072, tz)
      w.castShadow = true
      boardGrp.add(w)
      wheelMeshes.push(w)
    })
  })

  // Nose kick (front = -Z)
  const nose = BOX(0.46, 0.042, 0.16, M(0x1d1d1d))
  nose.position.set(0, 0.118, -0.520)
  nose.rotation.x = -0.30
  boardGrp.add(nose)

  // Tail kick (back = +Z)
  const tail = BOX(0.46, 0.038, 0.16, M(0x1d1d1d))
  tail.position.set(0, 0.108, 0.520)
  tail.rotation.x = 0.26
  boardGrp.add(tail)

  root.add(boardGrp)

  // ──────────────────────────────────────────────────────────────────────────
  // CHARACTER
  // charGrp sits at y = DECK_TOP (on top of the board)
  // All body-part positions are relative to this group's origin = deck surface
  //
  // STANCE: regular (left foot forward)
  //   Left foot  at z = -0.12  (toward nose / front)
  //   Right foot at z = +0.12  (toward tail  / back)
  //   Both feet shoulder-width apart on X, toes pointing along +X or -X
  //   Body rotated 0 on Y — faces -Z
  // ──────────────────────────────────────────────────────────────────────────
  const charGrp = GRP('char')
  charGrp.position.y = DECK_TOP

  // ── SHOES (parented to charGrp, animated with legs) ─────────────────────
  // Each shoe is a child of its leg-group so it animates together
  // We build leg+shoe as one joint chain: hipJoint → legMesh + shoeJoint → shoeMesh

  // Helper: build one complete leg + shoe, return the hip joint group
  function makeLeg(side, footZ) {
    // side = -1 (left/front) or +1 (right/back)
    const xPos = side * 0.10

    // Hip joint pivot
    const hip = GRP(side < 0 ? 'hipL' : 'hipR')
    hip.position.set(xPos, 0.50, footZ)

    // Upper leg
    const legM = BOX(0.13, 0.38, 0.15, M(0x1e3060))
    legM.position.y = -0.19  // hangs down from hip
    hip.add(legM)

    // Knee joint (for lower leg)
    const knee = GRP('knee')
    knee.position.y = -0.38  // at bottom of upper leg
    hip.add(knee)

    // Lower leg (shin)
    const shinM = BOX(0.12, 0.20, 0.14, M(0x1a2a55))
    shinM.position.y = -0.10
    knee.add(shinM)

    // Shoe — sits at bottom of shin, toes point along -X (board width direction)
    // Shoe box: width along X (left-right of body), depth along Z (forward-back)
    const shoe = GRP('shoe')
    shoe.position.y = -0.22

    const shoeMesh = BOX(0.20, 0.09, 0.28, M(0x111111))
    // Shoe centred under ankle, toes pointing in the direction of travel? 
    // No — in skate stance feet are perpendicular to travel.
    // Both feet run along X axis. Toes face outward (+X for right, -X for left? No.)
    // Actually: both feet parallel to each other, along the X axis of the board.
    // Shoe long axis = X axis.
    shoeMesh.position.set(0, 0.045, 0)
    shoe.add(shoeMesh)

    // Sole stripe
    const sole = BOX(0.18, 0.01, 0.26, M(0xffffff, 1.0))
    sole.position.set(0, 0.002, 0)
    shoe.add(sole)

    knee.add(shoe)
    return hip
  }

  const hipL = makeLeg(-1, -0.12)   // left foot = front foot (toward nose)
  const hipR = makeLeg( 1,  0.12)   // right foot = back  foot (toward tail)
  charGrp.add(hipL, hipR)

  // ── WAIST ────────────────────────────────────────────────────────────────
  const waist = GRP('waist')
  waist.position.set(0, 0.66, 0)
  charGrp.add(waist)

  // ── TORSO ────────────────────────────────────────────────────────────────
  const TORSO_H = 0.44
  const torso = BOX(0.36, TORSO_H, 0.22, M(0xff6b35))
  torso.position.y = TORSO_H / 2    // rises above waist
  waist.add(torso)

  // Shorts / belt at waist
  const shorts = BOX(0.34, 0.11, 0.20, M(0x1e3060))
  shorts.position.y = 0.02
  waist.add(shorts)

  // ── ARMS ─────────────────────────────────────────────────────────────────
  const SHOULDER_Y = TORSO_H - 0.02   // ≈ 0.42 above waist
  const ARM_H      = 0.32

  // Left arm
  const shlL = GRP('shlL')
  shlL.position.set(-0.22, SHOULDER_Y, 0)
  waist.add(shlL)
  const armLm  = BOX(0.10, ARM_H, 0.10, M(0xff6b35))
  armLm.position.y = -ARM_H / 2
  shlL.add(armLm)
  const handLm = BOX(0.09, 0.09, 0.09, M(0xffcba4))
  handLm.position.y = -ARM_H - 0.01
  shlL.add(handLm)

  // Right arm
  const shlR = GRP('shlR')
  shlR.position.set( 0.22, SHOULDER_Y, 0)
  waist.add(shlR)
  const armRm  = BOX(0.10, ARM_H, 0.10, M(0xff6b35))
  armRm.position.y = -ARM_H / 2
  shlR.add(armRm)
  const handRm = BOX(0.09, 0.09, 0.09, M(0xffcba4))
  handRm.position.y = -ARM_H - 0.01
  shlR.add(handRm)

  // ── HEAD ─────────────────────────────────────────────────────────────────
  const NECK_Y   = TORSO_H + 0.04   // just above torso top = 0.48 above waist
  const HEAD_W   = 0.30
  const HEAD_H   = 0.30
  const HEAD_D   = 0.28

  const neck = GRP('neck')
  neck.position.set(0, NECK_Y, 0)
  waist.add(neck)

  const headm = BOX(HEAD_W, HEAD_H, HEAD_D, M(0xffcba4))
  headm.position.y = HEAD_H / 2
  neck.add(headm)

  // Face features — front face of head = -Z (forward direction)
  const FACE_Z  = -(HEAD_D / 2 + 0.005)
  const eyeM    = M(0x111111)

  // Eyes
  const eyeL2 = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.060, 0.012), eyeM)
  eyeL2.position.set(-0.072, HEAD_H * 0.60, FACE_Z)
  neck.add(eyeL2)
  const eyeR2 = eyeL2.clone()
  eyeR2.position.set( 0.072, HEAD_H * 0.60, FACE_Z)
  neck.add(eyeR2)

  // Smile
  const smileMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.012), M(0x222222))
  smileMesh.position.set(0, HEAD_H * 0.30, FACE_Z)
  neck.add(smileMesh)

  // Nose bump
  const noseBump = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.030), M(0xeeaa88))
  noseBump.position.set(0, HEAD_H * 0.45, FACE_Z - 0.010)
  neck.add(noseBump)

  // Cap — flat brim style, sits on top of head
  const cap  = BOX(0.33, 0.09, 0.33, M(0xcc3333))
  cap.position.y = HEAD_H + 0.02
  neck.add(cap)

  // Brim points FORWARD (-Z)
  const brim = BOX(0.18, 0.030, 0.12, M(0xaa2222))
  brim.position.set(0, HEAD_H + 0.005, FACE_Z - 0.055)
  neck.add(brim)

  charGrp.add(waist)
  root.add(charGrp)

  // ── SHADOW ───────────────────────────────────────────────────────────────
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 16),
    new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.28, depthWrite: false })
  )
  shadowMesh.rotation.x = -Math.PI / 2
  shadowMesh.position.y = 0.005
  root.add(shadowMesh)

  root.userData = {
    isGLB: false,
    boardGrp, charGrp,
    hipL, hipR,
    waist, shlL, shlR, neck,
    wheelMeshes, shadowMesh,
    DECK_TOP,
  }
  return root
}

// ─────────────────────────────────────────────────────────────────────────────
// Skater class
// ─────────────────────────────────────────────────────────────────────────────
export class Skater {
  constructor(scene) {
    this.scene     = scene
    this.lane      = 1
    this.laneX     = 0
    this.targetX   = 0
    this.y         = 0
    this.vy        = 0
    this.isJumping = false
    this.isSliding = false
    this.isDead    = false

    this._state    = 'idle'
    this._stateT   = 0
    this._stateDur = 0
    this._clock    = 0
    this._leanZ    = 0

    this._mixer    = null
    this._clips    = {}
    this.root      = null
    this._init()
  }

  _init() {
    this.root = buildProc()
    this.scene.add(this.root)
    this._tryGLB()
  }

  // ── GLB async load ─────────────────────────────────────────────────────────
  _tryGLB() {
    const loader = new GLTFLoader()
    let cg = null, bg = null, cd = false, bd = false

    const go = () => {
      if (!cd || !bd || !cg) return
      this.scene.remove(this.root)
      const nr = GRP('skaterRoot')
      const cs = cg.scene

      // Scale so character height ≈ 1.10 units
      const tmp = new THREE.Scene(); tmp.add(cs); cs.updateMatrixWorld(true)
      const rb  = new THREE.Box3().setFromObject(cs)
      const scale = 1.10 / Math.max(0.01, rb.max.y - rb.min.y)
      tmp.remove(cs)

      // Board — bottom at y=0
      let deckH = DECK_TOP
      if (bg) {
        const bs = bg.scene
        bs.scale.setScalar(scale); bs.rotation.y = Math.PI
        bs.updateMatrixWorld(true)
        const bb = new THREE.Box3().setFromObject(bs)
        bs.position.y = -bb.min.y
        deckH = bb.max.y - bb.min.y
        bs.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = false } })
        bs.userData._baseY = bs.position.y
        nr.add(bs)
      }

      // Character stands on deck
      cs.scale.setScalar(scale); cs.rotation.y = Math.PI
      cs.updateMatrixWorld(true)
      const sb = new THREE.Box3().setFromObject(cs)
      cs.position.y = -sb.min.y + deckH
      cs.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = false } })
      nr.add(cs)

      // AnimationMixer
      this._mixer = null; this._clips = {}
      if (cg.animations?.length) {
        this._mixer = new THREE.AnimationMixer(cs)
        cg.animations.forEach(clip => {
          const k = clip.name.toLowerCase().replace(/[^a-z0-9]/g, '')
          this._clips[k] = this._mixer.clipAction(clip)
        })
        this._gp('idle') || this._gp('walk') || this._gp('skate') || this._gpFirst()
      }

      const sm = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 14),
        new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25, depthWrite: false })
      )
      sm.rotation.x = -Math.PI / 2; sm.position.y = 0.003; nr.add(sm)

      nr.userData = { isGLB: true, shadowMesh: sm, charScene: cs, boardScene: bg ? bg.scene : null }
      this.root = nr
      this.scene.add(this.root)
      this.root.position.set(this.laneX, this.y, 0)
    }

    const tc = (list, i = 0) => {
      if (i >= list.length) { cd = true; bd = true; return }
      loader.load('./kenney/' + list[i],
        g => { cg = g; cd = true; go() },
        undefined,
        () => tc(list, i + 1)
      )
    }
    tc(['character-skate-boy.glb', 'character-skate-girl.glb'])
    loader.load('./kenney/skateboard.glb',
      g => { bg = g; bd = true; go() },
      undefined,
      () => { bd = true; go() }
    )
  }

  _gp(kw) {
    const k = Object.keys(this._clips).find(k => k.includes(kw))
    if (!k) return false
    Object.values(this._clips).forEach(a => { try { a.fadeOut(0.12) } catch (e) {} })
    this._clips[k].reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.12).play()
    return true
  }
  _gpFirst() {
    const f = Object.values(this._clips)[0]
    if (f) f.reset().setLoop(THREE.LoopRepeat, Infinity).play()
  }

  // ── Controls ───────────────────────────────────────────────────────────────
  get LANE_W() { return 1.6 }

  moveLeft()  { if (this.lane > 0 && !this.isDead) { this.lane--; this.targetX = (this.lane - 1) * this.LANE_W } }
  moveRight() { if (this.lane < 2 && !this.isDead) { this.lane++; this.targetX = (this.lane - 1) * this.LANE_W } }

  jump() {
    if (this.isDead || this.isJumping) return
    this.isSliding = false; this.isJumping = true; this.vy = 9.5
    this._ss('jump', 0.55)
    if (this._mixer) this._gp('jump') || this._gp('idle') || this._gpFirst()
  }
  slide() {
    if (this.isDead || this.isJumping || this.isSliding) return
    this.isSliding = true; this._ss('slide', 0.72)
    if (this._mixer) this._gp('crouch') || this._gp('duck') || this._gp('idle') || this._gpFirst()
  }
  kickflip() {
    if (!this.isJumping) return; this._ss('kickflip', 0.40)
    if (this._mixer) this._gp('kickflip') || this._gp('flip') || this._gp('jump') || this._gpFirst()
  }
  heelflip() {
    if (!this.isJumping) return; this._ss('heelflip', 0.40)
    if (this._mixer) this._gp('heelflip') || this._gp('flip') || this._gp('jump') || this._gpFirst()
  }
  die() {
    if (this.isDead) return
    this.isDead = true; this._ss('dead', 999)
    if (this._mixer) this._gp('fall') || this._gp('idle') || this._gpFirst()
  }
  _ss(s, d) { this._state = s; this._stateT = 0; this._stateDur = d }

  getHitbox() {
    return {
      x:  this.laneX,
      y:  this.y + (this.isSliding ? 0.26 : 0.72),
      hw: 0.32,
      hh: this.isSliding ? 0.26 : 0.65,
    }
  }

  // ── Update loop ────────────────────────────────────────────────────────────
  update(dt) {
    if (!this.root) return
    this._clock  += dt
    this._stateT += dt

    // Lane lerp
    this.laneX = THREE.MathUtils.lerp(this.laneX, this.targetX, 1 - Math.pow(0.002, dt))

    // Jump physics
    if (this.isJumping) {
      this.vy -= 22 * dt
      this.y  += this.vy * dt
      if (this.y <= 0) {
        this.y = 0; this.vy = 0; this.isJumping = false
        this._ss('idle', 0)
        if (this._mixer) this._gp('idle') || this._gp('walk') || this._gpFirst()
      }
    }

    // Slide end
    if (this.isSliding && this._stateT >= this._stateDur) {
      this.isSliding = false; this._ss('idle', 0)
      if (this._mixer) this._gp('idle') || this._gp('walk') || this._gpFirst()
    }

    // Root position + tilt
    if (!this.isDead) {
      const lt = (this.targetX - this.laneX) * 0.45
      this._leanZ = THREE.MathUtils.lerp(this._leanZ, lt, 10 * dt)
      this.root.position.x = this.laneX
      this.root.position.y = this.y
      this.root.rotation.z = -this._leanZ * 0.25
      this.root.rotation.x = this.isJumping ? -0.05 : 0
    } else {
      this.root.rotation.x += 4.0 * dt
      this.root.rotation.z += 2.0 * dt
      this.root.position.y  = Math.max(-1.8, this.root.position.y - 2.8 * dt)
    }

    // Shadow
    const sd = this.root.userData.shadowMesh
    if (sd) {
      const s = Math.max(0.2, 1 - this.y * 0.2)
      sd.scale.setScalar(s); sd.material.opacity = 0.28 * s
    }

    // GLB mixer
    if (this._mixer) this._mixer.update(dt)

    // GLB slide squash
    if (this.root.userData.isGLB && this.root.userData.charScene) {
      const cs = this.root.userData.charScene
      if (this._state === 'slide') {
        const tp = this._stateDur > 0 ? Math.min(this._stateT / this._stateDur, 1) : 0
        const c  = tp < 0.15 ? tp / 0.15 : tp > 0.85 ? (1 - tp) / 0.15 : 1.0
        cs.scale.y = 1.0 - 0.4 * c
      } else {
        cs.scale.y = THREE.MathUtils.lerp(cs.scale.y, 1.0, 12 * dt)
      }
    }

    // GLB board flip animation
    if (this.root.userData.isGLB && this.root.userData.boardScene) {
      const bs    = this.root.userData.boardScene
      const baseY = bs.userData._baseY || 0
      const tp    = this._stateDur > 0 ? Math.min(this._stateT / this._stateDur, 1) : 0
      const S = Math.sin, PI = Math.PI
      if (this._state === 'kickflip') {
        bs.rotation.z = S(tp * PI) * PI * 2
        bs.position.y = baseY + S(tp * PI) * 0.26
      } else if (this._state === 'heelflip') {
        bs.rotation.z = -S(tp * PI) * PI * 2
        bs.position.y = baseY + S(tp * PI) * 0.26
      } else {
        bs.rotation.z = THREE.MathUtils.lerp(bs.rotation.z, 0, 15 * dt)
        bs.position.y = THREE.MathUtils.lerp(bs.position.y, baseY, 15 * dt)
      }
    }

    // Procedural bone anim
    if (!this.root.userData.isGLB) this._anim()

    // Spin wheels
    const { wheelMeshes } = this.root.userData
    if (wheelMeshes) wheelMeshes.forEach(w => { w.rotation.x += 10 * dt })
  }

  // ── Procedural animation ───────────────────────────────────────────────────
  _anim() {
    const ud = this.root.userData
    if (!ud.hipL) return

    const { boardGrp, charGrp, hipL, hipR, waist, shlL, shlR, neck } = ud
    const DT = ud.DECK_TOP || DECK_TOP
    const t  = this._clock
    const tp = this._stateDur > 0 ? Math.min(this._stateT / this._stateDur, 1) : 0
    const S  = Math.sin
    const PI = Math.PI

    // Reset every frame — prevents state bleed
    const reset = () => {
      hipL.rotation.x  = hipR.rotation.x  = 0
      hipL.rotation.z  = hipR.rotation.z  = 0
      shlL.rotation.x  = shlR.rotation.x  = 0
      shlL.rotation.z  = shlR.rotation.z  = 0
      waist.rotation.x = waist.rotation.z  = 0
      neck.rotation.y  = neck.rotation.x   = 0
      boardGrp.rotation.z = boardGrp.rotation.x = 0
      boardGrp.position.y = 0
      charGrp.position.y  = DT
    }

    switch (this._state) {

      // ── KICKFLIP ────────────────────────────────────────────────────────
      case 'kickflip':
        reset()
        boardGrp.rotation.z = S(tp * PI) * PI * 2    // board rolls 360°
        boardGrp.position.y = S(tp * PI) * 0.26
        hipL.rotation.x = hipR.rotation.x = S(tp * PI) * 0.55
        shlL.rotation.x = shlR.rotation.x = -S(tp * PI) * 0.50
        break

      // ── HEELFLIP ────────────────────────────────────────────────────────
      case 'heelflip':
        reset()
        boardGrp.rotation.z = -S(tp * PI) * PI * 2
        boardGrp.position.y =  S(tp * PI) * 0.26
        hipL.rotation.x = hipR.rotation.x = S(tp * PI) * 0.55
        shlL.rotation.x = shlR.rotation.x = -S(tp * PI) * 0.50
        break

      // ── JUMP / OLLIE ─────────────────────────────────────────────────────
      case 'jump': {
        reset()
        const b = S(tp * PI)
        hipL.rotation.x = hipR.rotation.x =  b * 0.85   // knees tuck
        shlL.rotation.x = shlR.rotation.x = -b * 0.55   // arms reach down
        waist.rotation.x                   = -b * 0.10
        boardGrp.position.y                =  b * 0.18
        break
      }

      // ── SLIDE / CROUCH ───────────────────────────────────────────────────
      case 'slide': {
        reset()
        const c = tp < 0.15 ? tp / 0.15 : tp > 0.85 ? (1 - tp) / 0.15 : 1.0
        charGrp.position.y  = DT - 0.22 * c   // whole body crouches
        hipL.rotation.x = hipR.rotation.x = 0.65 * c
        waist.rotation.x                   = 0.28 * c
        shlL.rotation.x = shlR.rotation.x = 0.30 * c
        break
      }

      // ── DEAD ─────────────────────────────────────────────────────────────
      case 'dead':
        reset()
        waist.rotation.x = 0.5     // falling forward
        shlL.rotation.z  =  1.0    // arms flung wide
        shlR.rotation.z  = -1.0
        hipL.rotation.x  = hipR.rotation.x = 0.3  // legs bent back
        break

      // ── IDLE PUSH CYCLE ──────────────────────────────────────────────────
      default: {
        reset()
        // Skate push: one arm swings, subtle weight shift
        const push = S(t * 4.5)           // push cycle ≈ 0.7 Hz
        const bob  = S(t * 9.0) * 0.006  // vertical body bounce

        // Arms swing alternately — pushing motion
        shlL.rotation.x = -push * 0.30   // front arm swings back/fwd
        shlR.rotation.x =  push * 0.22   // back arm opposite

        // Slight outward arm spread (natural resting stance)
        shlL.rotation.z =  0.18           // arms slightly out from body
        shlR.rotation.z = -0.18

        // Legs: subtle push-off (back leg pushes, front leg supports)
        hipL.rotation.x =  push * 0.12   // front leg gentle rock
        hipR.rotation.x = -push * 0.18   // back leg push-off

        // Torso turns toward forward direction slightly
        waist.rotation.x = S(t * 4.5) * 0.025

        // Head looks forward naturally
        neck.rotation.y  = S(t * 1.4) * 0.05

        // Body bob
        charGrp.position.y = DT + bob
        break
      }
    }
  }

  destroy() {
    if (this.root) this.scene.remove(this.root)
  }
}
