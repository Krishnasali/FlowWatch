// Deterministic two-lane scene. Expected crossings come from the simulated
// motion, independently of the detector's boxes, track IDs and line state.
const {Tracker, Detector} = require('./web/tracker.js');
const detector = new Detector(240,135);
const tracker = new Tracker();
const cars = [{x:-25, y:30, speed:3}, {x:267, y:80, speed:-4}];
const expected = {East:0,West:0};
for (let frame=0; frame<480; frame++) {
  const pixels = new Uint8Array(240*135*4);
  for (const car of cars) {
    const previous = car.x;
    car.x += car.speed;
    if (previous < 120 && car.x >= 120) expected.East++;
    if (previous > 120 && car.x <= 120) expected.West++;
    if (car.x > 270) car.x = -30;
    if (car.x < -30) car.x = 270;
    for (let y=car.y; y<car.y+10; y++) {
      for (let x=Math.max(0,car.x-10); x<Math.min(240,car.x+10); x++) {
        const p = 4*(240*y+x);
        pixels.fill(210,p,p+4);
      }
    }
  }
  tracker.step(detector.detect(pixels,36,60),120,frame/24);
}
for (const direction of ['East','West']) {
  const actual = tracker.events.filter(e=>e.direction===direction).length;
  console.log(direction,'expected',expected[direction],'detected',actual);
}
