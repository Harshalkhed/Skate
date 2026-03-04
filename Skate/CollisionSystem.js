// Simple AABB collision for the runner
// Skater moves in X (lanes) and Y (jump/slide), obstacles are at fixed lane X positions

const LANE_W      = 1.6
const HIT_ZONE_Z  = 1.2   // depth window in front of skater that counts as collision

export class CollisionSystem {
  /**
   * Check skater vs all active obstacles.
   * Returns { hit: bool, coin: bool, hitMesh: THREE.Object3D|null }
   */
  check(skater, obstacles) {
    const hb = skater.getHitbox()
    // Skater is always at Z=0 in world; obstacles come toward the camera (positive Z = passed)

    for (const obs of obstacles) {
      // Only check obstacles within the hit window
      if (obs.worldZ < -HIT_ZONE_Z || obs.worldZ > HIT_ZONE_Z) continue

      // X overlap: lane center must be within hitbox
      const dx = Math.abs(hb.x - obs.laneX)
      if (dx > hb.hw + obs.hitW / 2) continue

      if (obs.type === 'coin') {
        // Y: coins at ~0.8 height, collect if close enough
        return { hit: false, coin: true, hitMesh: obs.mesh, obs }
      }

      // Y overlap — check if skater body overlaps obstacle height
      const obsTopY = obs.hitH
      const skaterBottomY = hb.y - hb.hh
      const skaterTopY    = hb.y + hb.hh

      // Jump clears: if skater bottom is above obstacle top
      if (skaterBottomY > obsTopY + 0.05) continue

      // Slide clears rails/benches: if skater is crouching (slide)
      if (obs.type === 'slide' && skater.isSliding) continue

      // Collision!
      return { hit: true, coin: false, hitMesh: obs.mesh, obs }
    }

    return { hit: false, coin: false, hitMesh: null, obs: null }
  }
}
