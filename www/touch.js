// Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// 2.41.0: touchscreen gestures, the same rules as touch_gestures.py in Open World for Linux. Times are in seconds.
// Gestures are [name, fingers, x, y]: explore, tap, double, left, right, up, down.
"use strict";
const TOUCH_SLOP = 24, TOUCH_SWIPE = 60, TOUCH_HOLD = 0.3, TOUCH_DOUBLE = 0.35;
class Gestures {
  constructor() { this.reset(); this.waiting = null; }
  reset() { this.fingers = new Map(); this.most = 0; this.began = 0; this.first = null; this.exploring = false; }
  down(id, x, y, now) {
    if (!this.fingers.size) { this.reset(); this.began = now; this.first = id; }
    this.fingers.set(id, [x, y, x, y]);
    this.most = Math.max(this.most, this.fingers.size);
    return [];
  }
  move(id, x, y, now) {
    const f = this.fingers.get(id);
    if (!f) return [];
    f[2] = x; f[3] = y;
    if (this.most !== 1 || now - this.began < TOUCH_HOLD) return [];
    this.exploring = true;
    return [["explore", 1, x, y]];
  }
  up(id, x, y, now) {
    const f = this.fingers.get(id);
    if (!f) return [];
    this.fingers.delete(id);
    if (id === this.first) this.last = [f[0], f[1], x, y];
    if (this.fingers.size) return [];
    const [x0, y0, x1, y1] = this.last, dx = x1 - x0, dy = y1 - y0, n = this.most, quick = now - this.began, explored = this.exploring;
    this.reset();
    if (explored) return [];
    const far = Math.max(Math.abs(dx), Math.abs(dy));
    if (far >= TOUCH_SWIPE && quick <= 0.6) {
      this.waiting = null;
      return [[Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"), n, x1, y1]];
    }
    if (n > 1) { this.waiting = null; return far < TOUCH_SWIPE ? [["tap", n, x1, y1]] : []; }
    if (quick >= TOUCH_HOLD || far >= TOUCH_SLOP) return [["explore", 1, x1, y1]];
    if (this.waiting && now - this.waiting[0] <= TOUCH_DOUBLE + 0.1) { this.waiting = null; return [["double", 1, x1, y1]]; }
    this.waiting = [now, x1, y1];
    return [];
  }
  tick(now) {
    const out = [];
    if (this.waiting && !this.fingers.size && now - this.waiting[0] > TOUCH_DOUBLE) { out.push(["tap", 1, this.waiting[1], this.waiting[2]]); this.waiting = null; }
    if (this.most === 1 && this.fingers.size && !this.exploring && now - this.began >= TOUCH_HOLD) {
      const [x0, y0, x, y] = this.fingers.get(this.first);
      if (Math.max(Math.abs(x - x0), Math.abs(y - y0)) < TOUCH_SLOP) { this.exploring = true; out.push(["explore", 1, x, y]); }
    }
    return out;
  }
  cancel() { this.reset(); this.waiting = null; }
}
