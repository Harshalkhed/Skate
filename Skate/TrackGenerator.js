import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export const LANE_W  = 1.6
export const LANE_XS = [-LANE_W, 0, LANE_W]
const TRACK_W  = 5.8
const TILE_LEN = 14
const NUM_TILES = 8
const DESPAWN_Z = 20

// ── Obstacle definitions using EXACT Kenney Mini Skate Kit filenames ─────────
export const OBS_DEFS = {
  // Jump over these
  box:       {file:'obstacle-box.glb',    type:'jump',  hitW:1.0,  hitH:0.72, color:0x8899aa},
  boxEnd:    {file:'obstacle-end.glb',    type:'jump',  hitW:0.8,  hitH:0.76, color:0x99aabb},
  boxMid:    {file:'obstacle-middle.glb', type:'jump',  hitW:0.9,  hitH:0.76, color:0x99aabb, scale:0.85},
  pallet:    {file:'pallet.glb',          type:'jump',  hitW:1.0,  hitH:0.26, color:0xd4a96a},
  steps:     {file:'steps.glb',           type:'jump',  hitW:1.2,  hitH:1.00, color:0xaabbcc},
  // Slide under these
  railLow:   {file:'rail-low.glb',        type:'slide', hitW:0.10, hitH:0.55, color:0xd0d8e0},
  railHigh:  {file:'rail-high.glb',       type:'slide', hitW:0.10, hitH:0.75, color:0xd0d8e0},
  railCurve: {file:'rail-curve.glb',      type:'slide', hitW:0.12, hitH:0.60, color:0xc8d0d8},
  railSlope: {file:'rail-slope.glb',      type:'slide', hitW:0.12, hitH:0.62, color:0xc8d0d8},
}

// ── Patterns — sorted easy→expert, all 9 asset types used ───────────────────
const PATTERNS = [
  // ── Easy: single small obstacles ─────────────────────────────────────────
  [[{lane:0,id:'pallet'}]],
  [[{lane:2,id:'pallet'}]],
  [[{lane:1,id:'railLow'}]],
  [[{lane:0,id:'railLow'}]],
  [[{lane:1,id:'boxEnd'}]],
  [[{lane:2,id:'boxEnd'}]],
  [[{lane:1,id:'railCurve'}]],
  [[{lane:0,id:'railCurve'}]],
  [[{lane:1,id:'box'}]],
  [[{lane:0,id:'boxMid'}]],
  // ── Medium: single harder obstacles ──────────────────────────────────────
  [[{lane:2,id:'boxMid'}]],
  [[{lane:2,id:'box'}]],
  [[{lane:1,id:'railSlope'}]],
  [[{lane:2,id:'railSlope'}]],
  [[{lane:0,id:'steps'}]],
  [[{lane:2,id:'steps'}]],
  [[{lane:0,id:'railHigh'}]],
  [[{lane:2,id:'railHigh'}]],
  // ── Medium pairs ─────────────────────────────────────────────────────────
  [[{lane:0,id:'pallet'},{lane:2,id:'boxEnd'}]],
  [[{lane:1,id:'boxMid'},{lane:2,id:'pallet'}]],
  [[{lane:0,id:'railLow'},{lane:2,id:'railLow'}]],
  [[{lane:0,id:'railCurve'},{lane:2,id:'railCurve'}]],
  [[{lane:0,id:'steps'},{lane:2,id:'steps'}]],
  [[{lane:1,id:'railSlope'},{lane:0,id:'boxEnd'}]],
  // ── Hard pairs ───────────────────────────────────────────────────────────
  [[{lane:0,id:'railHigh'},{lane:2,id:'railHigh'}]],
  [[{lane:0,id:'railSlope'},{lane:2,id:'railSlope'}]],
  [[{lane:0,id:'box'},{lane:2,id:'boxEnd'}]],
  // ── Expert: three obstacles, all lanes occupied ──────────────────────────
  [[{lane:0,id:'box'},{lane:1,id:'railLow'},{lane:2,id:'boxMid'}]],
  [[{lane:0,id:'steps'},{lane:1,id:'railHigh'},{lane:2,id:'steps'}]],
  [[{lane:0,id:'railCurve'},{lane:1,id:'boxMid'},{lane:2,id:'railCurve'}]],
  [[{lane:0,id:'pallet'},{lane:1,id:'railSlope'},{lane:2,id:'boxEnd'}]],
]

// ── Bright procedural fallback meshes (always visible even without GLBs) ─────
function M(c,r=0.8,e=0,ei=0){return new THREE.MeshStandardMaterial({color:c,roughness:r,emissive:e,emissiveIntensity:ei})}

function makeProc(id){
  const g=new THREE.Group()
  const def=OBS_DEFS[id]||{hitW:0.8,hitH:0.5,color:0xff6b35,type:'jump'}
  if(def.type==='slide'){
    // Rail: horizontal bar on two legs — clearly recognizable
    const poleMat=M(0xd0d8e0,0.3,0x8899cc,0.2)
    const legMat=M(0x999aaa,0.5,0,0)
    const pGeo=new THREE.CylinderGeometry(0.045,0.045,3.4,10);pGeo.rotateZ(Math.PI/2)
    const pole=new THREE.Mesh(pGeo,poleMat);pole.position.y=def.hitH;pole.castShadow=true;g.add(pole)
    ;[-1.15,1.15].forEach(lx=>{
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.05,def.hitH,8),legMat)
      leg.position.set(lx,def.hitH/2,0);leg.castShadow=true;g.add(leg)
    })
    // Glowing end caps
    const capMat=M(0x88aaff,0.3,0x4466ff,0.6)
    ;[-1.7,1.7].forEach(cx=>{
      const cap=new THREE.Mesh(new THREE.SphereGeometry(0.06,6,6),capMat)
      cap.position.set(cx,def.hitH,0);g.add(cap)
    })
  } else {
    // Jump obstacle: bright colored box, clearly visible
    const W=Math.max(0.6,def.hitW), H=Math.max(0.25,def.hitH)
    const body=new THREE.Mesh(new THREE.BoxGeometry(W,H,W*0.7),M(def.color))
    body.position.y=H/2;body.castShadow=true;body.receiveShadow=true;g.add(body)
    // Orange glowing top stripe
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(W+0.05,0.045,W*0.7+0.05),M(0xff6b35,0.4,0xff3300,0.8))
    stripe.position.y=H+0.025;g.add(stripe)
    // White front face stripe
    const front=new THREE.Mesh(new THREE.PlaneGeometry(W*0.8,H*0.4),M(0xffffff,0.5,0xffffff,0.15))
    front.position.set(0,H*0.55,W*0.36);g.add(front)
  }
  return g
}

// ── Road tile ─────────────────────────────────────────────────────────────────
const ROAD_MAT=new THREE.MeshStandardMaterial({color:0x1a1a24,roughness:0.98})
const EDGE_MAT=new THREE.MeshStandardMaterial({color:0xff5522,roughness:0.5,emissive:0xff2200,emissiveIntensity:0.35})
const LINE_MAT=new THREE.MeshStandardMaterial({color:0x2a2a38,roughness:1})
const SIDE_MAT=new THREE.MeshStandardMaterial({color:0x111118,roughness:0.99})

function buildRoadTile(){
  const g=new THREE.Group()
  const surf=new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W,TILE_LEN),ROAD_MAT)
  surf.rotation.x=-Math.PI/2;surf.receiveShadow=true;g.add(surf)
  ;[-LANE_W/2,LANE_W/2].forEach(x=>{
    const line=new THREE.Mesh(new THREE.PlaneGeometry(0.05,TILE_LEN),LINE_MAT)
    line.rotation.x=-Math.PI/2;line.position.set(x,0.003,0);g.add(line)
  })
  ;[-(TRACK_W/2-0.09),TRACK_W/2-0.09].forEach(x=>{
    const edge=new THREE.Mesh(new THREE.PlaneGeometry(0.14,TILE_LEN),EDGE_MAT)
    edge.rotation.x=-Math.PI/2;edge.position.set(x,0.004,0);g.add(edge)
  })
  ;[-(TRACK_W/2+0.12),TRACK_W/2+0.12].forEach(x=>{
    const curb=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.22,TILE_LEN),SIDE_MAT)
    curb.position.set(x,0.11,0);curb.receiveShadow=true;g.add(curb)
  })
  return g
}

// ── Lamp post ─────────────────────────────────────────────────────────────────
function buildLamp(){
  const g=new THREE.Group()
  const poleMat=new THREE.MeshStandardMaterial({color:0x888898,roughness:0.4,metalness:0.6})
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.07,4.5,8),poleMat)
  pole.position.y=2.25;pole.castShadow=true;g.add(pole)
  const arm=new THREE.Mesh(new THREE.BoxGeometry(0.75,0.07,0.07),poleMat)
  arm.position.set(0.32,4.55,0);g.add(arm)
  const globe=new THREE.Mesh(new THREE.SphereGeometry(0.13,8,8),
    new THREE.MeshStandardMaterial({color:0xfffbe0,emissive:0xfffbe0,emissiveIntensity:2.5}))
  globe.position.set(0.7,4.5,0);g.add(globe)
  const pt=new THREE.PointLight(0xfff5c0,0.8,11)
  pt.position.set(0.7,4.4,0);g.add(pt)
  return g
}

// ── Building ──────────────────────────────────────────────────────────────────
function buildBuilding(){
  const g=new THREE.Group()
  const h=2.5+Math.random()*5, w=1.2+Math.random()*2
  const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,w*0.7),
    new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(0.62+Math.random()*0.05,0.12,0.07+Math.random()*0.05),roughness:0.99}))
  body.position.y=h/2;body.castShadow=true;body.receiveShadow=true;g.add(body)
  for(let wy=0;wy<Math.floor(h/1.3);wy++)for(let wx=0;wx<2;wx++){
    if(Math.random()>0.4){
      const win=new THREE.Mesh(new THREE.PlaneGeometry(0.28,0.28),
        new THREE.MeshStandardMaterial({color:0xffffe8,emissive:0xffffe0,emissiveIntensity:Math.random()*0.9+0.1}))
      win.position.set(-0.18+wx*0.36,0.9+wy*1.2,w*0.36);g.add(win)
    }
  }
  return g
}

// ── Coin mesh pool ────────────────────────────────────────────────────────────
const coinGeo=new THREE.TorusGeometry(0.14,0.04,8,16)
const coinMat=new THREE.MeshStandardMaterial({color:0xffd700,emissive:0xffd700,emissiveIntensity:1.0,roughness:0.3,metalness:0.8})

// ── TrackGenerator ────────────────────────────────────────────────────────────
export class TrackGenerator {
  constructor(scene){
    this.scene=scene
    this.loader=new GLTFLoader()
    this.assetCache=new Map()
    this._loadingSet=new Set()
    this._tiles=[]
    this._scenery=[]
    this.distance=0
    this.difficulty=0
    this._coinPool=[]

    this._buildPool()
    this._buildScenery()
    this._spawnInitial()
    this._preloadAllAssets()
  }

  // Eagerly kick off ALL GLB loads at startup so they're ready fast
  _preloadAllAssets(){
    Object.entries(OBS_DEFS).forEach(([id,def])=>{
      if(def.file&&!this._loadingSet.has(id)){
        this._loadingSet.add(id)
        this.loader.load('./kenney/'+def.file,gltf=>{
          const scene=gltf.scene
          scene.traverse(c=>{if(c.isMesh){c.castShadow=true;c.receiveShadow=true}})
          scene.updateMatrixWorld(true)
          const bbox=new THREE.Box3().setFromObject(scene)
          // Scale to match defined hitH so visual size = collision size
          const rawH=bbox.max.y-bbox.min.y
          if(rawH>0.001){
            const s=def.hitH/rawH
            scene.scale.setScalar(s)
            scene.updateMatrixWorld(true)
            const nb=new THREE.Box3().setFromObject(scene)
            scene.position.y=-nb.min.y
          } else if(bbox.min.y!==0){
            scene.position.y-=bbox.min.y
          }
          this.assetCache.set(id,scene)
        },undefined,()=>{})
      }
    })
  }

  _getAsset(id){
    const cached=this.assetCache.get(id)
    if(cached){
      const clone=cached.clone(true)
      // Re-apply ground correction after clone
      clone.updateMatrixWorld(true)
      const bb=new THREE.Box3().setFromObject(clone)
      if(bb.min.y<-0.01) clone.position.y-=bb.min.y
      return clone
    }
    return null  // use procedural this frame
  }

  _buildPool(){
    for(let i=0;i<NUM_TILES;i++){
      const group=buildRoadTile()
      group.visible=false
      this.scene.add(group)
      this._tiles.push({group,active:false,obstacles:[],coins:[]})
    }
  }

  _buildScenery(){
    for(let i=0;i<16;i++){
      const side=i%2===0?-1:1
      const lamp=buildLamp()
      lamp.position.set(side*(TRACK_W/2+1.1),0,-i*8)
      this.scene.add(lamp);this._scenery.push(lamp)
      if(i%3===0){
        const bld=buildBuilding()
        bld.position.set(side*(TRACK_W/2+2.8+Math.random()*1.2),0,-i*8-3)
        this.scene.add(bld);this._scenery.push(bld)
      }
    }
  }

  _spawnInitial(){
    this._spawnTile(0,true)
    this._spawnTile(-TILE_LEN,true)   // extra safe empty start zone
    for(let i=2;i<NUM_TILES;i++) this._spawnTile(-i*TILE_LEN)
  }

  _getFreeTile(){return this._tiles.find(t=>!t.active)}

  _spawnTile(z,empty=false){
    const tile=this._getFreeTile(); if(!tile)return
    tile.active=true; tile.group.position.z=z; tile.group.visible=true
    tile.obstacles=[]; tile.coins=[]
    if(empty)return

    const maxPat=Math.min(PATTERNS.length,3+Math.floor(this.difficulty*1.8))
    const patWrapper=PATTERNS[Math.floor(Math.random()*maxPat)]
    const pattern=patWrapper[0]  // each pattern entry is [[...]]

    for(const entry of pattern) this._placeObs(tile,entry.lane,entry.id)

    const usedLanes=new Set(pattern.map(e=>e.lane))
    const freeLane=[0,1,2].find(l=>!usedLanes.has(l))??1
    if(Math.random()<0.6) this._placeCoins(tile,freeLane)
  }

  _placeObs(tile,lane,id){
    const def=OBS_DEFS[id]; if(!def)return
    const laneX=LANE_XS[lane]
    const obsZ=-(TILE_LEN*0.2+Math.random()*TILE_LEN*0.5)
    const mesh=this._getAsset(id)||makeProc(id)
    mesh.visible=true
    if(def.scale) mesh.scale.setScalar(def.scale)
    mesh.position.set(laneX,0,obsZ)
    tile.group.add(mesh)
    tile.obstacles.push({mesh,lane,laneX,localZ:obsZ,type:def.type,hitW:def.hitW,hitH:def.hitH})
  }

  _placeCoins(tile,lane){
    const laneX=LANE_XS[lane], startZ=-TILE_LEN*0.22
    for(let i=0;i<5;i++){
      const coin=this._getCoin()
      coin.visible=true
      coin.position.set(laneX,0.9,startZ-i*1.15)
      tile.group.add(coin)
      tile.coins.push({mesh:coin,lane,laneX,localZ:startZ-i*1.15,collected:false})
    }
  }

  _getCoin(){
    const free=this._coinPool.find(c=>!c.visible)
    if(free)return free
    const m=new THREE.Mesh(coinGeo,coinMat)
    m.castShadow=true
    this._coinPool.push(m);return m
  }

  update(dt,speed){
    const dz=speed*dt
    this.distance+=dz
    this.difficulty=Math.floor(this.distance/50)

    // Spin coins
    this._coinPool.forEach(c=>{if(c.visible){c.rotation.y+=3*dt;c.rotation.x+=1*dt}})

    // Move tiles
    for(const tile of this._tiles){
      if(!tile.active)continue
      tile.group.position.z+=dz
      if(tile.group.position.z>DESPAWN_Z){
        tile.active=false; tile.group.visible=false
        tile.obstacles.forEach(o=>tile.group.remove(o.mesh))
        tile.coins.forEach(c=>{tile.group.remove(c.mesh);c.mesh.visible=false})
        tile.obstacles=[]; tile.coins=[]
      }
    }

    // Spawn new tiles at front
    const active=this._tiles.filter(t=>t.active)
    const minZ=active.length?Math.min(...active.map(t=>t.group.position.z)):0
    while(minZ>-TILE_LEN*(NUM_TILES-2)){
      const farthest=Math.min(...this._tiles.filter(t=>t.active).map(t=>t.group.position.z))
      this._spawnTile(farthest-TILE_LEN)
      break
    }

    // Move scenery
    for(const s of this._scenery){
      s.position.z+=dz
      if(s.position.z>DESPAWN_Z+8){
        s.position.z-=this._scenery.length*8
        const side=Math.random()<0.5?-1:1
        s.position.x=side*(TRACK_W/2+1.1+Math.random()*2)
      }
    }
  }

  getObstacles(){
    const out=[]
    for(const tile of this._tiles){
      if(!tile.active)continue
      const tz=tile.group.position.z
      tile.obstacles.forEach(o=>out.push({...o,worldZ:tz+o.localZ}))
      tile.coins.filter(c=>!c.collected&&c.mesh.visible).forEach(c=>out.push({...c,worldZ:tz+c.localZ,type:'coin',hitW:0.35,hitH:0.5}))
    }
    return out
  }

  collectCoin(obs){obs.collected=true;obs.mesh.visible=false}

  reset(){
    this.distance=0;this.difficulty=0
    for(const tile of this._tiles){
      tile.active=false;tile.group.visible=false
      tile.obstacles.forEach(o=>tile.group.remove(o.mesh))
      tile.coins.forEach(c=>{tile.group.remove(c.mesh);c.mesh.visible=false})
      tile.obstacles=[];tile.coins=[]
    }
    this._coinPool.forEach(c=>{c.visible=false})
    this._spawnInitial()
  }

  destroy(){
    this._tiles.forEach(t=>this.scene.remove(t.group))
    this._scenery.forEach(s=>this.scene.remove(s))
  }
}
