// The same scene drives pointer hit tests and the keeper's local snapshots.
function createYard(canvas) {
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const art = {};
  const poses = ['sit', 'eat', 'sleep', 'step1', 'step2', 'wave', 'roll', 'sniff', 'joy'];
  const sizes = {
    ball: 0.16,
    sprout: 0.16,
    sunflower: 0.24,
    snowball: 0.145,
    snowpanda: 0.26,
    tire: 0.22,
    bubbles: 0.18,
    butterfly: 0.11,
    bench: 0.33,
    flower: 0.2,
    hut: 0.4,
    scale: 0.23,
    water: 0.19,
    nest: 0.38,
    leaf: 0.115,
    ice: 0.16,
  };
  let w, h, scale;
  const particles = [];
  let hits = [],
    sketch = [];
  const random = (i) => Math.abs(Math.sin(i * 952.1) * 533.28) % 1;
  async function prepare() {
    const names = ['yard', 'rain', 'snow', 'leaf', ...poses, ...Object.keys(Keeper.labels)];
    await Promise.all(
      names.map(async (name) => {
        if (art[name]) return;
        const img = new Image();
        img.src = Keeper.asset('art/' + name + '.webp');
        try {
          await img.decode();
        } catch (error) {
          if (name === 'rain' || name === 'snow') return;
          throw error;
        }
        art[name] = img;
      }),
    );
  }
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    scale = Math.min(w, h);
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function burst(id, x, y) {
    if (reduced) return;
    for (let n = 0; n < 9; n++) {
      particles.push({ id, x, y, age: 0, vx: (Math.random() - 0.5) * 0.78, vy: -0.4 - Math.random() * 0.48 });
    }
    if (particles.length > 90) particles.splice(0, particles.length - 90);
  }
  function drawSprite(img, x, y, width, height, angle = 0, flip = false) {
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.rotate(angle);
    ctx.drawImage(img, -width / 2, -height / 2, width, height);
    ctx.restore();
  }
  function shadow(x, y, width) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.16);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, width * 0.5);
    g.addColorStop(0, '#1d2c0bcc');
    g.addColorStop(1, '#1d2c0b00');
    ctx.fillStyle = g;
    ctx.fillRect(-width / 2, -width / 2, width, width);
    ctx.restore();
  }
  function ground(d) {
    const img = art[d.weather] || art.yard;
    // Keep the horizon above the animals on portrait and wide displays.
    const dw = Math.max(w, h * 1.33),
      dh = Math.max(h, w * 0.54);
    ctx.drawImage(img, (w - dw) / 2, 0, dw, dh);
  }
  function prop(p, d) {
    const age = d.t - (p.at || 0);
    const size = Math.max(
      38,
      ((sizes[p.id] || 0.14) + (p.id === 'snowball' ? (p.roll || 0) * 0.035 : 0)) * scale,
    );
    let x = p.x * w,
      y = p.y * h - size * 0.45;
    let angle = 0;
    if (!reduced) {
      if (p.id === 'butterfly') {
        x += Math.sin(age * 3) * size * 0.34;
        y += Math.cos(age * 4) * size * 0.3;
        angle = 0.38 * Math.sin(age * 6);
      } else if (p.id === 'bubbles') {
        y -= Math.min(age * 0.055, 0.22) * h;
        x += Math.sin(age * 2) * size * 0.14;
      } else if (p.id === 'ball' || p.id === 'tire' || p.id === 'snowball') {
        angle = (p.x * w) / (size * 0.5);
        if (p.id === 'ball') y -= Math.abs(Math.sin(age * 9)) * Math.exp(-age * 2) * scale * 0.19;
      }
    }
    shadow(p.x * w, p.y * h, size * 1.06);
    drawSprite(art[p.id], x, y, size, size, angle);
    hits.push({ p, x, y, r: Math.max(22, size * 0.47) });
  }
  function panda(d) {
    const size = scale * 0.445 * Keeper.friends[d.id].size * (0.81 + d.y * 0.26);
    const moving = !!d.move;
    const pose = reduced && moving ? 'step1' : d.pose;
    const height = (size * art[pose].height) / art[pose].width;
    const x = Keeper.clamp(d.x * w, size * 0.47, w - size * 0.47);
    const base = Keeper.clamp(d.y * h, height * 0.78, h - 32);
    const offset = pose === 'sleep' ? 0.13 : moving ? 0.185 : pose === 'roll' ? 0.105 : 0.06;
    const bounce = !reduced && moving ? Math.abs(Math.sin(d.t * 5 * Math.PI)) * size * 0.025 : 0;
    const y = base - height * (0.5 - offset) - bounce;
    shadow(x, base, size * 0.97);
    drawSprite(art[pose], x, y, size, height, 0, moving && d.face < 0);
    hits.push({ p: 'panda', x, y: y + (pose === 'sleep' ? size * 0.08 : 0), r: size * 0.36 });
    if (pose === 'sleep') {
      ctx.save();
      ctx.fillStyle = '#fff';
      ctx.shadowColor = '#153e28';
      ctx.shadowBlur = 5;
      for (let i = 0; i < 3; i++) {
        ctx.font = size * (0.1 + i * 0.035) + 'px Jua,sans-serif';
        ctx.fillText(
          'z',
          x + size * (0.07 + i * 0.12),
          y - size * (0.21 + i * 0.11) + (reduced ? 0 : 3 * Math.sin(d.t * 2 + i)),
        );
      }
      ctx.restore();
    }
  }
  function atmosphere(d) {
    const rain = d.weather === 'rain',
      snow = d.weather === 'snow';
    const dusk = Keeper.clamp((d.t - 330) / 84, 0, 1);
    ctx.save();
    if ((rain || snow) && !art[d.weather]) {
      ctx.fillStyle = rain ? '#203f6944' : '#d4faff44';
      ctx.fillRect(0, 0, w, h);
    }
    if (dusk) {
      const sunset = ctx.createLinearGradient(0, 0, 0, h);
      sunset.addColorStop(0, 'rgba(248,120,29,' + 0.55 * dusk + ')');
      sunset.addColorStop(0.7, 'rgba(255,140,39,' + 0.18 * dusk + ')');
      sunset.addColorStop(1, 'rgba(91,45,80,' + 0.38 * dusk + ')');
      ctx.fillStyle = sunset;
      ctx.fillRect(0, 0, w, h);
    }
    const t = reduced ? 0 : d.t;
    ctx.fillStyle = snow ? '#fff' : rain ? '#fff9' : '#fffab2c7';
    for (let i = 1; i < (rain ? 105 : snow ? 60 : 25); i++) {
      const y = ((random(i) + t * (rain ? 1.12 : snow ? 0.146 : 0.026)) % 1) * h;
      const x = (random(i + 80) * w + (rain ? -y * 0.14 : Math.sin(t + i) * 14) + w) % w;
      if (rain) ctx.fillRect(x, y, 1.35, 10);
      else {
        ctx.beginPath();
        ctx.arc(x, y, (snow ? 3.4 : 2.1) * (0.55 + random(i + 12)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  function draw(d, dt = 0) {
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) resize();
    hits = [];
    ground(d);
    const objects = [...d.items, ...d.leaves];
    objects.sort((a, b) => a.y - b.y);
    const front = [];
    for (const p of objects) {
      if (
        p.id === 'sprout' ||
        p.id === 'snowball' ||
        (p.y > d.y + 0.06 && !['hut', 'nest', 'bench'].includes(p.id))
      )
        front.push(p);
      else prop(p, d);
    }
    const path = sketch.length ? sketch : d.path;
    ctx.save();
    if (path.length) {
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#fff7be';
      ctx.setLineDash([2, 11]);
      ctx.beginPath();
      ctx.moveTo(d.x * w, d.y * h);
      if (!sketch.length && d.move) ctx.lineTo(d.move.x * w, d.move.y * h);
      for (const spot of path) ctx.lineTo(spot.x * w, spot.y * h);
      ctx.stroke();
    }
    for (const spot of d.trail) {
      const r = scale * 0.045 + 7 + (reduced ? 0 : Math.sin(d.t * 4) * 2);
      ctx.fillStyle = '#fffce0ec';
      ctx.strokeStyle = '#ffbc18';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#fff98c';
      ctx.shadowBlur = 12;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(spot.x * w, spot.y * h, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSprite(art.bamboo, spot.x * w, spot.y * h, r * 1.6, r * 1.6);
    }
    ctx.restore();
    panda(d);
    front.forEach((p) => prop(p, d));
    atmosphere(d);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age > 0.85) {
        particles.splice(i, 1);
        continue;
      }
      const x = p.x * w + p.vx * scale * p.age;
      const y = p.y * h + scale * (p.vy * p.age + 0.67 * p.age * p.age);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (0.85 - p.age) * 3);
      if (p.id === 'heart') {
        ctx.fillStyle = '#ff6277';
        ctx.font = 'bold ' + Math.round(scale * 0.06) + 'px sans-serif';
        ctx.fillText('♥', x, y);
      } else drawSprite(art[p.id], x, y, scale * 0.068, scale * 0.068, p.age * 5);
      ctx.restore();
    }
  }
  function hit(x, y) {
    return hits.findLast((item) => Math.hypot(x * w - item.x, y * h - item.y) < item.r)?.p;
  }
  function snapshot() {
    const photo = document.createElement('canvas');
    photo.width = Math.min(960, canvas.width);
    photo.height = Math.round((photo.width * h) / w);
    photo.getContext('2d').drawImage(canvas, 0, 0, photo.width, photo.height);
    return photo.toDataURL('image/jpeg', 0.85);
  }
  return {
    prepare,
    draw,
    hit,
    burst,
    snapshot,
    sketch(points) {
      sketch = points;
    },
    reset() {
      particles.length = 0;
      sketch = [];
    },
  };
}
