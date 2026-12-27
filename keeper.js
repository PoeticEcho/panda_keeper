'use strict';
(() => {
  const K = Keeper,
    $ = (id) => document.getElementById(id);
  const yard = createYard($('yard'));
  const dialog = $('dialog'),
    audio = $('narration');
  const key = 'bao-forest-1',
    soundKey = 'bao-sound-1';
  const weatherNames = { sun: '맑음', rain: '비', snow: '눈' };
  const tips = [
    '대나무는 든든하게, 간식은 조금씩!',
    '공을 튕기거나 비눗방울을 터뜨려 봐요.',
    '편하게 쉴 때까지 기다리는 것도 돌봄이에요.',
    '놓아둔 물건은 손가락으로 옮길 수 있어요.',
  ];
  const icon = (id) => '<svg aria-hidden="true"><use href="#s-' + id + '"/></svg>';
  const picture = (id) => '<img alt="" src="' + K.asset('art/' + id + '.webp') + '">';
  const escape = (text) =>
    String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const get = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch {
      return null;
    }
  };
  const put = (k, value) => {
    try {
      localStorage.setItem(k, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let muted = get(soundKey) === false,
    context,
    soundAt = -100;
  let d = null,
    selected = 'fubao',
    tab = 0,
    last = 0,
    lastSave = 0,
    ready = false;
  let modal = '',
    bakeTime = 0,
    bakeValue = 0,
    bakeSpot = null,
    flashTimer;
  let drag = null,
    lastSecond = -1,
    lastDraw = 0;
  const previous = get('bao_universe_v5_final_prod');
  if (Object.hasOwn(K.friends, previous?.selectedId)) selected = previous.selectedId;
  let saved = get(key);
  if (
    !saved ||
    !Object.hasOwn(K.friends, saved.id) ||
    !Number.isFinite(saved.t) ||
    !['items', 'leaves', 'found', 'photos', 'log', 'trail', 'path'].every((k) => Array.isArray(saved[k]))
  )
    saved = null;
  if (saved) {
    saved.photos = saved.photos
      .filter((v) => typeof v === 'string' && /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(v))
      .slice(-4);
    saved.found = saved.found.filter((v) => Object.hasOwn(K.badges, v));
    saved.items = saved.items.filter((p) => p && Object.hasOwn(K.labels, p.id));
    saved.leaves = saved.leaves.filter((p) => p?.id === 'leaf');
    if (saved.move && !['sit', 'wave', 'roll', 'sniff', 'eat'].includes(saved.move.after)) saved.move = null;
    if (!['sit', 'eat', 'sleep', 'step1', 'step2', 'wave', 'roll', 'sniff', 'joy'].includes(saved.pose))
      saved.pose = 'sit';
    selected = saved.id;
  }
  function save() {
    if (!d) return;
    saved = d;
    lastSave = d.t;
    if (!put(key, d)) {
      const partial = put(key, { ...d, photos: [] });
      $('loading').textContent = partial
        ? '저장 공간이 부족해 사진을 뺀 기록만 남아요.'
        : '이 브라우저에서는 창을 닫으면 기록이 사라져요.';
    }
  }
  function unlock() {
    if (muted) return;
    try {
      context ??= new (window.AudioContext || window.webkitAudioContext)();
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch {}
  }
  // Short tactile sounds only. The UI works without an audio device.
  function fx(kind = 'pop') {
    if (muted || !context) return;
    const now = context.currentTime;
    if (now - soundAt < 0.09) return;
    soundAt = now;
    const crunch = kind === 'crunch';
    for (let i = 0; i < (crunch ? 3 : 1); i++) {
      const osc = context.createOscillator(),
        gain = context.createGain(),
        at = now + i * 0.115;
      osc.type = crunch ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(crunch ? 160 + Math.random() * 80 : kind === 'purr' ? 145 : 460, at);
      osc.frequency.exponentialRampToValueAtTime(crunch ? 36 : kind === 'purr' ? 118 : 850, at + 0.11);
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.linearRampToValueAtTime(0.11, at + 0.012);
      const end = at + (kind === 'purr' ? 0.47 : 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, end);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(at);
      osc.stop(end);
    }
  }
  function say(id) {
    if (!id || muted || document.hidden) return;
    if (id === 'full' && !audio.paused) return;
    audio.pause();
    audio.src = K.asset('voice/' + id + '.mp3');
    audio.play().catch(() => {});
  }
  function syncSound() {
    document.querySelectorAll('.audio').forEach((btn) => {
      btn.innerHTML = icon(muted ? 'mute' : 'sound');
      btn.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
      btn.setAttribute('aria-pressed', String(!muted));
    });
  }
  document.addEventListener('pointerdown', unlock, { passive: true });
  document.querySelectorAll('.audio').forEach(
    (btn) =>
      (btn.onclick = () => {
        muted = !muted;
        put(soundKey, !muted);
        syncSound();
        if (muted) audio.pause();
        else {
          unlock();
          fx();
        }
      }),
  );
  function close() {
    modal = '';
    audio.pause();
    dialog.close();
    last = performance.now();
    if (d && !d.done) $('yard').focus({ preventScroll: true });
  }
  function sheet(type, title, html, buttons) {
    cancelDrag();
    audio.pause();
    modal = type;
    dialog.dataset.page = type;
    $('heading').textContent = title;
    $('content').innerHTML = html;
    $('buttons').replaceChildren();
    for (const [label, action] of buttons) {
      const btn = document.createElement('button');
      if (!$('buttons').childElementCount) btn.className = 'primary';
      btn.textContent = label;
      btn.onclick = action;
      $('buttons').append(btn);
    }
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $('buttons').firstChild.focus({ preventScroll: true });
    if (d) save();
  }
  function help() {
    sheet(
      'help',
      '오늘은 내가 사육사!',
      `<p>7분 동안 판다와 마음대로 놀아요.<br>뭐부터 해도 좋아요. 점수도, 실패도 없어요.</p>
    <p>물건을 톡 누르거나 풀밭으로 끌어 보세요. 풀밭을 누르면 판다가 따라와요. 자고 있다면 조용히 기다려 줘요.</p>
    <p>맑음 버튼으로 날씨를 바꿔 보세요. 비 오는 날에는 새싹을 키우고, 눈이 오면 눈덩이를 굴려 봐요.</p>
    <p>사진은 게임 화면만 담아요. 진행 중인 하루와 최근 사진 네 장은 이 브라우저에 저장돼요.</p>
    <small>이야기 속 돌봄 놀이예요. 실제 판다에게 직접 먹이를 주거나 가까이 다가가지 않아요.</small>
    <a href="classic.html">이전 버전과 기존 기록 열기</a>`,
      [['알겠어요', close]],
    );
  }
  function updateHome() {
    const resume = saved && !saved.done && saved.id === selected;
    for (const btn of $('friends').children)
      btn.setAttribute('aria-pressed', String(btn.dataset.id === selected));
    $('start').innerHTML =
      icon('play') +
      '<span>' +
      K.friends[selected].name +
      (resume ? '와 이어서 놀기' : '와 놀기') +
      '</span><small>' +
      (resume ? (saved.free ? '자유' : timeText(K.left(saved))) : '7분') +
      '</small>';
    $('other').hidden = !saved;
    $('other').textContent = saved?.done
      ? '지난 사육일지 보기'
      : resume
        ? '새로운 하루 시작하기'
        : '이어서 놀기 · ' + K.friends[saved?.id || selected].name;
  }
  function home() {
    save();
    d = null;
    close();
    document.body.classList.remove('play');
    $('game').hidden = true;
    $('home').hidden = false;
    updateHome();
    window.scrollTo(0, 0);
  }
  function requestNew() {
    if (!saved) return start();
    sheet(
      'new',
      '새로운 하루를 열까요?',
      '<p>새로 시작하면 지난 하루의 기록과 사진이 바뀌어요. 간직할 사진은 일지에서 먼저 내려받아 주세요.</p>',
      [
        ['새로 시작', start],
        ['지난 일지', () => journal(saved, 'home')],
        ['돌아가기', close],
      ],
    );
  }
  function start() {
    d = K.create(selected);
    begin(true);
  }
  function begin(fresh) {
    close();
    unlock();
    lastSecond = -1;
    lastSave = d.t;
    selected = d.id;
    $('home').hidden = true;
    $('game').hidden = false;
    document.body.classList.add('play');
    $('avatar').src = K.asset('art/' + d.id + '.webp');
    $('name').textContent = K.friends[d.id].name;
    $('award').textContent = '';
    yard.reset();
    showTab(0);
    hud();
    yard.draw(d);
    save();
    window.scrollTo(0, 0);
    last = performance.now();
    $('yard').focus({ preventScroll: true });
    if (fresh) say('start');
  }
  function resume() {
    d = saved;
    begin(false);
  }
  function pause() {
    if (!d || d.done) return;
    const buttons = [
      ['계속 놀기', close],
      ['사육일지', () => journal(d, 'pause')],
      ['저장하고 처음으로', home],
    ];
    if (!d.free && d.t >= 300) buttons.push(['오늘 마치기', finish]);
    if (d.free) buttons.push(['놀이 끝내기', finish]);
    sheet(
      'pause',
      '잠깐 쉬어 가요',
      '<p>쉬는 동안은 시간이 멈춰요.</p><p>물건을 끌어서 놓거나, 판다를 톡 눌러 인사해 보세요. 화살표로도 판다의 산책을 도울 수 있어요.</p>',
      buttons,
    );
  }
  function journal(day, source) {
    const photos = day.photos
      .map(
        (url, i) =>
          '<a download="bao-' +
          (i + 1) +
          '.jpg" href="' +
          url +
          '"><img src="' +
          url +
          '" alt="판다 사진 ' +
          (i + 1) +
          '">사진 저장 ↓</a>',
      )
      .join('');
    const stamps = day.found
      .map((key) => '<div>' + picture(K.badges[key][0]) + K.badges[key][1] + '</div>')
      .join('');
    const logs = day.log.map((l) => '<li><b>' + escape(l.time) + '</b>' + escape(l.text) + '</li>').join('');
    const buttons =
      source === 'finish'
        ? [
            [
              '더 놀기',
              () => {
                d.done = false;
                d.free = true;
                begin(false);
              },
            ],
            ['처음으로', home],
          ]
        : [['돌아가기', source === 'pause' ? pause : close]];
    const name = K.friends[day.id].name;
    const thanks = {
      bloom: '내 숲에 커다란 해바라기를 피워 줬어!',
      snowy: '함께 만든 눈판다랑 친구가 됐어!',
      friend: '내가 좋아하는 걸 기억해 줬어.',
      goal: '함께 공을 굴려서 신났어!',
      garden: '내 숲에 나비가 찾아왔어!',
      nap: '내가 편히 자도록 기다려 줬어.',
      tidy: '내가 걸을 길을 치워 줬어.',
      kind: '내가 배부른 걸 알아줬어.',
      check: '스스로 해내도록 기다려 줬어.',
      rain: '비를 피할 곳을 만들어 줬어.',
      chef: '맛있는 간식을 만들어 줬어.',
      cool: '더운 날 시원한 물을 줬어.',
      trail: '함께 냄새를 찾아서 즐거웠어!',
    };
    const discovery = day.found.findLast((key) => thanks[key] && key !== 'nap');
    const closing = thanks[discovery] || (day.found.includes('nap') ? thanks.nap : '내 곁에 함께 있어 줬어.');
    const intro =
      source === 'finish'
        ? '<p>“' +
          closing +
          ' 고마워, 사육사님!”</p><small>시간 제한 없이 같은 숲에서 더 놀 수 있어요.</small>'
        : '';
    const title = source === 'finish' ? name + '와 보낸 하루' : name + '의 사육일지';
    const souvenir = day.done
      ? '<a id="card" hidden download="bao-keeper.jpg"><img id="certificate" alt="하루 사육사증">사육사증 저장 ↓</a>'
      : '';
    sheet(
      source === 'finish' ? 'finish' : 'journal',
      title,
      intro +
        souvenir +
        (photos
          ? '<div class="photos">' + photos + '</div>'
          : '<small>카메라 버튼으로 우리만의 사진을 남겨 봐요.</small>') +
        '<div class="stamps">' +
        stamps +
        '</div>' +
        (source === 'finish'
          ? ''
          : '<details><summary>숨은 놀이 힌트</summary><p>공과 타이어, 꽃과 나비, 얼음과 물을 가까이 놓아 보세요. 비가 올 때 새싹에 물을 주거나 오두막을 지어 줘도 좋아요. 눈이 오면 눈덩이를 데굴데굴 굴려 보세요.</p><p>킁킁 산책을 누르고 풀밭에 길을 그려요. 판다가 냄새 세 곳을 찾아갈 수 있게 도와주세요.</p></details>') +
        (logs ? '<ul class="entries">' + logs + '</ul>' : '<p>판다와 함께한 순간이 여기에 남아요.</p>'),
      buttons,
    );
    if (day.done) makeCard(day, closing);
  }
  // A local keepsake uses the selected panda portrait. No child photo or name is needed.
  async function makeCard(day, closing) {
    const link = $('card');
    const portrait = document.querySelector('[data-id="' + day.id + '"] img');
    try {
      await Promise.all([portrait.decode(), document.fonts.ready]);
      if (!link.isConnected) return;
      const c = document.createElement('canvas');
      c.width = 1100;
      c.height = 560;
      const brush = c.getContext('2d');
      brush.fillStyle = '#174c37';
      brush.fillRect(0, 0, c.width, c.height);
      brush.save();
      brush.beginPath();
      brush.roundRect(580, 24, 496, 512, 52);
      brush.clip();
      brush.drawImage(portrait, 570, 24, 512, 512);
      brush.restore();
      brush.textAlign = 'center';
      brush.fillStyle = '#e2f6bd';
      brush.font = '40px Jua, sans-serif';
      brush.fillText(K.friends[day.id].name + '와 함께한 하루', 290, 110);
      brush.fillStyle = '#fff9e4';
      brush.font = '86px Jua, sans-serif';
      brush.fillText('하루 사육사증', 290, 228, 516);
      brush.font = '38px Jua, sans-serif';
      brush.fillText(closing, 290, 326, 490);
      brush.fillStyle = '#ffda72';
      brush.font = '52px Jua, sans-serif';
      brush.fillText('고마워, 사육사님!', 290, 418, 490);
      link.href = c.toDataURL('image/jpeg', 0.93);
      $('certificate').src = link.href;
      link.hidden = false;
    } catch {
      /* Downloads are optional when pixel access is unavailable. */
    }
  }
  function takePhoto() {
    yard.draw(d);
    try {
      d.photos.push(yard.snapshot());
    } catch {
      K.note(d, '사진을 담으려면 웹사이트에서 열어 주세요.');
      hud();
      return;
    }
    if (d.photos.length > 4) d.photos.shift();
    K.earn(d, 'photo');
    K.note(d, '찰칵! 일지에 최근 사진 네 장을 모아 둬요.');
    if (!reduced) $('yard').animate([{ opacity: 0.28 }, { opacity: 1 }], 230);
    fx();
    save();
    hud();
  }
  function finish() {
    d.done = true;
    if (!d.photos.length) {
      try {
        d.photos.push(yard.snapshot());
      } catch {
        /* The journal can finish without a photo. */
      }
    }
    journal(d, 'finish');
    say('finish');
  }
  function bake(x, y) {
    bakeSpot = { x, y };
    bakeTime = performance.now();
    sheet(
      'bake',
      '워토우 찌기',
      picture('bun') +
        '<p>옥수수 빵이 익고 있어요.<br>노란 곳에 오면 꺼내 봐요!</p><div class="track"><i id="needle"></i></div>',
      [
        [
          '꺼내기',
          () => {
            const success = bakeValue >= 32 && bakeValue <= 68;
            close();
            if (success) K.earn(d, 'chef');
            use('bun', bakeSpot.x, bakeSpot.y, true);
            if (!d.fullUntil && !K.sleeping(d))
              K.note(d, success ? '폭신폭신! 알맞게 익었어요.' : '조금 더 익혀서 한입만 줬어요.');
          },
        ],
        ['그만두기', close],
      ],
    );
    say('bake');
  }
  function showTab(index) {
    tab = index;
    [...$('tabs').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
    $('tools').replaceChildren();
    K.groups[index].slice(1).forEach((id) => {
      const b = document.createElement('button');
      b.className = 'tool';
      b.dataset.tool = id;
      b.innerHTML = picture(id) + K.labels[id];
      b.onclick = () => {
        if (!suppressClick) use(id);
      };
      b.onpointerdown = (e) => startDrag(e, id);
      $('tools').append(b);
    });
    $('tip').textContent = tips[index];
  }
  function pending(id) {
    return d.items.findLast((p) => p.id === id);
  }
  function seasonButton() {
    const button = $('season');
    const id = K.seasonTool(d);
    button.hidden = !id;
    $('tip').hidden = !!id;
    if (!id) return;
    const p = pending(id);
    const label =
      id === 'sprout'
        ? p
          ? '꽃 피우기'
          : '새싹 심기'
        : p
          ? '눈덩이 굴리기 ' + Math.floor(p.roll || 0) + '/3'
          : '눈덩이 만들기';
    if (button.textContent === label) return;
    button.dataset.tool = id;
    button.innerHTML = picture(id) + label;
  }
  function playSeason(p, distance) {
    K.playSeason(d, p, distance);
    if (p.id !== 'snowball') yard.burst('heart', p.x, p.y - 0.15);
    hud();
  }
  $('season').onpointerdown = (e) => startDrag(e, K.seasonTool(d));
  $('season').onclick = () => {
    if (!active() || suppressClick) return;
    const id = K.seasonTool(d);
    if (!id) return;
    const p = pending(id);
    if (p) {
      playSeason(p);
      fx();
      return;
    }
    // Taps place new projects in open space. Dragging always uses the chosen location.
    const space = ([x, y]) =>
      Math.min(Math.abs(x - d.x), ...d.items.map((p) => Math.hypot(p.x - x, p.y - y)));
    const spots = [
      [0.17, 0.55],
      [0.83, 0.8],
      [0.82, 0.49],
      [0.17, 0.78],
      [0.5, 0.65],
      [0.35, 0.7],
      [0.65, 0.7],
    ];
    use(id, ...spots.sort((a, b) => space(b) - space(a))[0]);
  };
  function use(id, x, y, cooked = false) {
    if (!active()) return;
    x ??= K.clamp(d.x + (d.x > 0.54 ? -0.15 : 0.15), 0.14, 0.86);
    y ??= K.clamp(d.y + 0.04, 0.53, 0.87);
    if (id === 'bun' && !cooked && !K.sleeping(d)) {
      bake(x, y);
      return;
    }
    const signal = K.use(d, id, x, y);
    if (signal === 'full' || signal === 'sprout' || signal === 'snowball') say(signal);
    fx(tab === 0 && !signal ? 'crunch' : 'pop');
    if (!signal && !K.sleeping(d)) yard.burst(id === 'broom' ? 'leaf' : 'heart', x, y - 0.1);
    hud();
  }
  function timeText(seconds) {
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }
  function hud() {
    const count = Number($('count').textContent);
    if (d.found.length > count && lastSecond >= 0) {
      $('award').textContent = '★ ' + K.badges[d.found.at(-1)][1];
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => ($('award').textContent = ''), 2200);
    }
    $('count').textContent = d.found.length;
    $('phase').textContent = K.phase(d.t);
    $('clock').textContent = d.free ? '자유 놀이' : timeText(K.left(d));
    $('progress').value = d.t;
    $('walk').textContent = d.trail.length ? '산책 ' + (3 - d.trail.length) + '/3' : '킁킁 산책';
    $('walk').setAttribute('aria-pressed', String(!!d.trail.length));
    $('weather').textContent = weatherNames[d.weather] + ' ↻';
    seasonButton();
    $('undo').disabled = !d.items.length;
    $('food').value = d.hunger;
    $('energy').value = d.energy;
    const message = d.t < d.until ? d.message : K.sleeping(d) ? '새근새근…' : '';
    if ($('speech').textContent !== message) $('speech').textContent = message;
    lastSecond = Math.floor(d.t);
  }
  function active() {
    return d && !d.done && !dialog.open && !document.hidden;
  }
  function point(e) {
    const b = $('yard').getBoundingClientRect();
    return { x: (e.clientX - b.x) / b.width, y: (e.clientY - b.y) / b.height };
  }
  let suppressClick = false;
  function startDrag(e, tool) {
    if (!active() || !e.isPrimary || e.button !== 0) return;
    const { x, y } = point(e);
    const trailHit = d.trail.some((p) => Math.hypot(p.x - x, p.y - y) < 0.082);
    drag = {
      tool,
      pointer: e.pointerId,
      path: trailHit ? [{ x, y }] : [],
      px: e.clientX,
      py: e.clientY,
      moving: false,
      distance: 0,
      hit: tool || trailHit ? null : yard.hit(x, y),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function moveDrag(e) {
    if (!drag || e.pointerId !== drag.pointer || !active()) return;
    if (!drag.moving && Math.hypot(e.clientX - drag.px, e.clientY - drag.py) < 8) return;
    drag.moving = true;
    if (drag.tool) {
      const ghost = $('ghost');
      ghost.src = K.asset('art/' + drag.tool + '.webp');
      ghost.hidden = false;
      ghost.style.left = e.clientX + 'px';
      ghost.style.top = e.clientY + 'px';
    } else if (drag.hit && drag.hit !== 'panda') {
      const { x, y } = point(e);
      const oldX = drag.hit.x,
        oldY = drag.hit.y;
      drag.hit.x = K.clamp(x, 0.09, 0.91);
      drag.hit.y = K.clamp(y + 0.055, 0.46, 0.94);
      drag.distance += Math.hypot(drag.hit.x - oldX, drag.hit.y - oldY);
      drag.hit.vx = 0;
    } else {
      const pos = point(e);
      pos.x = K.clamp(pos.x, 0.13, 0.87);
      pos.y = K.clamp(pos.y, 0.52, 0.86);
      const last = drag.path.at(-1);
      if (!last || Math.hypot(last.x - pos.x, last.y - pos.y) > 0.036) {
        if (drag.path.length === 60)
          drag.path.splice(0, 30, ...drag.path.slice(0, 30).filter((p, i) => i % 2 === 0));
        drag.path.push(pos);
      }
      yard.sketch(drag.path);
    }
  }
  function cancelDrag() {
    drag = null;
    yard.sketch([]);
    $('ghost').hidden = true;
  }
  function greet() {
    if (K.sleeping(d)) {
      K.note(d, '쉿, 자고 있어요. 옆에서 기다려 줘요.');
    } else {
      K.pose(d, d.pose === 'wave' ? 'joy' : 'wave');
      K.note(d, '반가워요! 앞발을 흔들어요.');
      yard.burst('heart', d.x, d.y - 0.25);
      fx('purr');
    }
    hud();
  }
  function drop(e) {
    if (!drag || drag.pointer !== e.pointerId) return;
    const { hit, moving, tool, px, path, distance } = drag;
    const { x, y } = point(e);
    cancelDrag();
    if (!active()) return;
    if (tool) {
      if (!moving) return;
      suppressClick = true;
      setTimeout(() => (suppressClick = false), 0);
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) use(tool, x, y);
      return;
    }
    if (hit === 'panda' && !moving) {
      greet();
      return;
    }
    if (hit && hit !== 'panda') {
      const index = d.leaves.indexOf(hit);
      if (index >= 0) {
        K.sweep(d, index);
        yard.burst('leaf', x, y);
      } else if (d.items.includes(hit)) {
        if (hit.id === 'snowball' || (!moving && ['sprout', 'sunflower', 'snowpanda'].includes(hit.id))) {
          playSeason(hit, distance);
        } else if (hit.id === 'bubbles') {
          d.items.splice(d.items.indexOf(hit), 1);
          yard.burst('bubbles', x, y);
          K.note(d, '톡! 방울이 조그맣게 흩어져요.');
          K.pose(d, 'joy');
        } else {
          if (['ball', 'tire'].includes(hit.id)) {
            hit.vx = moving ? K.clamp((e.clientX - px) / 110, -1, 1) : hit.x > 0.5 ? -0.82 : 0.82;
            hit.at = d.t;
            K.go(d, hit.x, hit.y, 'roll');
          } else if (!moving) K.go(d, hit.x, hit.y, hit.id === 'scale' ? 'sit' : 'sniff');
          K.combine(d, hit);
        }
      }
    } else if (K.sleeping(d)) K.note(d, '쿨쿨… 일어나면 같이 걸어요.');
    else if (path.length) K.follow(d, path);
    else K.go(d, x, y, 'sniff');
    fx();
    hud();
  }
  $('yard').onpointerdown = (e) => startDrag(e, null);
  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', cancelDrag);
  $('yard').onkeydown = (e) => {
    if (!active()) return;
    const byKey = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.11], ArrowDown: [0, 0.11] };
    const delta = byKey[e.key];
    if (delta) K.go(d, d.x + delta[0], d.y + delta[1]);
    else if (['Enter', ' '].includes(e.key)) greet();
    else return;
    e.preventDefault();
  };
  $('walk').onclick = () => {
    if (K.sleeping(d)) {
      K.note(d, '지금은 꿈나라에 있어요. 깨어나면 함께 걸어요.');
    } else K.startTrail(d);
    fx();
    hud();
  };
  $('undo').onclick = () => {
    if (!d.items.length) return;
    const item = d.items.pop();
    K.note(d, K.labels[item.id] + ' 치우기 완료!');
    fx();
    hud();
  };
  $('weather').onclick = () => {
    K.setWeather(d, { sun: 'rain', rain: 'snow', snow: 'sun' }[d.weather]);
    K.note(
      d,
      {
        sun: '햇살이 반짝반짝!',
        rain: '토독토독! 빗물로 새싹을 키워 볼까요?',
        snow: '눈덩이를 굴리면 누가 나타날까요?',
      }[d.weather],
    );
    if (d.weather === 'snow') K.pose(d, 'roll');
    fx();
    hud();
  };
  $('camera').onclick = takePhoto;
  $('book').onclick = () => journal(d, 'game');
  $('pause').onclick = pause;
  $('help').onclick = help;
  $('start').onclick = () => {
    if (!ready) {
      prepare();
      return;
    }
    if (saved && !saved.done && saved.id === selected) resume();
    else requestNew();
  };
  $('other').onclick = () => {
    if (saved.done) journal(saved, 'home');
    else if (saved.id === selected) requestNew();
    else resume();
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    if (modal === 'finish') home();
    else close();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active()) {
      e.preventDefault();
      pause();
    }
  });
  function suspend() {
    audio.pause();
    cancelDrag();
    if (d && !d.done && !dialog.open) pause();
    else save();
    last = performance.now();
  }
  window.addEventListener('pagehide', suspend);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else last = performance.now();
  });
  function frame(now) {
    requestAnimationFrame(frame);
    if (modal === 'bake') {
      bakeValue = reduced ? 50 : 50 - 49 * Math.cos((now - bakeTime) * 0.002);
      $('needle').style.left = bakeValue + '%';
    }
    if (!active()) return;
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    const trailLeft = d.trail.length;
    const event = K.tick(d, dt);
    if (d.trail.length < trailLeft) {
      fx();
      yard.burst('leaf', d.x, d.y - 0.13);
      hud();
    }
    if (d.done) {
      yard.draw(d);
      finish();
      return;
    }
    if (event) say(event);
    if (event || Math.floor(d.t) !== lastSecond || d.found.length !== Number($('count').textContent)) hud();
    if (d.t - lastSave >= 5) save();
    if (now - lastDraw >= 1000 / (reduced ? 15 : 35)) {
      yard.draw(d, Math.min(0.1, (now - lastDraw) / 1000));
      lastDraw = now;
    }
  }
  async function prepare() {
    $('start').disabled = $('other').disabled = true;
    try {
      await yard.prepare();
      ready = true;
      $('loading').textContent = '';
    } catch {
      $('loading').textContent = '사진을 불러오지 못했어요. 시작 버튼으로 다시 시도해 주세요.';
    }
    $('start').disabled = false;
    $('other').disabled = !ready;
  }
  for (const [id, info] of Object.entries(K.friends)) {
    const btn = document.createElement('button');
    btn.className = 'friend';
    btn.dataset.id = id;
    btn.innerHTML = picture(id) + '<strong>' + info.name + '</strong><small>' + info.trait + '</small>';
    btn.onclick = () => {
      selected = id;
      updateHome();
      fx();
    };
    $('friends').append(btn);
  }
  K.groups.forEach(([label], index) => {
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.onclick = () => {
      showTab(index);
      fx();
    };
    $('tabs').append(btn);
  });
  syncSound();
  updateHome();
  prepare();
  requestAnimationFrame(frame);
})();
