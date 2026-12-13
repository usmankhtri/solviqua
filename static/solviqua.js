/**
 * Solviqua — Apple Human Interface Interactive Runtime (`static/solviqua.js`)
 * Covers: Instant non-blocking preloader, unified Menu/Settings popover,
 * Dual-theme + 5-language RTL/LTR, lazy `/api/search-index.json` ⌘K Spotlight Palette,
 * Gliding Segmented Controller, Solviqua Assist drawer, Recent & Pinned Quick Access,
 * PWA install prompt, Glass Toasts, and Zero-Tracking Cookie Pill.
 */
(function () {
  'use strict';

  const I18N = {
    en: {
      dir: 'ltr',
      nav_categories: 'Categories',
      nav_docs: 'Docs',
      nav_search: 'Search 600 tools…',
      nav_assist: 'Assist',
      nav_menu: 'Menu',
      hero_title: 'Every tool. One calm workspace.',
      hero_sub: '600 local-first utilities across 30 disciplines — instant previews, zero tracking, effortless handoff.',
    },
    ar: {
      dir: 'rtl',
      nav_categories: 'الفئات',
      nav_docs: 'الدليل',
      nav_search: 'ابحث في 600 أداة…',
      nav_assist: 'مساعد',
      nav_menu: 'القائمة',
      hero_title: 'كل أداة. في مساحة عمل هادئة.',
      hero_sub: '600 أداة محلية عبر 30 مجالاً — معاينة فورية، بلا تتبع، وانتقال سلس بين الأدوات.',
    },
    ur: {
      dir: 'rtl',
      nav_categories: 'اقسام',
      nav_docs: 'رہنمائی',
      nav_search: '600 ٹولز تلاش کریں…',
      nav_assist: 'اسسٹ',
      nav_menu: 'مینو',
      hero_title: 'ہر ٹول۔ ایک پُرسکون ورک اسپیس۔',
      hero_sub: '30 شعبوں میں 600 مقامی ٹولز — فوری پیش نظارہ، صفر ٹریکنگ، اور آسان ہینڈ آف۔',
    },
    es: {
      dir: 'ltr',
      nav_categories: 'Categorías',
      nav_docs: 'Guía',
      nav_search: 'Buscar 600 herramientas…',
      nav_assist: 'Asistente',
      nav_menu: 'Menú',
      hero_title: 'Cada herramienta. Un espacio sereno.',
      hero_sub: '600 utilidades locales en 30 disciplinas — vista previa instantánea y cero rastreo.',
    },
    fr: {
      dir: 'ltr',
      nav_categories: 'Catégories',
      nav_docs: 'Guide',
      nav_search: 'Chercher 600 outils…',
      nav_assist: 'Assistant',
      nav_menu: 'Menu',
      hero_title: 'Chaque outil. Un espace apaisé.',
      hero_sub: '600 utilitaires locaux sur 30 disciplines — aperçu instantané et zéro suivi.',
    },
  };

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[m]));
  }

  /* 1. Accessible Focus Trap + Escape Restoration */
  const SolviquaFocusTrap = (function () {
    let activeTrap = null;
    const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

    function onKeyDown(e) {
      if (!activeTrap) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        const closeFn = activeTrap.onClose;
        deactivate();
        if (typeof closeFn === 'function') closeFn();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = Array.from(activeTrap.container.querySelectorAll(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    function activate(container, trigger, onClose) {
      deactivate();
      activeTrap = {
        container,
        trigger: trigger || document.activeElement,
        onClose,
      };
      document.addEventListener('keydown', onKeyDown);
      const first = container.querySelector('input,button,a[href],[tabindex]:not([tabindex="-1"])');
      if (first) setTimeout(() => first.focus(), 10);
    }

    function deactivate() {
      if (!activeTrap) return;
      const trap = activeTrap;
      activeTrap = null;
      document.removeEventListener('keydown', onKeyDown);
      if (trap.trigger && typeof trap.trigger.focus === 'function') {
        try { trap.trigger.focus(); } catch (_e) {}
      }
    }

    return { activate, deactivate };
  })();

  /* 2. Minimal Glass Toast Stack */
  const SolviquaToast = (function () {
    function show(title, detail) {
      const stack = document.getElementById('sq-toast-stack');
      if (!stack) return;
      const el = document.createElement('div');
      el.className = 'sq-toast';
      el.innerHTML = `<div class="text-xs font-semibold text-[#0B1326] dark:text-white">${esc(title)}</div>${
        detail ? `<div class="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">${esc(detail)}</div>` : ''
      }`;
      stack.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(6px)';
        el.style.transition = 'opacity 200ms ease, transform 200ms ease';
        setTimeout(() => el.remove(), 220);
      }, 2800);
    }
    return { show };
  })();

  /* 3. Local Store (Pinned & Recent Tools — Zero Tracking) */
  const SolviquaStore = (function () {
    const PIN_KEY = 'solviqua_pinned_tools';
    const REC_KEY = 'solviqua_recent_tools';

    function read(key) {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(parsed) ? parsed : [];
      } catch (_e) {
        return [];
      }
    }
    function write(key, list) {
      try { localStorage.setItem(key, JSON.stringify(list)); } catch (_e) {}
    }

    function getPinned() { return read(PIN_KEY); }
    function getRecent() { return read(REC_KEY); }
    function isPinned(id) { return getPinned().some((item) => item.id === id); }

    function togglePin(tool) {
      if (!tool || !tool.id) return false;
      const list = getPinned();
      const exists = list.some((i) => i.id === tool.id);
      const next = exists
        ? list.filter((i) => i.id !== tool.id)
        : [{ id: tool.id, name: tool.name, short_pitch: tool.short_pitch || '' }, ...list].slice(0, 12);
      write(PIN_KEY, next);
      SolviquaToast.show(exists ? 'Removed from pinned' : 'Pinned for quick access', tool.name);
      return !exists;
    }

    function recordRecent(tool) {
      if (!tool || !tool.id) return;
      const list = getRecent().filter((i) => i.id !== tool.id);
      list.unshift({ id: tool.id, name: tool.name, short_pitch: tool.short_pitch || '' });
      write(REC_KEY, list.slice(0, 10));
    }

    return { getPinned, getRecent, isPinned, togglePin, recordRecent };
  })();

  /* 4. Gliding Segmented Pill Indicator */
  const SolviquaGlide = (function () {
    function sync(container, activeEl) {
      if (!container || !activeEl) return;
      const pill = container.querySelector('.sq-glide-indicator');
      if (!pill) return;
      const cRect = container.getBoundingClientRect();
      const bRect = activeEl.getBoundingClientRect();
      if (!bRect.width) return;
      const isRtl = document.documentElement.dir === 'rtl';
      const offset = isRtl ? -(cRect.right - bRect.right) : (bRect.left - cRect.left);
      pill.style.width = bRect.width + 'px';
      pill.style.transform = `translateX(${offset}px)`;
      pill.style.opacity = '1';
    }
    return { sync };
  })();

  /* 5. Lazy Compact Search Index (`/api/search-index.json`) & ⌘K Command Palette */
  const SolviquaPalette = (function () {
    let indexCache = null;
    let loadingPromise = null;
    let activeIdx = 0;
    let currentItems = [];

    async function loadIndex() {
      if (indexCache) return indexCache;
      if (!loadingPromise) {
        loadingPromise = fetch('/api/search-index.json')
          .then((r) => r.json())
          .then((data) => {
            indexCache = {
              categories: Array.isArray(data.categories) ? data.categories : [],
              tools: Array.isArray(data.tools) ? data.tools : [],
            };
            return indexCache;
          })
          .catch(() => ({ categories: [], tools: [] }));
      }
      return loadingPromise;
    }

    function fuzzyScore(haystack, query) {
      const h = haystack.toLowerCase();
      const q = query.toLowerCase();
      if (h === q) return 100;
      if (h.startsWith(q)) return 85;
      if (h.includes(q)) return 65;
      let hi = 0;
      let score = 0;
      for (let i = 0; i < q.length; i++) {
        const found = h.indexOf(q[i], hi);
        if (found === -1) return 0;
        score += found === hi ? 4 : 2;
        hi = found + 1;
      }
      return score;
    }

    function renderList(query) {
      const resultsEl = document.getElementById('sq-cmd-results');
      const countEl = document.getElementById('sq-cmd-count');
      if (!resultsEl || !indexCache) return;

      const q = (query || '').trim();
      const items = [];

      if (!q) {
        const pinned = SolviquaStore.getPinned();
        const recent = SolviquaStore.getRecent();
        pinned.slice(0, 3).forEach((p) => {
          items.push({ title: p.name, sub: p.short_pitch || 'Pinned tool', url: `/tool/${p.id}`, group: 'Pinned' });
        });
        recent.slice(0, 3).forEach((r) => {
          if (!items.some((x) => x.url === `/tool/${r.id}`)) {
            items.push({ title: r.name, sub: r.short_pitch || 'Recently opened', url: `/tool/${r.id}`, group: 'Recent' });
          }
        });
        indexCache.tools.slice(0, 8).forEach((t) => {
          if (!items.some((x) => x.url === t.url)) {
            items.push({ title: t.name, sub: t.pitch || t.category, url: t.url, group: 'Featured' });
          }
        });
      } else {
        const catHits = indexCache.categories
          .map((c) => ({ c, s: fuzzyScore(`${c.name} ${c.tagline || ''}`, q) }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s)
          .slice(0, 4);
        catHits.forEach(({ c }) => {
          items.push({ title: c.name, sub: c.tagline || 'Category', url: c.url, group: 'Category' });
        });

        const toolHits = indexCache.tools
          .map((t) => ({
            t,
            s: fuzzyScore(`${t.name} ${t.category} ${(t.keywords || []).join(' ')} ${t.pitch || ''}`, q),
          }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s)
          .slice(0, 14);
        toolHits.forEach(({ t }) => {
          items.push({ title: t.name, sub: t.pitch || t.category, url: t.url, group: 'Tool' });
        });
      }

      currentItems = items;
      activeIdx = 0;

      if (countEl) {
        countEl.textContent = q
          ? `${items.length} matches`
          : `${indexCache.tools.length} tools · ${indexCache.categories.length} categories`;
      }

      if (!items.length) {
        resultsEl.innerHTML = `<div class="p-6 text-center space-y-3">
          <p class="text-sm text-slate-600 dark:text-slate-300">No direct match for “${esc(q)}”.</p>
          <button type="button" id="sq-cmd-assist-jump" class="sq-pressable sq-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer">Ask Solviqua Assist</button>
        </div>`;
        document.getElementById('sq-cmd-assist-jump')?.addEventListener('click', () => {
          close();
          SolviquaAssist.open(q);
        });
        return;
      }

      resultsEl.innerHTML = items.map((item, idx) => `
        <a href="${esc(item.url)}" role="option" aria-selected="${idx === activeIdx}" data-cmd-idx="${idx}"
           class="sq-cmd-row flex items-center justify-between gap-3 px-4 py-3 rounded-2xl transition-colors ${
             idx === activeIdx ? 'bg-[#2563EB]/12 dark:bg-[#2563EB]/24' : 'hover:bg-slate-900/5 dark:hover:bg-white/5'
           }">
          <div class="min-w-0">
            <div class="text-sm font-semibold text-[#0B1326] dark:text-white truncate">${esc(item.title)}</div>
            <div class="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">${esc(item.sub)}</div>
          </div>
          <span class="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">${esc(item.group)}</span>
        </a>`).join('');
    }

    function updateHighlight() {
      const rows = document.querySelectorAll('.sq-cmd-row');
      rows.forEach((row, idx) => {
        const on = idx === activeIdx;
        row.setAttribute('aria-selected', String(on));
        row.classList.toggle('bg-[#2563EB]/12', on);
        row.classList.toggle('dark:bg-[#2563EB]/24', on);
        if (on) row.scrollIntoView({ block: 'nearest' });
      });
    }

    async function open(initialQuery, trigger) {
      const modal = document.getElementById('sq-cmd-modal');
      const input = document.getElementById('sq-cmd-input');
      if (!modal || !input) return;
      modal.classList.remove('hidden');
      input.value = initialQuery || '';
      document.getElementById('sq-cmd-trigger')?.setAttribute('aria-expanded', 'true');
      SolviquaFocusTrap.activate(modal, trigger, close);
      await loadIndex();
      renderList(input.value);
      input.focus();
    }

    function close() {
      const modal = document.getElementById('sq-cmd-modal');
      if (!modal) return;
      modal.classList.add('hidden');
      document.getElementById('sq-cmd-trigger')?.setAttribute('aria-expanded', 'false');
      SolviquaFocusTrap.deactivate();
    }

    function init() {
      const modal = document.getElementById('sq-cmd-modal');
      const input = document.getElementById('sq-cmd-input');
      if (!modal || !input) return;

      modal.addEventListener('click', (e) => {
        if (e.target === modal) close();
      });

      input.addEventListener('input', () => renderList(input.value));
      input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' && currentItems.length) {
          e.preventDefault();
          activeIdx = (activeIdx + 1) % currentItems.length;
          updateHighlight();
        } else if (e.key === 'ArrowUp' && currentItems.length) {
          e.preventDefault();
          activeIdx = (activeIdx - 1 + currentItems.length) % currentItems.length;
          updateHighlight();
        } else if (e.key === 'Enter' && currentItems[activeIdx]) {
          e.preventDefault();
          window.location.href = currentItems[activeIdx].url;
        }
      });

      document.getElementById('sq-cmd-assist-btn')?.addEventListener('click', () => {
        const q = input.value.trim();
        close();
        SolviquaAssist.open(q);
      });

      document.addEventListener('keydown', (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (modal.classList.contains('hidden')) open('');
          else close();
        }
      });
    }

    return { open, close, init };
  })();

  /* 6. Solviqua Assist Slide-Over Drawer */
  const SolviquaAssist = (function () {
    function open(prefill, trigger) {
      const drawer = document.getElementById('assist-drawer');
      const input = document.getElementById('assist-input');
      if (!drawer) return;
      drawer.classList.remove('hidden');
      document.getElementById('sq-assist-trigger')?.setAttribute('aria-expanded', 'true');
      SolviquaFocusTrap.activate(drawer, trigger, close);
      if (input && prefill) {
        input.value = prefill;
        runQuery(prefill);
      }
    }

    function close() {
      const drawer = document.getElementById('assist-drawer');
      if (!drawer) return;
      drawer.classList.add('hidden');
      document.getElementById('sq-assist-trigger')?.setAttribute('aria-expanded', 'false');
      SolviquaFocusTrap.deactivate();
    }

    async function runQuery(text) {
      const out = document.getElementById('assist-output');
      if (!out || !text) return;
      out.innerHTML = `<p class="text-xs text-slate-600 dark:text-slate-300">Finding the best workspace…</p>`;
      try {
        const lang = document.documentElement.lang || 'en';
        const resp = await fetch('/api/assist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: text, lang }),
        });
        const data = await resp.json();
        const recs = Array.isArray(data.recommended_tools) ? data.recommended_tools : [];
        const links = recs.map((r) => `
          <a href="/tool/${esc(r.id)}" class="block sq-well rounded-2xl p-3.5 hover:border-[#60A5FA] transition-colors">
            <div class="text-sm font-semibold text-[#0B1326] dark:text-white">${esc(r.name)}</div>
            <div class="text-xs text-slate-600 dark:text-slate-400 mt-0.5">${esc(r.short_pitch || r.reason || '')}</div>
          </a>`).join('');
        out.innerHTML = `
          <p class="text-sm text-[#0B1326] dark:text-slate-100 leading-relaxed">${esc(data.reply || 'Here are the closest tools for your task.')}</p>
          ${links ? `<div class="space-y-2.5 pt-2">${links}</div>` : ''}`;
      } catch (_e) {
        out.innerHTML = `<p class="text-sm text-slate-700 dark:text-slate-300">Unable to reach Assist right now. Try searching with ⌘K.</p>`;
      }
    }

    function init() {
      const drawer = document.getElementById('assist-drawer');
      const form = document.getElementById('assist-form');
      const input = document.getElementById('assist-input');
      drawer?.addEventListener('click', (e) => {
        if (e.target === drawer) close();
      });
      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = (input?.value || '').trim();
        if (q) runQuery(q);
      });
    }

    return { open, close, init };
  })();

  /* 7. Recent & Pinned Drawer */
  const SolviquaRecent = (function () {
    function render() {
      const pinnedEl = document.getElementById('sq-recent-pinned');
      const recentEl = document.getElementById('sq-recent-list');
      const pinned = SolviquaStore.getPinned();
      const recent = SolviquaStore.getRecent();
      if (pinnedEl) {
        pinnedEl.innerHTML = pinned.length
          ? pinned.map((t) => `<a href="/tool/${esc(t.id)}" class="block sq-well rounded-2xl px-3.5 py-2.5 hover:border-[#60A5FA] transition-colors"><div class="text-xs font-semibold text-[#0B1326] dark:text-white">${esc(t.name)}</div><div class="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">${esc(t.short_pitch)}</div></a>`).join('')
          : `<p class="text-xs text-slate-500 dark:text-slate-400">No pinned tools yet.</p>`;
      }
      if (recentEl) {
        recentEl.innerHTML = recent.length
          ? recent.map((t) => `<a href="/tool/${esc(t.id)}" class="block sq-well rounded-2xl px-3.5 py-2.5 hover:border-[#60A5FA] transition-colors"><div class="text-xs font-semibold text-[#0B1326] dark:text-white">${esc(t.name)}</div><div class="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">${esc(t.short_pitch)}</div></a>`).join('')
          : `<p class="text-xs text-slate-500 dark:text-slate-400">No recent tools yet.</p>`;
      }
    }

    function open(trigger) {
      const drawer = document.getElementById('sq-recent-drawer');
      if (!drawer) return;
      render();
      drawer.classList.remove('hidden');
      SolviquaFocusTrap.activate(drawer, trigger, close);
    }

    function close() {
      document.getElementById('sq-recent-drawer')?.classList.add('hidden');
      SolviquaFocusTrap.deactivate();
    }

    function init() {
      const drawer = document.getElementById('sq-recent-drawer');
      drawer?.addEventListener('click', (e) => {
        if (e.target === drawer) close();
      });
    }

    return { open, close, init };
  })();

  /* 8. Living Prism Telemetry Helper */
  const SolviquaPrism = {
    update(snap) {
      const panel = document.getElementById('telemetry-panel');
      if (!panel) return;
      panel.classList.remove('hidden');
      const pct = Math.max(0, Math.min(100, Number(snap.progress || 0)));
      const stageEl = document.getElementById('telemetry-stage');
      const tipEl = document.getElementById('telemetry-tip');
      const pctEl = document.getElementById('telemetry-pct');
      const barEl = document.getElementById('telemetry-bar');
      const pbEl = document.getElementById('telemetry-progressbar');
      const metaEl = document.getElementById('telemetry-meta');
      const listEl = document.getElementById('telemetry-stages');

      if (stageEl) stageEl.textContent = snap.stage_label || snap.status || 'Processing…';
      if (tipEl) tipEl.textContent = snap.tip || 'Streaming live progress.';
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (barEl) barEl.style.width = `${Math.max(4, pct)}%`;
      if (pbEl) pbEl.setAttribute('aria-valuenow', String(pct));
      if (metaEl) {
        metaEl.textContent = `${((snap.elapsed_ms || 0) / 1000).toFixed(2)}s · ${Math.round(snap.throughput_bps || 0).toLocaleString()} B/s`;
      }
      if (listEl && Array.isArray(snap.stages)) {
        listEl.innerHTML = snap.stages.map((st) => `
          <li class="sq-well rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span class="truncate text-slate-800 dark:text-slate-200">${esc(st.label)}</span>
            <span class="font-mono text-[11px] ${
              st.status === 'done'
                ? 'text-emerald-700 dark:text-emerald-300'
                : st.status === 'active'
                  ? 'text-[#1D4ED8] dark:text-[#93C5FD]'
                  : 'text-slate-500 dark:text-slate-400'
            }">${st.status === 'done' ? '✓' : esc(st.status)}</span>
          </li>`).join('');
      }
    },
  };

  /* 9. Theme, Language (EN/AR/UR/ES/FR), Unified Menu Popover, Engines, PWA & Cursor Sheen */
  function applyTheme(isDark) {
    document.documentElement.classList.toggle('dark', isDark);
    try { localStorage.setItem('solviqua_theme', isDark ? 'dark' : 'light'); } catch (_e) {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#060C1A' : '#FBFBFD');
    document.querySelectorAll('[data-theme-label]').forEach((el) => {
      el.textContent = isDark ? 'Dark' : 'Light';
    });
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(isDark));
    });
  }

  function applyLang(lang) {
    const code = I18N[lang] ? lang : 'en';
    const dict = I18N[code];
    document.documentElement.lang = code;
    document.documentElement.dir = dict.dir;
    try { localStorage.setItem('solviqua_lang', code); } catch (_e) {}
    document.querySelectorAll('[data-lang-select]').forEach((sel) => {
      sel.value = code;
    });
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && dict[key]) el.textContent = dict[key];
    });
  }

  function initUnifiedMenu() {
    const btn = document.getElementById('sq-menu-btn');
    const pop = document.getElementById('sq-menu-popover');
    if (!btn || !pop) return;
    let statusLoaded = false;

    function closeMenu() {
      pop.classList.add('hidden');
      btn.setAttribute('aria-expanded', 'false');
    }

    function openMenu() {
      pop.classList.remove('hidden');
      btn.setAttribute('aria-expanded', 'true');
      if (!statusLoaded) {
        statusLoaded = true;
        fetch('/api/system-status')
          .then((r) => r.json())
          .then((data) => {
            const box = document.getElementById('sq-menu-engines');
            if (!box) return;
            const live = data.tools_live ?? 600;
            const cats = data.categories_total ?? 30;
            const ttl = data.workspace_ttl_minutes ?? 60;
            const modeLabel = data.runtime_mode === 'serverless' ? 'Serverless' : 'Local / Docker';
            box.innerHTML = `
              <div class="flex justify-between"><span>Runtime</span><span class="font-semibold text-[#0B1326] dark:text-white">${esc(modeLabel)}</span></div>
              <div class="flex justify-between"><span>Tools Ready</span><span class="font-semibold text-[#0B1326] dark:text-white">${esc(live)} / 600</span></div>
              <div class="flex justify-between"><span>Categories</span><span class="font-semibold text-[#0B1326] dark:text-white">${esc(cats)}</span></div>
              <div class="flex justify-between"><span>Auto-Cleanup</span><span class="font-semibold text-[#0B1326] dark:text-white">${esc(ttl)} min</span></div>`;
          })
          .catch(() => {});
      }
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pop.classList.contains('hidden')) openMenu();
      else closeMenu();
    });

    document.addEventListener('click', (e) => {
      if (!pop.classList.contains('hidden') && !pop.contains(e.target) && !btn.contains(e.target)) {
        closeMenu();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !pop.classList.contains('hidden')) {
        closeMenu();
        btn.focus();
      }
    });

    document.getElementById('sq-menu-recent-btn')?.addEventListener('click', () => {
      closeMenu();
      SolviquaRecent.open(btn);
    });
  }

  function initDesktopSheen() {
    if (!window.matchMedia || !window.matchMedia('(hover: hover)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.addEventListener('pointermove', (e) => {
      const card = e.target && e.target.closest ? e.target.closest('.spotlight-card') : null;
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    }, { passive: true });
  }

  function initPWAAndCookie() {
    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      document.querySelectorAll('[data-pwa-install]').forEach((b) => b.classList.remove('hidden'));
    });

    document.querySelectorAll('[data-pwa-install]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          await deferredPrompt.userChoice;
          deferredPrompt = null;
        } else {
          SolviquaToast.show('Install Solviqua', 'Use your browser menu → Add to Home Screen.');
        }
      });
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const banner = document.getElementById('cookie-banner');
    const ack = document.getElementById('cookie-ack');
    try {
      if (banner && !localStorage.getItem('solviqua_cookie_ack')) {
        banner.classList.remove('hidden');
      }
    } catch (_e) {}
    ack?.addEventListener('click', () => {
      try { localStorage.setItem('solviqua_cookie_ack', '1'); } catch (_e) {}
      banner?.classList.add('hidden');
    });
  }

  /* 10. Zero-Upload Browser Canvas Engine (Instant Client-Side Image Studio on Vercel & Large Files) */
  const SolviquaCanvasEngine = (function () {
    const RASTER_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/bmp', 'image/avif']);
    const CANVAS_TOOLS = new Set([
      'image_privacy_optimizer',
      'image_target_kb_compressor',
      'image_format_converter',
      'image_resize_aspect_studio',
      'image_enhance_color_lab',
      'circular_avatar_cropper',
      'pixel_art_retro_converter',
      'meme_caption_studio',
      'image_palette_extractor',
      'duotone_filter_studio',
      'image_watermark_studio',
      'image_blur_redact_studio',
    ]);

    function isRasterFile(file) {
      if (!file) return false;
      const mime = String(file.type || '').toLowerCase();
      if (RASTER_MIMES.has(mime)) return true;
      return /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(String(file.name || ''));
    }

    function canHandle(toolId, category, file) {
      if (!isRasterFile(file)) return false;
      return CANVAS_TOOLS.has(toolId) || category === 'image_design_studio';
    }

    function loadImageFromFile(file) {
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          resolve(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('Could not decode image in browser Canvas engine.'));
        };
        img.src = url;
      });
    }

    function dataUriBytes(dataUri) {
      const idx = dataUri.indexOf(',');
      if (idx === -1) return 0;
      const b64 = dataUri.slice(idx + 1);
      const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
      return Math.max(0, Math.floor((b64.length * 3) / 4) - pad);
    }

    function hexToRgb(hex, fallback) {
      const clean = String(hex || '').replace('#', '').trim();
      if (!/^[0-9a-f]{6}$/i.test(clean)) return fallback;
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16),
      ];
    }

    function sanitizeStem(name) {
      const base = String(name || 'image').replace(/\.[^.]+$/, '');
      return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64) || 'image';
    }

    async function process(toolId, state, file) {
      const t0 = performance.now();
      const img = await loadImageFromFile(file);
      const srcW = Math.max(1, img.naturalWidth || img.width);
      const srcH = Math.max(1, img.naturalHeight || img.height);
      const origBytes = Number(file.size || 0);
      const stem = sanitizeStem(file.name);

      // Palette Extractor mode
      if (toolId === 'image_palette_extractor') {
        const c = document.createElement('canvas');
        const sw = Math.min(96, srcW);
        const sh = Math.max(1, Math.round((srcH / srcW) * sw));
        c.width = sw;
        c.height = sh;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, sw, sh);
        const pixels = ctx.getImageData(0, 0, sw, sh).data;
        const buckets = new Map();
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] < 128) continue;
          const r = Math.round(pixels[i] / 24) * 24;
          const g = Math.round(pixels[i + 1] / 24) * 24;
          const b = Math.round(pixels[i + 2] / 24) * 24;
          const hex = '#' + [r, g, b].map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join('').toUpperCase();
          buckets.set(hex, (buckets.get(hex) || 0) + 1);
        }
        const topColors = Array.from(buckets.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([hex]) => hex);
        const palette = topColors.length ? topColors : ['#060C1A', '#2563EB', '#60A5FA', '#93C5FD'];
        const css = `:root {\n${palette.map((h, i) => `  --palette-${i + 1}: ${h};`).join('\n')}\n}`;
        const svgSwatches = palette.map((h, i) => `<rect x="${24 + i * 110}" y="28" width="96" height="112" rx="14" fill="${h}"/><text x="${72 + i * 110}" y="164" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="12" fill="#E2E8F0">${h}</text>`).join('');
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 192"><rect width="700" height="192" rx="18" fill="#060C1A"/>${svgSwatches}</svg>`;
        const svgUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        const cssUri = `data:text/css;charset=utf-8,${encodeURIComponent(css)}`;
        const elapsed = Math.round(performance.now() - t0);
        return {
          id: `canvas-${Date.now().toString(36)}`,
          tool_id: toolId,
          status: 'completed',
          runtime_mode: 'browser_canvas',
          elapsed_ms: elapsed,
          artifacts: [
            { filename: `${stem}-palette.css`, mime_type: 'text/css', size_bytes: css.length, preview_kind: 'text', label: 'CSS Palette', data_uri: cssUri, download_url: cssUri },
            { filename: `${stem}-swatches.svg`, mime_type: 'image/svg+xml', size_bytes: svg.length, preview_kind: 'svg', label: 'Swatch SVG', data_uri: svgUri, download_url: svgUri },
          ],
          result: {
            summary: `Extracted ${palette.length} dominant color tokens from ${file.name} locally in your browser.`,
            preview_kind: 'svg',
            preview_svg: svg,
            code: css,
            code_language: 'css',
            metrics: [
              { label: 'Engine', value: 'Browser Canvas' },
              { label: 'Dimensions', value: `${srcW}×${srcH}` },
              { label: 'Dominant Colors', value: String(palette.length) },
              { label: 'Upload Sent', value: '0 B (Private)' },
            ],
          },
        };
      }

      // Compute output dimensions & draw pipeline
      let outW = srcW;
      let outH = srcH;
      let outMime = 'image/webp';
      let outExt = 'webp';
      let quality = 0.84;

      const requestedFmt = String(state.format || state.output_format || '').toLowerCase();
      if (requestedFmt === 'png' || toolId === 'circular_avatar_cropper') {
        outMime = 'image/png';
        outExt = 'png';
      } else if (requestedFmt === 'jpg' || requestedFmt === 'jpeg') {
        outMime = 'image/jpeg';
        outExt = 'jpg';
      } else if (requestedFmt === 'webp') {
        outMime = 'image/webp';
        outExt = 'webp';
      }

      const preset = String(state.preset || 'balanced').toLowerCase();
      if (preset === 'maximum' || preset === 'aggressive' || preset === 'small') quality = 0.68;
      else if (preset === 'lossless' || preset === 'high' || preset === 'studio') quality = 0.94;
      if (state.quality !== undefined && state.quality !== '') {
        const qNum = Number(state.quality);
        if (Number.isFinite(qNum) && qNum > 0) quality = qNum > 1 ? Math.min(1, qNum / 100) : Math.min(1, qNum);
      }

      if (toolId === 'image_resize_aspect_studio') {
        const reqW = Number(state.width || state.target_width || 0);
        const reqH = Number(state.height || state.target_height || 0);
        if (reqW > 0 && reqH > 0) {
          outW = Math.min(4096, Math.round(reqW));
          outH = Math.min(4096, Math.round(reqH));
        } else if (reqW > 0) {
          outW = Math.min(4096, Math.round(reqW));
          outH = Math.max(1, Math.round((srcH / srcW) * outW));
        } else if (reqH > 0) {
          outH = Math.min(4096, Math.round(reqH));
          outW = Math.max(1, Math.round((srcW / srcH) * outH));
        }
      } else if (toolId === 'circular_avatar_cropper') {
        const side = Math.min(1024, Math.min(srcW, srcH));
        outW = side;
        outH = side;
      }

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');

      if (outMime === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, outW, outH);
      }

      if (toolId === 'circular_avatar_cropper') {
        const side = Math.min(srcW, srcH);
        const sx = Math.floor((srcW - side) / 2);
        const sy = Math.floor((srcH - side) / 2);
        ctx.save();
        ctx.beginPath();
        ctx.arc(outW / 2, outH / 2, outW / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, sx, sy, side, side, 0, 0, outW, outH);
        ctx.restore();
      } else if (toolId === 'pixel_art_retro_converter') {
        const block = Math.max(4, Math.min(32, Number(state.pixel_size || state.block_size || 10)));
        const pw = Math.max(8, Math.round(outW / block));
        const ph = Math.max(8, Math.round(outH / block));
        const tiny = document.createElement('canvas');
        tiny.width = pw;
        tiny.height = ph;
        tiny.getContext('2d').drawImage(img, 0, 0, pw, ph);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tiny, 0, 0, pw, ph, 0, 0, outW, outH);
      } else {
        const filters = [];
        if (toolId === 'image_enhance_color_lab') {
          const br = Number(state.brightness || 105);
          const co = Number(state.contrast || 108);
          const sa = Number(state.saturation || 110);
          filters.push(`brightness(${br}%)`, `contrast(${co}%)`, `saturate(${sa}%)`);
        } else if (toolId === 'image_blur_redact_studio') {
          const rad = Math.max(2, Math.min(40, Number(state.blur_radius || state.radius || 12)));
          filters.push(`blur(${rad}px)`);
        }
        if (filters.length && 'filter' in ctx) ctx.filter = filters.join(' ');
        ctx.drawImage(img, 0, 0, outW, outH);
        if ('filter' in ctx) ctx.filter = 'none';
      }

      if (toolId === 'duotone_filter_studio') {
        const darkRgb = hexToRgb(state.shadow_color || state.color_a, [6, 12, 26]);
        const lightRgb = hexToRgb(state.highlight_color || state.color_b, [96, 165, 250]);
        const imgData = ctx.getImageData(0, 0, outW, outH);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
          d[i] = Math.round(darkRgb[0] + (lightRgb[0] - darkRgb[0]) * lum);
          d[i + 1] = Math.round(darkRgb[1] + (lightRgb[1] - darkRgb[1]) * lum);
          d[i + 2] = Math.round(darkRgb[2] + (lightRgb[2] - darkRgb[2]) * lum);
        }
        ctx.putImageData(imgData, 0, 0);
      }

      if (toolId === 'meme_caption_studio') {
        const topTxt = String(state.top_text || state.caption_top || 'SOLVIQUA STUDIO').toUpperCase();
        const botTxt = String(state.bottom_text || state.caption_bottom || '').toUpperCase();
        const fontSize = Math.max(20, Math.round(outW / 13));
        ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = Math.max(3, Math.round(fontSize / 9));
        ctx.strokeStyle = '#060C1A';
        ctx.fillStyle = '#FFFFFF';
        if (topTxt) {
          ctx.strokeText(topTxt, outW / 2, fontSize + 14, outW - 32);
          ctx.fillText(topTxt, outW / 2, fontSize + 14, outW - 32);
        }
        if (botTxt) {
          ctx.strokeText(botTxt, outW / 2, outH - 22, outW - 32);
          ctx.fillText(botTxt, outW / 2, outH - 22, outW - 32);
        }
      }

      if (toolId === 'image_watermark_studio') {
        const wm = String(state.watermark_text || state.text || 'SOLVIQUA');
        const fontSize = Math.max(18, Math.round(outW / 20));
        ctx.save();
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.textAlign = 'end';
        ctx.fillText(wm, outW - 24, outH - 24);
        ctx.restore();
      }

      // Target KB binary search compression when applicable
      let dataUri = canvas.toDataURL(outMime, quality);
      const targetKb = Number(state.target_kb || 0);
      if (toolId === 'image_target_kb_compressor' && targetKb > 0 && outMime !== 'image/png') {
        let lo = 0.12;
        let hi = 0.95;
        for (let step = 0; step < 6; step++) {
          const mid = (lo + hi) / 2;
          const candidate = canvas.toDataURL(outMime, mid);
          if (dataUriBytes(candidate) <= targetKb * 1024) {
            dataUri = candidate;
            lo = mid;
          } else {
            hi = mid;
          }
        }
      }

      const outBytes = dataUriBytes(dataUri);
      const reduction = origBytes > 0 ? Math.round((1 - outBytes / origBytes) * 1000) / 10 : 0;
      const outFilename = `${stem}-${toolId.replace(/^image_/, '')}.${outExt}`;
      const elapsed = Math.round(performance.now() - t0);

      return {
        id: `canvas-${Date.now().toString(36)}`,
        tool_id: toolId,
        status: 'completed',
        runtime_mode: 'browser_canvas',
        elapsed_ms: elapsed,
        artifacts: [
          {
            filename: outFilename,
            mime_type: outMime,
            size_bytes: outBytes,
            preview_kind: 'image',
            label: `${outExt.toUpperCase()} Image`,
            data_uri: dataUri,
            download_url: dataUri,
          },
        ],
        result: {
          summary: `Processed ${file.name} locally in your browser (${outW}×${outH}, EXIF/GPS scrubbed, zero bytes uploaded).`,
          preview_kind: 'image',
          preview_data_uri: dataUri,
          metrics: [
            { label: 'Original Size', value: `${origBytes.toLocaleString()} B` },
            { label: 'Optimized Size', value: `${outBytes.toLocaleString()} B` },
            { label: 'Reduction', value: `${reduction}%` },
            { label: 'Engine', value: 'Browser Canvas (Zero Upload)' },
          ],
        },
      };
    }

    return { canHandle, process };
  })();

  window.SolviquaFocusTrap = SolviquaFocusTrap;
  window.SolviquaToast = SolviquaToast;
  window.SolviquaStore = SolviquaStore;
  window.SolviquaGlide = SolviquaGlide;
  window.SolviquaPalette = SolviquaPalette;
  window.SolviquaAssist = SolviquaAssist;
  window.SolviquaRecent = SolviquaRecent;
  window.SolviquaPrism = SolviquaPrism;
  window.SolviquaCanvasEngine = SolviquaCanvasEngine;

  window.addEventListener('DOMContentLoaded', () => {
    // Immediate zero-delay preloader fade (zero LCP penalty)
    const pre = document.getElementById('solviqua-preloader');
    if (pre) {
      pre.classList.add('is-done');
      setTimeout(() => pre.remove(), 320);
    }

    const savedTheme = (() => {
      try { return localStorage.getItem('solviqua_theme'); } catch (_e) { return null; }
    })();
    applyTheme(savedTheme ? savedTheme === 'dark' : true);

    const savedLang = (() => {
      try { return localStorage.getItem('solviqua_lang') || 'en'; } catch (_e) { return 'en'; }
    })();
    applyLang(savedLang);

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyTheme(!document.documentElement.classList.contains('dark'));
      });
    });

    document.querySelectorAll('[data-lang-select]').forEach((sel) => {
      sel.addEventListener('change', () => applyLang(sel.value));
    });

    initUnifiedMenu();
    SolviquaPalette.init();
    SolviquaAssist.init();
    SolviquaRecent.init();
    initDesktopSheen();
    initPWAAndCookie();
  });
})();
