// ============================================================
// ARCADE HUB — REALTIME 3D MULTIPLAYER WITH CUSTOM SKINS v105
// ============================================================
(function () {
  const path = location.pathname.toLowerCase();
  let gameId = 'game';
  let gameTitle = 'Игра';
  if (path.includes('/racing/')) { gameId = 'racing'; gameTitle = 'Апекс Хайвей'; }
  else if (path.includes('/basketball/')) { gameId = 'basketball'; gameTitle = 'Попади мячом'; }
  else if (path.includes('/game5/')) { gameId = 'simulator'; gameTitle = 'Зелёный Барон'; }

  const myTabId = 'tab_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);

  function getMyName() {
    try {
      if (window.PortalCore && typeof PortalCore.load === 'function') {
        const p = PortalCore.load();
        if (p && p.name && p.name !== 'Гость') return p.name;
      }
    } catch (e) {}
    for (const key of ['portal_profile_v2', 'arcade_hub_profile_v2']) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const p = JSON.parse(raw);
          if (p && p.name && p.name.trim()) return p.name.trim();
        }
      } catch (e) {}
    }
    return 'Игрок';
  }

  function getMyAvatar() {
    try {
      if (window.AvatarBuilder && typeof AvatarBuilder.getSavedAvatar === 'function') {
        return AvatarBuilder.getSavedAvatar();
      }
    } catch (e) {}
    for (const key of ['portal_profile_v2', 'arcade_hub_profile_v2']) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const p = JSON.parse(raw);
          if (p && p.avatar && typeof p.avatar === 'object') return p.avatar;
        }
      } catch (e) {}
    }
    return null;
  }

  function getSbClient() {
    const cfg = window.SUPABASE_CONFIG;
    if (cfg && cfg.url && cfg.anonKey && window.supabase && typeof window.supabase.createClient === 'function') {
      if (!window.__ahCoopSb) {
        window.__ahCoopSb = window.supabase.createClient(cfg.url, cfg.anonKey);
      }
      return window.__ahCoopSb;
    }
    return null;
  }

  function createNameSprite(name) {
    if (typeof THREE === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(11, 14, 20, 0.84)';
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 6;
    const w = 440, h = 84, x = 36, y = 22, r = 24;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(name || 'Друг').slice(0, 16), 256, 66);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(3.2, 0.82, 1);
    spr.renderOrder = 999;
    return spr;
  }

  function createCustomOrDefaultAvatar(avatarCfg) {
    if (typeof THREE === 'undefined') return null;
    // Try real custom 3D skin from AvatarBuilder first!
    if (window.AvatarBuilder && typeof AvatarBuilder.buildCharacter === 'function') {
      try {
        const av = AvatarBuilder.buildCharacter(THREE, avatarCfg || {}, { faceNegZ: false });
        if (av && av.group) {
          // Add subtle ground ring so friend is always easy to spot
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.42, 0.56, 24),
            new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.03;
          av.group.add(ring);
          av.group.scale.set(1.55, 1.48, 1.55);
          av.group.userData.__ahRig = av;
          return av.group;
        }
      } catch (e) {}
    }

    // Fallback blocky avatar
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.45 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.5 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.7, 0.32), bodyMat);
    torso.position.set(0, 1.1, 0); g.add(torso);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), skinMat);
    head.position.set(0, 1.68, 0); g.add(head);
    return g;
  }

  const style = document.createElement('style');
  style.textContent = `
    #ahCoopBtn {
      position: fixed;
      top: 8px;
      left: 8px;
      z-index: 99990;
      padding: 6px 11px;
      border-radius: 10px;
      border: 1px solid rgba(245, 158, 11, 0.55);
      background: rgba(15, 23, 42, 0.84);
      color: #fbbf24;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      gap: 6px;
    }
    #ahCoopHud {
      display: none;
      position: fixed;
      top: 8px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 99985;
      background: rgba(11, 14, 20, 0.9);
      border: 1px solid rgba(34, 197, 94, 0.55);
      border-radius: 12px;
      padding: 4px 11px;
      font-family: system-ui, -apple-system, sans-serif;
      color: #f8fafc;
      font-size: 11.5px;
      align-items: center;
      gap: 10px;
      backdrop-filter: blur(8px);
      box-shadow: 0 4px 18px rgba(0,0,0,0.45);
      white-space: nowrap;
    }
    #ahCoopHud.show { display: flex; }

    /* Разводим интерфейс комнаты и HUD игры, чтобы ничего не наезжало друг на друга */
    .stats-panel {
      top: 48px !important;
    }
    body.ah-coop-active #compass-hud {
      top: 48px !important;
    }
    body.ah-coop-active #top-left {
      top: 48px !important;
    }

    .ah-coop-p { display: flex; align-items: center; gap: 5px; font-weight: 700; }
    .ah-coop-sc { color: #fbbf24; font-weight: 900; font-size: 13px; }
    .ah-coop-sc.peer { color: #4ade80; }
    .ah-coop-vs { color: #94a3b8; font-weight: 800; font-size: 10px; }
    #ahCoopModal {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 999999;
      background: rgba(5, 8, 15, 0.78);
      backdrop-filter: blur(6px);
      align-items: center;
      justify-content: center;
      padding: 16px;
      font-family: system-ui, -apple-system, sans-serif;
    }
    #ahCoopModal.show { display: flex; }
    .ah-coop-card {
      width: 100%;
      max-width: 360px;
      background: #131926;
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 16px;
      padding: 18px;
      color: #f8fafc;
      box-shadow: 0 12px 36px rgba(0,0,0,0.6);
    }
    .ah-coop-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .ah-coop-head h3 { margin: 0; font-size: 16px; font-weight: 800; }
    .ah-coop-x { background: none; border: none; color: #94a3b8; font-size: 18px; cursor: pointer; }
    .ah-coop-row { display: flex; gap: 8px; margin-top: 10px; }
    .ah-coop-inp {
      flex: 1;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid rgba(255,255,255,0.16);
      background: #0b0e14;
      color: #fff;
      font-size: 15px;
      text-align: center;
      letter-spacing: 3px;
      font-weight: 800;
      text-transform: uppercase;
    }
    .ah-coop-action {
      width: 100%;
      padding: 11px;
      border-radius: 10px;
      border: none;
      background: #f59e0b;
      color: #0b0e14;
      font-weight: 800;
      font-size: 14px;
      cursor: pointer;
    }
    .ah-coop-action.sec {
      background: rgba(255,255,255,0.08);
      color: #f8fafc;
      border: 1px solid rgba(255,255,255,0.15);
    }
    .ah-coop-status {
      margin-top: 10px;
      font-size: 12.5px;
      color: #94a3b8;
      text-align: center;
      line-height: 1.4;
    }
    .ah-coop-codebox {
      margin: 10px 0;
      padding: 10px;
      border-radius: 10px;
      background: rgba(245,158,11,0.12);
      border: 1px dashed rgba(245,158,11,0.5);
      text-align: center;
      font-size: 22px;
      font-weight: 900;
      letter-spacing: 5px;
      color: #fbbf24;
    }
  `;
  document.head.appendChild(style);

  let channel = null;
  let syncTimer = null;
  let rafId = null;
  let currentRoom = '';
  const peers = new Map();

  function ensurePeerMesh(peer) {
    const br = window.__AH_COOP_BRIDGE__;
    if (!br || typeof br.getScene !== 'function') return null;
    const sc = br.getScene();
    if (!sc) return null;

    if (!peer.mesh) {
      let mesh = (typeof br.createPeerMesh === 'function') ? br.createPeerMesh(peer.name, peer.avatar) : null;
      if (!mesh) mesh = createCustomOrDefaultAvatar(peer.avatar);
      if (!mesh) return null;
      const lbl = createNameSprite(peer.name);
      if (lbl) {
        lbl.position.set(0, (br.labelHeight || 2.4) + 0.55, 0);
        lbl.name = '__ahNameLabel';
        mesh.add(lbl);
      }
      mesh.position.set(peer.targetX, peer.targetY, peer.targetZ);
      mesh.rotation.y = peer.targetRotY;
      peer.mesh = mesh;
      sc.add(mesh);
    } else if (!peer.mesh.parent) {
      sc.add(peer.mesh);
    }
    return peer.mesh;
  }

  function removeAllPeerMeshes() {
    peers.forEach(peer => {
      if (peer.mesh && peer.mesh.parent) {
        peer.mesh.parent.remove(peer.mesh);
      }
    });
    peers.clear();
  }

  function smoothLoop() {
    rafId = requestAnimationFrame(smoothLoop);
    const now = Date.now();
    peers.forEach((peer, id) => {
      if (now - peer.lastSeen > 12000) {
        if (peer.mesh && peer.mesh.parent) peer.mesh.parent.remove(peer.mesh);
        peers.delete(id);
        return;
      }
      const mesh = ensurePeerMesh(peer);
      if (mesh) {
        const dx = peer.targetX - mesh.position.x;
        const dz = peer.targetZ - mesh.position.z;
        const moveDist = Math.hypot(dx, dz);

        mesh.position.x += dx * 0.25;
        mesh.position.y += (peer.targetY - mesh.position.y) * 0.25;
        mesh.position.z += dz * 0.25;

        let diff = peer.targetRotY - mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        mesh.rotation.y += diff * 0.25;

        // Animate limbs on custom 3D skin when walking (works smoothly in Basketball & Green Baron)
        const rig = mesh.userData && mesh.userData.__ahRig;
        if (rig && rig.legL && rig.legR) {
          if (moveDist > 0.004) {
            peer.walkPhase = (peer.walkPhase || 0) + Math.min(0.32, 0.14 + moveDist * 1.4);
            const sw = Math.sin(peer.walkPhase) * 0.65;
            rig.legL.rotation.x = sw;
            rig.legR.rotation.x = -sw;
            if (rig.armL) rig.armL.rotation.x = -sw * 0.75;
            if (rig.armR) rig.armR.rotation.x = sw * 0.75;
          } else {
            rig.legL.rotation.x *= 0.82;
            rig.legR.rotation.x *= 0.82;
            if (rig.armL) rig.armL.rotation.x *= 0.82;
            if (rig.armR) rig.armR.rotation.x *= 0.82;
          }
        }
      }
    });
  }

  function initCoop() {
    const myName = getMyName();

    const btn = document.createElement('button');
    btn.id = 'ahCoopBtn';
    btn.type = 'button';
    btn.innerHTML = '👥 С другом';
    document.body.appendChild(btn);

    const hud = document.createElement('div');
    hud.id = 'ahCoopHud';
    hud.innerHTML = `
      <div class="ah-coop-p"><span id="ahMeName"></span> <span class="ah-coop-sc" id="ahMeScore">0</span></div>
      <span class="ah-coop-vs">VS</span>
      <div class="ah-coop-p"><span id="ahPeerName">Ожидание...</span> <span class="ah-coop-sc peer" id="ahPeerScore">—</span></div>
    `;
    document.body.appendChild(hud);
    document.getElementById('ahMeName').textContent = myName;

    const modal = document.createElement('div');
    modal.id = 'ahCoopModal';
    modal.innerHTML = `
      <div class="ah-coop-card">
        <div class="ah-coop-head">
          <h3>👥 Играть вместе · ${gameTitle}</h3>
          <button type="button" class="ah-coop-x" id="ahCoopClose">✕</button>
        </div>
        <div id="ahCoopLobby">
          <button type="button" class="ah-coop-action" id="ahCreateRoom">Создать комнату на двоих</button>
          <div class="ah-coop-row">
            <input type="text" id="ahJoinCode" class="ah-coop-inp" maxlength="4" placeholder="КОД">
            <button type="button" class="ah-coop-action sec" id="ahJoinBtn" style="width:auto;padding:10px 16px;">Войти</button>
          </div>
        </div>
        <div id="ahCoopActive" style="display:none;">
          <div class="ah-coop-status">Код комнаты (отправь другу):</div>
          <div class="ah-coop-codebox" id="ahActiveCode">----</div>
          <div class="ah-coop-row">
            <button type="button" class="ah-coop-action" id="ahCopyLink">Скопировать ссылку</button>
            <button type="button" class="ah-coop-action sec" id="ahLeaveRoom" style="width:auto;padding:10px 14px;">Выйти</button>
          </div>
        </div>
        <div class="ah-coop-status" id="ahCoopMsg">Ваш 3D-скин и счёт синхронизируются с другом в реальном времени.</div>
      </div>
    `;
    document.body.appendChild(modal);

    const msgEl = document.getElementById('ahCoopMsg');
    const lobbyEl = document.getElementById('ahCoopLobby');
    const activeEl = document.getElementById('ahCoopActive');
    const codeEl = document.getElementById('ahActiveCode');

    btn.onclick = () => modal.classList.add('show');
    document.getElementById('ahCoopClose').onclick = () => modal.classList.remove('show');
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('show'); });

    function leaveRoom() {
      if (syncTimer) { clearInterval(syncTimer); syncTimer = null; }
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      if (channel) { try { channel.unsubscribe(); } catch (e) {} channel = null; }
      removeAllPeerMeshes();
      currentRoom = '';
      hud.classList.remove('show');
      document.body.classList.remove('ah-coop-active');
      lobbyEl.style.display = 'block';
      activeEl.style.display = 'none';
      btn.innerHTML = '👥 С другом';
      document.getElementById('ahPeerName').textContent = 'Ожидание...';
      document.getElementById('ahPeerScore').textContent = '—';
      msgEl.textContent = 'Вы вышли из комнаты. Можно играть одному.';
    }

    function joinRoom(code) {
      const sb = getSbClient();
      if (!sb) {
        msgEl.style.color = '#f87171';
        msgEl.textContent = 'Supabase не подключён.';
        return;
      }
      const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (clean.length < 4) {
        msgEl.style.color = '#f87171';
        msgEl.textContent = 'Введите 4-значный код комнаты.';
        return;
      }
      leaveRoom();
      currentRoom = clean;
      codeEl.textContent = clean;
      lobbyEl.style.display = 'none';
      activeEl.style.display = 'block';
      hud.classList.add('show');
      document.body.classList.add('ah-coop-active');
      btn.innerHTML = `👥 Комната ${clean}`;
      msgEl.style.color = '#22c55e';
      msgEl.textContent = 'Подключено! Ожидаем второго игрока...';

      channel = sb.channel(`ah-coop-${gameId}-${clean}`, {
        config: { broadcast: { self: false } }
      });

      channel.on('broadcast', { event: 'state' }, ({ payload }) => {
        if (!payload || payload.tabId === myTabId) return;
        let peer = peers.get(payload.tabId);
        if (!peer) {
          peer = {
            name: payload.name || 'Друг',
            avatar: payload.avatar || null,
            targetX: payload.x || 0,
            targetY: payload.y || 0,
            targetZ: payload.z || 0,
            targetRotY: payload.rotY || 0,
            scoreText: payload.scoreText || '0',
            mesh: null,
            lastSeen: Date.now()
          };
          peers.set(payload.tabId, peer);
        } else {
          if (payload.name && payload.name !== peer.name) {
            peer.name = payload.name;
            if (peer.mesh) {
              const oldLbl = peer.mesh.getObjectByName('__ahNameLabel');
              if (oldLbl) peer.mesh.remove(oldLbl);
              const newLbl = createNameSprite(peer.name);
              if (newLbl) {
                const br2 = window.__AH_COOP_BRIDGE__;
                newLbl.position.set(0, ((br2 && br2.labelHeight) || 2.4) + 0.55, 0);
                newLbl.name = '__ahNameLabel';
                peer.mesh.add(newLbl);
              }
            }
          }
          if (payload.avatar && !peer.avatar) {
            peer.avatar = payload.avatar;
            if (peer.mesh && peer.mesh.parent) {
              peer.mesh.parent.remove(peer.mesh);
              peer.mesh = null;
            }
          }
          peer.targetX = Number(payload.x) || 0;
          peer.targetY = Number(payload.y) || 0;
          peer.targetZ = Number(payload.z) || 0;
          peer.targetRotY = Number(payload.rotY) || 0;
          peer.scoreText = payload.scoreText || '0';
          peer.lastSeen = Date.now();
        }
        ensurePeerMesh(peer);
        document.getElementById('ahPeerName').textContent = peer.name;
        document.getElementById('ahPeerScore').textContent = peer.scoreText;
        msgEl.style.color = '#22c55e';
        msgEl.textContent = `В комнате с вами: ${peer.name} (${peer.scoreText})`;
      });

      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          if (!rafId) smoothLoop();
          let tickCount = 0;
          const myAv = getMyAvatar();
          const pushState = () => {
            tickCount++;
            const br = window.__AH_COOP_BRIDGE__;
            const st = (br && typeof br.getState === 'function')
              ? br.getState()
              : { x: 0, y: 0, z: 0, rotY: 0, scoreText: '0', scoreNum: 0 };
            const _mn = getMyName(); const _mnEl = document.getElementById('ahMeName'); if (_mnEl) _mnEl.textContent = _mn;
            document.getElementById('ahMeScore').textContent = st.scoreText || '0';
            if (channel) {
              const payload = {
                tabId: myTabId,
                name: getMyName(),
                x: st.x,
                y: st.y,
                z: st.z,
                rotY: st.rotY,
                scoreText: st.scoreText,
                scoreNum: st.scoreNum
              };
              // Send custom skin config every 15 ticks (~1 sec) so late joiners always get it
              if (tickCount === 1 || tickCount % 15 === 0) {
                payload.avatar = myAv || getMyAvatar();
              }
              channel.send({
                type: 'broadcast',
                event: 'state',
                payload
              });
            }
          };
          pushState();
          syncTimer = setInterval(pushState, 65);
        }
      });
    }

    document.getElementById('ahCreateRoom').onclick = () => {
      const rnd = String(Math.floor(1000 + Math.random() * 9000));
      joinRoom(rnd);
    };
    document.getElementById('ahJoinBtn').onclick = () => {
      joinRoom(document.getElementById('ahJoinCode').value);
    };
    document.getElementById('ahLeaveRoom').onclick = leaveRoom;
    document.getElementById('ahCopyLink').onclick = async () => {
      const u = new URL(location.href);
      u.searchParams.set('room', currentRoom);
      try {
        await navigator.clipboard.writeText(u.toString());
        msgEl.style.color = '#22c55e';
        msgEl.textContent = 'Ссылка на комнату скопирована! Отправь её другу.';
      } catch (e) {
        msgEl.textContent = 'Код комнаты: ' + currentRoom;
      }
    };

    const urlRoom = new URLSearchParams(location.search).get('room');
    if (urlRoom && urlRoom.length >= 4) {
      joinRoom(urlRoom);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCoop, { once: true });
  } else {
    initCoop();
  }
})();
