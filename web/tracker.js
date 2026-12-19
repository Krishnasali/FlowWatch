// A small foreground detector and a motion-predicted centroid tracker.
// Input is interleaved RGBA. Coordinates are in analysis pixels.
class Detector {
  constructor(width, height) {
    this.w = width;
    this.h = height;
    this.mask = new Uint8Array(width * height);
    this.queue = new Int32Array(width * height);
    this.background = new Float32Array(width * height * 3);
    this.ready = false;
  }

  detect(pixels, threshold, minArea) {
    const {w, h, mask, queue, background: bg} = this;
    mask.fill(0);
    for (let p = 0; p < mask.length; p++) {
      let delta = 0;
      for (let c = 0; c < 3; c++) {
        delta += Math.abs(pixels[4*p+c] - bg[3*p+c]);
      }
      const active = this.ready && delta > threshold * 3;
      // Learn foreground slowly to avoid rapidly absorbing passing objects.
      const rate = !this.ready ? 1 : active ? 0.009 : 0.08;
      for (let c = 0; c < 3; c++) {
        bg[3*p+c] += rate * (pixels[4*p+c] - bg[3*p+c]);
      }
      if (active) mask[p] = 1;
    }
    this.ready = true;

    // Flood-fill 4-connected components. Avoid wrapping across row edges.
    const boxes = [];
    for (let start = 0; start < mask.length; start++) {
      if (!mask[start]) continue;
      let head = 0, end = 0, left = w, right = 0, top = h, bottom = 0;
      const push = p => {
        if (mask[p]) {
          queue[end++] = p;
          mask[p] = 0;
        }
      };
      push(start);
      while (head < end) {
        const p = queue[head++], x = p % w, y = Math.floor(p / w);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        if (x > 0) push(p-1);
        if (x+1 < w) push(p+1);
        if (y > 0) push(p-w);
        if (y+1 < h) push(p+w);
      }
      if (end >= minArea && end < w*h*0.45) {
        boxes.push({x:(left+right)/2, y:(top+bottom)/2, left, right, top, bottom, area:end});
      }
    }
    return boxes.sort((a,b) => b.area-a.area).slice(0, 60);
  }
}

class Tracker {
  constructor() {
    this.tracks = [];
    this.events = [];
    this.next = 1;
  }

  step(boxes, line, seconds) {
    // Match by distance to predicted center, with one assignment per track.
    const pairs = [];
    for (const t of this.tracks) {
      const dt = t.missed + 1;
      for (const box of boxes) {
        const cost = Math.hypot(t.x + dt*t.vx - box.x, t.y + dt*t.vy - box.y);
        if (cost < 15 + dt*2) pairs.push({t, box, cost});
      }
    }
    const used = new Set(), assigned = new Set();
    for (const {t, box} of pairs.sort((a,b) => a.cost-b.cost)) {
      if (used.has(box) || assigned.has(t)) continue;
      used.add(box);
      assigned.add(t);
      t.vx = 0.6*t.vx + 0.4*(box.x-t.x)/(1+t.missed);
      t.vy = 0.6*t.vy + 0.4*(box.y-t.y)/(1+t.missed);
      Object.assign(t, box, {missed:0, hits:t.hits+1});
      t.trail.push([box.x, box.y]);
      if (t.trail.length > 18) t.trail.shift();
      // Dead band rejects oscillation along the counting line.
      const side = Math.abs(t.x-line) > 2 ? Math.sign(t.x-line) : 0;
      if (side && t.side && t.side !== side && t.hits >= 3) {
        this.events.push({seconds, id:t.id, direction:side > 0 ? 'East' : 'West'});
      }
      if (side) t.side = side;
    }
    this.tracks = this.tracks.filter(t => assigned.has(t) || ++t.missed <= 5);
    for (const box of boxes) {
      if (!used.has(box)) {
        this.tracks.push({...box, id:this.next++, hits:1, missed:0, vx:0, vy:0,
          side:Math.abs(box.x-line)>2 ? Math.sign(box.x-line) : 0, trail:[[box.x,box.y]]});
      }
    }
    return this.tracks.filter(t => !t.missed && t.hits >= 3);
  }
}

if (typeof module !== 'undefined') module.exports = {Tracker, Detector};
