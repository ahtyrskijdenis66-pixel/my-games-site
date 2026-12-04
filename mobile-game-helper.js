// ============================================================
// ARCADE HUB — PRO MOBILE JOYSTICK, CAMERA LOOK & CONTROLS v105
// ============================================================
(function () {
  const isTouch = window.matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window);
  if (!isTouch) return;

  const KEY_CODES = {
    ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40,
    KeyA: 65, KeyW: 87, KeyD: 68, KeyS: 83, KeyE: 69,
    Space: 32, ShiftLeft: 16, Escape: 27
  };

  function dispatchKey(type, key, code) {
    const kc = KEY_CODES[code] || 0;
    const ev = new KeyboardEvent(type, {
      key, code, keyCode: kc, which: kc, bubbles: true, cancelable: true
    });
    try {
      Object.defineProperty(ev, 'keyCode', { get: () => kc });
      Object.defineProperty(ev, 'which', { get: () => kc });
    } catch (e) {}
    window.dispatchEvent(ev);
  }

  const style = document.createElement('style');
  style.textContent = `
    html, body {
      overscroll-behavior: none !important;
      -webkit-user-select: none;
      user-select: none;
    }
    canvas { touch-action: none !important; }

    #ahRotBar {
      display: none;
      position: fixed;
      top: 8px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 99995;
      background: rgba(15, 23, 42, 0.92);
      border: 1px solid rgba(245, 158, 11, 0.55);
      border-radius: 999px;
      padding: 5px 10px 5px 12px;
      align-items: center;
      gap: 8px;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 12px;
      color: #f8fafc;
      backdrop-filter: blur(8px);
      white-space: nowrap;
      box-shadow: 0 4px 16px rgba(0,0,0,0.45);
    }
    @media (orientation: portrait) {
      #ahRotBar.show { display: flex; }
    }
    #ahRotBar button {
      border: none;
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
    }
    #ahRotGo { background: #f59e0b; color: #0b0e14; }
    #ahRotClose { background: rgba(255,255,255,0.12); color: #cbd5e1; padding: 4px 7px !important; }

    #ahMiniTools {
      position: fixed;
      top: 8px;
      right: 8px;
      z-index: 99990;
      display: flex;
      gap: 6px;
    }
    
    .ah-mini-btn.active {
      background: rgba(245, 158, 11, 0.85);
      border-color: #fbbf24;
      color: #0b0e14;
    }
    #ahGameMenuModal {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 999998;
      background: rgba(5, 8, 15, 0.78);
      backdrop-filter: blur(6px);
      align-items: center;
      justify-content: center;
      padding: 16px;
      font-family: system-ui, -apple-system, sans-serif;
    }
    #ahGameMenuModal.show { display: flex; }
    .ah-gm-card {
      width: 100%;
      max-width: 310px;
      background: #131926;
      border: 1px solid rgba(255,255,255,0.14);
      border-radius: 16px;
      padding: 16px;
      color: #f8fafc;
      box-shadow: 0 12px 36px rgba(0,0,0,0.65);
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    .ah-gm-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
    }
    .ah-gm-head h3 { margin: 0; font-size: 15px; font-weight: 800; }
    .ah-gm-x { background: none; border: none; color: #94a3b8; font-size: 18px; cursor: pointer; padding: 2px 6px; }
    .ah-gm-btn {
      width: 100%;
      padding: 11px 12px;
      border-radius: 10px;
      border: 1px solid rgba(255,255,255,0.12);
      background: rgba(255,255,255,0.06);
      color: #f8fafc;
      font-weight: 700;
      font-size: 13.5px;
      text-align: left;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 9px;
    }
    .ah-gm-btn.primary {
      background: #f59e0b;
      color: #0b0e14;
      border-color: #fbbf24;
      font-weight: 800;
    }
    .ah-gm-btn.danger {
      background: rgba(239, 68, 68, 0.16);
      color: #fca5a5;
      border-color: rgba(239, 68, 68, 0.35);
    }

    .ah-mini-btn {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      border: 1px solid rgba(255,255,255,0.22);
      background: rgba(15, 23, 42, 0.65);
      color: #fff;
      font-size: 15px;
      display: flex;
      align-items: center;
      justify-content: center;
      backdrop-filter: blur(6px);
      padding: 0;
    }

    .ah-touch-pad {
      position: fixed;
      bottom: 12px;
      left: 12px;
      right: 12px;
      z-index: 99980;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      pointer-events: none;
    }
    .ah-touch-pad.hidden { display: none !important; }

    /* Virtual 360° Joystick */
    .ah-joy-base {
      width: 108px;
      height: 108px;
      border-radius: 50%;
      background: rgba(15, 23, 42, 0.42);
      border: 2px solid rgba(255,255,255,0.22);
      position: relative;
      pointer-events: auto;
      touch-action: none;
      backdrop-filter: blur(4px);
    }
    .ah-joy-knob {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: rgba(245, 158, 11, 0.82);
      border: 2px solid rgba(255,255,255,0.7);
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      pointer-events: none;
      box-shadow: 0 2px 10px rgba(0,0,0,0.45);
    }

    /* Racing Steer Zone */
    .ah-steer-zone {
      display: flex;
      gap: 6px;
      padding: 4px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.38);
      border: 1px solid rgba(255,255,255,0.16);
      pointer-events: auto;
      touch-action: none;
    }

    /* Right action cluster */
    .ah-act-grid {
      display: grid;
      grid-template-columns: repeat(2, auto);
      gap: 8px;
      pointer-events: auto;
      align-items: end;
      justify-items: end;
    }
    .ah-pad-btn {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      border: 1.5px solid rgba(255,255,255,0.28);
      background: rgba(15, 23, 42, 0.52);
      color: rgba(255,255,255,0.95);
      font-size: 16px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      backdrop-filter: blur(4px);
      padding: 0;
    }
    .ah-pad-btn.big {
      width: 64px;
      height: 64px;
      font-size: 12px;
      background: rgba(245, 158, 11, 0.72);
      border-color: rgba(255,255,255,0.55);
      color: #0b0e14;
    }
    .ah-pad-btn.pedal {
      width: 56px;
      height: 52px;
      border-radius: 14px;
      font-size: 11px;
    }

    /* === MOBILE HUD COMPACT & ANTI-OVERLAP v106 === */
    /* Скрываем десктопные подсказки клавиш WASD/Shift/Esc на телефоне */
    .controls-hint, #controls-hint, .key-hints, .pc-only {
      display: none !important;
    }
    /* Уменьшаем крупные ПК-панели HUD в 3D-играх на узких/альбомных экранах телефона */
    @media (max-width: 960px), (max-height: 540px) {
      .stats-panel, #top-left {
        transform: scale(0.56) !important;
        transform-origin: top left !important;
        top: 42px !important;
        left: 8px !important;
        max-width: 280px !important;
      }
      #top-right, .zone-panel, .objective-panel, .goal-panel, #hud > div:nth-child(2) {
        transform: scale(0.62) !important;
        transform-origin: top right !important;
        top: 46px !important;
        right: 8px !important;
      }
      #compass-hud, .compass-hud {
        transform: translateX(-50%) scale(0.72) !important;
        transform-origin: top center !important;
        top: 38px !important;
      }
      #bottom-bar {
        transform: translateX(-50%) scale(0.72) !important;
        transform-origin: bottom center !important;
        bottom: 8px !important;
      }
      /* Поднимаем правые кнопки чуть выше, чтобы плашка Netlify их не перекрывала */
      .ah-act-grid {
        margin-bottom: 42px !important;
      }
      .ah-joy-base {
        width: 94px !important;
        height: 94px !important;
      }
      .ah-joy-knob {
        width: 38px !important;
        height: 38px !important;
      }
      .ah-pad-btn.big {
        width: 56px !important;
        height: 56px !important;
        font-size: 11px !important;
      }
      .ah-pad-btn {
        width: 42px !important;
        height: 42px !important;
        font-size: 14px !important;
      }
    }

    .ah-pad-btn.toggled {
      background: #22c55e !important;
      border-color: #86efac !important;
      color: #052e16 !important;
      box-shadow: 0 0 12px rgba(34,197,94,0.7);
    }
    .ah-pad-btn.pressed {
      background: #fbbf24 !important;
      color: #0b0e14 !important;
      transform: scale(0.92);
    }
  `;
  document.head.appendChild(style);

  function isFullscreenNow() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  async function enterLandscape() {
    try {
      const el = document.documentElement;
      if (!isFullscreenNow()) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      }
    } catch (e) {}
    try {
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape');
      }
    } catch (e) {}
  }

  async function exitFullscreenMode() {
    try {
      if (isFullscreenNow()) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      }
    } catch (e) {}
    try {
      if (screen.orientation && screen.orientation.unlock) {
        screen.orientation.unlock();
      }
    } catch (e) {}
  }

  async function toggleFullscreen() {
    if (isFullscreenNow()) {
      await exitFullscreenMode();
    } else {
      await enterLandscape();
    }
  }

  // Строго разделённые ID касаний: джойстик (левая половина) и камера (правая половина) никогда не пересекаются
  let sharedJoyTouchId = null;
  let sharedLookTouchId = null;

  function bindTouchLook() {
    let lastX = 0, lastY = 0;

    window.addEventListener('touchstart', (e) => {
      if (!window.__AH_MOBILE_API__ || typeof window.__AH_MOBILE_API__.look !== 'function') return;
      for (const t of e.changedTouches) {
        if (t.identifier === sharedJoyTouchId) continue;
        if (t.target && t.target.closest && t.target.closest('button, input, select, a, .ah-joy-base, .ah-touch-pad, #ahMiniTools, #ahCoopModal, #ahCoopBtn, #ahRotBar')) {
          continue;
        }
        // Только правая половина экрана для поворота камеры
        if (sharedLookTouchId === null && t.clientX >= window.innerWidth * 0.5) {
          sharedLookTouchId = t.identifier;
          lastX = t.clientX;
          lastY = t.clientY;
        }
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (sharedLookTouchId === null || !window.__AH_MOBILE_API__) return;
      for (const t of e.changedTouches) {
        if (t.identifier === sharedLookTouchId && t.identifier !== sharedJoyTouchId) {
          const dx = t.clientX - lastX;
          const dy = t.clientY - lastY;
          lastX = t.clientX;
          lastY = t.clientY;
          window.__AH_MOBILE_API__.look(dx, dy);
        }
      }
    }, { passive: true });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === sharedLookTouchId) sharedLookTouchId = null;
      }
    };
    window.addEventListener('touchend', endLook, { passive: true });
    window.addEventListener('touchcancel', endLook, { passive: true });
  }

  function createVirtualJoystick() {
    const base = document.createElement('div');
    base.className = 'ah-joy-base';
    const knob = document.createElement('div');
    knob.className = 'ah-joy-knob';
    base.appendChild(knob);

    const active = { w: false, s: false, a: false, d: false };
    function setDir(k, code1, key1, on) {
      if (active[k] === on) return;
      active[k] = on;
      dispatchKey(on ? 'keydown' : 'keyup', key1, code1);
    }

    const maxR = 34;

    function updateStick(clientX, clientY) {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;

      const dead = 10;
      setDir('w', 'KeyW', 'w', dy < -dead);
      setDir('s', 'KeyS', 's', dy > dead);
      setDir('a', 'KeyA', 'a', dx < -dead);
      setDir('d', 'KeyD', 'd', dx > dead);
    }

    function resetStick() {
      sharedJoyTouchId = null;
      knob.style.transform = 'translate(-50%, -50%)';
      setDir('w', 'KeyW', 'w', false);
      setDir('s', 'KeyS', 's', false);
      setDir('a', 'KeyA', 'a', false);
      setDir('d', 'KeyD', 'd', false);
    }

    base.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      for (const t of e.changedTouches) {
        if (sharedJoyTouchId === null && t.identifier !== sharedLookTouchId) {
          sharedJoyTouchId = t.identifier;
          updateStick(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    base.addEventListener('touchmove', (e) => {
      e.preventDefault();
      e.stopPropagation();
      for (const t of e.changedTouches) {
        if (t.identifier === sharedJoyTouchId) updateStick(t.clientX, t.clientY);
      }
    }, { passive: false });

    const onEnd = (e) => {
      e.stopPropagation();
      for (const t of e.changedTouches) {
        if (t.identifier === sharedJoyTouchId) resetStick();
      }
    };
    base.addEventListener('touchend', onEnd, { passive: false });
    base.addEventListener('touchcancel', onEnd, { passive: false });

    return base;
  }

  function makeBtn(cfg) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ah-pad-btn' + (cfg.cls ? ' ' + cfg.cls : '');
    b.textContent = cfg.label;

    if (cfg.toggle) {
      let on = false;
      b.addEventListener('touchstart', (e) => {
        e.preventDefault();
        on = !on;
        b.classList.toggle('toggled', on);
        if (on) {
          if (cfg.onDown) cfg.onDown();
          if (cfg.keys) cfg.keys.forEach(([k, c]) => dispatchKey('keydown', k, c));
        } else {
          if (cfg.onUp) cfg.onUp();
          if (cfg.keys) cfg.keys.forEach(([k, c]) => dispatchKey('keyup', k, c));
        }
      }, { passive: false });
      return b;
    }

    let activeTouchId = null;
    b.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (activeTouchId === null && e.changedTouches[0]) {
        activeTouchId = e.changedTouches[0].identifier;
      }
      b.classList.add('pressed');
      if (cfg.onDown) cfg.onDown();
      if (cfg.keys) cfg.keys.forEach(([k, c]) => dispatchKey('keydown', k, c));
    }, { passive: false });

    const end = (e) => {
      e.preventDefault();
      if (activeTouchId !== null) {
        let matched = false;
        for (const t of e.changedTouches) {
          if (t.identifier === activeTouchId) matched = true;
        }
        if (!matched) return;
        activeTouchId = null;
      }
      b.classList.remove('pressed');
      if (cfg.onUp) cfg.onUp();
      if (cfg.keys) cfg.keys.forEach(([k, c]) => dispatchKey('keyup', k, c));
    };
    b.addEventListener('touchend', end, { passive: false });
    b.addEventListener('touchcancel', end, { passive: false });
    return b;
  }

  function initUI() {
    const rotBar = document.createElement('div');
    rotBar.id = 'ahRotBar';
    rotBar.className = 'show';
    rotBar.innerHTML = `
      <span>📱 Горизонтальный режим</span>
      <button type="button" id="ahRotGo">Повернуть</button>
      <button type="button" id="ahRotClose">✕</button>
    `;
    document.body.appendChild(rotBar);
    document.getElementById('ahRotGo').onclick = async () => {
      await enterLandscape();
      rotBar.classList.remove('show');
    };
    document.getElementById('ahRotClose').onclick = () => rotBar.classList.remove('show');

    const tools = document.createElement('div');
    tools.id = 'ahMiniTools';

    const menuBtn = document.createElement('button');
    menuBtn.className = 'ah-mini-btn';
    menuBtn.type = 'button';
    menuBtn.title = 'Меню и пауза';
    menuBtn.textContent = '☰';
    tools.appendChild(menuBtn);

    const fsBtn = document.createElement('button');
    fsBtn.className = 'ah-mini-btn';
    fsBtn.type = 'button';
    fsBtn.title = 'Весь экран (вкл/выкл)';
    fsBtn.textContent = '⛶';
    fsBtn.onclick = () => toggleFullscreen();
    tools.appendChild(fsBtn);

    const syncFsIcon = () => {
      const on = isFullscreenNow();
      fsBtn.classList.toggle('active', on);
      fsBtn.textContent = on ? '⤡' : '⛶';
      const mFs = document.getElementById('ahGmFsBtn');
      if (mFs) mFs.textContent = on ? '⤡ Выйти из полного экрана' : '⛶ На весь экран (горизонтально)';
    };
    document.addEventListener('fullscreenchange', syncFsIcon);
    document.addEventListener('webkitfullscreenchange', syncFsIcon);

    const path = location.pathname.toLowerCase();
    let pad = null;

    if (path.includes('/racing/')) {
      pad = document.createElement('div');
      pad.className = 'ah-touch-pad';

      const steerGroup = document.createElement('div');
      steerGroup.style.cssText = 'display:flex;gap:12px;pointer-events:auto;align-items:center;margin-bottom:10px;';
      steerGroup.appendChild(makeBtn({ label: '◀', cls: 'pedal', keys: [['ArrowLeft', 'ArrowLeft'], ['a', 'KeyA']] }));
      steerGroup.appendChild(makeBtn({ label: '▶', cls: 'pedal', keys: [['ArrowRight', 'ArrowRight'], ['d', 'KeyD']] }));

      const act = document.createElement('div');
      act.className = 'ah-act-grid';
      act.appendChild(makeBtn({ label: 'АВТО', cls: 'pedal', toggle: true, keys: [['ArrowUp', 'ArrowUp'], ['w', 'KeyW']] }));
      act.appendChild(makeBtn({ label: '🔥', cls: 'pedal', keys: [['Shift', 'ShiftLeft']] }));
      act.appendChild(makeBtn({ label: 'ТОРМ', cls: 'pedal', keys: [['ArrowDown', 'ArrowDown'], ['s', 'KeyS']] }));
      act.appendChild(makeBtn({ label: 'ГАЗ', cls: 'pedal big', keys: [['ArrowUp', 'ArrowUp'], ['w', 'KeyW']] }));

      pad.appendChild(steerGroup);
      pad.appendChild(act);
    } else if (path.includes('/basketball/')) {
      bindTouchLook();
      pad = document.createElement('div');
      pad.className = 'ah-touch-pad';
      pad.appendChild(createVirtualJoystick());

      const act = document.createElement('div');
      act.className = 'ah-act-grid';
      act.appendChild(makeBtn({ label: 'E', keys: [['e', 'KeyE']] }));
      act.appendChild(makeBtn({ label: '🦘', keys: [[' ', 'Space']] }));
      act.appendChild(makeBtn({
        label: '🏀 БРОС',
        cls: 'big',
        onDown: () => window.__AH_MOBILE_API__ && window.__AH_MOBILE_API__.actionDown(),
        onUp: () => window.__AH_MOBILE_API__ && window.__AH_MOBILE_API__.actionUp()
      }));
      pad.appendChild(act);
    } else if (path.includes('/game5/')) {
      bindTouchLook();
      pad = document.createElement('div');
      pad.className = 'ah-touch-pad';
      pad.appendChild(createVirtualJoystick());

      const act = document.createElement('div');
      act.className = 'ah-act-grid';
      act.appendChild(makeBtn({ label: 'E', keys: [['e', 'KeyE']] }));
      act.appendChild(makeBtn({ label: '🦘', keys: [[' ', 'Space']] }));
      act.appendChild(makeBtn({
        label: '🪓 РУБ',
        cls: 'big',
        onDown: () => window.__AH_MOBILE_API__ && window.__AH_MOBILE_API__.actionDown(),
        onUp: () => window.__AH_MOBILE_API__ && window.__AH_MOBILE_API__.actionUp()
      }));
      pad.appendChild(act);
    } else if (path.includes('/parkour100/')) {
      bindTouchLook();
      pad = document.createElement('div');
      pad.className = 'ah-touch-pad';
      pad.appendChild(createVirtualJoystick());

      const act = document.createElement('div');
      act.className = 'ah-act-grid';
      act.appendChild(makeBtn({ label: '🏃', toggle: true, keys: [['Shift', 'ShiftLeft']] }));
      act.appendChild(makeBtn({ label: 'ПРЫЖ', cls: 'big', keys: [[' ', 'Space']] }));
      pad.appendChild(act);
    }

    if (pad) {
      const toggleBtn = document.createElement('button');
      toggleBtn.className = 'ah-mini-btn';
      toggleBtn.type = 'button';
      toggleBtn.textContent = '🎮';
      toggleBtn.onclick = () => pad.classList.toggle('hidden');
      tools.appendChild(toggleBtn);
      document.body.appendChild(pad);
    }

    // Мобильное меню внутри игры (Пауза/Esc, Весь экран, Кнопки, Выйти на сайт)
    const gm = document.createElement('div');
    gm.id = 'ahGameMenuModal';
    gm.innerHTML = `
      <div class="ah-gm-card">
        <div class="ah-gm-head">
          <h3>☰ Меню игры</h3>
          <button type="button" class="ah-gm-x" id="ahGmClose">✕</button>
        </div>
        <button type="button" class="ah-gm-btn primary" id="ahGmPause">⏸ Пауза / Меню игры (Esc)</button>
        <button type="button" class="ah-gm-btn" id="ahGmFsBtn">⛶ На весь экран (горизонтально)</button>
        ${pad ? '<button type="button" class="ah-gm-btn" id="ahGmPadBtn">🎮 Скрыть / показать джойстик</button>' : ''}
        <button type="button" class="ah-gm-btn danger" id="ahGmExit">⬅ Выйти на сайт</button>
      </div>
    `;
    document.body.appendChild(gm);

    menuBtn.onclick = () => { syncFsIcon(); gm.classList.toggle('show'); };
    document.getElementById('ahGmClose').onclick = () => gm.classList.remove('show');
    gm.addEventListener('click', (e) => { if (e.target === gm) gm.classList.remove('show'); });

    document.getElementById('ahGmPause').onclick = () => {
      gm.classList.remove('show');
      if (typeof window.openPauseMenu === 'function') {
        try { window.openPauseMenu(); return; } catch (e) {}
      }
      dispatchKey('keydown', 'Escape', 'Escape');
      setTimeout(() => dispatchKey('keyup', 'Escape', 'Escape'), 60);
    };

    document.getElementById('ahGmFsBtn').onclick = async () => {
      await toggleFullscreen();
      syncFsIcon();
    };

    const gmPadBtn = document.getElementById('ahGmPadBtn');
    if (gmPadBtn && pad) {
      gmPadBtn.onclick = () => {
        pad.classList.toggle('hidden');
        gm.classList.remove('show');
      };
    }

    document.getElementById('ahGmExit').onclick = () => {
      try {
        const ret = new URLSearchParams(location.search).get('return');
        if (ret) { location.href = decodeURIComponent(ret); return; }
      } catch (e) {}
      location.href = '../../index.html';
    };

    document.body.appendChild(tools);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUI, { once: true });
  } else {
    initUI();
  }
})();
