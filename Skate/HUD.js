export class HUD {
  constructor() {
    this.scoreEl    = document.getElementById('score-val')
    this.distEl     = document.getElementById('dist-val')
    this.hiEl       = document.getElementById('hi-val')
    this.trickEl    = document.getElementById('trick-popup')
    this.comboEl    = document.getElementById('combo-val')
    this.speedBarEl = document.getElementById('speed-bar')
    this.milestoneEl= document.getElementById('milestone')
    this._trickTO   = null
    this._milestoneTO = null
    this._lastMilestone = 0
  }

  setScore(n) {
    this.scoreEl.textContent = Math.floor(n).toLocaleString()
    this.scoreEl.classList.add('pop')
    clearTimeout(this._popTO)
    this._popTO = setTimeout(() => this.scoreEl.classList.remove('pop'), 200)
  }

  setDistance(m) {
    this.distEl.textContent = Math.floor(m) + 'm'
    // Milestones every 100m
    const milestone = Math.floor(m / 100) * 100
    if (milestone > 0 && milestone !== this._lastMilestone) {
      this._lastMilestone = milestone
      this._showMilestone(milestone + 'm!')
    }
  }

  setHighScore(n) { this.hiEl.textContent = Math.floor(n).toLocaleString() }

  setSpeed(fraction) {
    this.speedBarEl.style.width = Math.min(100, fraction * 100) + '%'
  }

  showTrick(name, pts, mult) {
    clearTimeout(this._trickTO)
    const col = mult > 3 ? '#ffd700' : mult > 1 ? '#ff9800' : '#fff'
    this.trickEl.innerHTML = `<span style="color:${col}">${name}</span>  <span style="color:#ff6b35;font-size:28px">+${pts.toLocaleString()}</span>`
    this.trickEl.classList.add('show')

    if (mult > 1) {
      this.comboEl.textContent = `x${mult} COMBO`
      this.comboEl.classList.add('show')
    } else {
      this.comboEl.classList.remove('show')
    }

    this._trickTO = setTimeout(() => {
      this.trickEl.classList.remove('show')
      this.comboEl.classList.remove('show')
    }, 1400)
  }

  updateLaneIndicator(lane) {
    for (let i = 0; i < 3; i++) {
      const dot = document.getElementById(`dot-${i}`)
      if (dot) dot.classList.toggle('active', i === lane)
    }
  }

  _showMilestone(text) {
    clearTimeout(this._milestoneTO)
    this.milestoneEl.textContent = '🏁 ' + text
    this.milestoneEl.classList.add('show')
    this._milestoneTO = setTimeout(() => this.milestoneEl.classList.remove('show'), 2000)
  }

  showGameOver(score, dist, best, isNewBest) {
    document.getElementById('over-score').textContent = Math.floor(score).toLocaleString()
    document.getElementById('over-dist').textContent  = Math.floor(dist) + 'm'
    document.getElementById('over-best').textContent  = Math.floor(best).toLocaleString()

    document.getElementById('new-best-badge').style.display = isNewBest ? 'block' : 'none'

    const msgs = [
      'Try again!', 'Keep grinding!', 'You can do better!', 'So close!',
      'Nice run!', 'Getting there!', 'Bail city!', 'Almost had it!'
    ]
    document.getElementById('over-msg').textContent = msgs[Math.floor(Math.random() * msgs.length)]

    this.showScreen('screen-over')
  }

  showScreen(id) {
    ['screen-title','screen-over'].forEach(s => {
      const el = document.getElementById(s)
      if (el) { id === s ? el.classList.remove('hidden') : el.classList.add('hidden') }
    })
  }

  hideScreens() {
    document.getElementById('screen-title').classList.add('hidden')
    document.getElementById('screen-over').classList.add('hidden')
  }

  reset() {
    this.setScore(0)
    this.setDistance(0)
    this.setSpeed(0)
    this.trickEl.classList.remove('show')
    this.comboEl.classList.remove('show')
    this.milestoneEl.classList.remove('show')
    this._lastMilestone = 0
    this.updateLaneIndicator(1)
  }
}
