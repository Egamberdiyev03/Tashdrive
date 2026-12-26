// Keeps the game smooth: measures real frame times and moves up or down a ladder of picture settings, one step at a time.
const LADDER = [ // r: share of the preset's sharpness, sh: frames between shadow updates, near: how far trees and cars keep full detail, reach: how far cars are drawn, top: never sharper than this, so that the bottom steps cost the same in every preset
  { r: 1.6, sh: 1, near: 1, reach: 1 }, { r: 1.3, sh: 1, near: 1, reach: 1 }, { r: 1, sh: 1, near: 1, reach: 1 }, { r: 1, sh: 2, near: .85, reach: 1, ao: 0 },
  { r: .92, sh: 3, near: .68, reach: .85, ao: 0 }, { r: .86, sh: 4, near: .52, reach: .7, ao: 0, post: 0, top: 1.2 }, { r: .8, sh: 5, near: .38, reach: .6, ao: 0, post: 0, top: 1.05 }, { r: .72, sh: 6, near: .28, reach: .5, ao: 0, post: 0, top: .9 },
  { r: .6, sh: 6, near: .28, reach: .5, ao: 0, post: 0, top: .75 }, { r: .5, sh: 6, near: .28, reach: .5, ao: 0, post: 0, top: .625 }, // sharpness goes last: a coarse picture is what people notice first
];
export class Pace {
  constructor({ base, cap, min, store, apply }) { this.b = base; this.cap = cap; this.min = min; this.store = store; this.fn = apply; this.t = []; this.rest = 3; this.good = 0; this.block = 0; this.upAt = -1e9; this.now = 0; const k = +store.get('pace3', 2); this.i = Number.isFinite(k) ? Math.max(0, Math.min(LADDER.length - 1, k)) : 2; this.set(this.i); }
  ratio(i) { const s = LADDER[i]; return Math.max(this.min, Math.min(this.cap, this.b * s.r, s.top ?? 9)); }
  set(i) { this.i = i; const s = LADDER[i]; this.s = { ...s, ratio: this.ratio(i) }; this.fn(this.s); this.store.set('pace3', i); }
  hold(s = 3) { this.rest = Math.max(this.rest, s); this.t.length = 0; } // after a jump or a reload the first seconds say nothing
  frame(dt) { // seconds since the last frame; returns how many ms may go into building the city this frame
    this.now += dt; const slow = this.avg = (this.avg ?? .017) * .9 + Math.min(dt, .1) * .1; if ((this.rest -= dt) > 0) return slow > .024 ? 2.5 : 4;
    this.t.push(dt); let sum = this.sum = (this.sum ?? 0) + dt; if (sum > 1.6) {
      const q = this.t.sort((a, b) => a - b), mid = q[q.length >> 1], high = q[q.length * .85 | 0]; this.t = []; this.sum = 0;
      if (this.half && this.now > this.back) { this.half = false; this.good = 0; this.set(LADDER.length - 1); this.rest = .6; return 2.5; } // battery saver may be off by now: look again, less often each time
      if (!this.half && this.i === LADDER.length - 1 && mid > .031 && mid < .0355) { this.half = true; this.back = this.now + (this.wait = Math.min(900, (this.wait ?? 45) * 2)); this.good = 0; this.set(4); this.rest = 1.5; return 2.5; } // held at 30 frames whatever we drop (battery saver): then rather a sharp picture at 30
      if (mid > (this.half ? .042 : .0225) || !this.half && q.filter(d => d > .025).length > q.length * .2) { // slow, or every few frames one comes late, which feels like stutter
        this.good = 0; if (this.now - this.upAt < 14) this.block = Math.min(600, (this.block || 30) * 2), this.free = this.now + this.block; if (this.i < LADDER.length - 1) { this.set(Math.min(LADDER.length - 1, this.i + (mid > (this.half ? .06 : .036) ? 2 : 1))); this.rest = 1.2; } }
      else if (high < (this.half ? .0345 : .0185)) { if (++this.good >= 5 && this.i > 0 && this.now > (this.free ?? 0)) { const next = this.ratio(this.i - 1); this.good = 0; if (next > this.s.ratio + .01 || LADDER[this.i - 1].sh < this.s.sh || LADDER[this.i - 1].near > this.s.near) { this.set(this.i - 1); this.upAt = this.now; this.rest = 1.2; } } }
      else this.good = 0;
    }
    return slow > .03 ? 1.6 : slow > .02 ? 2.5 : 4.5;
  }
}
