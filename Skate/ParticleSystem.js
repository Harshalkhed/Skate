import * as THREE from 'three'

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene
    this._pool = []
    this._init(140)
  }
  _init(n) {
    const geo = new THREE.SphereGeometry(0.075, 4, 4)
    for (let i = 0; i < n; i++) {
      const mat  = new THREE.MeshBasicMaterial({color:0xff6b35,transparent:true,opacity:1})
      const mesh = new THREE.Mesh(geo, mat)
      mesh.visible = false
      mesh.userData = {active:false,vel:new THREE.Vector3(),life:0,max:0}
      this.scene.add(mesh); this._pool.push(mesh)
    }
  }
  _get() { return this._pool.find(p=>!p.userData.active) }

  burst(pos, color=0xff6b35, count=14) {
    for (let i=0;i<count;i++) {
      const p = this._get(); if(!p) continue
      p.material.color.setHex(color); p.material.opacity=1
      p.position.copy(pos); p.position.y += 0.9
      p.userData.vel.set((Math.random()-.5)*7, Math.random()*6+2, (Math.random()-.5)*4)
      p.userData.life=0; p.userData.max=.38+Math.random()*.42
      p.userData.active=true; p.visible=true; p.scale.setScalar(1)
    }
  }
  crashBurst(pos) { this.burst(pos, 0xff2222, 22) }
  coinBurst(pos)  { this.burst(pos, 0xffd700, 10) }

  update(dt) {
    for (const p of this._pool) {
      if (!p.userData.active) continue
      p.userData.life += dt
      const t = p.userData.life / p.userData.max
      if (t>=1){p.userData.active=false;p.visible=false;continue}
      p.userData.vel.y -= 16*dt
      p.position.addScaledVector(p.userData.vel, dt)
      p.scale.setScalar(1-t*.82)
      p.material.opacity = 1-t
    }
  }
  destroy() { this._pool.forEach(p=>this.scene.remove(p)) }
}
