// Simulation time is active play time. Nothing decays while the keeper is away.
const Keeper = (() => {
  const duration = 420;
  // The optional single-file build embeds the same assets as data URLs.
  const asset = (path) => globalThis.baoFiles?.[path] ?? path;
  const friends = {
    fubao: {
      name: '푸바오',
      favorite: 'bamboo',
      size: 1,
      trait: '대나무 미식가',
      delight: '와삭! 오늘은 이 줄기가 제일 맛있나 봐요.',
    },
    lebao: {
      name: '러바오',
      favorite: 'tire',
      size: 1.12,
      trait: '느긋한 장난꾼',
      delight: '러바오의 특기! 타이어 옆에서 데굴데굴!',
    },
    ruibao: {
      name: '루이바오',
      favorite: 'flower',
      size: 0.9,
      trait: '꽃을 좋아해요',
      delight: '살금살금 다가와 꽃향기를 맡아요.',
    },
    huibao: {
      name: '후이바오',
      favorite: 'ball',
      size: 0.88,
      trait: '공놀이 대장',
      delight: '후이바오 선수, 힘차게 공을 뻥!',
    },
  };
  const groups = [
    ['먹이', 'bamboo', 'apple', 'carrot', 'bun'],
    ['놀이', 'ball', 'tire', 'butterfly', 'bubbles'],
    ['돌봄', 'water', 'broom', 'nest', 'scale'],
    ['꾸미기', 'flower', 'ice', 'bench', 'hut'],
  ];
  const labels = {
    bamboo: '대나무',
    apple: '사과',
    carrot: '당근',
    bun: '워토우',
    ball: '공',
    tire: '타이어',
    butterfly: '나비',
    bubbles: '비눗방울',
    water: '물그릇',
    broom: '빗자루',
    nest: '낮잠',
    scale: '몸무게',
    flower: '꽃밭',
    ice: '얼음',
    bench: '평상',
    hut: '오두막',
    sprout: '새싹',
    sunflower: '해바라기',
    snowball: '눈덩이',
    snowpanda: '눈판다',
  };
  const badges = {
    bloom: ['sunflower', '쑥쑥 정원', '빗물을 머금은 새싹을 해바라기로 키웠어요.'],
    snowy: ['snowpanda', '눈밭 친구', '눈덩이를 굴려 눈판다를 만들었어요.'],
    trail: ['step1', '산책 대장', '풀밭에 숨은 냄새 세 곳을 함께 찾았어요.'],
    friend: ['bamboo', '취향 발견', '제일 좋아하는 걸 찾아줬어요.'],
    tidy: ['broom', '숲 지킴이', '풀밭에 떨어진 잎을 치웠어요.'],
    garden: ['butterfly', '나비 정원', '꽃과 나비가 만났어요.'],
    goal: ['ball', '데굴데굴', '공과 타이어를 함께 굴렸어요.'],
    nap: ['nest', '포근한 꿈', '잠에서 깰 때까지 기다려 줬어요.'],
    cool: ['ice', '시원한 여름', '물그릇 옆에 얼음을 놓았어요.'],
    chef: ['bun', '꼬마 요리사', '워토우를 맛있게 쪘어요.'],
    rain: ['hut', '비 오는 날', '비를 피할 곳을 마련했어요.'],
    photo: ['wave', '찰칵!', '판다의 모습을 사진에 담았어요.'],
    check: ['scale', '건강 친구', '스스로 저울에 올라왔어요.'],
    kind: ['sit', '마음 읽기', '배부르다는 신호를 알아차렸어요.'],
  };
  const events = [
    [38, 'leaves', '바람에 낙엽이 날아왔어요. 톡톡 치워 볼까요?'],
    [83, 'butterfly', '팔랑팔랑! 나비가 꽃을 찾고 있어요.'],
    [133, 'hot', '햇볕이 따끈해요. 물과 얼음은 어때요?'],
    [184, 'rain', '보슬비가 내려요. 오두막이 있으면 좋겠어요.'],
    [235, 'nap', '하암… 잠깐 눈을 붙일게요.'],
    [290, 'play', '공이랑 타이어를 같이 굴려 볼까요?'],
    [342, 'leaves', '살랑살랑, 낙엽이 또 날아왔어요.'],
    [382, 'sunset', '노을이 예뻐요. 사진을 남겨 볼까요?'],
  ];
  const clamp = (v, min = 0, max = 100) => Math.max(min, Math.min(max, v));
  const phase = (t) => (t < 130 ? '아침' : t < 280 ? '한낮' : t < 365 ? '오후' : '노을');
  const left = (d) => Math.max(0, Math.ceil(duration - d.t));
  const sleeping = (d) => d.sleepUntil > d.t;
  function create(id) {
    if (!Object.hasOwn(friends, id)) throw Error('Unknown panda');
    return {
      id,
      t: 0,
      done: false,
      free: false,
      weather: 'sun',
      event: 0,
      hunger: 53,
      energy: 76,
      x: 0.5,
      y: 0.79,
      face: 1,
      pose: 'wave',
      poseUntil: 4,
      move: null,
      sleepUntil: 0,
      idleAt: 10,
      items: [
        { id: 'flower', x: 0.15, y: 0.82, at: 0 },
        { id: 'ball', x: 0.79, y: 0.67, at: 0 },
      ],
      leaves: [],
      path: [],
      trail: [],
      walks: 0,
      found: [],
      log: [],
      photos: [],
      lastSnack: -60,
      nextHint: 18,
      fullUntil: 0,
      message: '물건을 누르거나 풀밭에 끌어다 놓아요!',
      until: 8,
    };
  }
  function note(d, message, seconds = 5) {
    d.message = message;
    d.until = d.t + seconds;
  }
  function pose(d, kind, seconds = 3) {
    if (sleeping(d)) return;
    d.move = null;
    d.path = [];
    d.pose = kind;
    d.poseUntil = d.t + seconds;
    d.idleAt = d.poseUntil + 5;
  }
  function startTrail(d) {
    if (d.trail.length) {
      d.trail = [];
      note(d, '이제 어디든 마음대로 걸어요.');
      return;
    }
    // Give each scent its own lane and keep it away from the panda's start.
    pose(d, 'sniff');
    d.trail = [0.21, 0.5, 0.79].map((center, i) => {
      const x = center + (Math.random() - 0.5) * 0.09;
      let y = (i + d.walks) % 2 ? 0.81 : 0.55;
      if (Math.hypot(x - d.x, y - d.y) < 0.16) y = 1.36 - y;
      return { x, y };
    });
    note(d, '빛나는 곳을 톡 누르거나 길을 그려 봐요!', 7);
  }
  function follow(d, points) {
    if (sleeping(d) || !points.length) return;
    go(d, points[0].x, points[0].y, 'sniff');
    d.path = points.slice(1, 61);
  }
  function go(d, x, y, after = 'sit') {
    if (sleeping(d)) return;
    d.path = [];
    d.face = x < d.x ? -1 : 1;
    d.move = { x: clamp(x, 0.13, 0.87), y: clamp(y, 0.52, 0.86), after };
    d.idleAt = d.t + 9;
  }
  function record(d, text) {
    d.log.unshift({ time: phase(d.t), text });
    d.log.length = Math.min(d.log.length, 20);
  }
  function earn(d, key) {
    if (d.found.includes(key)) return;
    d.found.push(key);
    record(d, badges[key][2]);
  }
  function add(d, id, x, y, life = 0) {
    const prop = {
      id,
      x: clamp(x, 0.09, 0.91),
      y: clamp(y, 0.46, 0.96),
      at: d.t,
      expires: life ? d.t + life : 0,
    };
    if (d.items.length >= 18) d.items.shift();
    d.items.push(prop);
    return prop;
  }
  function seasonTool(d) {
    return d.weather === 'rain' ? 'sprout' : d.weather === 'snow' ? 'snowball' : null;
  }
  function playSeason(d, p, distance = 0) {
    if (d.done || !d.items.includes(p)) return;
    if (p.id === 'sprout') {
      p.id = 'sunflower';
      earn(d, 'bloom');
      note(d, '활짝! 해바라기를 톡 눌러 나비를 불러 봐요.');
      combine(d, p);
    } else if (p.id === 'snowball') {
      p.roll = (p.roll || 0) + Math.max(1, distance * 6);
      if (p.roll < 3) {
        note(d, '데굴데굴! 눈덩이를 더 굴려 봐요.');
        return;
      }
      p.id = 'snowpanda';
      earn(d, 'snowy');
      note(d, '짜잔! 눈판다가 생겼어요. 인사해 볼까요?');
    } else if (p.id === 'sunflower') {
      const butterfly = add(d, 'butterfly', p.x, p.y, 32);
      combine(d, butterfly);
      return;
    } else if (p.id === 'snowpanda') {
      go(d, p.x + (p.x > 0.5 ? -0.25 : 0.25), p.y, 'roll');
      note(d, '눈판다 옆에서 데굴데굴!');
      return;
    } else return;
    p.at = d.t;
    pose(d, 'joy');
  }
  function setWeather(d, weather, automatic = false) {
    if (!automatic) d.chosenUntil = d.t + 45;
    if (weather === 'sun') for (const p of d.items) if (p.id === 'sprout') playSeason(d, p);
    d.weather = weather;
    if (weather === 'rain' && d.items.some((p) => p.id === 'hut')) earn(d, 'rain');
  }
  function rest(d) {
    pose(d, 'sleep', 12);
    d.sleepUntil = d.t + 12;
    d.move = null;
    d.pose = 'sleep';
    d.idleAt = d.sleepUntil + 6;
  }
  // Combinations work in either order. Objects can also be brought together later.
  function combine(d, prop) {
    const matches = (p, id) => p.id === id || (id === 'flower' && p.id === 'sunflower');
    function near(id) {
      if (matches(prop, id)) return prop;
      let best,
        distance = 0.34;
      for (const p of d.items) {
        if (!matches(p, id)) continue;
        const dist = Math.hypot(p.x - prop.x, p.y - prop.y);
        if (dist < distance) {
          best = p;
          distance = dist;
        }
      }
      return best;
    }
    const pair = (a, b) => (matches(prop, a) && near(b)) || (matches(prop, b) && near(a));
    if (pair('water', 'sprout')) {
      playSeason(d, near('sprout'));
    } else if (pair('flower', 'butterfly')) {
      earn(d, 'garden');
      const butterfly = near('butterfly'),
        flower = near('flower');
      butterfly.x = flower.x;
      butterfly.y = flower.y - (flower.id === 'sunflower' ? 0.17 : 0.11);
      note(d, '나비가 꽃에 사뿐히 앉았어요!');
    } else if (pair('ball', 'tire')) {
      earn(d, 'goal');
      near('ball').vx = prop.x > 0.5 ? -0.56 : 0.56;
      near('tire').vx = prop.x > 0.5 ? 0.32 : -0.32;
      pose(d, 'roll');
      note(d, '우당탕! 공도 타이어도 같이 굴러요!');
    } else if (pair('water', 'ice')) {
      earn(d, 'cool');
      note(d, '얼음이 사르르, 시원한 물이 됐어요.');
    } else if (prop.id === 'hut' && d.weather === 'rain') {
      earn(d, 'rain');
      note(d, '빗방울을 피해 쏙 들어갈 수 있어요.');
    }
  }
  function sweep(d, index) {
    if (d.leaves.length) {
      if (index == null) d.leaves = [];
      else d.leaves.splice(index, 1);
      if (!d.leaves.length) earn(d, 'tidy');
    }
    note(d, d.leaves.length ? '사각사각, 한 장 더!' : '반짝반짝! 발바닥이 보송해요.');
    pose(d, 'wave', 2);
  }
  function use(d, id, x, y) {
    if (d.done || !Object.hasOwn(labels, id)) return;
    if (id === 'sunflower' || id === 'snowpanda') return;
    const seasonal = id === 'sprout' || id === 'snowball';
    if (seasonal && seasonTool(d) !== id) return;
    const food = groups[0].includes(id);
    const friend = friends[d.id];
    if (sleeping(d) && (food || ['scale', 'nest'].includes(id))) {
      note(d, '쿨쿨… 자고 있어요. 잠깐 기다려 줄까요?');
      return;
    }
    if (d.fullUntil > d.t && !food) {
      earn(d, 'kind');
      d.fullUntil = 0;
    }
    if (seasonal) {
      const p = add(d, id, x, y);
      note(
        d,
        id === 'sprout' ? '새싹을 톡 누르거나 물을 줘 봐요!' : '눈덩이를 끌거나 세 번 톡톡 눌러 봐요!',
        7,
      );
      combine(d, p);
      return p.id === id ? id : 'bloom';
    }
    if (food) {
      if (d.hunger >= 86 || (id !== 'bamboo' && d.t - d.lastSnack < 42)) {
        note(
          d,
          d.hunger >= 86 ? '배가 불러요. 조금 뒤에 다시 줘요.' : '간식은 조금씩! 배고플 땐 대나무가 좋아요.',
        );
        d.fullUntil = d.t + 22;
        pose(d, 'sit');
        return d.hunger >= 86 ? 'full' : 'snack';
      }
      d.fullUntil = 0;
      if (id !== 'bamboo') d.lastSnack = d.t;
      d.hunger = clamp(d.hunger + (id === 'bamboo' ? 30 : 15));
      d.energy = clamp(d.energy + 6);
      add(d, id, x, y, 3.2);
      go(d, x, y, id === 'bamboo' ? 'eat' : 'sniff');
      note(d, id === 'bamboo' ? '와삭와삭! 대나무는 판다의 주식이에요.' : '냠냠! 간식은 조금만 먹어요.');
    } else if (id === 'broom') {
      sweep(d);
    } else if (id === 'nest') {
      add(d, id, d.x, d.y + 0.04, 13);
      rest(d);
      note(d, '새근새근… 푹 자도록 기다려 줘요.', 9);
    } else {
      const life = { ball: 32, tire: 45, butterfly: 32, bubbles: 9, ice: 40, scale: 9, water: 65 };
      const prop = add(d, id, x, y, life[id]);
      switch (id) {
        case 'ball':
          prop.vx = (x > 0.5 ? -1 : 1) * (d.id === 'huibao' ? 0.55 : 0.31);
          go(d, x, y, 'roll');
          note(d, '굴러가요! 공을 손가락으로 튕겨 봐요.');
          break;
        case 'tire':
          go(d, x, y, 'roll');
          note(d, '뒹굴뒹굴! 옆에 공도 놓아 볼까요?');
          break;
        case 'butterfly':
          go(d, x, y, 'wave');
          note(d, '나비야, 안녕! 꽃을 심어 볼까요?');
          break;
        case 'bubbles':
          pose(d, 'joy');
          note(d, '퐁퐁! 비눗방울을 톡 눌러 봐요.');
          break;
        case 'water':
          d.energy = clamp(d.energy + 12);
          go(d, x, y, 'sniff');
          note(d, '찰랑찰랑, 깨끗한 물을 채웠어요.');
          break;
        case 'scale':
          go(d, x, y, 'sit');
          note(d, '스스로 저울에 올라올 때까지 기다려요.');
          break;
        case 'flower':
          go(d, x, y, 'sniff');
          note(d, '킁킁, 꽃향기가 나요. 나비도 올까요?');
          break;
        case 'ice':
          go(d, x, y, 'roll');
          note(d, '얼음 옆은 시원해요. 물그릇도 놓아 볼까요?');
          break;
        case 'bench':
          go(d, x, y - 0.06, 'sit');
          note(d, '나무 평상에서 숲을 구경해요.');
          break;
        case 'hut':
          go(d, x, y, 'sit');
          note(d, '비가 와도 아늑한 우리 집이에요.');
          break;
      }
      if (groups[1].includes(id) && !sleeping(d)) d.energy = clamp(d.energy - 5);
      if (id === friend.favorite) note(d, friend.delight);
      combine(d, prop);
      if (sleeping(d)) note(d, '쿨쿨… 잠든 사이에 숲이 바뀌었어요.');
    }
    if (id === friend.favorite && !sleeping(d)) {
      earn(d, 'friend');
      if (food) note(d, friend.delight);
    }
    record(d, labels[id] + ' · ' + d.message);
  }
  function happen(d, id) {
    if (id === 'leaves')
      d.leaves = [
        { id: 'leaf', x: 0.18, y: 0.64 },
        { id: 'leaf', x: 0.68, y: 0.87 },
        { id: 'leaf', x: 0.81, y: 0.52 },
      ];
    if (id === 'butterfly') add(d, id, 0.54, 0.66, 35);
    if (!(d.t < d.chosenUntil)) {
      if (id === 'hot' || id === 'nap' || id === 'sunset') setWeather(d, 'sun', true);
      if (id === 'rain') setWeather(d, 'rain', true);
    }
    if (id === 'nap') rest(d);
    if (id === 'play') pose(d, 'joy');
  }
  function tick(d, dt) {
    if (d.done || dt <= 0) return;
    const wasAsleep = sleeping(d);
    d.t += dt;
    if (!d.free && d.t >= duration) {
      d.t = duration;
      d.done = true;
      return 'finish';
    }
    d.hunger = clamp(d.hunger - 0.31 * dt, 12, 100);
    d.energy = clamp(d.energy + (wasAsleep ? 4 : -0.19) * dt, 10, 100);
    d.items = d.items.filter((p) => !p.expires || p.expires > d.t);
    for (const p of d.items) {
      if (!p.vx) continue;
      p.x += p.vx * dt;
      if (p.x < 0.08 || p.x > 0.92) {
        p.x = clamp(p.x, 0.08, 0.92);
        p.vx *= -0.82;
      }
      p.vx *= Math.exp(-0.94 * dt);
      if (Math.abs(p.vx) < 0.01) p.vx = 0;
    }
    if (wasAsleep && !sleeping(d)) {
      earn(d, 'nap');
      pose(d, 'joy');
      note(d, '기지개 쭉! 기다려 줘서 고마워요.');
    }
    if (d.move) {
      const { x, y, after } = d.move;
      const distance = Math.hypot(x - d.x, y - d.y);
      const step = dt * (d.id === 'huibao' ? 0.46 : 0.34);
      if (distance <= step) {
        d.x = x;
        d.y = y;
        if (d.path.length) follow(d, d.path);
        else pose(d, after, 3.7);
        if (!d.move && d.items.some((p) => p.id === 'scale' && Math.hypot(p.x - x, p.y - y) < 0.06)) {
          earn(d, 'check');
          note(d, '스스로 올라왔어요! 발도 기분도 가벼워요.');
        }
      } else {
        d.x += ((x - d.x) * step) / distance;
        d.y += ((y - d.y) * step) / distance;
        d.pose = Math.floor(d.t * 5) % 2 ? 'step1' : 'step2';
      }
    } else if (!sleeping(d)) {
      if (d.t > d.poseUntil) d.pose = 'sit';
      if (d.t > d.idleAt) {
        if (d.energy < 22) {
          rest(d);
          note(d, '졸려서 스르르 잠이 들었어요.');
        } else if (!d.trail.length)
          go(
            d,
            0.19 + Math.random() * 0.62,
            0.56 + Math.random() * 0.32,
            Math.random() < 0.5 ? 'sniff' : 'wave',
          );
      }
    }
    if (d.trail.length && !sleeping(d)) {
      const index = d.trail.findIndex((p) => Math.hypot(p.x - d.x, p.y - d.y) < 0.085);
      if (index >= 0) {
        d.trail.splice(index, 1);
        if (!d.trail.length) {
          d.walks++;
          earn(d, 'trail');
          note(d, '킁킁! 냄새 세 곳을 모두 찾았어요!');
          if (!d.move) pose(d, 'joy');
        } else note(d, '킁킁! 이제 ' + d.trail.length + '곳 남았어요.');
      }
    }
    const event = events[d.event];
    if (event && d.t >= event[0] && !sleeping(d)) {
      d.event++;
      // Keep a child's weather choice and skip conflicting narration.
      if (
        d.t < d.chosenUntil &&
        ((event[1] === 'rain' && d.weather !== 'rain') || (event[1] === 'hot' && d.weather !== 'sun'))
      )
        return;
      happen(d, event[1]);
      note(d, event[2], 8);
      return event[1];
    }
    if (d.t > d.nextHint && d.t > d.until && !sleeping(d) && (d.free || d.t < 380)) {
      d.nextHint = d.t + 30;
      if (d.hunger < 32) {
        note(d, '킁킁… 대나무 냄새가 나면 좋겠어요.');
        return 'hungry';
      }
      if (d.energy < 35) note(d, '하암, 잎사귀 침대에서 쉬고 싶어요.');
      else
        note(
          d,
          [
            '풀밭을 톡 누르면 그곳으로 걸어가요.',
            '판다를 톡 눌러 인사해 볼까요?',
            '놓아둔 물건도 끌어서 옮길 수 있어요.',
            '찰칵! 지금 모습을 사진으로 남겨 봐요.',
          ][Math.floor(d.t / 30) % 4],
        );
    }
  }
  return {
    asset,
    duration,
    friends,
    groups,
    labels,
    badges,
    events,
    create,
    startTrail,
    follow,
    clamp,
    phase,
    left,
    sleeping,
    note,
    pose,
    go,
    earn,
    record,
    add,
    setWeather,
    seasonTool,
    playSeason,
    combine,
    sweep,
    use,
    tick,
  };
})();
if (typeof module !== 'undefined') module.exports = Keeper;
