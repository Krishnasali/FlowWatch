const {test} = require('node:test');
const assert = require('node:assert/strict');
const {Detector, Tracker} = require('./web/tracker.js');

function sequence(xs) {
  const t = new Tracker();
  xs.forEach((x,i)=>t.step(x == null ? [] : [{x, y:4}],20,i));
  return t.events.map(e=>e.direction);
}

test('both directions and repeat crossing', ()=>{
  assert.deepEqual(sequence([9,14,19,23,28,23,17]),['East','West']);
});
test('line jitter', ()=>assert.deepEqual(sequence([15,18,20,21,19,22]),[]));
test('short occlusion', ()=>assert.deepEqual(sequence([10,14,null,21,25]),['East']));
test('track expiry', ()=>assert.deepEqual(sequence([10,14,...Array(6),25,28,30]),[]));
test('adjacent rows do not wrap', ()=>{
  const d = new Detector(8,4);
  const p = new Uint8Array(128);
  d.detect(p,30,1);
  p.fill(255,28,36);
  assert.equal(d.detect(p,30,1).length,2);
});
test('pixel to crossing integration with background adaptation', ()=>{
  const d = new Detector(48,20), t = new Tracker();
  for (let frame=0; frame<20; frame++) {
    const pixels = new Uint8Array(48*20*4);
    if (frame) for (let y=4; y<10; y++) {
      const offset = 4*(48*y+2*frame);
      pixels.fill(200,offset,offset+24);
    }
    t.step(d.detect(pixels,40,12),24,frame);
  }
  assert.deepEqual(t.events.map(e=>e.direction),['East']);
});
