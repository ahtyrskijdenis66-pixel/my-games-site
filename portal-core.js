(function(){
  const PROFILE_KEY = 'portal_profile_v2';
  const LOCAL_USERS_KEY = 'portal_local_users_v1';
  const LOCAL_RATINGS_KEY = 'portal_local_ratings_v1';
  const LOCAL_PLAYS_KEY = 'portal_local_plays_v1';
  const LOCAL_SCORES_KEY = 'portal_local_scores_v3';

  const RANKS = [
    { name: 'Новичок',     minLvl: 1,   color: '#94a3b8' },
    { name: 'Бронза',      minLvl: 3,   color: '#cd7f32' },
    { name: 'Серебро',     minLvl: 6,   color: '#cbd5e1' },
    { name: 'Золото',      minLvl: 10,  color: '#fbbf24' },
    { name: 'Платина',     minLvl: 15,  color: '#38bdf8' },
    { name: 'Сапфир',      minLvl: 21,  color: '#3b82f6' },
    { name: 'Рубин',       minLvl: 28,  color: '#f43f5e' },
    { name: 'Изумруд',     minLvl: 36,  color: '#10b981' },
    { name: 'Алмаз',       minLvl: 45,  color: '#a855f7' },
    { name: 'Мастер',      minLvl: 56,  color: '#f97316' },
    { name: 'Грандмастер', minLvl: 70,  color: '#ef4444' },
    { name: 'Титан',       minLvl: 85,  color: '#eab308' },
    { name: 'Легенда',     minLvl: 100, color: '#ec4899' },
    { name: 'Мифик',       minLvl: 125, color: '#06b6d4' },
    { name: 'Бессмертный', minLvl: 150, color: '#fde047' }
  ];

  const QUEST_POOL = [
    { id: 'q_race_near',  game: 'racing',    title: 'Мастер обгона',      desc: 'Сделай 6 близких обгонов в APEX HIGHWAY',     target: 6,   xp: 120, tokens: 35 },
    { id: 'q_case_open',  game: 'cases',     title: 'Охотник за дропом',  desc: 'Открой 3 кейса в CASE OPS',                   target: 3,   xp: 100, tokens: 30 },
    { id: 'q_baron_tree', game: 'simulator', title: 'Лесозаготовка',      desc: 'Сруби 10 деревьев в Зелёном Бароне',          target: 10,  xp: 130, tokens: 40 },
    { id: 'q_vader_kill', game: 'game4',     title: 'Зачистка арены',     desc: 'Победи 25 монстров в Тёмном Лорде',           target: 25,  xp: 110, tokens: 35 },
    { id: 'q_click_100',  game: 'match3',    title: 'Золотая лихорадка',  desc: 'Сделай 80 кликов в Монетном зуде',            target: 80,  xp: 90,  tokens: 25 },
    { id: 'q_puzzle_win', game: 'puzzle',    title: 'Острый ум',          desc: 'Пройди 1 уровень в любой головоломке',        target: 1,   xp: 110, tokens: 35 }
  ];

  let sbClient = null;
  function getSupabase() {
    if (sbClient) return sbClient;
    const cfg = window.SUPABASE_CONFIG;
    if (cfg && cfg.url && cfg.anonKey && window.supabase && typeof window.supabase.createClient === 'function') {
      try { sbClient = window.supabase.createClient(cfg.url, cfg.anonKey); }
      catch (e) { sbClient = null; }
    }
    return sbClient;
  }

  function isCloudConfigured() {
    const cfg = window.SUPABASE_CONFIG;
    return !!(cfg && cfg.url && cfg.anonKey);
  }

  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }

  function pickDailyQuests(dateKey) {
    const h = hashStr(dateKey);
    const pool = QUEST_POOL.slice();
    const out = [];
    for (let i = 0; i < 3; i++) {
      const idx = (h + i * 7) % pool.length;
      const q = pool.splice(idx, 1)[0];
      out.push({ ...q, progress: 0, claimed: false });
    }
    return out;
  }

  function xpNeeded(lvl) { return Math.floor(100 * Math.pow(1.25, lvl - 1)); }

  function createFreshProfile(overrides) {
    const td = todayStr();
    return Object.assign({
      uid: null, email: null, isGuest: true, name: 'Гость',
      xp: 0, level: 1, tokens: 0, streak: 0,
      lastDay: td, questDate: td, quests: pickDailyQuests(td),
      scores: {}, playtime: {}, achievements: {}, avatar: null,
      _scoresResetV2: true
    }, overrides || {});
  }

  function clearLocalProgress() {
    try {
      localStorage.removeItem('portal_local_scores_v1');
      localStorage.removeItem(LOCAL_SCORES_KEY);
      localStorage.removeItem(LOCAL_PLAYS_KEY);
      localStorage.removeItem('arcade_hub_skin_photo_v1');
      localStorage.removeItem('portal_avatar_v1');
    } catch (e) {}
  }

  function load() {
    const td = todayStr();
    let p = createFreshProfile();
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === 'object') Object.assign(p, d);
      }
    } catch (e) {}

    if (p.questDate !== td || !Array.isArray(p.quests) || p.quests.length !== 3) {
      const prev = new Date(p.lastDay || td);
      const cur = new Date(td);
      const diffDays = Math.round((cur - prev) / 86400000);
      if (diffDays === 1) p.streak = (p.streak || 1) + 1;
      else if (diffDays > 1) p.streak = 1;
      p.lastDay = td; p.questDate = td; p.quests = pickDailyQuests(td);
      save(p);
    }
    if (!p.playtime || typeof p.playtime !== 'object') p.playtime = {};
    if (!p.achievements || typeof p.achievements !== 'object') p.achievements = {};
    if (!p._scoresResetV2) {
      p._scoresResetV2 = true;
      p.scores = {};
      try {
        localStorage.removeItem('portal_local_scores_v1');
        localStorage.removeItem(LOCAL_SCORES_KEY);
      } catch (e) {}
      try { save(p); } catch (e) {}
    }
    
    return p;
  }

  function save(p) { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (e) {} }

  async function syncToCloud() {
    const sb = getSupabase();
    const p = load();
    if (!sb || p.isGuest || !p.uid) return;
    try {
      const { error } = await sb.from('profiles').upsert({
        id: p.uid, username: p.name, level: p.level, xp: p.xp,
        tokens: p.tokens, streak: p.streak, playtime: p.playtime || {}, achievements: p.achievements || {}, avatar: p.avatar || {}, updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
      if (error) console.warn('syncToCloud error:', error.message);
    } catch (e) {}
  }

  async function initCloudSession() {
    const sb = getSupabase();
    if (!sb) return load();
    try {
      const { data } = await sb.auth.getSession();
      if (data && data.session && data.session.user) {
        const user = data.session.user;
        const localP = load();
        const sameAccount = (!localP.isGuest && localP.uid === user.id);
        let p;
        if (!sameAccount) {
          clearLocalProgress();
          p = createFreshProfile({
            uid: user.id,
            email: user.email,
            isGuest: false,
            name: (user.user_metadata && user.user_metadata.username) || (user.email ? user.email.split('@')[0] : 'Игрок')
          });
        } else {
          p = localP;
          p.uid = user.id;
          p.email = user.email;
          p.isGuest = false;
        }

        const { data: prof } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
        if (prof) {
          p.name = prof.username || p.name;
          if (sameAccount) {
            p.level = Math.max(p.level || 1, prof.level || 1);
            p.xp = Math.max(p.xp || 0, prof.xp || 0);
            p.tokens = Math.max(p.tokens || 0, prof.tokens || 0);
            p.streak = Math.max(p.streak || 0, prof.streak || 0);
            if (prof.playtime && typeof prof.playtime === 'object') {
              p.playtime = p.playtime || {};
              for (const k in prof.playtime) p.playtime[k] = Math.max(p.playtime[k] || 0, prof.playtime[k] || 0);
            }
            if (prof.achievements && typeof prof.achievements === 'object') {
              p.achievements = Object.assign({}, prof.achievements, p.achievements || {});
            }
            if (prof.avatar && typeof prof.avatar === 'object' && Object.keys(prof.avatar).length > 0 && !p.avatar) {
              p.avatar = prof.avatar;
            }
          } else {
            // Новый вход в другой аккаунт — загружаем ТОЛЬКО его собственные данные из облака (с нуля, если новый)
            p.level = prof.level || 1;
            p.xp = prof.xp || 0;
            p.tokens = prof.tokens || 0;
            p.streak = prof.streak || 0;
            p.playtime = (prof.playtime && typeof prof.playtime === 'object') ? Object.assign({}, prof.playtime) : {};
            p.achievements = (prof.achievements && typeof prof.achievements === 'object') ? Object.assign({}, prof.achievements) : {};
            p.avatar = (prof.avatar && typeof prof.avatar === 'object' && Object.keys(prof.avatar).length > 0) ? prof.avatar : null;
            p.scores = {};
          }
        } else {
          p.name = (user.user_metadata && user.user_metadata.username) || (user.email ? user.email.split('@')[0] : p.name);
          save(p);
          await syncToCloud();
          startInviteListener();
          return p;
        }
        save(p);
        startInviteListener();
        return p;
      }
    } catch (e) {}
    return load();
  }

  async function register(email, password, username) {
    const cleanName = String(username || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (cleanName.length < 2) return { error: 'Никнейм должен быть не короче 2 символов.' };
    if (!cleanEmail.includes('@')) return { error: 'Введите корректный email.' };
    if (String(password || '').length < 6) return { error: 'Пароль должен быть не короче 6 символов.' };

    const sb = getSupabase();
    if (sb) {
      try {
        // Проверяем, не занят ли никнейм (без учёта регистра, включая кириллицу)
        const { data: existingProfs } = await sb.from('profiles').select('username').limit(500);
        if (Array.isArray(existingProfs)) {
          const lowerNew = cleanName.toLowerCase();
          const taken = existingProfs.some(u => String(u.username || '').trim().toLowerCase() === lowerNew);
          if (taken) {
            return { error: `Никнейм «${cleanName}» уже занят. Выберите другой.` };
          }
        }
        const { data, error } = await sb.auth.signUp({
          email: cleanEmail, password: password,
          options: { data: { username: cleanName } }
        });
        if (error) return { error: error.message };
        if (data.user) {
          clearLocalProgress();
          const p = createFreshProfile({
            uid: data.user.id,
            email: cleanEmail,
            name: cleanName,
            isGuest: false
          });
          save(p);
          await syncToCloud();
          startInviteListener();
        }
        return { ok: true, mode: 'cloud', needConfirm: !data.session };
      } catch (e) {
        return { error: 'Ошибка облачной регистрации: ' + e.message };
      }
    }

    let users = {};
    try { users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '{}'); } catch (e) {}
    if (users[cleanEmail]) return { error: 'Аккаунт с таким email уже существует.' };
    const uid = 'local_' + hashStr(cleanEmail + Date.now());
    users[cleanEmail] = { uid, email: cleanEmail, password: hashStr(password), name: cleanName };
    try { localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users)); } catch (e) {}
    const p = load();
    p.uid = uid; p.email = cleanEmail; p.name = cleanName; p.isGuest = false;
    save(p);
    return { ok: true, mode: 'local' };
  }

  async function login(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const sb = getSupabase();
    if (sb) {
      try {
        const { error } = await sb.auth.signInWithPassword({ email: cleanEmail, password: password });
        if (error) return { error: error.message };
        await initCloudSession();
        return { ok: true, mode: 'cloud' };
      } catch (e) { return { error: 'Ошибка входа: ' + e.message }; }
    }
    let users = {};
    try { users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '{}'); } catch (e) {}
    const u = users[cleanEmail];
    if (!u || u.password !== hashStr(password)) return { error: 'Неверный email или пароль.' };
    const p = load();
    p.uid = u.uid; p.email = u.email; p.name = u.name; p.isGuest = false;
    save(p);
    return { ok: true, mode: 'local' };
  }

  async function logout() {
    const sb = getSupabase();
    if (sb) { try { await sb.auth.signOut(); } catch (e) {} }
    clearLocalProgress();
    const p = createFreshProfile();
    save(p);
    return p;
  }

  function getRank(lvl) {
    let r = RANKS[0];
    for (const rk of RANKS) if (lvl >= rk.minLvl) r = rk;
    return r;
  }

  function addXP(amount, tokenBonus) {
    if (!amount && !tokenBonus) return;
    const p = load();
    p.xp += Math.max(0, Math.floor(amount || 0));
    p.tokens += Math.max(0, Math.floor(tokenBonus || 0));
    while (p.xp >= xpNeeded(p.level)) {
      p.xp -= xpNeeded(p.level);
      p.level++;
      p.tokens += 25;
    }
    save(p);
    syncToCloud();
    return p;
  }

  function spendTokens(amount) {
    const p = load();
    if (p.tokens < amount) return false;
    p.tokens -= amount;
    save(p);
    syncToCloud();
    return true;
  }

  function progressQuest(questId, delta) {
    const p = load();
    let updated = false;
    for (const q of p.quests) {
      if (q.id === questId && !q.claimed) {
        q.progress = Math.min(q.target, (q.progress || 0) + (delta || 1));
        updated = true;
      }
    }
    if (updated) save(p);
    return p;
  }

  function claimQuest(questId) {
    const p = load();
    const q = p.quests.find(x => x.id === questId);
    if (!q || q.claimed || q.progress < q.target) return null;
    q.claimed = true;
    save(p);
    return addXP(q.xp, q.tokens);
  }

  // Real-only Leaderboard (no fake bots)
  function recordScore(gameId, scoreVal) {
    const val = Math.floor(scoreVal || 0);
    if (val <= 0) return;
    const p = load();
    p.scores = p.scores || {};
    if (val > (p.scores[gameId] || 0)) {
      p.scores[gameId] = val;
      save(p);

      // Save to local multi-user scores table
      let all = {};
      try { all = JSON.parse(localStorage.getItem(LOCAL_SCORES_KEY) || '{}'); } catch (e) {}
      all[gameId] = all[gameId] || {};
      const key = p.uid || 'guest';
      if (!all[gameId][key] || val > all[gameId][key].score) {
        all[gameId][key] = { uid: key, name: p.name, score: val };
        try { localStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(all)); } catch (e) {}
      }

      const sb = getSupabase();
      if (sb && !p.isGuest && p.uid) {
        sb.from('leaderboard_scores').upsert({
          user_id: p.uid, username: p.name, game_id: gameId, score: val,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id,game_id' }).then(() => {}).catch(() => {});
      }
    }
  }


  function formatLeaderboardScore(gameId, score) {
    const n = Math.max(0, Math.floor(Number(score) || 0));
    const num = n.toLocaleString('ru-RU');
    switch (gameId) {
      case 'parkour100': return `${num} чекп.`;
      case 'basketball': return `${num} мячей`;
      case 'racing':     return `${num} гонок`;
      case 'cases':      return `$${num}`;
      case 'simulator':  return `$${num}`;
      case 'game4':      return `${num} ур.`;
      case 'match3':     return `${num} ур.`;
      case 'game1':      return `${num} ур.`;
      case 'game2':      return `${num} очков`;
      default:           return `${num} очков`;
    }
  }


  function resetLeaderboard(gameId) {
    const p = load();
    if (p.scores) {
      if (gameId) delete p.scores[gameId];
      else p.scores = {};
      save(p);
    }
    try {
      if (!gameId) {
        localStorage.removeItem(LOCAL_SCORES_KEY);
        localStorage.removeItem('portal_local_scores_v1');
      } else {
        const all = JSON.parse(localStorage.getItem(LOCAL_SCORES_KEY) || '{}');
        delete all[gameId];
        localStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(all));
      }
    } catch (e) {}
  }

  function getLeaderboard(gameId) {
    const p = load();
    let all = {};
    try { all = JSON.parse(localStorage.getItem(LOCAL_SCORES_KEY) || '{}'); } catch (e) {}
    const map = all[gameId] || {};
    const rows = Object.values(map).map(r => ({
      name: r.name,
      score: r.score,
      isMe: (p.uid || 'guest') === r.uid
    }));
    rows.sort((a, b) => b.score - a.score);
    return rows.slice(0, 10);
  }

  async function fetchLeaderboard(gameId) {
    const sb = getSupabase();
    if (sb) {
      try {
        const p = load();
        const { data } = await sb.from('leaderboard_scores')
          .select('user_id, username, score')
          .eq('game_id', gameId)
          .order('score', { ascending: false })
          .limit(10);
        if (data) {
          return data.map(r => ({ name: r.username, score: r.score, isMe: !p.isGuest && r.user_id === p.uid }));
        }
      } catch (e) {}
    }
    return getLeaderboard(gameId);
  }

  // Real-only Ratings (1-5 stars)
  function getLocalRatingsMap() {
    try { return JSON.parse(localStorage.getItem(LOCAL_RATINGS_KEY) || '{}'); } catch (e) { return {}; }
  }
  function getLocalRatingSummary(gameId) {
    const p = load();
    const uid = p.uid || 'guest';
    const all = getLocalRatingsMap();
    const gm = all[gameId] || {};
    const vals = Object.values(gm).map(Number).filter(v => v >= 1 && v <= 5);
    const avg = vals.length ? +(vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1) : 0;
    return { avg, count: vals.length, userRating: gm[uid] || 0 };
  }

  async function fetchRating(gameId) {
    const sb = getSupabase();
    if (sb) {
      try {
        const p = load();
        const { data } = await sb.from('game_ratings').select('user_id, rating').eq('game_id', gameId);
        if (data) {
          const count = data.length;
          const avg = count ? +(data.reduce((s, x) => s + x.rating, 0) / count).toFixed(1) : 0;
          const mine = (!p.isGuest && p.uid) ? data.find(x => x.user_id === p.uid) : null;
          return { avg, count, userRating: mine ? mine.rating : 0 };
        }
      } catch (e) {}
    }
    return getLocalRatingSummary(gameId);
  }

  async function submitRating(gameId, stars) {
    const val = Math.max(1, Math.min(5, Math.round(stars)));
    const p = load();
    const sb = getSupabase();
    if (sb) {
      if (p.isGuest || !p.uid) return { error: 'Войдите или зарегистрируйтесь, чтобы поставить оценку.' };
      try {
        const { error } = await sb.from('game_ratings').upsert({
          game_id: gameId, user_id: p.uid, rating: val, updated_at: new Date().toISOString()
        }, { onConflict: 'user_id,game_id' });
        if (error) return { error: error.message };
        return { ok: true, summary: await fetchRating(gameId) };
      } catch (e) { return { error: e.message }; }
    }
    const uid = p.uid || 'guest';
    const all = getLocalRatingsMap();
    all[gameId] = all[gameId] || {};
    all[gameId][uid] = val;
    try { localStorage.setItem(LOCAL_RATINGS_KEY, JSON.stringify(all)); } catch (e) {}
    return { ok: true, summary: getLocalRatingSummary(gameId) };
  }

  // Real Play Counter
  async function fetchPlays(gameId) {
    const sb = getSupabase();
    if (sb) {
      try {
        const { data } = await sb.from('game_stats').select('plays').eq('game_id', gameId).maybeSingle();
        if (data) return data.plays || 0;
      } catch (e) {}
    }
    try {
      const m = JSON.parse(localStorage.getItem(LOCAL_PLAYS_KEY) || '{}');
      return m[gameId] || 0;
    } catch (e) { return 0; }
  }

  async function incrementPlay(gameId) {
    try {
      const m = JSON.parse(localStorage.getItem(LOCAL_PLAYS_KEY) || '{}');
      m[gameId] = (m[gameId] || 0) + 1;
      localStorage.setItem(LOCAL_PLAYS_KEY, JSON.stringify(m));
    } catch (e) {}
    const sb = getSupabase();
    if (sb) {
      try {
        const cur = await fetchPlays(gameId);
        await sb.from('game_stats').upsert({ game_id: gameId, plays: cur + 1 });
      } catch (e) {}
    }
  }

  // Real-only Comments (NO fake defaults)
  async function fetchComments(gameId) {
    const sb = getSupabase();
    if (sb) {
      try {
        const { data } = await sb.from('game_comments')
          .select('id, author, content, likes, created_at')
          .eq('game_id', gameId)
          .order('created_at', { ascending: false })
          .limit(50);
        if (data) {
          return data.map(c => ({
            id: c.id, author: c.author, text: c.content,
            likes: c.likes || 0, time: new Date(c.created_at).toLocaleDateString('ru-RU')
          }));
        }
      } catch (e) {}
    }
    try {
      const raw = localStorage.getItem('portal_comments_' + gameId);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return [];
  }

  async function postComment(gameId, author, text, currentList) {
    const sb = getSupabase();
    const p = load();
    if (sb) {
      if (p.isGuest || !p.uid) return { error: 'Войдите или зарегистрируйтесь, чтобы оставить комментарий.' };
      try {
        const { error } = await sb.from('game_comments').insert({
          game_id: gameId, user_id: p.uid, author: p.name, content: text, likes: 0
        });
        if (error) return { error: error.message };
        return { ok: true, cloud: true };
      } catch (e) { return { error: e.message }; }
    }
    const finalAuthor = (!p.isGuest && p.name) ? p.name : author;
    const list = (currentList || []).slice();
    list.unshift({ author: finalAuthor, text, likes: 0, time: 'Только что' });
    try { localStorage.setItem('portal_comments_' + gameId, JSON.stringify(list)); } catch (e) {}
    return { ok: true, cloud: false, list };
  }

  async function likeComment(gameId, commentObj, idx, list) {
    const sb = getSupabase();
    if (sb && commentObj && commentObj.id) {
      try {
        await sb.from('game_comments').update({ likes: (commentObj.likes || 0) + 1 }).eq('id', commentObj.id);
        return true;
      } catch (e) {}
    }
    if (list && list[idx]) {
      list[idx].likes = (list[idx].likes || 0) + 1;
      try { localStorage.setItem('portal_comments_' + gameId, JSON.stringify(list)); } catch (e) {}
    }
    return true;
  }


  // ============================================================
  // СИСТЕМА ДОСТИЖЕНИЙ (160 шт.) И СЧЁТЧИК НАИГРАННОГО ВРЕМЕНИ
  // ============================================================
  const TIER_META = {
    bronze:   { label: 'Лёгкое',       color: '#cd7f32' },
    silver:   { label: 'Среднее',      color: '#cbd5e1' },
    gold:     { label: 'Сложное',      color: '#fbbf24' },
    platinum: { label: 'Ультра-сложное', color: '#38bdf8' }
  };

  const GAME_PALETTES = {
    basketball: { bg1: '#431407', bg2: '#1a0a05', acc: '#fb923c', hi: '#fed7aa' },
    racing:     { bg1: '#3b0712', bg2: '#0f0a17', acc: '#f43f5e', hi: '#fecdd3' },
    cases:      { bg1: '#2e2108', bg2: '#0f131c', acc: '#eab308', hi: '#fef08a' },
    simulator:  { bg1: '#0a2e1a', bg2: '#091410', acc: '#4ade80', hi: '#bbf7d0' },
    game4:      { bg1: '#3b0a0a', bg2: '#12080d', acc: '#ef4444', hi: '#fca5a5' },
    match3:     { bg1: '#3a2405', bg2: '#140f08', acc: '#f59e0b', hi: '#fde68a' },
    game1:      { bg1: '#172554', bg2: '#0b1024', acc: '#60a5fa', hi: '#bfdbfe' },
    game2:      { bg1: '#0f2f36', bg2: '#0a141c', acc: '#2dd4bf', hi: '#99f6e4' },
    parkour100: { bg1: '#0c2d48', bg2: '#081220', acc: '#38bdf8', hi: '#fde047' }
  };

  const TIER_FRAMES = {
    bronze:   { c1: '#e29d58', c2: '#8c4c19', glow: 'rgba(205,127,50,0.45)' },
    silver:   { c1: '#f1f5f9', c2: '#64748b', glow: 'rgba(203,213,225,0.45)' },
    gold:     { c1: '#fde047', c2: '#b45309', glow: 'rgba(251,191,36,0.55)' },
    platinum: { c1: '#7dd3fc', c2: '#0284c7', glow: 'rgba(56,189,248,0.65)' }
  };

  const _iconCache = {};

  function _glyphSVG(type, acc, hi) {
    switch (type) {
      case 'watch':
        return `<circle cx="32" cy="34" r="15" fill="#18181b" stroke="${acc}" stroke-width="2.6"/><rect x="28" y="13" width="8" height="5" rx="1.5" fill="${hi}"/><line x1="32" y1="34" x2="31" y2="23" stroke="${hi}" stroke-width="2.4" stroke-linecap="round"/><line x1="32" y1="34" x2="26" y2="26" stroke="#ef4444" stroke-width="2" stroke-linecap="round"/>`;
      case 'pulse':
        return `<circle cx="32" cy="32" r="17" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6 4"/><circle cx="32" cy="32" r="10" fill="none" stroke="${acc}" stroke-width="2.4"/><circle cx="32" cy="32" r="4" fill="${hi}"/>`;
      case 'note':
        return `<rect x="18" y="14" width="28" height="36" rx="3" fill="#1e293b" stroke="${acc}" stroke-width="2"/><line x1="24" y1="24" x2="40" y2="24" stroke="${hi}" stroke-width="2"/><line x1="24" y1="31" x2="40" y2="31" stroke="${hi}" stroke-width="1.8"/><line x1="24" y1="38" x2="34" y2="38" stroke="${acc}" stroke-width="1.8"/>`;
      case 'gear':
        return `<circle cx="32" cy="32" r="13" fill="none" stroke="${acc}" stroke-width="5" stroke-dasharray="6 4.2"/><circle cx="32" cy="32" r="6" fill="none" stroke="${hi}" stroke-width="2.2"/>`;
      case 'dawn':
        return `<path d="M12 42 H52" stroke="${hi}" stroke-width="2.4"/><path d="M20 42 A12 12 0 0 1 44 42" fill="${acc}"/><line x1="32" y1="16" x2="32" y2="24" stroke="${hi}" stroke-width="2.2" stroke-linecap="round"/><line x1="18" y1="24" x2="23" y2="29" stroke="${hi}" stroke-width="2.2" stroke-linecap="round"/><line x1="46" y1="24" x2="41" y2="29" stroke="${hi}" stroke-width="2.2" stroke-linecap="round"/>`;
      case 'court':
        return `<rect x="12" y="20" width="40" height="24" rx="2" fill="none" stroke="${hi}" stroke-width="2.2"/><line x1="32" y1="20" x2="32" y2="44" stroke="${acc}" stroke-width="2"/><circle cx="32" cy="32" r="5" fill="none" stroke="${acc}" stroke-width="2"/>`;
      case 'hoop':
        return `<rect x="16" y="13" width="32" height="20" rx="2" fill="rgba(255,255,255,0.12)" stroke="${hi}" stroke-width="2"/><rect x="25" y="21" width="14" height="9" fill="none" stroke="${acc}" stroke-width="1.8"/><ellipse cx="32" cy="33" rx="10" ry="3.2" fill="none" stroke="#f97316" stroke-width="2.6"/><path d="M23 34 L26 49 L38 49 L41 34 M27 35 L29 49 M37 35 L35 49 M24 41 L40 41" fill="none" stroke="#f8fafc" stroke-width="1.5"/>`;
      case 'ball':
        return `<circle cx="32" cy="32" r="16" fill="${acc}" stroke="#1c1917" stroke-width="2"/><path d="M16 32 H48 M32 16 V48 M21 20 C26 26,26 38,21 44 M43 20 C38 26,38 38,43 44" fill="none" stroke="#1c1917" stroke-width="2"/>`;
      case 'kiosk':
        return `<path d="M14 24 L18 16 H46 L50 24 Z" fill="${acc}" stroke="${hi}" stroke-width="1.6"/><rect x="16" y="24" width="32" height="24" fill="rgba(15,23,42,0.75)" stroke="${hi}" stroke-width="2"/><rect x="21" y="28" width="22" height="10" fill="${hi}" opacity="0.25"/><line x1="14" y1="39" x2="50" y2="39" stroke="${acc}" stroke-width="2.5"/>`;
      case 'hand':
        return `<path d="M22 34 V22 a2.5 2.5 0 0 1 5 0 V30 M27 30 V19 a2.5 2.5 0 0 1 5 0 V30 M32 30 V20 a2.5 2.5 0 0 1 5 0 V31 M37 31 V24 a2.5 2.5 0 0 1 5 0 V38 C42 45 37 49 31 49 C25 49 20 44 20 37 L18 31 a2.5 2.5 0 0 1 4 -2 Z" fill="${acc}" stroke="${hi}" stroke-width="1.8"/>`;
      case 'cannon':
        return `<path d="M16 34 L42 20 L48 29 L22 43 Z" fill="${hi}" stroke="#0f172a" stroke-width="2"/><circle cx="24" cy="42" r="7" fill="${acc}" stroke="#0f172a" stroke-width="2"/><circle cx="49" cy="21" r="4" fill="#fef08a"/>`;
      case 'ring':
        return `<ellipse cx="32" cy="30" rx="16" ry="7" fill="none" stroke="${acc}" stroke-width="3.5"/><path d="M17 31 L22 48 H42 L47 31 M25 36 L27 48 M39 36 L37 48" fill="none" stroke="${hi}" stroke-width="1.8"/>`;
      case 'car':
        return `<path d="M13 38 L16 28 L24 22 H40 L48 28 L51 38 Z" fill="${acc}" stroke="${hi}" stroke-width="1.8"/><path d="M22 28 L26 24 H38 L42 28 Z" fill="#0f172a"/><circle cx="21" cy="39" r="5" fill="#0f172a" stroke="${hi}" stroke-width="2"/><circle cx="43" cy="39" r="5" fill="#0f172a" stroke="${hi}" stroke-width="2"/>`;
      case 'road':
        return `<path d="M24 14 L12 50 H52 L40 14 Z" fill="#1e293b" stroke="${hi}" stroke-width="1.8"/><line x1="32" y1="18" x2="32" y2="25" stroke="${acc}" stroke-width="2.5"/><line x1="32" y1="30" x2="32" y2="38" stroke="${acc}" stroke-width="2.8"/><line x1="32" y1="43" x2="32" y2="49" stroke="${acc}" stroke-width="3"/>`;
      case 'overtake':
        return `<rect x="15" y="28" width="11" height="20" rx="3" fill="rgba(255,255,255,0.22)" stroke="${hi}" stroke-width="1.6"/><rect x="37" y="16" width="12" height="22" rx="3" fill="${acc}" stroke="${hi}" stroke-width="1.8"/><path d="M22 25 C24 18,30 18,34 22" fill="none" stroke="#fef08a" stroke-width="2.4" stroke-linecap="round"/>`;
      case 'wrench':
        return `<path d="M42 16 A9 9 0 0 0 30 27 L17 40 A3.5 3.5 0 0 0 22 45 L35 32 A9 9 0 0 0 46 20 L41 25 L37 21 Z" fill="${hi}" stroke="#0f172a" stroke-width="1.8"/>`;
      case 'rain':
        return `<path d="M18 30 A7 7 0 0 1 25 20 A9 9 0 0 1 42 22 A6 6 0 0 1 46 33 H20 Z" fill="${hi}" opacity="0.9"/><line x1="22" y1="38" x2="19" y2="46" stroke="${acc}" stroke-width="2.5" stroke-linecap="round"/><line x1="32" y1="38" x2="29" y2="47" stroke="${acc}" stroke-width="2.5" stroke-linecap="round"/><line x1="42" y1="38" x2="39" y2="46" stroke="${acc}" stroke-width="2.5" stroke-linecap="round"/>`;
      case 'speed':
        return `<path d="M14 42 A18 18 0 1 1 50 42" fill="none" stroke="${hi}" stroke-width="3.2" stroke-linecap="round"/><line x1="32" y1="38" x2="44" y2="25" stroke="${acc}" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="38" r="3.5" fill="${hi}"/>`;
      case 'nitro':
        return `<rect x="24" y="20" width="16" height="28" rx="6" fill="#0284c7" stroke="${hi}" stroke-width="2"/><rect x="28" y="14" width="8" height="6" fill="${hi}"/><path d="M33 26 L28 35 H33 L31 43 L38 33 H33 Z" fill="#fef08a"/>`;
      case 'flag':
        return `<line x1="19" y1="14" x2="19" y2="50" stroke="${hi}" stroke-width="2.8" stroke-linecap="round"/><path d="M21 16 H47 L42 25 L47 34 H21 Z" fill="${acc}" stroke="${hi}" stroke-width="1.8"/><rect x="25" y="20" width="6" height="5" fill="#0f172a"/><rect x="31" y="25" width="6" height="5" fill="#0f172a"/>`;
      case 'crate':
        return `<rect x="13" y="22" width="38" height="25" rx="3" fill="#1e293b" stroke="${acc}" stroke-width="2.4"/><line x1="13" y1="30" x2="51" y2="30" stroke="${acc}" stroke-width="2"/><rect x="27" y="26" width="10" height="9" rx="1.5" fill="${hi}"/>`;
      case 'rifle':
        return `<path d="M11 36 L22 32 H44 L53 34 V38 H42 L39 45 H34 L36 38 H22 L13 42 Z" fill="${acc}" stroke="${hi}" stroke-width="1.6"/><rect x="28" y="26" width="12" height="5" rx="1" fill="${hi}"/>`;
      case 'knife':
        return `<circle cx="20" cy="42" r="5" fill="none" stroke="${hi}" stroke-width="2.5"/><path d="M24 38 C32 30,42 20,51 16 C47 30,39 39,26 42 Z" fill="${acc}" stroke="${hi}" stroke-width="1.8"/>`;
      case 'stattrak':
        return `<rect x="13" y="22" width="38" height="20" rx="4" fill="#0f172a" stroke="${acc}" stroke-width="2.2"/><text x="32" y="36" text-anchor="middle" font-family="monospace" font-weight="900" font-size="13" fill="#fb923c">0074</text>`;
      case 'contract':
        return `<rect x="17" y="14" width="30" height="36" rx="3" fill="rgba(15,23,42,0.85)" stroke="${hi}" stroke-width="2"/><line x1="23" y1="23" x2="41" y2="23" stroke="${acc}" stroke-width="2"/><line x1="23" y1="30" x2="41" y2="30" stroke="${hi}" stroke-width="1.8"/><line x1="23" y1="37" x2="35" y2="37" stroke="${hi}" stroke-width="1.8"/>`;
      case 'vip':
        return `<polygon points="32,12 49,24 43,48 21,48 15,24" fill="${acc}" stroke="${hi}" stroke-width="2.2"/><text x="32" y="37" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="13" fill="#0f172a">VIP</text>`;
      case 'upgrade':
        return `<circle cx="32" cy="32" r="16" fill="none" stroke="${hi}" stroke-width="2.2" stroke-dasharray="60 35"/><path d="M32 21 L41 32 H35 V43 H29 V32 H23 Z" fill="${acc}"/>`;
      case 'dollar':
        return `<circle cx="32" cy="32" r="16" fill="rgba(255,255,255,0.08)" stroke="${acc}" stroke-width="2.4"/><text x="32" y="39" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="22" fill="${hi}">$</text>`;
      case 'pine':
        return `<polygon points="32,12 18,30 25,30 15,43 49,43 39,30 46,30" fill="${acc}" stroke="${hi}" stroke-width="1.6"/><rect x="29" y="43" width="6" height="8" fill="#78350f"/>`;
      case 'axe':
        return `<line x1="18" y1="48" x2="42" y2="18" stroke="#b45309" stroke-width="4.5" stroke-linecap="round"/><path d="M34 15 L48 20 C48 28,43 33,36 33 L32 24 Z" fill="${hi}" stroke="#0f172a" stroke-width="1.6"/>`;
      case 'saw':
        return `<rect x="14" y="25" width="18" height="15" rx="3" fill="${acc}" stroke="${hi}" stroke-width="1.8"/><path d="M32 28 H49 A4 4 0 0 1 49 36 H32 Z" fill="${hi}" stroke="#0f172a" stroke-width="1.6"/>`;
      case 'backpack':
        return `<rect x="19" y="20" width="26" height="28" rx="6" fill="${acc}" stroke="${hi}" stroke-width="2"/><path d="M25 20 V16 A7 7 0 0 1 39 16 V20" fill="none" stroke="${hi}" stroke-width="2.2"/><rect x="24" y="33" width="16" height="9" rx="2" fill="rgba(15,23,42,0.5)"/>`;
      case 'cabin':
        return `<polygon points="32,14 13,30 51,30" fill="${acc}" stroke="${hi}" stroke-width="1.8"/><rect x="18" y="30" width="28" height="18" fill="#78350f" stroke="${hi}" stroke-width="1.8"/><rect x="28" y="36" width="8" height="12" fill="#1c1917"/><rect x="21" y="34" width="5" height="5" fill="#fde047"/>`;
      case 'artifact':
        return `<polygon points="32,12 45,28 32,52 19,28" fill="${acc}" stroke="${hi}" stroke-width="2"/><polygon points="32,18 39,28 32,44 25,28" fill="${hi}" opacity="0.45"/>`;
      case 'sword':
        return `<path d="M46 14 L49 17 L27 39 L24 36 Z" fill="${hi}" stroke="#0f172a" stroke-width="1.4"/><line x1="20" y1="32" x2="32" y2="44" stroke="${acc}" stroke-width="3.5" stroke-linecap="round"/><line x1="16" y1="48" x2="25" y2="39" stroke="${acc}" stroke-width="4" stroke-linecap="round"/>`;
      case 'skull':
        return `<path d="M20 30 A12 12 0 1 1 44 30 C44 36 40 39 39 43 H25 C24 39 20 36 20 30 Z" fill="${hi}" stroke="#0f172a" stroke-width="1.8"/><circle cx="27" cy="30" r="3.2" fill="#0f172a"/><circle cx="37" cy="30" r="3.2" fill="#0f172a"/><path d="M28 43 V47 M32 43 V47 M36 43 V47" stroke="#0f172a" stroke-width="2"/>`;
      case 'boss':
        return `<path d="M16 24 L22 14 L27 22 L32 14 L37 22 L42 14 L48 24 V38 C48 45 41 50 32 50 C23 50 16 45 16 38 Z" fill="${acc}" stroke="${hi}" stroke-width="1.8"/><circle cx="26" cy="33" r="2.8" fill="#fef08a"/><circle cx="38" cy="33" r="2.8" fill="#fef08a"/>`;
      case 'hero':
        return `<circle cx="32" cy="23" r="8" fill="${hi}"/><path d="M17 48 C18 37 24 33 32 33 C40 33 46 37 47 48 Z" fill="${acc}" stroke="${hi}" stroke-width="1.8"/>`;
      case 'anvil':
        return `<path d="M14 26 H48 L44 34 H36 L39 45 H23 L26 34 H18 Z" fill="${hi}" stroke="#0f172a" stroke-width="1.8"/>`;
      case 'shield':
        return `<path d="M32 13 L47 19 V32 C47 42 40 48 32 51 C24 48 17 42 17 32 V19 Z" fill="${acc}" stroke="${hi}" stroke-width="2"/><path d="M32 18 V46" stroke="${hi}" stroke-width="2" opacity="0.5"/>`;
      case 'map':
        return `<path d="M14 20 L26 16 L38 20 L50 16 V44 L38 48 L26 44 L14 48 Z" fill="rgba(255,255,255,0.14)" stroke="${hi}" stroke-width="2"/><line x1="26" y1="16" x2="26" y2="44" stroke="${acc}" stroke-width="1.8"/><line x1="38" y1="20" x2="38" y2="48" stroke="${acc}" stroke-width="1.8"/>`;
      case 'coin':
        return `<circle cx="32" cy="32" r="16" fill="${acc}" stroke="${hi}" stroke-width="2.4"/><circle cx="32" cy="32" r="11" fill="none" stroke="#78350f" stroke-width="1.6"/><text x="32" y="37" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="14" fill="#451a03">★</text>`;
      case 'click':
        return `<polygon points="22,15 44,33 34,35 39,47 33,49 28,37 22,43" fill="${hi}" stroke="#0f172a" stroke-width="2"/>`;
      case 'skin':
        return `<circle cx="27" cy="34" r="11" fill="${acc}" stroke="${hi}" stroke-width="2"/><circle cx="38" cy="27" r="9" fill="#38bdf8" stroke="${hi}" stroke-width="2" opacity="0.9"/>`;
      case 'prestige':
        return `<polygon points="32,12 37,25 51,25 40,34 44,48 32,39 20,48 24,34 13,25 27,25" fill="${acc}" stroke="${hi}" stroke-width="1.8"/><circle cx="32" cy="31" r="4" fill="#fff"/>`;
      case 'cards':
        return `<rect x="16" y="19" width="20" height="28" rx="3" transform="rotate(-12 26 33)" fill="#1e3a8a" stroke="${hi}" stroke-width="1.8"/><rect x="28" y="17" width="20" height="28" rx="3" transform="rotate(10 38 31)" fill="${acc}" stroke="${hi}" stroke-width="1.8"/>`;
      case 'brain':
        return `<path d="M24 44 C17 44 14 38 16 32 C14 25 19 18 26 19 C28 15 36 15 38 19 C45 18 50 25 48 32 C50 38 47 44 40 44 Z" fill="${acc}" stroke="${hi}" stroke-width="2"/><line x1="32" y1="18" x2="32" y2="44" stroke="${hi}" stroke-width="1.8"/>`;
      case 'grid':
        return `<rect x="16" y="16" width="13" height="13" rx="2" fill="${hi}"/><rect x="34" y="16" width="13" height="13" rx="2" fill="${acc}"/><rect x="16" y="34" width="13" height="13" rx="2" fill="${acc}"/><rect x="34" y="34" width="13" height="13" rx="2" fill="none" stroke="${hi}" stroke-width="2" stroke-dasharray="3 2"/>`;
      case 'tile':
        return `<rect x="17" y="17" width="30" height="30" rx="5" fill="${acc}" stroke="${hi}" stroke-width="2.2"/><text x="32" y="38" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="18" fill="#0f172a">15</text>`;
      case 'clock':
        return `<circle cx="32" cy="32" r="16" fill="rgba(15,23,42,0.7)" stroke="${hi}" stroke-width="2.4"/><line x1="32" y1="32" x2="32" y2="21" stroke="${acc}" stroke-width="2.8" stroke-linecap="round"/><line x1="32" y1="32" x2="41" y2="35" stroke="${hi}" stroke-width="2.4" stroke-linecap="round"/>`;
      case 'bolt':
        return `<polygon points="35,12 18,34 30,34 27,52 46,28 34,28" fill="${acc}" stroke="${hi}" stroke-width="1.8"/>`;
      case 'flame':
        return `<path d="M32 13 C41 23 46 31 44 40 C42 47 37 50 32 50 C25 50 19 45 20 37 C21 31 24 27 26 24 C26 28 28 29 29 29 C28 23 30 17 32 13 Z" fill="${acc}" stroke="${hi}" stroke-width="1.8"/><path d="M32 30 C36 35 37 42 32 46 C27 42 28 35 32 30 Z" fill="#fef08a"/>`;
      case 'gem':
        return `<polygon points="22,17 42,17 50,28 32,49 14,28" fill="${acc}" stroke="${hi}" stroke-width="2"/><polyline points="14,28 50,28" stroke="${hi}" stroke-width="1.5"/><polyline points="22,17 26,28 32,49 38,28 42,17" fill="none" stroke="${hi}" stroke-width="1.4"/>`;
      case 'medal':
        return `<path d="M22 13 L29 28 H35 L42 13 Z" fill="${hi}" opacity="0.8"/><circle cx="32" cy="37" r="12" fill="${acc}" stroke="${hi}" stroke-width="2.2"/><polygon points="32,30 34,35 39,35 35,38 36,43 32,40 28,43 29,38 25,35 30,35" fill="#0f172a"/>`;
      case 'trophy':
        return `<path d="M21 16 H43 V27 C43 34 38 38 32 38 C26 38 21 34 21 27 Z" fill="${acc}" stroke="${hi}" stroke-width="2"/><path d="M21 20 H15 C15 27 18 30 22 30 M43 20 H49 C49 27 46 30 42 30" fill="none" stroke="${hi}" stroke-width="2"/><rect x="29" y="38" width="6" height="7" fill="${hi}"/><rect x="22" y="45" width="20" height="4" rx="1.5" fill="${acc}"/>`;
      case 'crown':
        return `<path d="M14 42 L17 22 L26 30 L32 17 L38 30 L47 22 L50 42 Z" fill="${acc}" stroke="${hi}" stroke-width="2"/><rect x="14" y="42" width="36" height="5" rx="1.5" fill="${hi}"/>`;
      default:
        return `<polygon points="32,14 37,26 50,26 40,34 44,47 32,39 20,47 24,34 14,26 27,26" fill="${acc}" stroke="${hi}" stroke-width="1.8"/>`;
    }
  }

  function getAchievementIconUrl(ach) {
    if (!ach) return '';
    if (_iconCache[ach.id]) return _iconCache[ach.id];
    const pal = GAME_PALETTES[ach.game] || GAME_PALETTES.basketball;
    const tf = TIER_FRAMES[ach.tier] || TIER_FRAMES.bronze;
    const glyph = _glyphSVG(ach.icon || 'star', pal.acc, pal.hi);
    const badgeHtml = ach.badge
      ? `<rect x="33" y="46" width="27" height="14" rx="3" fill="#0b0e14" stroke="${tf.c1}" stroke-width="1.4"/><text x="46.5" y="56.5" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="900" font-size="9.5" fill="${tf.c1}">${String(ach.badge).replace(/&/g,'&amp;').replace(/</g,'&lt;')}</text>`
      : '';

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
      <defs>
        <radialGradient id="bg" cx="35%" cy="28%" r="75%">
          <stop offset="0%" stop-color="${pal.bg1}"/>
          <stop offset="100%" stop-color="${pal.bg2}"/>
        </radialGradient>
        <linearGradient id="fr" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${tf.c1}"/>
          <stop offset="100%" stop-color="${tf.c2}"/>
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="8" fill="url(#bg)" stroke="url(#fr)" stroke-width="3.2"/>
      <path d="M6 6 H58 L6 38 Z" fill="rgba(255,255,255,0.06)"/>
      ${glyph}
      ${badgeHtml}
    </svg>`;

    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    _iconCache[ach.id] = url;
    return url;
  }

  function playAchChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const now = ctx.currentTime;
      [[587.33, 0, 0.14], [880, 0.11, 0.28]].forEach(([freq, delay, dur]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + delay);
        gain.gain.setValueAtTime(0.001, now + delay);
        gain.gain.linearRampToValueAtTime(0.09, now + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now + delay); osc.stop(now + delay + dur + 0.02);
      });
      setTimeout(() => { try { ctx.close(); } catch(e) {} }, 600);
    } catch (e) {}
  }

  let _toastQueue = [];
  let _toastBusy = false;

  function showAchievementToast(ach) {
    if (!ach || typeof document === 'undefined' || !document.body) return;
    _toastQueue.push(ach);
    if (!_toastBusy) _pumpToast();
  }

  function _pumpToast() {
    if (!_toastQueue.length) { _toastBusy = false; return; }
    _toastBusy = true;
    const ach = _toastQueue.shift();
    const tm = TIER_META[ach.tier] || TIER_META.bronze;
    const tf = TIER_FRAMES[ach.tier] || TIER_FRAMES.bronze;
    const iconUrl = getAchievementIconUrl(ach);

    playAchChime();

    let wrap = document.getElementById('portalAchToastWrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'portalAchToastWrap';
      wrap.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:99999;pointer-events:none;font-family:"Segoe UI",system-ui,sans-serif;display:flex;flex-direction:column;align-items:flex-end;gap:10px;max-width:calc(100vw - 32px);';
      document.body.appendChild(wrap);
    }

    const card = document.createElement('div');
    card.style.cssText = `display:flex;align-items:center;gap:14px;min-width:300px;max-width:420px;background:rgba(13,17,26,0.97);color:#f1f5f9;border:1px solid #2b3548;border-left:4px solid ${tm.color};border-radius:11px;padding:11px 16px 11px 12px;box-shadow:0 18px 48px rgba(0,0,0,0.82),0 0 22px ${tf.glow};transform:translateX(125%);opacity:0;transition:transform 0.36s cubic-bezier(0.2,0.9,0.2,1),opacity 0.34s;`;
    card.innerHTML = `
      <img src="${iconUrl}" alt="${ach.title}" style="width:56px;height:56px;border-radius:8px;flex-shrink:0;display:block;box-shadow:0 4px 14px rgba(0,0,0,0.6);">
      <div style="min-width:0;text-align:left;">
        <div style="font-size:10px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;color:${tm.color};margin-bottom:2px;">Достижение получено · ${tm.label}</div>
        <div style="font-size:15px;font-weight:800;color:#fff;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${ach.title}</div>
        <div style="font-size:11.5px;color:#94a3b8;">Награда: <b style="color:#fbbf24;">+${ach.xp} XP</b> · <b style="color:#4ade80;">+${ach.tokens} жетонов</b></div>
      </div>
    `;
    wrap.appendChild(card);
    requestAnimationFrame(() => {
      card.style.transform = 'translateX(0)';
      card.style.opacity = '1';
    });
    setTimeout(() => {
      card.style.transform = 'translateX(125%)';
      card.style.opacity = '0';
      setTimeout(() => { card.remove(); _pumpToast(); }, 360);
    }, 3900);
  }

  function unlockAchievement(achId) {
    if (!achId) return false;
    const p = load();
    p.achievements = p.achievements || {};
    if (p.achievements[achId]) return false;
    const list = window.ACHIEVEMENTS_DATA || [];
    const ach = list.find(x => x.id === achId);
    p.achievements[achId] = todayStr();
    save(p);
    if (ach) {
      addXP(ach.xp || 25, ach.tokens || 5);
      showAchievementToast(ach);
    } else {
      syncToCloud();
    }
    return true;
  }

  function getUnlockedAchievements() {
    const p = load();
    return p.achievements || {};
  }

  function getPlaytime(gameId) {
    const p = load();
    return (p.playtime && p.playtime[gameId]) || 0;
  }

  function getTotalPlaytime() {
    const p = load();
    const pt = p.playtime || {};
    let sum = 0;
    for (const k in pt) sum += (pt[k] || 0);
    return sum;
  }

  function formatPlaytime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    if (s < 60) return s + ' сек';
    const mins = Math.floor(s / 60);
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    if (hrs > 0) return hrs + ' ч ' + remM + ' мин';
    return mins + ' мин';
  }

  let _ptTimer = null;
  function startPlaytimeTracker(gameId) {
    if (!gameId || _ptTimer) return;
    let buf = 0;
    function flush() {
      if (buf <= 0) return;
      const p = load();
      p.playtime = p.playtime || {};
      p.playtime[gameId] = (p.playtime[gameId] || 0) + buf;
      buf = 0;
      save(p);
      // Автоматические достижения по времени
      const total = p.playtime[gameId];
      if (gameId === 'basketball') {
        if (total >= 300) unlockAchievement('bask_05');
        if (total >= 1800) unlockAchievement('bask_14');
        if (total >= 3600) unlockAchievement('bask_18');
      } else if (gameId === 'racing') {
        if (total >= 1800) unlockAchievement('race_15');
      } else if (gameId === 'simulator') {
        if (total >= 1800) unlockAchievement('sim_15');
      } else if (gameId === 'game4') {
        if (total >= 1800) unlockAchievement('g4_15');
      } else if (gameId === 'game1') {
        if (total >= 300) unlockAchievement('g1_04');
        if (total >= 600) unlockAchievement('g1_09');
        if (total >= 1800) unlockAchievement('g1_14');
        if (total >= 3600) unlockAchievement('g1_18');
      } else if (gameId === 'game2') {
        if (total >= 300) unlockAchievement('g2_05');
        if (total >= 600) unlockAchievement('g2_10');
        if (total >= 1800) unlockAchievement('g2_14');
        if (total >= 3600) unlockAchievement('g2_18');
      }
    }
    _ptTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        buf++;
        if (buf >= 15) flush();
      }
    }, 1000);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
  }






  function saveAvatar(avatarCfg) {
    const p = load();
    p.avatar = avatarCfg;
    save(p);
    syncToCloud();
    return p;
  }


  const SITE_SETTINGS_KEY = 'portal_site_settings_v1';
  const DEFAULT_SETTINGS = {
    theme: 'amber',      // 'amber' | 'cyber' | 'neon' | 'emerald' | 'crimson'
    accentColor: '',     // optional custom hex e.g. '#f59e0b'
    compact: false,
    sound: true
  };

  function getSiteSettings() {
    let cur = Object.assign({}, DEFAULT_SETTINGS);
    try {
      const raw = localStorage.getItem(SITE_SETTINGS_KEY);
      if (raw) Object.assign(cur, JSON.parse(raw));
    } catch (e) {}
    return cur;
  }

  function applySiteSettings(custom) {
    const s = Object.assign({}, getSiteSettings(), custom || {});
    if (typeof document !== 'undefined' && document.body) {
      document.body.setAttribute('data-theme', s.theme || 'amber');
      if (s.accentColor && /^#[0-9a-fA-F]{6}$/.test(s.accentColor)) {
        document.body.style.setProperty('--accent', s.accentColor);
        document.body.style.setProperty('--accent-hover', s.accentColor);
      } else {
        document.body.style.removeProperty('--accent');
        document.body.style.removeProperty('--accent-hover');
      }
      document.body.classList.toggle('compact-ui', !!s.compact);
    }
    return s;
  }

  function saveSiteSettings(patch) {
    const next = Object.assign({}, getSiteSettings(), patch || {});
    try { localStorage.setItem(SITE_SETTINGS_KEY, JSON.stringify(next)); } catch (e) {}
    return applySiteSettings(next);
  }

  if (typeof document !== 'undefined') {
    if (document.body) applySiteSettings();
    else document.addEventListener('DOMContentLoaded', () => applySiteSettings(), { once: true });
  }


  // === СИСТЕМА ДРУЗЕЙ ===
  async function findPlayersByNickname(nickname) {
    const res = await searchPlayersDetailed(nickname);
    return res.users || [];
  }

  async function searchPlayersDetailed(nickname) {
    const sb = getSupabase();
    if (!sb) return { users: [], error: 'Supabase не подключён (проверьте supabase-config.js).' };
    const q = String(nickname || '').trim().toLowerCase();
    try {
      // 1. Загружаем профили и фильтруем в JS, чтобы кириллица (Кис / кис) всегда искалась без учёта регистра
      const { data, error } = await sb
        .from('profiles')
        .select('id, username, level')
        .order('level', { ascending: false })
        .limit(200);
      if (error) {
        return { users: [], error: 'Ошибка Supabase: ' + error.message };
      }
      const all = Array.isArray(data) ? data : [];
      if (!q) return { users: all.slice(0, 20), error: null, total: all.length };
      const matched = all.filter(u => String(u.username || '').toLowerCase().includes(q));
      return { users: matched.slice(0, 20), error: null, total: all.length };
    } catch (e) {
      return { users: [], error: 'Ошибка сети: ' + (e && e.message ? e.message : String(e)) };
    }
  }

  async function sendFriendRequest(targetId, targetName) {
    const sb = getSupabase();
    const p = load();
    if (!sb) return { ok: false, msg: 'Облако Supabase не подключено.' };
    if (p.isGuest || !p.uid) return { ok: false, msg: 'Войдите в аккаунт, чтобы добавлять друзей.' };
    if (p.uid === targetId) return { ok: false, msg: 'Нельзя добавить самого себя.' };
    try {
      // Надёжная проверка в обе стороны без сложных вложенных or(and(...))
      const { data: mine } = await sb
        .from('friendships')
        .select('id, requester_id, addressee_id, status')
        .or(`requester_id.eq.${p.uid},addressee_id.eq.${p.uid}`);
      const existing = (mine || []).find(r =>
        (r.requester_id === p.uid && r.addressee_id === targetId) ||
        (r.requester_id === targetId && r.addressee_id === p.uid)
      );
      if (existing) {
        if (existing.status === 'accepted') return { ok: false, msg: 'Этот игрок уже у вас в друзьях.' };
        if (existing.requester_id === targetId) return { ok: false, msg: 'Этот игрок уже отправил вам заявку — примите её ниже.' };
        return { ok: false, msg: 'Вы уже отправили заявку этому игроку.' };
      }
      const { error } = await sb.from('friendships').insert({
        requester_id: p.uid,
        requester_name: p.name || 'Игрок',
        addressee_id: targetId,
        addressee_name: targetName || 'Игрок',
        status: 'pending'
      });
      if (error) {
        if (String(error.message || '').toLowerCase().includes('duplicate')) {
          return { ok: false, msg: 'Заявка этому игроку уже отправлена.' };
        }
        return { ok: false, msg: 'Ошибка отправки: ' + error.message };
      }
      return { ok: true, msg: 'Заявка отправлена!' };
    } catch (e) { return { ok: false, msg: e.message }; }
  }

  async function getFriendsData() {
    const sb = getSupabase();
    const p = load();
    if (!sb || p.isGuest || !p.uid) return { friends: [], incoming: [], outgoing: [] };
    try {
      const { data, error } = await sb
        .from('friendships')
        .select('*')
        .or(`requester_id.eq.${p.uid},addressee_id.eq.${p.uid}`)
        .order('created_at', { ascending: false });
      if (error || !data) return { friends: [], incoming: [], outgoing: [] };
      const friends = data.filter(r => r.status === 'accepted').map(r => ({
        friendshipId: r.id,
        id: r.requester_id === p.uid ? r.addressee_id : r.requester_id,
        name: r.requester_id === p.uid ? r.addressee_name : r.requester_name
      }));
      const incoming = data.filter(r => r.status === 'pending' && r.addressee_id === p.uid).map(r => ({
        friendshipId: r.id,
        id: r.requester_id,
        name: r.requester_name
      }));
      const outgoing = data.filter(r => r.status === 'pending' && r.requester_id === p.uid).map(r => ({
        friendshipId: r.id,
        id: r.addressee_id,
        name: r.addressee_name
      }));
      return { friends, incoming, outgoing };
    } catch (e) { return { friends: [], incoming: [], outgoing: [] }; }
  }

  async function respondFriendRequest(friendshipId, accept) {
    const sb = getSupabase();
    if (!sb) return false;
    try {
      if (accept) {
        const { error } = await sb.from('friendships').update({ status: 'accepted' }).eq('id', friendshipId);
        return !error;
      } else {
        const { error } = await sb.from('friendships').delete().eq('id', friendshipId);
        return !error;
      }
    } catch (e) { return false; }
  }

  window.PortalFriends = {
    findByNickname: findPlayersByNickname,
    searchDetailed: searchPlayersDetailed,
    sendRequest: sendFriendRequest,
    getAll: getFriendsData,
    respond: respondFriendRequest
  };


  // === ПРИГЛАШЕНИЯ В ИГРУ (REALTIME TOAST СПРАВА СНИЗУ) ===
  let inviteChannel = null;
  let inviteUid = null;

  function ensureInviteStyles() {
    if (document.getElementById('ahInviteToastStyles')) return;
    const st = document.createElement('style');
    st.id = 'ahInviteToastStyles';
    st.textContent = `
      #ahInviteStack {
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 999999;
        display: flex;
        flex-direction: column;
        gap: 10px;
        max-width: 330px;
        width: calc(100vw - 32px);
        pointer-events: none;
        font-family: system-ui, -apple-system, sans-serif;
      }
      .ah-inv-toast {
        pointer-events: auto;
        background: rgba(15, 21, 34, 0.96);
        border: 1.5px solid rgba(245, 158, 11, 0.7);
        border-radius: 14px;
        padding: 14px 15px;
        color: #f8fafc;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
        backdrop-filter: blur(10px);
        animation: ahInvSlideIn 0.25s ease-out;
      }
      @keyframes ahInvSlideIn {
        from { opacity: 0; transform: translateY(18px) scale(0.96); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .ah-inv-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
      }
      .ah-inv-badge {
        font-size: 11px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #fbbf24;
      }
      .ah-inv-text {
        font-size: 13.5px;
        line-height: 1.4;
        margin-bottom: 12px;
        color: #e2e8f0;
      }
      .ah-inv-acts {
        display: flex;
        gap: 8px;
      }
      .ah-inv-btn {
        flex: 1;
        padding: 9px 12px;
        border-radius: 9px;
        border: none;
        font-weight: 800;
        font-size: 13px;
        cursor: pointer;
      }
      .ah-inv-btn.play {
        background: #22c55e;
        color: #052e16;
      }
      .ah-inv-btn.play:hover { background: #4ade80; }
      .ah-inv-btn.decline {
        background: rgba(239, 68, 68, 0.16);
        color: #fca5a5;
        border: 1px solid rgba(239, 68, 68, 0.35);
      }
      .ah-inv-btn.decline:hover { background: rgba(239, 68, 68, 0.28); }
    `;
    document.head.appendChild(st);
  }

  function showInviteToast(inv) {
    ensureInviteStyles();
    let stack = document.getElementById('ahInviteStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'ahInviteStack';
      document.body.appendChild(stack);
    }
    const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const card = document.createElement('div');
    card.className = 'ah-inv-toast';

    // Resolve correct relative URL depending on whether we're on root or inside /games/.../
    const inGamesDir = location.pathname.toLowerCase().includes('/games/');
    const prefix = inGamesDir ? '../../' : '';
    const targetHref = `${prefix}${inv.gameUrl}?room=${encodeURIComponent(inv.roomCode)}`;

    card.innerHTML = `
      <div class="ah-inv-top">
        <span class="ah-inv-badge">🎮 Приглашение в игру</span>
        <span style="font-size:11px;color:#94a3b8;">Комната #${esc(inv.roomCode)}</span>
      </div>
      <div class="ah-inv-text">
        <b>${esc(inv.fromName)}</b> приглашает сыграть в <b>«${esc(inv.gameTitle)}»</b>
      </div>
      <div class="ah-inv-acts">
        <button type="button" class="ah-inv-btn play">▶ Играть</button>
        <button type="button" class="ah-inv-btn decline">Отказаться</button>
      </div>
    `;

    const removeCard = () => {
      if (card.parentNode) card.parentNode.removeChild(card);
    };

    card.querySelector('.ah-inv-btn.play').onclick = () => {
      removeCard();
      location.href = targetHref;
    };
    card.querySelector('.ah-inv-btn.decline').onclick = () => {
      removeCard();
    };

    stack.appendChild(card);
    setTimeout(removeCard, 45000);
  }

  function startInviteListener() {
    const sb = getSupabase();
    const p = load();
    if (!sb || p.isGuest || !p.uid) return;
    if (inviteChannel && inviteUid === p.uid) return;
    if (inviteChannel) {
      try { inviteChannel.unsubscribe(); } catch (e) {}
      inviteChannel = null;
    }
    inviteUid = p.uid;
    inviteChannel = sb.channel(`ah-invites-${p.uid}`, {
      config: { broadcast: { self: false } }
    });
    inviteChannel.on('broadcast', { event: 'game_invite' }, ({ payload }) => {
      if (!payload || payload.targetId !== p.uid) return;
      showInviteToast(payload);
    });
    inviteChannel.subscribe();
  }

  async function sendGameInvite(targetId, targetName, gameId, gameTitle, gameUrl, roomCode) {
    const sb = getSupabase();
    const p = load();
    if (!sb || p.isGuest || !p.uid) return { ok: false, msg: 'Войдите в аккаунт.' };
    return new Promise((resolve) => {
      const ch = sb.channel(`ah-invites-${targetId}`, {
        config: { broadcast: { self: false } }
      });
      let done = false;
      const finish = (ok, msg) => {
        if (done) return;
        done = true;
        setTimeout(() => { try { ch.unsubscribe(); } catch (e) {} }, 1200);
        resolve({ ok, msg });
      };
      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          try {
            await ch.send({
              type: 'broadcast',
              event: 'game_invite',
              payload: {
                targetId,
                fromId: p.uid,
                fromName: p.name || 'Друг',
                gameId,
                gameTitle,
                gameUrl,
                roomCode
              }
            });
            finish(true, `Приглашение отправлено игроку ${targetName}!`);
          } catch (e) {
            finish(false, 'Не удалось отправить приглашение.');
          }
        }
      });
      setTimeout(() => finish(true, `Комната #${roomCode} создана!`), 2000);
    });
  }

  if (typeof document !== 'undefined') {
    const _bootInv = () => { try { startInviteListener(); } catch (e) {} };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _bootInv, { once: true });
    else _bootInv();
  }

  window.PortalCore = {
    getSiteSettings,
    saveSiteSettings,
    applySiteSettings,
    saveAvatar,
    unlockAchievement, getUnlockedAchievements, getAchievementIconUrl, showAchievementToast, getPlaytime, getTotalPlaytime, formatPlaytime, startPlaytimeTracker, TIER_META,
    load, save, getRank, xpNeeded, addXP, spendTokens,
    progressQuest, claimQuest, recordScore, getLeaderboard,
    formatLeaderboardScore, fetchLeaderboard,
    fetchRating, getLocalRatingSummary, submitRating,
    fetchPlays, incrementPlay,
    fetchComments, postComment, likeComment,
    initCloudSession, register, login, logout, isCloudConfigured, todayStr,
    sendGameInvite, startInviteListener
  };
})();
