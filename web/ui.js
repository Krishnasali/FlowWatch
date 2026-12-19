const $ = id => document.getElementById(id);
const ctx = $('screen').getContext('2d');
const video = $('video');
const sample = document.createElement('canvas');
sample.width = 240;
sample.height = 135;
const low = sample.getContext('2d', {willReadFrequently:true});
let tracker, detector, mode = 'demo', tick = 0, paused = false, url, previous = -1;
let lastEvent = -1, generation = 0;

function reset(learn = false) {
  tracker = new Tracker();
  if (learn) detector = new Detector(240,135);
  lastEvent = -1;
  update([]);
}

function road(frame) {
  ctx.fillStyle = '#283339';
  ctx.fillRect(0,0,960,540);
  for (const y of [0,465]) {
    ctx.fillStyle = '#192329';
    ctx.fillRect(0,y,960,75);
    ctx.fillStyle = '#334348';
    for (let x = 0; x < 960; x += 64) ctx.fillRect(x,y+9,60,57);
  }
  for (const y of [81,457,267,274]) {
    ctx.fillStyle = y < 100 || y > 450 ? '#c2cccc' : '#dfa856';
    ctx.fillRect(0,y,960,3);
  }
  ctx.fillStyle = '#788689';
  for (let x = 0; x < 960; x += 74) {
    for (const y of [176,364]) ctx.fillRect(x,y,38,4);
  }
  if (!frame) return;
  // Synthetic input is drawn as pixels. Only the detector receives those pixels.
  const colors = ['#d8e7ee','#dc8650','#78b9ea','#9cc9b4','#ebbd5b'];
  [130,221,319,411].forEach((y,lane) => {
    const sign = lane < 2 ? -1 : 1;
    const step = [7,5,6,8][lane];
    for (let i = 0; i < 3; i++) {
      const pos = (i*435 + lane*133 + frame*step) % 1305 - 142;
      const x = sign === 1 ? pos : 960-pos;
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(sign,1);
      const w = i === 1 ? 132 : 92;
      ctx.fillStyle = colors[(lane+i)%colors.length];
      ctx.beginPath();
      ctx.roundRect(-w/2,-22,w,44,10);
      ctx.fill();
      ctx.fillStyle = '#46616d';
      ctx.fillRect(w/2-32,-17,15,34);
      ctx.fillRect(-w/2+12,-17,9,34);
      ctx.fillStyle = '#fffcc3';
      for (const edge of [-17,10]) ctx.fillRect(w/2-5,edge,5,7);
      ctx.restore();
    }
  });
}

function clock(seconds) {
  return [Math.floor(seconds/60),Math.floor(seconds%60)].map(x=>String(x).padStart(2,'0')).join(':');
}

function update(active) {
  $('m3').textContent = active.length;
  const events = tracker.events;
  if (lastEvent === events.length) return;
  lastEvent = events.length;
  const east = events.filter(e=>e.direction==='East').length;
  [lastEvent,east,lastEvent-east].forEach((v,i)=>$('m'+i).textContent=v);
  $('events').innerHTML = events.slice(-30).reverse().map(e=>
    `<tr><td>${clock(e.seconds)}</td><td>#${e.id}</td><td>${e.direction}</td></tr>`).join('') ||
    '<tr><td colspan="3">Waiting for crossings…</td></tr>';
  $('export').disabled = !events.length;
}

function render() {
  if (paused) return;
  if (mode === 'demo') road(tick);
  else {
    if (video.readyState < 2 || video.currentTime === previous) return;
    previous = video.currentTime;
    const scale = Math.min(960/video.videoWidth,540/video.videoHeight);
    const w = video.videoWidth*scale, h = video.videoHeight*scale;
    ctx.fillStyle = '#101719';
    ctx.fillRect(0,0,960,540);
    ctx.drawImage(video,(960-w)/2,(540-h)/2,w,h);
  }
  const seconds = mode === 'demo' ? tick/24 : video.currentTime;
  tick++;
  low.drawImage(ctx.canvas,0,0,240,135);
  const boxes = detector.detect(low.getImageData(0,0,240,135).data,
    +$('threshold').value,+$('area').value);
  const line = 2.4 * $('line').value;
  const active = tracker.step(boxes,line,seconds);
  ctx.fillStyle = '#54ebbf';
  ctx.fillRect(line*4-1,0,3,540);
  ctx.font = 'bold 14px monospace';
  for (const t of active) {
    const x = t.left*4, y = t.top*4;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#54ebbf';
    ctx.strokeRect(x-4,y-4,(t.right-t.left)*4+12,(t.bottom-t.top)*4+12);
    ctx.beginPath();
    for (const [a,b] of t.trail) ctx.lineTo(a*4,b*4);
    ctx.stroke();
    ctx.fillStyle = '#54ebbf';
    ctx.fillRect(x-4,y-24,54,20);
    ctx.fillStyle = '#071f19';
    ctx.fillText('#'+t.id,x,y-9);
  }
  $('clock').textContent = clock(seconds);
  update(active);
}

function state(stopped, message) {
  paused = stopped;
  $('status').textContent = message || (paused ? 'Paused' : 'Running');
  $('pause').textContent = paused ? 'Resume' : 'Pause';
}

async function start(kind, file) {
  const token = ++generation;
  state(true,'Loading');
  $('pause').disabled = true;
  $('error').textContent = '';
  video.pause();
  video.srcObject?.getTracks().forEach(t=>t.stop());
  video.srcObject = null;
  video.removeAttribute('src');
  video.load();
  if (url) URL.revokeObjectURL(url);
  try {
    if (kind === 'camera') {
      const stream = await navigator.mediaDevices.getUserMedia({video:true,audio:false});
      if (token !== generation) return stream.getTracks().forEach(t=>t.stop());
      video.srcObject = stream;
    } else if (kind === 'file') {
      video.src = url = URL.createObjectURL(file);
    }
    if (kind !== 'demo') await video.play();
    if (token !== generation) return;
    mode = kind;
    $('source').textContent = file?.name || (mode === 'demo' ? 'Junction 01 · Synthetic traffic' : 'Local webcam');
    previous = -1;
    tick = 0;
    reset(true);
    state(false);
    $('pause').disabled = false;
  } catch {
    if (token !== generation) return;
    await start('demo');
    $('error').textContent = 'Cannot open this source. Check video format or camera permissions.';
  }
}
$('demo').onclick = ()=>start('demo');
$('open').onclick = ()=>$('file').click();
$('file').onchange = e=>{
  const file = e.target.files[0];
  if (file) start('file', file);
  e.target.value = '';
};
$('camera').onclick = ()=>start('camera');
$('reset').onclick = ()=>reset();
$('pause').onclick = async ()=>{
  if (mode !== 'demo') {
    if (video.ended) {video.currentTime=0; reset(true);}
    if (paused) await video.play();
    else video.pause();
  }
  state(!paused);
};
video.onended = ()=>state(true,'Ended');
$('line').oninput = ()=>{ settings(); reset(); };
function settings() {
  $('l').value = $('line').value+'%';
  $('t').value = $('threshold').value;
  $('a').value = $('area').value+' px';
}
$('area').oninput = $('threshold').oninput = settings;
$('export').onclick = ()=>{
  const rows = tracker.events.map(e=>[e.seconds.toFixed(3),e.id,e.direction].join(','));
  const a = document.createElement('a');
  a.download = 'crossings.csv';
  a.href = URL.createObjectURL(new Blob(['seconds,track_id,direction\n'+rows.join('\n')]));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
settings();
start('demo');
setInterval(render,1000/24);
