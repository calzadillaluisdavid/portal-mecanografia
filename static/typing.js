(() => {
  const studio = document.getElementById('typing-studio');
  if (!studio) return;

  const STORAGE_KEY = 'utilhoy_meca_v1';
  const mode = studio.dataset.mode || 'test';

  // =========================================================
  // 1. PERSISTENCIA LOCAL (localStorage)
  // =========================================================
  function loadStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        bestPpm: raw.bestPpm || 0,
        lessonsDone: raw.lessonsDone || {},
        keyStats: raw.keyStats || {},
        showHands: raw.showHands !== undefined ? Boolean(raw.showHands) : true,
      };
    } catch {
      return { bestPpm: 0, lessonsDone: {}, keyStats: {}, showHands: true };
    }
  }

  function saveStore(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Silencio si el navegador restringe localStorage
    }
  }

  let store = loadStore();

  // =========================================================
  // 2. SONIDO DE INTERRUPTOR MECÁNICO (WEB AUDIO API)
  // =========================================================
  let audioCtx = null;
  let soundEnabled = true;

  function playSwitchClick(isError = false) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new Ctx();
      }
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = isError ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(isError ? 170 : 520, now);
      osc.frequency.exponentialRampToValueAtTime(isError ? 90 : 140, now + 0.032);
      gain.gain.setValueAtTime(isError ? 0.09 : 0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.038);
    } catch {
      // Ignorar si AudioContext aún no está habilitado
    }
  }

  // =========================================================
  // 3. TECLADO ESPAÑOL ISO + GUÍA DE DEDOS Y COLORES
  // =========================================================
  const FINGER_NAMES = {
    'f-pl': 'Meñique izquierdo',
    'f-rl': 'Anular izquierdo',
    'f-ml': 'Corazón izquierdo',
    'f-il': 'Índice izquierdo',
    'f-ir': 'Índice derecho',
    'f-mr': 'Corazón derecho',
    'f-rr': 'Anular derecho',
    'f-pr': 'Meñique derecho',
    'f-th': 'Pulgar',
  };

  const FINGER_COLOR_VAR = {
    'f-pl': 'var(--f-pinky-l)',
    'f-rl': 'var(--f-ring-l)',
    'f-ml': 'var(--f-mid-l)',
    'f-il': 'var(--f-idx-l)',
    'f-th': 'var(--f-thumb)',
    'f-ir': 'var(--f-idx-r)',
    'f-mr': 'var(--f-mid-r)',
    'f-rr': 'var(--f-ring-r)',
    'f-pr': 'var(--f-pinky-r)',
  };

  const LEFT_FINGERS = new Set(['f-pl', 'f-rl', 'f-ml', 'f-il']);

  const KB_ROWS = [
    [
      { k: 'º', s: 'ª', f: 'f-pl' }, { k: '1', s: '!', f: 'f-pl' }, { k: '2', s: '"', f: 'f-rl' },
      { k: '3', s: '·', f: 'f-ml' }, { k: '4', s: '$', f: 'f-il' }, { k: '5', s: '%', f: 'f-il' },
      { k: '6', s: '&', f: 'f-ir' }, { k: '7', s: '/', f: 'f-ir' }, { k: '8', s: '(', f: 'f-mr' },
      { k: '9', s: ')', f: 'f-rr' }, { k: '0', s: '=', f: 'f-pr' }, { k: "'", s: '?', f: 'f-pr' },
      { k: '¡', s: '¿', f: 'f-pr' }, { k: 'Backspace', lbl: '⌫', w: 'w-175', mod: true, f: 'f-pr' },
    ],
    [
      { k: 'Tab', lbl: 'Tab', w: 'w-150', mod: true, f: 'f-pl' },
      { k: 'q', f: 'f-pl' }, { k: 'w', f: 'f-rl' }, { k: 'e', f: 'f-ml' }, { k: 'r', f: 'f-il' }, { k: 't', f: 'f-il' },
      { k: 'y', f: 'f-ir' }, { k: 'u', f: 'f-ir' }, { k: 'i', f: 'f-mr' }, { k: 'o', f: 'f-rr' }, { k: 'p', f: 'f-pr' },
      { k: '`', s: '^', f: 'f-pr' }, { k: '+', s: '*', f: 'f-pr' }, { k: 'Enter', lbl: '↵', w: 'w-150', mod: true, f: 'f-pr' },
    ],
    [
      { k: 'CapsLock', lbl: 'Bloq', w: 'w-175', mod: true, f: 'f-pl' },
      { k: 'a', f: 'f-pl' }, { k: 's', f: 'f-rl' }, { k: 'd', f: 'f-ml' }, { k: 'f', f: 'f-il', homing: true }, { k: 'g', f: 'f-il' },
      { k: 'h', f: 'f-ir' }, { k: 'j', f: 'f-ir', homing: true }, { k: 'k', f: 'f-mr' }, { k: 'l', f: 'f-rr' }, { k: 'ñ', f: 'f-pr' },
      { k: '´', s: '¨', f: 'f-pr' }, { k: 'ç', f: 'f-pr' },
    ],
    [
      { k: 'ShiftLeft', lbl: '⇧ Shift', w: 'w-150', mod: true, f: 'f-pl' },
      { k: '<', s: '>', f: 'f-pl' }, { k: 'z', f: 'f-pl' }, { k: 'x', f: 'f-rl' }, { k: 'c', f: 'f-ml' }, { k: 'v', f: 'f-il' },
      { k: 'b', f: 'f-il' }, { k: 'n', f: 'f-ir' }, { k: 'm', f: 'f-ir' }, { k: ',', s: ';', f: 'f-mr' },
      { k: '.', s: ':', f: 'f-rr' }, { k: '-', s: '_', f: 'f-pr' },
      { k: 'ShiftRight', lbl: 'Shift ⇧', w: 'w-225', mod: true, f: 'f-pr' },
    ],
    [
      { k: 'Control', lbl: 'Ctrl', w: 'w-125', mod: true },
      { k: 'Alt', lbl: 'Alt', w: 'w-125', mod: true },
      { k: ' ', lbl: 'Espacio', w: 'w-space', f: 'f-th' },
      { k: 'AltGraph', lbl: 'AltGr', w: 'w-125', mod: true },
      { k: 'Meta', lbl: '⌘', w: 'w-125', mod: true },
    ],
  ];

  const ACCENT_MAP = {
    'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u',
    'Á': 'a', 'É': 'e', 'Í': 'i', 'Ó': 'o', 'Ú': 'u',
    'ü': 'u', 'Ü': 'u',
  };

  const kbEl = document.getElementById('keyboard-chassis');
  const keyElements = new Map();
  const keyMeta = new Map();
  let kbStage = null;
  let handsSvg = null;

  function buildKeyboard() {
    if (!kbEl) return;
    kbEl.innerHTML = '';
    keyElements.clear();
    keyMeta.clear();

    kbStage = document.createElement('div');
    kbStage.className = 'kb-stage';

    KB_ROWS.forEach((row) => {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'kb-row';
      row.forEach((item) => {
        const keyDiv = document.createElement('div');
        keyDiv.className = `keycap ${item.w || ''} ${item.f || ''} ${item.mod ? 'is-mod' : ''} ${item.homing ? 'homing' : ''}`;
        keyDiv.dataset.key = item.k;
        if (item.s) {
          keyDiv.innerHTML = `<small>${item.s}</small><span>${item.lbl || item.k.toUpperCase()}</span>`;
        } else {
          keyDiv.textContent = item.lbl || (item.k.length === 1 ? item.k.toUpperCase() : item.k);
        }
        rowDiv.appendChild(keyDiv);
        keyElements.set(item.k, keyDiv);
        keyMeta.set(item.k, item);
        if (item.s) {
          keyElements.set(item.s, keyDiv);
          keyMeta.set(item.s, { ...item, needsShift: true });
        }
      });
      kbStage.appendChild(rowDiv);
    });

    const SVG_NS = 'http://www.w3.org/2000/svg';
    handsSvg = document.createElementNS(SVG_NS, 'svg');
    handsSvg.setAttribute('id', 'hands-overlay');
    handsSvg.setAttribute('class', 'hands-overlay');
    handsSvg.setAttribute('aria-hidden', 'true');
    kbStage.appendChild(handsSvg);

    kbEl.appendChild(kbStage);
  }

  // =========================================================
  // 4. MOTOR VECTORIAL DE MANOS TRANSLÚCIDAS (CINEMÁTICA 60 FPS)
  // =========================================================
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const FINGER_DEFS = [
    // Mano izquierda
    { id: 'f-pl', hand: 'left', homeKey: 'a', r1: 8.5, r2: 6.5 },
    { id: 'f-rl', hand: 'left', homeKey: 's', r1: 9.2, r2: 7.2 },
    { id: 'f-ml', hand: 'left', homeKey: 'd', r1: 9.6, r2: 7.5 },
    { id: 'f-il', hand: 'left', homeKey: 'f', r1: 9.6, r2: 7.5 },
    { id: 'f-th-l', hand: 'left', homeKey: ' ', thumbOffset: -0.22, r1: 11.0, r2: 8.8 },
    // Mano derecha
    { id: 'f-th-r', hand: 'right', homeKey: ' ', thumbOffset: 0.22, r1: 11.0, r2: 8.8 },
    { id: 'f-ir', hand: 'right', homeKey: 'j', r1: 9.6, r2: 7.5 },
    { id: 'f-mr', hand: 'right', homeKey: 'k', r1: 9.6, r2: 7.5 },
    { id: 'f-rr', hand: 'right', homeKey: 'l', r1: 9.2, r2: 7.2 },
    { id: 'f-pr', hand: 'right', homeKey: 'ñ', r1: 8.5, r2: 6.5 },
  ];

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  }

  function capsulePath(x1, y1, x2, y2, r1, r2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    const p1x = x1 + nx * r1;
    const p1y = y1 + ny * r1;
    const p2x = x2 + nx * r2;
    const p2y = y2 + ny * r2;
    const p3x = x2 - nx * r2;
    const p3y = y2 - ny * r2;
    const p4x = x1 - nx * r1;
    const p4y = y1 - ny * r1;

    return (
      `M ${p1x.toFixed(1)} ${p1y.toFixed(1)} ` +
      `L ${p2x.toFixed(1)} ${p2y.toFixed(1)} ` +
      `A ${r2} ${r2} 0 0 0 ${p3x.toFixed(1)} ${p3y.toFixed(1)} ` +
      `L ${p4x.toFixed(1)} ${p4y.toFixed(1)} ` +
      `A ${r1} ${r1} 0 0 0 ${p1x.toFixed(1)} ${p1y.toFixed(1)} Z`
    );
  }

  const HandsOverlay = (() => {
    let visible = store.showHands;
    let ready = false;
    let rafId = null;
    let resizeObs = null;
    let lastHand = 'left';

    const state = {};
    const palmOffset = {
      left: { curX: 0, curY: 0, tgtX: 0, tgtY: 0 },
      right: { curX: 0, curY: 0, tgtX: 0, tgtY: 0 },
    };
    const dom = { palms: {}, fingers: {} };
    let anchors = null;

    function getKeyBox(keyId) {
      const el = keyElements.get(keyId);
      if (!el || !kbStage) return null;
      const sr = kbStage.getBoundingClientRect();
      const kr = el.getBoundingClientRect();
      if (kr.width === 0 || sr.width === 0) return null;
      return {
        x: kr.left - sr.left + kr.width / 2,
        y: kr.top - sr.top + kr.height / 2,
        w: kr.width,
        h: kr.height,
      };
    }

    function initDom() {
      if (!handsSvg) return;
      handsSvg.innerHTML = '';

      ['left', 'right'].forEach((side) => {
        const g = createSvgEl('g', { class: `hand-group hand-${side}` });
        const palm = createSvgEl('path', { class: 'hand-palm' });
        g.appendChild(palm);
        dom.palms[side] = palm;

        FINGER_DEFS.filter((f) => f.hand === side).forEach((f) => {
          const fg = createSvgEl('g', { class: 'finger-group', 'data-finger': f.id });
          const shape = createSvgEl('path', { class: 'finger-shape' });
          const knuckle = createSvgEl('circle', { class: 'finger-knuckle', r: '3.2' });
          const nail = createSvgEl('circle', { class: 'finger-nail', r: String((f.r2 - 2.3).toFixed(1)) });
          const halo = createSvgEl('circle', { class: 'finger-halo', r: '14' });
          fg.appendChild(shape);
          fg.appendChild(knuckle);
          fg.appendChild(nail);
          fg.appendChild(halo);
          g.appendChild(fg);
          dom.fingers[f.id] = { fg, shape, knuckle, nail, halo, def: f };
        });

        handsSvg.appendChild(g);
      });
    }

    function measure() {
      if (!kbStage || !handsSvg || kbEl.hidden || !visible) return false;

      const a = getKeyBox('a');
      const s = getKeyBox('s');
      const d = getKeyBox('d');
      const f = getKeyBox('f');
      const j = getKeyBox('j');
      const k = getKeyBox('k');
      const l = getKeyBox('l');
      const enie = getKeyBox('ñ');
      const sp = getKeyBox(' ');
      if (!a || !f || !j || !enie || !sp) return false;

      const sr = kbStage.getBoundingClientRect();
      handsSvg.setAttribute('viewBox', `0 0 ${sr.width.toFixed(1)} ${sr.height.toFixed(1)}`);

      const hy = (a.y + f.y) / 2;
      const sy = sp.y;
      const dy = sy - hy;

      anchors = {
        hy,
        sy,
        dy,
        left: {
          k0: { x: a.x - 4, y: hy + dy * 0.90 },
          k1: { x: s.x - 1, y: hy + dy * 0.80 },
          k2: { x: d.x, y: hy + dy * 0.76 },
          k3: { x: f.x + 2, y: hy + dy * 0.82 },
          k4: { x: f.x + 14, y: hy + dy * 1.24 },
        },
        right: {
          k0: { x: j.x - 2, y: hy + dy * 0.82 },
          k1: { x: k.x, y: hy + dy * 0.76 },
          k2: { x: l.x + 1, y: hy + dy * 0.80 },
          k3: { x: enie.x + 4, y: hy + dy * 0.90 },
          k4: { x: j.x - 14, y: hy + dy * 1.24 },
        },
      };

      const knuckleMap = {
        'f-pl': anchors.left.k0,
        'f-rl': anchors.left.k1,
        'f-ml': anchors.left.k2,
        'f-il': anchors.left.k3,
        'f-th-l': anchors.left.k4,
        'f-th-r': anchors.right.k4,
        'f-ir': anchors.right.k0,
        'f-mr': anchors.right.k1,
        'f-rr': anchors.right.k2,
        'f-pr': anchors.right.k3,
      };

      FINGER_DEFS.forEach((def) => {
        const box = getKeyBox(def.homeKey);
        const homeX = def.thumbOffset ? box.x + box.w * def.thumbOffset : box.x;
        const homeY = def.thumbOffset ? box.y + 4 : box.y;
        const kn = knuckleMap[def.id];
        if (!state[def.id]) {
          state[def.id] = {
            curX: homeX, curY: homeY, tgtX: homeX, tgtY: homeY,
            homeX, homeY, knX: kn.x, knY: kn.y,
          };
        } else {
          const wasAtHome = Math.hypot(state[def.id].tgtX - state[def.id].homeX, state[def.id].tgtY - state[def.id].homeY) < 2;
          state[def.id].homeX = homeX;
          state[def.id].homeY = homeY;
          state[def.id].knX = kn.x;
          state[def.id].knY = kn.y;
          if (wasAtHome) {
            state[def.id].curX = homeX;
            state[def.id].curY = homeY;
            state[def.id].tgtX = homeX;
            state[def.id].tgtY = homeY;
          }
        }
      });

      ready = true;
      drawFrame();
      return true;
    }

    function buildPalmPath(side) {
      const a = anchors[side];
      const ox = palmOffset[side].curX;
      const oy = palmOffset[side].curY;
      const wristY = anchors.sy + 68 + oy * 0.55;

      if (side === 'left') {
        const xL = a.k0.x - 10 + ox;
        const yL = a.k0.y + 2 + oy;
        const xM = a.k2.x + ox;
        const yM = a.k2.y - 10 + oy;
        const xR = a.k3.x + 11 + ox;
        const yR = a.k3.y + 2 + oy;
        const xTh = a.k4.x + 18 + ox;
        const yTh = a.k4.y + 10 + oy;
        return (
          `M ${xL.toFixed(1)} ${yL.toFixed(1)} ` +
          `Q ${xM.toFixed(1)} ${yM.toFixed(1)} ${xR.toFixed(1)} ${yR.toFixed(1)} ` +
          `Q ${xTh.toFixed(1)} ${yTh.toFixed(1)} ${(xR + 2).toFixed(1)} ${wristY.toFixed(1)} ` +
          `L ${(xL + 12).toFixed(1)} ${wristY.toFixed(1)} ` +
          `Q ${(xL - 8).toFixed(1)} ${(yL + 46).toFixed(1)} ${xL.toFixed(1)} ${yL.toFixed(1)} Z`
        );
      } else {
        const xL = a.k0.x - 11 + ox;
        const yL = a.k0.y + 2 + oy;
        const xM = a.k1.x + ox;
        const yM = a.k1.y - 10 + oy;
        const xR = a.k3.x + 10 + ox;
        const yR = a.k3.y + 2 + oy;
        const xTh = a.k4.x - 18 + ox;
        const yTh = a.k4.y + 10 + oy;
        return (
          `M ${xL.toFixed(1)} ${yL.toFixed(1)} ` +
          `Q ${xM.toFixed(1)} ${yM.toFixed(1)} ${xR.toFixed(1)} ${yR.toFixed(1)} ` +
          `Q ${(xR + 8).toFixed(1)} ${(yR + 46).toFixed(1)} ${(xR - 12).toFixed(1)} ${wristY.toFixed(1)} ` +
          `L ${(xL - 2).toFixed(1)} ${wristY.toFixed(1)} ` +
          `Q ${xTh.toFixed(1)} ${yTh.toFixed(1)} ${xL.toFixed(1)} ${yL.toFixed(1)} Z`
        );
      }
    }

    function drawFrame() {
      if (!ready || !anchors) return;

      dom.palms.left.setAttribute('d', buildPalmPath('left'));
      dom.palms.right.setAttribute('d', buildPalmPath('right'));

      FINGER_DEFS.forEach((def) => {
        const st = state[def.id];
        const parts = dom.fingers[def.id];
        const po = palmOffset[def.hand];
        const kx = st.knX + po.curX;
        const ky = st.knY + po.curY;
        const tx = st.curX;
        const ty = st.curY;

        parts.shape.setAttribute('d', capsulePath(kx, ky, tx, ty, def.r1, def.r2));
        parts.knuckle.setAttribute('cx', kx.toFixed(1));
        parts.knuckle.setAttribute('cy', ky.toFixed(1));
        parts.nail.setAttribute('cx', tx.toFixed(1));
        parts.nail.setAttribute('cy', ty.toFixed(1));
        parts.halo.setAttribute('cx', tx.toFixed(1));
        parts.halo.setAttribute('cy', ty.toFixed(1));
      });
    }

    function tick() {
      let moving = false;
      const ease = 0.28;

      ['left', 'right'].forEach((side) => {
        const p = palmOffset[side];
        const dx = p.tgtX - p.curX;
        const dy = p.tgtY - p.curY;
        if (Math.hypot(dx, dy) > 0.35) {
          p.curX += dx * ease;
          p.curY += dy * ease;
          moving = true;
        } else {
          p.curX = p.tgtX;
          p.curY = p.tgtY;
        }
      });

      FINGER_DEFS.forEach((def) => {
        const st = state[def.id];
        const dx = st.tgtX - st.curX;
        const dy = st.tgtY - st.curY;
        if (Math.hypot(dx, dy) > 0.35) {
          st.curX += dx * ease;
          st.curY += dy * ease;
          moving = true;
        } else {
          st.curX = st.tgtX;
          st.curY = st.tgtY;
        }
      });

      drawFrame();
      if (moving) rafId = requestAnimationFrame(tick);
      else rafId = null;
    }

    function ensureAnimating() {
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function setTargets(primary, shiftKeyId = null) {
      if (!visible || kbEl.hidden) return;
      if (!ready && !measure()) return;

      FINGER_DEFS.forEach((def) => {
        const st = state[def.id];
        st.tgtX = st.homeX;
        st.tgtY = st.homeY;
        dom.fingers[def.id].fg.classList.remove('is-active', 'is-shift-active');
      });
      palmOffset.left.tgtX = 0;
      palmOffset.left.tgtY = 0;
      palmOffset.right.tgtX = 0;
      palmOffset.right.tgtY = 0;

      if (primary && primary.fingerId && primary.keyId) {
        const fId =
          primary.fingerId === 'f-th'
            ? lastHand === 'left'
              ? 'f-th-r'
              : 'f-th-l'
            : primary.fingerId;
        const box = getKeyBox(primary.keyId);
        const st = state[fId];
        if (box && st) {
          const tx = primary.keyId === ' ' ? st.homeX : box.x;
          const ty = box.y;
          st.tgtX = tx;
          st.tgtY = ty;
          dom.fingers[fId].fg.classList.add('is-active');

          const hand = dom.fingers[fId].def.hand;
          if (primary.fingerId !== 'f-th') lastHand = hand;
          palmOffset[hand].tgtX = Math.max(-18, Math.min(18, (tx - st.homeX) * 0.22));
          palmOffset[hand].tgtY = Math.max(-24, Math.min(16, (ty - st.homeY) * 0.22));
        }
      }

      if (shiftKeyId) {
        const shiftFinger = shiftKeyId === 'ShiftLeft' ? 'f-pl' : 'f-pr';
        const sBox = getKeyBox(shiftKeyId);
        const st = state[shiftFinger];
        if (sBox && st) {
          st.tgtX = sBox.x;
          st.tgtY = sBox.y;
          dom.fingers[shiftFinger].fg.classList.add('is-shift-active');
        }
      }

      ensureAnimating();
    }

    function flashTap(isErr) {
      if (!ready || !visible) return;
      const cls = isErr ? 'is-tap-err' : 'is-tap';
      Object.values(dom.fingers).forEach(({ fg }) => {
        if (fg.classList.contains('is-active')) {
          fg.classList.add(cls);
          setTimeout(() => fg.classList.remove(cls), 130);
        }
      });
    }

    function setVisible(show) {
      visible = Boolean(show);
      kbEl.classList.toggle('has-hands', visible);
      if (handsSvg) handsSvg.hidden = !visible;
      store.showHands = visible;
      saveStore(store);
      if (visible) {
        requestAnimationFrame(() => {
          measure();
          if (targetText[cursor]) highlightTargetChar(targetText[cursor]);
        });
      }
    }

    function init() {
      initDom();
      kbEl.classList.toggle('has-hands', visible);
      if (handsSvg) handsSvg.hidden = !visible;
      requestAnimationFrame(() => measure());

      if (typeof ResizeObserver !== 'undefined' && kbStage) {
        resizeObs = new ResizeObserver(() => {
          if (visible && !kbEl.hidden) {
            measure();
            if (targetText[cursor]) highlightTargetChar(targetText[cursor]);
          }
        });
        resizeObs.observe(kbStage);
      }

      window.addEventListener('resize', () => {
        if (visible && !kbEl.hidden) {
          measure();
          if (targetText[cursor]) highlightTargetChar(targetText[cursor]);
        }
      });
    }

    return { init, measure, setTargets, flashTap, setVisible, isVisible: () => visible };
  })();

  // =========================================================
  // 5. RESALTADO DE TECLA + DEDOS (COLOR A JUEGO + TILDES 2 PASOS)
  // =========================================================
  let pendingDeadAccent = false;

  function fingerBadgeHtml(fingerId) {
    const color = FINGER_COLOR_VAR[fingerId] || 'var(--amber)';
    const name = FINGER_NAMES[fingerId] || 'Dedo correspondiente';
    return `<span class="finger-dot" style="background:${color};color:${color}"></span><strong>${name}</strong>`;
  }

  function highlightTargetChar(ch) {
    kbEl.querySelectorAll('.keycap.is-target').forEach((el) => el.classList.remove('is-target'));
    const guideEl = document.getElementById('finger-guide');
    if (!ch) {
      HandsOverlay.setTargets(null, null);
      return;
    }

    const isUpper = ch !== ch.toLowerCase() && ch === ch.toUpperCase();
    const accentBase = ACCENT_MAP[ch];
    const lookup = accentBase ? accentBase : ch.toLowerCase();
    const el = keyElements.get(ch) || keyElements.get(lookup);
    const meta = keyMeta.get(ch) || keyMeta.get(lookup);

    const needsShift = isUpper || Boolean(meta && meta.needsShift);
    let shiftKeyId = null;
    if (needsShift) {
      const isLeftHand = meta && LEFT_FINGERS.has(meta.f);
      shiftKeyId = isLeftHand ? 'ShiftRight' : 'ShiftLeft';
    }

    if (accentBase && !pendingDeadAccent) {
      const accentKey = keyElements.get('´');
      if (accentKey) accentKey.classList.add('is-target');
      HandsOverlay.setTargets({ fingerId: 'f-pr', keyId: '´' }, null);
      if (guideEl) {
        guideEl.innerHTML = `Vocal con tilde <strong>${ch}</strong> (paso 1/2): pulsa <strong>´</strong> con ${fingerBadgeHtml('f-pr')} y después <strong>${accentBase.toUpperCase()}</strong>.`;
      }
      return;
    }

    if (el) el.classList.add('is-target');
    if (shiftKeyId) {
      const shiftEl = keyElements.get(shiftKeyId);
      if (shiftEl) shiftEl.classList.add('is-target');
    }

    HandsOverlay.setTargets(
      meta ? { fingerId: meta.f, keyId: meta.k } : null,
      shiftKeyId
    );

    if (guideEl && meta) {
      if (ch === ' ') {
        guideEl.innerHTML = `Siguiente tecla: <strong>Espacio</strong> · Usa ${fingerBadgeHtml('f-th')}.`;
      } else if (accentBase && pendingDeadAccent) {
        guideEl.innerHTML = `Vocal con tilde <strong>${ch}</strong> (paso 2/2): pulsa ahora <strong>${accentBase.toUpperCase()}</strong> con ${fingerBadgeHtml(meta.f)}.`;
      } else if (needsShift) {
        const shiftFinger = shiftKeyId === 'ShiftLeft' ? 'f-pl' : 'f-pr';
        guideEl.innerHTML = `Tecla <strong>${ch}</strong>: mantén <strong>Shift</strong> (${fingerBadgeHtml(shiftFinger)}) + <strong>${(meta.k || ch).toUpperCase()}</strong> (${fingerBadgeHtml(meta.f)}).`;
      } else {
        guideEl.innerHTML = `Siguiente tecla: <strong>${ch.toUpperCase()}</strong> · Dedo: ${fingerBadgeHtml(meta.f)}.`;
      }
    }
  }

  function flashKeyVisual(rawKey, isErr = false) {
    const el = keyElements.get(rawKey) || keyElements.get(rawKey.toLowerCase());
    if (!el) return;
    el.classList.add('is-pressed');
    if (isErr) el.classList.add('is-error-flash');
    setTimeout(() => {
      el.classList.remove('is-pressed', 'is-error-flash');
    }, 130);
  }

  function applyHeatmap() {
    if (mode !== 'laboratorio') return;
    kbEl.querySelectorAll('.keycap').forEach((el) => el.classList.remove('heat-mid', 'heat-high'));
    const weakList = [];

    Object.entries(store.keyStats).forEach(([k, st]) => {
      const total = (st.ok || 0) + (st.err || 0);
      if (total < 3) return;
      const errRate = (st.err || 0) / total;
      const el = keyElements.get(k);
      if (el) {
        if (errRate >= 0.08) el.classList.add('heat-high');
        else if (errRate >= 0.03) el.classList.add('heat-mid');
      }
      if (st.err > 0) weakList.push({ k, errRate, err: st.err, total });
    });

    weakList.sort((a, b) => b.errRate - a.errRate || b.err - a.err);
    const listEl = document.getElementById('weak-keys-list');
    if (listEl) {
      if (!weakList.length) {
        listEl.innerHTML = '<span class="panel-sub">Todavía no hay errores registrados. Completa un ejercicio para ver tu mapa de calor.</span>';
      } else {
        listEl.innerHTML = weakList
          .slice(0, 8)
          .map(
            (item) => `<div class="weak-chip"><kbd>${item.k === ' ' ? 'ESP' : item.k.toUpperCase()}</kbd><span>${Math.round(item.errRate * 100)}% fallos (${item.err}/${item.total})</span></div>`
          )
          .join('');
      }
    }
  }

  // =========================================================
  // 6. ESTADO Y MOTOR DE ESCRITURA
  // =========================================================
  const stageEl = document.getElementById('typing-stage');
  const displayEl = document.getElementById('text-display');
  const hiddenIn = document.getElementById('hidden-input');
  const progressFill = document.getElementById('progress-fill');
  const resultOverlay = document.getElementById('result-overlay');
  const resRecEl = document.getElementById('res-recommendation');
  const resRecDescEl = document.getElementById('res-rec-desc');
  const resRecLinkEl = document.getElementById('res-rec-link');
  const btnMetricsHelp = document.getElementById('btn-metrics-help');
  const metricsHelpPanel = document.getElementById('metrics-help-panel');
  const btnCloseMetricsHelp = document.getElementById('btn-close-metrics-help');

  let lessonsData = null;
  let targetText = '';
  let charStates = [];
  let cursor = 0;
  let totalTyped = 0;
  let totalErrors = 0;
  let sessionCharErrors = {};
  let wakeupGuard = false;
  let startedAt = null;
  let timerId = null;
  let isFinished = false;
  let isComposing = false;

  let durationSec = mode === 'test' || mode === 'oposiciones' ? 60 : 0;
  let timeLeft = durationSec;
  let currentLessonId = 'L01';
  let currentDrill = 'tildes_enie';

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  }

  function generateRandomWords(bank, count = 85) {
    const out = [];
    for (let i = 0; i < count; i++) out.push(bank[Math.floor(Math.random() * bank.length)]);
    return out.join(' ');
  }

  function generateWeakDrill() {
    const ranked = Object.entries(store.keyStats)
      .filter(([k, st]) => k.length === 1 && k !== ' ' && (st.err || 0) > 0)
      .sort((a, b) => b[1].err / (b[1].ok + b[1].err) - a[1].err / (a[1].ok + a[1].err))
      .slice(0, 5)
      .map(([k]) => k);

    const pool = ranked.length ? ranked : ['ñ', 'á', 'é', 'í', 'ó'];
    const words = lessonsData.palabras_test.filter((w) => pool.some((k) => w.includes(k)));
    const source = words.length >= 8 ? words : lessonsData.palabras_test;
    const mixed = [];
    for (let i = 0; i < 36; i++) {
      if (i % 4 === 0) mixed.push(pool.slice(0, 4).join(''));
      else mixed.push(source[Math.floor(Math.random() * source.length)]);
    }
    return mixed.join(' ');
  }

  function loadTextForCurrentMode() {
    if (!lessonsData) return;
    if (mode === 'curso') {
      const l = lessonsData.curso.find((x) => x.id === currentLessonId) || lessonsData.curso[0];
      targetText = l.texto;
    } else if (mode === 'oposiciones') {
      const sel = document.getElementById('opo-select');
      const o = lessonsData.oposiciones.find((x) => x.id === (sel ? sel.value : 'OP01')) || lessonsData.oposiciones[0];
      targetText = durationSec >= 300 ? `${o.texto} ${o.texto} ${o.texto}` : o.texto;
    } else if (mode === 'laboratorio') {
      targetText =
        currentDrill === 'weak'
          ? generateWeakDrill()
          : lessonsData.drills[currentDrill] || lessonsData.drills.tildes_enie;
    } else {
      targetText = generateRandomWords(lessonsData.palabras_test, durationSec >= 180 ? 260 : 95);
    }
    resetSession();
  }

  function renderText() {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < targetText.length; i++) {
      const span = document.createElement('span');
      span.textContent = targetText[i];
      if (i < cursor) span.className = charStates[i] === 'err' ? 'ch-err' : 'ch-ok';
      else if (i === cursor) span.className = 'ch-cur';
      frag.appendChild(span);
    }
    displayEl.innerHTML = '';
    displayEl.appendChild(frag);

    const curEl = displayEl.querySelector('.ch-cur');
    if (curEl) curEl.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    highlightTargetChar(targetText[cursor]);
  }

  function computeMetrics() {
    const elapsedMin = startedAt ? Math.max(1 / 60, (Date.now() - startedAt) / 60000) : 1 / 60;
    const correctChars = charStates.filter((s) => s === 'ok').length;
    const penalty =
      mode === 'oposiciones'
        ? parseInt(document.getElementById('penalty-select')?.value || '2', 10)
        : 1;

    const netChars = Math.max(0, correctChars - totalErrors * (mode === 'oposiciones' ? penalty : 0));
    const ppm = Math.round(netChars / elapsedMin);
    const wpm = Math.round(ppm / 5);
    const acc = totalTyped > 0 ? Math.max(0, Math.round(((totalTyped - totalErrors) / totalTyped) * 100)) : 100;
    return { ppm, wpm, acc };
  }

  function updateHUD() {
    const { ppm, wpm, acc } = computeMetrics();
    document.getElementById('stat-ppm').textContent = startedAt ? ppm : 0;
    document.getElementById('stat-wpm').textContent = startedAt ? wpm : 0;
    document.getElementById('stat-acc').textContent = `${acc}%`;

    if (durationSec > 0) {
      document.getElementById('stat-time').textContent = formatTime(timeLeft);
    } else {
      const elapsed = startedAt ? (Date.now() - startedAt) / 1000 : 0;
      document.getElementById('stat-time').textContent = formatTime(elapsed);
    }

    const pct = targetText.length ? Math.min(100, (cursor / targetText.length) * 100) : 0;
    progressFill.style.width = `${pct}%`;
  }

  function resetSession() {
    clearInterval(timerId);
    timerId = null;
    startedAt = null;
    isFinished = false;
    pendingDeadAccent = false;
    wakeupGuard = false;
    cursor = 0;
    totalTyped = 0;
    totalErrors = 0;
    sessionCharErrors = {};
    charStates = new Array(targetText.length).fill(null);
    timeLeft = durationSec;
    resultOverlay.hidden = true;
    if (resRecEl) resRecEl.hidden = true;
    hiddenIn.value = '';
    renderText();
    updateHUD();
    syncProgressWidgets();
  }

  function startTimer() {
    if (startedAt) return;
    startedAt = Date.now();
    timerId = setInterval(() => {
      if (durationSec > 0) {
        const elapsed = (Date.now() - startedAt) / 1000;
        timeLeft = Math.max(0, durationSec - elapsed);
        if (timeLeft <= 0) {
          finishSession();
          return;
        }
      }
      updateHUD();
    }, 200);
  }

  function evaluateSessionRecommendation(acc) {
    if (totalErrors <= 0 || totalTyped <= 0) return null;

    const buckets = {
      tildes: 0,
      enie: 0,
      mayusculas: 0,
      numeros: 0,
      codigo: 0,
      signos: 0,
      filaGuia: 0,
      filaSupIzq: 0,
      filaSupDer: 0,
      filaInfIzq: 0,
      filaInfDer: 0,
    };

    let maxCharErr = 0;
    Object.entries(sessionCharErrors).forEach(([ch, cnt]) => {
      if (cnt > maxCharErr) maxCharErr = cnt;
      if (/^[ñÑ]$/.test(ch)) buckets.enie += cnt;
      else if (/^[áéíóúüÁÉÍÓÚÜ]$/.test(ch)) buckets.tildes += cnt;
      else if (/^[0-9]$/.test(ch)) buckets.numeros += cnt;
      else if (/^[{}[\]=<>+*/&|^`~_\\$]$/.test(ch)) buckets.codigo += cnt;
      else if (/^[¿?¡!.,;:\-"'«»()%]$/.test(ch)) buckets.signos += cnt;
      else {
        if (ch !== ch.toLowerCase() && ch === ch.toUpperCase()) {
          buckets.mayusculas += cnt;
        }
        const low = ch.toLowerCase();
        if (/^[asdfghjkl]$/.test(low)) buckets.filaGuia += cnt;
        else if (/^[qwert]$/.test(low)) buckets.filaSupIzq += cnt;
        else if (/^[yuiop]$/.test(low)) buckets.filaSupDer += cnt;
        else if (/^[zxcvb]$/.test(low)) buckets.filaInfIzq += cnt;
        else if (/^[nm]$/.test(low)) buckets.filaInfDer += cnt;
      }
    });

    const tildesEnie = buckets.tildes + buckets.enie;
    const maxGroupErr = Math.max(
      tildesEnie,
      buckets.mayusculas,
      buckets.numeros,
      buckets.codigo,
      buckets.signos,
      buckets.filaGuia,
      buckets.filaSupIzq,
      buckets.filaSupDer,
      buckets.filaInfIzq,
      buckets.filaInfDer
    );

    const hasSeriousErrors = acc < 92 || totalErrors >= 5 || maxCharErr >= 3 || maxGroupErr >= 3;
    if (!hasSeriousErrors) return null;

    const specialCandidates = [
      { id: 'tildes_enie', count: tildesEnie },
      { id: 'mayusculas', count: buckets.mayusculas },
      { id: 'numeros', count: buckets.numeros },
      { id: 'codigo', count: buckets.codigo },
      { id: 'signos', count: buckets.signos },
    ].sort((a, b) => b.count - a.count);

    const topSpecial = specialCandidates[0];
    if (topSpecial.count >= 2 && topSpecial.count >= totalErrors * 0.3) {
      if (topSpecial.id === 'tildes_enie') {
        if (buckets.enie > 0 && buckets.tildes === 0 && !(mode === 'curso' && currentLessonId === 'L10')) {
          return {
            desc: `Se detectaron ${buckets.enie} fallos en la letra Ñ (${acc}% de precisión). Conviene afianzar la posición del meñique derecho:`,
            label: 'Ir a Lección 10 · Dominio de la Ñ →',
            href: '/curso-mecanografia-gratis/?leccion=L10',
          };
        }
        if (mode === 'laboratorio' && currentDrill === 'tildes_enie') {
          return {
            desc: `Has acumulado ${tildesEnie} errores en tildes y Ñ (${acc}% de precisión). Repasa paso a paso la secuencia ´ + vocal en el curso:`,
            label: 'Ir a Lección 12 · Tildes en español →',
            href: '/curso-mecanografia-gratis/?leccion=L12',
          };
        }
        return {
          desc: `Se han detectado ${tildesEnie} errores en vocales con tilde o Ñ (${acc}% de precisión). Refuerza la acentuación en español con este ejercicio:`,
          label: 'Practicar Ñ y Tildes →',
          href: '/practicar-teclas-dificiles/?drill=tildes_enie',
        };
      }

      if (topSpecial.id === 'mayusculas') {
        if (mode === 'curso' && currentLessonId === 'L11') {
          return {
            desc: `Has cometido ${buckets.mayusculas} fallos con mayúsculas (${acc}% de precisión). Entrena tus letras con mayor tasa de error:`,
            label: 'Entrenar mis teclas débiles →',
            href: '/practicar-teclas-dificiles/?drill=weak',
          };
        }
        return {
          desc: `Has cometido ${buckets.mayusculas} errores en mayúsculas (${acc}% de precisión). Entrena la coordinación con Shift usando el meñique opuesto:`,
          label: 'Ir a Lección 11 · Mayúsculas con Shift →',
          href: '/curso-mecanografia-gratis/?leccion=L11',
        };
      }

      if (topSpecial.id === 'numeros') {
        if (mode === 'laboratorio' && currentDrill === 'numeros') {
          return {
            desc: `Acumulaste ${buckets.numeros} errores en cifras (${acc}% de precisión). Consolida los alcances de la fila numérica paso a paso:`,
            label: 'Ir a Lección 14 · Fila numérica →',
            href: '/curso-mecanografia-gratis/?leccion=L14',
          };
        }
        return {
          desc: `Se registraron ${buckets.numeros} fallos en números (${acc}% de precisión). Practica cifras y cantidades de forma específica:`,
          label: 'Practicar Números →',
          href: '/practicar-teclas-dificiles/?drill=numeros',
        };
      }

      if (topSpecial.id === 'codigo') {
        return {
          desc: `Acumulaste ${buckets.codigo} fallos en llaves y operadores (${acc}% de precisión). Refuerza símbolos técnicos con este ejercicio:`,
          label: 'Practicar Código { } →',
          href: '/practicar-teclas-dificiles/?drill=codigo',
        };
      }

      if (topSpecial.id === 'signos') {
        if (mode === 'laboratorio' && currentDrill === 'signos') {
          return {
            desc: `Se detectaron ${buckets.signos} errores en signos de puntuación (${acc}% de precisión). Repasa su posición en el curso guiado:`,
            label: 'Ir a Lección 13 · Signos españoles →',
            href: '/curso-mecanografia-gratis/?leccion=L13',
          };
        }
        return {
          desc: `Se detectaron ${buckets.signos} errores en puntuación española (${acc}% de precisión). Entrena aperturas ¿? ¡!, comas y dos puntos:`,
          label: 'Practicar Signos ¿?¡! →',
          href: '/practicar-teclas-dificiles/?drill=signos',
        };
      }
    }

    const rowCandidates = [
      { lesson: 'L02', title: 'Lección 02 · Fila guía (ASDF JKLÑ)', count: buckets.filaGuia },
      { lesson: 'L05', title: 'Lección 05 · Fila superior izq. (QWERT)', count: buckets.filaSupIzq },
      { lesson: 'L06', title: 'Lección 06 · Fila superior der. (YUIOP)', count: buckets.filaSupDer },
      { lesson: 'L08', title: 'Lección 08 · Fila inferior izq. (ZXCVB)', count: buckets.filaInfIzq },
      { lesson: 'L09', title: 'Lección 09 · Fila inferior der. (N M , . -)', count: buckets.filaInfDer },
    ].sort((a, b) => b.count - a.count);

    const topRow = rowCandidates[0];
    const letterErrors = rowCandidates.reduce((sum, r) => sum + r.count, 0);

    if (
      topRow.count >= 3 &&
      letterErrors > 0 &&
      topRow.count >= letterErrors * 0.5 &&
      !(mode === 'curso' && currentLessonId === topRow.lesson)
    ) {
      return {
        desc: `Concentraste ${topRow.count} de tus ${totalErrors} errores en una misma zona del teclado (${acc}% de precisión). Te conviene reforzar esa fila:`,
        label: `Ir a ${topRow.title} →`,
        href: `/curso-mecanografia-gratis/?leccion=${topRow.lesson}`,
      };
    }

    const topFailedKeys = Object.entries(sessionCharErrors)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k]) => (k === ' ' ? 'Espacio' : k.toUpperCase()));

    if (mode === 'laboratorio' && currentDrill === 'weak') {
      return {
        desc: `Has registrado ${totalErrors} errores (${acc}% de precisión). Afianza la posición base sin mirar el teclado antes de subir el ritmo:`,
        label: 'Repasar Lección 02 · Fila guía →',
        href: '/curso-mecanografia-gratis/?leccion=L02',
      };
    }

    return {
      desc: `Has registrado ${totalErrors} errores (${acc}% de precisión), especialmente en ${topFailedKeys.join(', ')}. Practica un ejercicio generado con tus teclas débiles:`,
      label: 'Entrenar mis teclas débiles →',
      href: '/practicar-teclas-dificiles/?drill=weak',
    };
  }

  function finishSession() {
    if (isFinished) return;
    isFinished = true;
    pendingDeadAccent = false;
    clearInterval(timerId);
    const { ppm, wpm, acc } = computeMetrics();

    if (ppm > store.bestPpm) store.bestPpm = ppm;
    if (mode === 'curso' && acc >= 85) {
      const prev = store.lessonsDone[currentLessonId]?.ppm || 0;
      store.lessonsDone[currentLessonId] = { ppm: Math.max(prev, ppm), acc };
    }
    saveStore(store);
    syncProgressWidgets();
    applyHeatmap();
    HandsOverlay.setTargets(null, null);

    document.getElementById('res-ppm').textContent = ppm;
    document.getElementById('res-wpm').textContent = wpm;
    document.getElementById('res-acc').textContent = `${acc}%`;
    document.getElementById('res-err').textContent = totalErrors;

    const headline =
      acc >= 97 ? '¡Precisión impecable!' : acc >= 92 ? '¡Buen ritmo de escritura!' : 'Buen intento: reduce un poco el ritmo para clavar la precisión';
    document.getElementById('res-headline').textContent = headline;

    const nextBtn = document.getElementById('btn-next-action');
    if (mode === 'curso') {
      const idx = lessonsData.curso.findIndex((l) => l.id === currentLessonId);
      nextBtn.textContent = idx < lessonsData.curso.length - 1 ? 'Siguiente lección →' : 'Repetir lección ↻';
    } else {
      nextBtn.textContent = 'Nuevo ejercicio →';
    }

    const rec = evaluateSessionRecommendation(acc);
    if (resRecEl && resRecDescEl && resRecLinkEl && rec) {
      resRecDescEl.textContent = rec.desc;
      resRecLinkEl.textContent = rec.label;
      resRecLinkEl.setAttribute('href', rec.href);
      resRecEl.hidden = false;
    } else if (resRecEl) {
      resRecEl.hidden = true;
    }

    const worstKeys = Object.entries(store.keyStats)
      .filter(([, s]) => (s.err || 0) > 0)
      .sort((a, b) => b[1].err - a[1].err)
      .slice(0, 3)
      .map(([k]) => (k === ' ' ? 'Espacio' : k.toUpperCase()));
    document.getElementById('res-weak-note').textContent = worstKeys.length
      ? `Teclas a vigilar según tu historial: ${worstKeys.join(', ')}. Puedes entrenarlas en la sección Teclas débiles.`
      : 'Sin teclas problemáticas detectadas en tu historial.';

    resultOverlay.hidden = false;
    updateHUD();
  }

  function handleTypedChar(ch) {
    if (isFinished || cursor >= targetText.length) return;
    startTimer();
    pendingDeadAccent = false;

    const expected = targetText[cursor];
    const isOk = ch === expected;
    totalTyped += 1;

    const statKey = expected.toLowerCase();
    if (!store.keyStats[statKey]) store.keyStats[statKey] = { ok: 0, err: 0 };

    if (isOk) {
      charStates[cursor] = 'ok';
      store.keyStats[statKey].ok += 1;
      playSwitchClick(false);
      flashKeyVisual(ch, false);
      HandsOverlay.flashTap(false);
    } else {
      charStates[cursor] = 'err';
      totalErrors += 1;
      sessionCharErrors[expected] = (sessionCharErrors[expected] || 0) + 1;
      store.keyStats[statKey].err += 1;
      playSwitchClick(true);
      flashKeyVisual(ch, true);
      HandsOverlay.flashTap(true);
    }

    cursor += 1;
    if (cursor >= targetText.length) {
      renderText();
      finishSession();
      return;
    }
    renderText();
    updateHUD();
  }

  // =========================================================
  // 7. EVENTOS DE FOCO, TILDES, AYUDA DE SIGLAS Y CONTROLES
  // =========================================================
  function setMetricsHelpOpen(open) {
    if (!btnMetricsHelp || !metricsHelpPanel) return;
    const isOpen = Boolean(open);
    metricsHelpPanel.hidden = !isOpen;
    btnMetricsHelp.classList.toggle('is-active', isOpen);
    btnMetricsHelp.setAttribute('aria-expanded', String(isOpen));
  }

  if (btnMetricsHelp && metricsHelpPanel) {
    btnMetricsHelp.addEventListener('click', () => {
      setMetricsHelpOpen(metricsHelpPanel.hidden);
    });
  }
  if (btnCloseMetricsHelp) {
    btnCloseMetricsHelp.addEventListener('click', () => {
      setMetricsHelpOpen(false);
    });
  }

  stageEl.addEventListener('click', () => hiddenIn.focus());
  stageEl.addEventListener('focus', () => {
    if (document.activeElement === stageEl) hiddenIn.focus();
  });
  hiddenIn.addEventListener('focus', () => stageEl.classList.add('is-focused'));
  hiddenIn.addEventListener('blur', () => stageEl.classList.remove('is-focused'));

  hiddenIn.addEventListener('compositionstart', () => {
    if (wakeupGuard) return;
    isComposing = true;
  });
  hiddenIn.addEventListener('compositionend', () => {
    isComposing = false;
    if (wakeupGuard) {
      hiddenIn.value = '';
      wakeupGuard = false;
      return;
    }
    const val = hiddenIn.value;
    hiddenIn.value = '';
    for (const ch of val) handleTypedChar(ch);
  });

  hiddenIn.addEventListener('input', () => {
    if (wakeupGuard) {
      hiddenIn.value = '';
      wakeupGuard = false;
      return;
    }
    if (isComposing) return;
    const val = hiddenIn.value;
    hiddenIn.value = '';
    for (const ch of val) handleTypedChar(ch);
  });

  hiddenIn.addEventListener('keydown', (e) => {
    if (wakeupGuard) {
      e.preventDefault();
      return;
    }
    if (e.key === 'Dead') {
      flashKeyVisual('´', false);
      HandsOverlay.flashTap(false);
      if (ACCENT_MAP[targetText[cursor]]) {
        pendingDeadAccent = true;
        highlightTargetChar(targetText[cursor]);
      }
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      pendingDeadAccent = false;
      if (!isFinished && cursor > 0) {
        cursor -= 1;
        charStates[cursor] = null;
        flashKeyVisual('Backspace', false);
        renderText();
        updateHUD();
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (metricsHelpPanel && !metricsHelpPanel.hidden) {
        setMetricsHelpOpen(false);
        return;
      }
      loadTextForCurrentMode();
      hiddenIn.focus();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && metricsHelpPanel && !metricsHelpPanel.hidden) {
      e.preventDefault();
      setMetricsHelpOpen(false);
      return;
    }

    const active = document.activeElement;
    if (active === hiddenIn || stageEl.classList.contains('is-focused')) return;
    if (active && active !== stageEl) {
      if (['SELECT', 'INPUT', 'TEXTAREA'].includes(active.tagName)) return;
      if (
        ['BUTTON', 'A', 'SUMMARY'].includes(active.tagName) &&
        (e.key === 'Enter' || e.key === ' ')
      ) {
        return;
      }
    }

    if (e.ctrlKey || e.metaKey || e.altKey || isFinished) return;
    if (
      [
        'Tab', 'Escape', 'Shift', 'Control', 'Alt', 'AltGraph', 'Meta',
        'CapsLock', 'NumLock', 'ScrollLock', 'PageUp', 'PageDown', 'Home', 'End',
      ].includes(e.key) ||
      e.key.startsWith('Arrow') ||
      /^F([1-9]|1[0-2])$/.test(e.key)
    ) {
      return;
    }

    if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Dead' || e.key === 'Backspace') {
      e.preventDefault();
      wakeupGuard = true;
      pendingDeadAccent = false;
      hiddenIn.value = '';
      hiddenIn.focus();
      setTimeout(() => {
        wakeupGuard = false;
        hiddenIn.value = '';
      }, 0);
    }
  });

  document.getElementById('btn-restart').addEventListener('click', () => {
    loadTextForCurrentMode();
    hiddenIn.focus();
  });

  document.getElementById('btn-sound').addEventListener('click', (e) => {
    soundEnabled = !soundEnabled;
    e.currentTarget.classList.toggle('is-active', soundEnabled);
    e.currentTarget.textContent = soundEnabled ? '🔊 Click' : '🔇 Silencio';
  });

  document.getElementById('btn-toggle-kb').addEventListener('click', (e) => {
    kbEl.hidden = !kbEl.hidden;
    e.currentTarget.classList.toggle('is-active', !kbEl.hidden);
    if (!kbEl.hidden && HandsOverlay.isVisible()) {
      requestAnimationFrame(() => {
        HandsOverlay.measure();
        if (targetText[cursor]) highlightTargetChar(targetText[cursor]);
      });
    }
  });

  const btnHands = document.getElementById('btn-toggle-hands');
  if (btnHands) {
    btnHands.classList.toggle('is-active', HandsOverlay.isVisible());
    btnHands.addEventListener('click', () => {
      const next = !HandsOverlay.isVisible();
      HandsOverlay.setVisible(next);
      btnHands.classList.toggle('is-active', next);
    });
  }

  document.getElementById('btn-next-action').addEventListener('click', () => {
    if (mode === 'curso') {
      const idx = lessonsData.curso.findIndex((l) => l.id === currentLessonId);
      if (idx < lessonsData.curso.length - 1) {
        currentLessonId = lessonsData.curso[idx + 1].id;
        const sel = document.getElementById('lesson-select');
        if (sel) sel.value = currentLessonId;
      }
    }
    loadTextForCurrentMode();
    hiddenIn.focus();
  });

  document.querySelectorAll('[data-duration]').forEach((btn) => {
    btn.addEventListener('click', () => {
      durationSec = parseInt(btn.dataset.duration, 10);
      document.querySelectorAll('[data-duration]').forEach((b) =>
        b.classList.toggle('is-active', b === btn)
      );
      loadTextForCurrentMode();
      hiddenIn.focus();
    });
  });

  const lessonSel = document.getElementById('lesson-select');
  if (lessonSel) {
    lessonSel.addEventListener('change', () => {
      currentLessonId = lessonSel.value;
      loadTextForCurrentMode();
      hiddenIn.focus();
    });
  }

  document.querySelectorAll('[data-lesson-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentLessonId = btn.dataset.lessonId;
      if (lessonSel) lessonSel.value = currentLessonId;
      loadTextForCurrentMode();
      studio.scrollIntoView({ behavior: 'smooth' });
      hiddenIn.focus();
    });
  });

  const opoSel = document.getElementById('opo-select');
  if (opoSel) opoSel.addEventListener('change', () => { loadTextForCurrentMode(); hiddenIn.focus(); });
  const penSel = document.getElementById('penalty-select');
  if (penSel) penSel.addEventListener('change', updateHUD);

  document.querySelectorAll('[data-drill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDrill = btn.dataset.drill;
      document.querySelectorAll('[data-drill]').forEach((b) => b.classList.toggle('is-active', b === btn));
      loadTextForCurrentMode();
      hiddenIn.focus();
    });
  });

  const btnWeak = document.getElementById('btn-gen-weak');
  if (btnWeak) {
    btnWeak.addEventListener('click', () => {
      currentDrill = 'weak';
      document.querySelectorAll('[data-drill]').forEach((b) => b.classList.remove('is-active'));
      loadTextForCurrentMode();
      hiddenIn.focus();
    });
  }

  const btnResetStats = document.getElementById('btn-reset-stats');
  if (btnResetStats) {
    btnResetStats.addEventListener('click', () => {
      store.keyStats = {};
      saveStore(store);
      applyHeatmap();
    });
  }

  function syncProgressWidgets() {
    const doneCount = Object.keys(store.lessonsDone).length;
    const homePpm = document.getElementById('home-best-ppm');
    const homeDone = document.getElementById('home-lessons-done');
    if (homePpm) homePpm.textContent = `${store.bestPpm} PPM`;
    if (homeDone) homeDone.textContent = `${doneCount}/15`;

    const courseLbl = document.getElementById('course-progress-label');
    if (courseLbl) courseLbl.textContent = `${doneCount} / 15 completadas`;

    document.querySelectorAll('[data-lesson-id]').forEach((btn) => {
      const id = btn.dataset.lessonId;
      const rec = store.lessonsDone[id];
      btn.classList.toggle('is-current', id === currentLessonId);
      btn.classList.toggle('is-done', Boolean(rec));
      const stEl = btn.querySelector(`[data-status-for="${id}"]`);
      if (stEl) stEl.textContent = rec ? `✔ ${rec.ppm} PPM · ${rec.acc}%` : 'Pendiente';
    });
  }

  const VALID_LESSON_IDS = new Set([
    'L01', 'L02', 'L03', 'L04', 'L05',
    'L06', 'L07', 'L08', 'L09', 'L10',
    'L11', 'L12', 'L13', 'L14', 'L15',
  ]);
  const VALID_DRILL_IDS = new Set(['tildes_enie', 'signos', 'numeros', 'codigo', 'weak']);

  function applyExerciseParams(searchStr) {
    try {
      const params = new URLSearchParams(searchStr || '');
      if (mode === 'curso') {
        const lec = (params.get('leccion') || '').toUpperCase();
        if (VALID_LESSON_IDS.has(lec)) {
          currentLessonId = lec;
          if (lessonSel) lessonSel.value = lec;
          return true;
        }
      } else if (mode === 'laboratorio') {
        const drill = params.get('drill') || '';
        if (VALID_DRILL_IDS.has(drill)) {
          currentDrill = drill;
          document.querySelectorAll('[data-drill]').forEach((b) =>
            b.classList.toggle('is-active', b.dataset.drill === drill)
          );
          return true;
        }
      }
    } catch {
      // Ignorar parámetros de URL malformados
    }
    return false;
  }

  if (resRecLinkEl) {
    resRecLinkEl.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      try {
        const dest = new URL(resRecLinkEl.getAttribute('href') || '', window.location.origin);
        if (dest.pathname === window.location.pathname && applyExerciseParams(dest.search)) {
          e.preventDefault();
          if (window.history && typeof window.history.replaceState === 'function') {
            window.history.replaceState(null, '', `${dest.pathname}${dest.search}`);
          }
          loadTextForCurrentMode();
          hiddenIn.focus();
        }
      } catch {
        // Dejar navegación estándar si la URL es relativa en un entorno sin origin
      }
    });
  }

  // Arrancar estudio
  buildKeyboard();
  HandsOverlay.init();
  fetch('/static/lecciones.json')
    .then((r) => r.json())
    .then((data) => {
      lessonsData = data;
      applyExerciseParams(window.location.search);
      loadTextForCurrentMode();
      applyHeatmap();
    });
})();
