/**
 * Solviqua Static Client Bundle Entrypoint (`src/static-entry/solviqua.ts`).
 *
 * Bundled via esbuild into `static/solviqua.js` for the FastAPI/Jinja2
 * production runtime with zero external CDN dependencies:
 *   - Unified Search + Smart Assist Command Palette (`⌘K` / `Ctrl+K`) powered
 *     by real MiniSearch + scoped Fuse.js, paste detection, and frecency.
 *   - Settings popover (Language EN/AR/UR/ES/FR + RTL, Light/Dark, Pinned, Recent, PWA install).
 *   - Category hash-based client filtering (`#all`, `#local-only`, `#batch`).
 *   - Two-Level Giant Studio shell state (in-memory file tray preserved across
 *     tabs, Level 2 drawer state memory, 3-page Corner Guide with `?` shortcut).
 */
import {
  UnifiedSearchController,
  highlightSegments,
  recordFrecency,
  type SearchGroup,
} from '../lib/searchAssist';
import type { SearchIndexItem, SearchIndexPayload } from '../lib/platformTypes';

const PINNED_KEY = 'solviqua_pinned_v1';
const RECENT_KEY = 'solviqua_recent_v1';
const DRAWER_KEY = 'solviqua_detailed_open';
const GUIDE_SEEN_KEY = 'solviqua_guide_seen';

const I18N: Record<string, Record<string, string>> = {
  en: { nav_explore: 'Explore', nav_docs: 'Help & Guides', nav_settings: 'Settings', search_placeholder: 'Search studios or describe what you need…' },
  ar: { nav_explore: 'استكشاف', nav_docs: 'المساعدة والأدلة', nav_settings: 'الإعدادات', search_placeholder: 'ابحث عن استوديو أو صف ما تحتاج إليه…' },
  ur: { nav_explore: 'تلاش کریں', nav_docs: 'مدد اور رہنمائی', nav_settings: 'ترتیبات', search_placeholder: 'اسٹوڈیو تلاش کریں یا اپنی ضرورت لکھیں…' },
  es: { nav_explore: 'Explorar', nav_docs: 'Ayuda y Guías', nav_settings: 'Ajustes', search_placeholder: 'Busca estudios o describe lo que necesitas…' },
  fr: { nav_explore: 'Explorer', nav_docs: 'Aide & Guides', nav_settings: 'Paramètres', search_placeholder: 'Rechercher un studio ou décrire votre besoin…' },
};

function readJsonList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJsonList<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore restricted storage
  }
}

function appendHighlightedText(parent: HTMLElement, text: string, query: string): void {
  const segs = highlightSegments(text, query);
  for (const seg of segs) {
    if (seg.match) {
      const mark = document.createElement('mark');
      mark.textContent = seg.text;
      parent.appendChild(mark);
    } else {
      parent.appendChild(document.createTextNode(seg.text));
    }
  }
}

function applyLanguage(lang: string): void {
  const safeLang = I18N[lang] ? lang : 'en';
  document.documentElement.lang = safeLang;
  document.documentElement.dir = safeLang === 'ar' || safeLang === 'ur' ? 'rtl' : 'ltr';
  try {
    localStorage.setItem('solviqua_lang', safeLang);
  } catch {
    // Ignore
  }
  const dict = I18N[safeLang];
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key && dict[key]) el.textContent = dict[key];
  });
}

function initSettingsAndTheme(): void {
  const settingsBtn = document.getElementById('sq-settings-btn');
  const settingsMenu = document.getElementById('sq-settings-menu');
  const themeBtn = document.getElementById('sq-theme-toggle');
  const langSelect = document.getElementById('sq-lang-select') as HTMLSelectElement | null;
  const installBtn = document.getElementById('sq-install-btn');
  let deferredPrompt: { prompt: () => Promise<void> } | null = null;

  const savedLang = localStorage.getItem('solviqua_lang') || 'en';
  if (langSelect) {
    langSelect.value = savedLang;
    langSelect.addEventListener('change', () => applyLanguage(langSelect.value));
  }
  applyLanguage(savedLang);

  const renderSavedLists = (): void => {
    const pinnedEl = document.getElementById('sq-pinned-list');
    const recentEl = document.getElementById('sq-recent-list');
    const pinned = readJsonList<{ slug: string; name: string }>(PINNED_KEY);
    const recent = readJsonList<{ url: string; title: string }>(RECENT_KEY);

    if (pinnedEl) {
      pinnedEl.textContent = '';
      if (pinned.length === 0) {
        pinnedEl.textContent = 'No pinned studios yet.';
      } else {
        for (const p of pinned.slice(0, 5)) {
          const a = document.createElement('a');
          a.href = `/tool/${encodeURIComponent(p.slug)}`;
          a.className = 'block py-1 text-[#0F172A] dark:text-[#F8FAFC] hover:text-[#2563EB] truncate';
          a.textContent = p.name;
          pinnedEl.appendChild(a);
        }
      }
    }

    if (recentEl) {
      recentEl.textContent = '';
      if (recent.length === 0) {
        recentEl.textContent = 'No recent items yet.';
      } else {
        for (const r of recent.slice(0, 5)) {
          const a = document.createElement('a');
          a.href = r.url.startsWith('/') ? r.url : '/';
          a.className = 'block py-1 text-[#0F172A] dark:text-[#F8FAFC] hover:text-[#2563EB] truncate';
          a.textContent = r.title;
          recentEl.appendChild(a);
        }
      }
    }
  };

  renderSavedLists();

  settingsBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!settingsMenu) return;
    const willOpen = settingsMenu.hidden;
    settingsMenu.hidden = !willOpen;
    settingsBtn.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) renderSavedLists();
  });

  document.addEventListener('click', (e) => {
    if (settingsMenu && !settingsMenu.hidden && !settingsMenu.contains(e.target as Node) && e.target !== settingsBtn) {
      settingsMenu.hidden = true;
      settingsBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  themeBtn?.addEventListener('click', () => {
    const isDark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('solviqua_theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#060C1A' : '#F8FAFC');
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as unknown as { prompt: () => Promise<void> };
    if (installBtn) installBtn.hidden = false;
  });

  installBtn?.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    deferredPrompt = null;
    installBtn.hidden = true;
  });
}

function initUnifiedSearchPalette(): void {
  const dialog = document.getElementById('sq-search-dialog');
  const input = document.getElementById('sq-search-input') as HTMLInputElement | null;
  const resultsEl = document.getElementById('sq-search-results');
  const previewEl = document.getElementById('sq-search-preview');
  const metaEl = document.getElementById('sq-search-meta');
  const closeBtn = document.getElementById('sq-close-search');
  if (!dialog || !input || !resultsEl || !previewEl) return;

  const controller = new UnifiedSearchController();
  let loaded = false;
  let flatOptions: Array<SearchIndexItem & { _smart?: any }> = [];
  let activeIndex = 0;

  const ensureLoaded = async (): Promise<void> => {
    if (loaded) return;
    loaded = true;
    try {
      const res = await fetch('/api/search-index.json');
      if (res.ok) {
        const data = (await res.json()) as SearchIndexPayload;
        controller.setItems(data.items || []);
        if (metaEl) {
          metaEl.textContent = `${data.live_count} live ${data.live_count === 1 ? 'studio' : 'studios'} · ${data.sub_tool_count} tabs`;
        }
      }
    } catch {
      loaded = false;
    }
  };

  const renderPreview = (item: (SearchIndexItem & { _smart?: any }) | undefined): void => {
    previewEl.textContent = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'space-y-3';

    const label = document.createElement('div');
    label.className = 'text-xs font-medium uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]';
    label.textContent = item?._smart ? item._smart.badge : item?.category || 'Preview';
    wrapper.appendChild(label);

    const title = document.createElement('h3');
    title.className = 'font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]';
    title.textContent = item ? item.title : 'Unified Search & Smart Assist';
    wrapper.appendChild(title);

    const desc = document.createElement('p');
    desc.className = 'text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed';
    desc.textContent = item
      ? item.summary
      : 'Type any studio, sub-tool, plain-English goal, or paste a URL, JSON, JWT, DOI, or hex color.';
    wrapper.appendChild(desc);

    if (item?._smart?.detectedPayload?.previewColor) {
      const swatch = document.createElement('div');
      swatch.className = 'h-12 w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155]';
      swatch.style.backgroundColor = item._smart.detectedPayload.previewColor;
      wrapper.appendChild(swatch);
    }

    if (item?._smart?.steps?.length) {
      const list = document.createElement('div');
      list.className = 'space-y-1.5 pt-2';
      for (const step of item._smart.steps) {
        const link = document.createElement('a');
        link.href = step.url.startsWith('/') ? step.url : '/';
        link.className = 'block text-xs font-medium text-[#2563EB] dark:text-[#3B82F6] hover:underline';
        link.textContent = `→ ${step.label}`;
        list.appendChild(link);
      }
      wrapper.appendChild(list);
    }

    previewEl.appendChild(wrapper);
  };

  const renderGroups = (groups: SearchGroup[], query: string): void => {
    resultsEl.textContent = '';
    flatOptions = [];

    for (const group of groups) {
      const section = document.createElement('div');
      section.className = 'space-y-1';

      const heading = document.createElement('div');
      heading.className = 'px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]';
      heading.textContent = group.label;
      section.appendChild(heading);

      for (const item of group.items) {
        const idx = flatOptions.length;
        flatOptions.push(item);
        const optId = `sq-opt-${idx}`;

        const row = document.createElement('a');
        row.id = optId;
        row.href = item.url.startsWith('/') ? item.url : '/';
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', String(idx === activeIndex));
        row.className =
          'block px-3 py-2.5 rounded-lg transition-colors sq-highlight ' +
          (idx === activeIndex
            ? 'bg-[#2563EB]/10 text-[#0F172A] dark:text-[#F8FAFC]'
            : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC]');

        const top = document.createElement('div');
        top.className = 'flex items-center justify-between gap-2 text-sm font-medium';
        const titleSpan = document.createElement('span');
        appendHighlightedText(titleSpan, item.title, query);
        top.appendChild(titleSpan);

        const metaSpan = document.createElement('span');
        metaSpan.className = 'text-xs text-[#64748B] dark:text-[#94A3B8] shrink-0';
        metaSpan.textContent = item.studio_name || item.category;
        top.appendChild(metaSpan);

        const sub = document.createElement('div');
        sub.className = 'text-xs text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5';
        appendHighlightedText(sub, item.summary, query);

        row.appendChild(top);
        row.appendChild(sub);

        row.addEventListener('mouseenter', () => {
          activeIndex = idx;
          syncActive();
        });
        row.addEventListener('click', () => {
          recordFrecency(item.id);
          const recent = readJsonList<{ url: string; title: string }>(RECENT_KEY).filter((r) => r.url !== item.url);
          recent.unshift({ url: item.url, title: item.title });
          writeJsonList(RECENT_KEY, recent.slice(0, 8));
        });

        section.appendChild(row);
      }

      resultsEl.appendChild(section);
    }

    if (flatOptions.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'p-6 text-center text-sm text-[#64748B] dark:text-[#94A3B8]';
      empty.textContent = 'No matches found. Try describing your goal in 3+ words or prefix with ? for Smart Assist.';
      resultsEl.appendChild(empty);
    }

    activeIndex = Math.min(activeIndex, Math.max(0, flatOptions.length - 1));
    syncActive();
  };

  const syncActive = (): void => {
    flatOptions.forEach((_, idx) => {
      const el = document.getElementById(`sq-opt-${idx}`);
      if (!el) return;
      const isSelected = idx === activeIndex;
      el.setAttribute('aria-selected', String(isSelected));
      el.classList.toggle('bg-[#2563EB]/10', isSelected);
      if (isSelected) {
        input.setAttribute('aria-activedescendant', el.id);
        el.scrollIntoView({ block: 'nearest' });
      }
    });
    renderPreview(flatOptions[activeIndex]);
  };

  const refresh = (): void => {
    const groups = controller.search(input.value);
    renderGroups(groups, input.value);
  };

  const openPalette = async (prefill = ''): Promise<void> => {
    dialog.hidden = false;
    await ensureLoaded();
    if (prefill) input.value = prefill;
    activeIndex = 0;
    refresh();
    input.focus();
  };

  const closePalette = (): void => {
    dialog.hidden = true;
  };

  document.getElementById('sq-open-search')?.addEventListener('click', () => openPalette());
  document.querySelectorAll('[data-open-search="true"]').forEach((el) => {
    el.addEventListener('click', () => openPalette());
  });
  document.querySelectorAll<HTMLElement>('[data-open-search-query]').forEach((el) => {
    el.addEventListener('click', () => openPalette(el.dataset.openSearchQuery || ''));
  });
  closeBtn?.addEventListener('click', closePalette);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) closePalette();
  });

  input.addEventListener('input', () => {
    activeIndex = 0;
    refresh();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatOptions.length > 0) {
        activeIndex = (activeIndex + 1) % flatOptions.length;
        syncActive();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatOptions.length > 0) {
        activeIndex = (activeIndex - 1 + flatOptions.length) % flatOptions.length;
        syncActive();
      }
    } else if (e.key === 'Enter') {
      const target = flatOptions[activeIndex];
      if (target && target.url.startsWith('/')) {
        e.preventDefault();
        recordFrecency(target.id);
        window.location.href = target.url;
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closePalette();
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (dialog.hidden) openPalette();
      else closePalette();
    }
  });
}

function initCategoryHashFilters(): void {
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-studio-card]'));
  const buttons = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-category-filter]'));
  if (cards.length === 0 || buttons.length === 0) return;

  const applyFilter = (): void => {
    const hash = (window.location.hash || '#all').toLowerCase();
    const mode = hash === '#local' || hash === '#local-only' ? 'local' : hash === '#batch' ? 'batch' : 'all';
    for (const card of cards) {
      const localOnly = card.dataset.localOnly === 'true';
      const supportsBatch = card.dataset.supportsBatch === 'true';
      const visible = mode === 'all' || (mode === 'local' && localOnly) || (mode === 'batch' && supportsBatch);
      card.hidden = !visible;
    }
    for (const btn of buttons) {
      const active = btn.dataset.categoryFilter === mode;
      btn.classList.toggle('border-[#2563EB]', active);
      btn.classList.toggle('text-[#2563EB]', active);
      btn.classList.toggle('font-semibold', active);
    }
  };

  window.addEventListener('hashchange', applyFilter);
  applyFilter();
}

function initStudioShell(): void {
  const shell = document.getElementById('sq-studio-shell');
  if (!shell) return;

  const slug = shell.dataset.studioSlug || '';
  const name = shell.dataset.studioName || '';
  const rawManifest = document.getElementById('sq-studio-manifest-data')?.textContent;
  const manifest = rawManifest ? JSON.parse(rawManifest) : null;
  let activeTab = shell.dataset.activeTab || '';
  let loadedFiles: File[] = [];

  // Remember Level 2 drawer state locally
  const drawer = document.getElementById('sq-detailed-drawer') as HTMLDetailsElement | null;
  if (drawer) {
    try {
      if (localStorage.getItem(DRAWER_KEY) === 'open') drawer.open = true;
      drawer.addEventListener('toggle', () => {
        localStorage.setItem(DRAWER_KEY, drawer.open ? 'open' : 'closed');
      });
    } catch {
      // Ignore
    }
  }

  // Persistent sub-tool rail (preserves loadedFiles in memory across tabs)
  const tabTitle = document.getElementById('sq-active-tab-title');
  const tabSummary = document.getElementById('sq-active-tab-summary');
  document.querySelectorAll<HTMLButtonElement>('[data-subtool-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.subtoolTab || activeTab;
      shell.dataset.activeTab = activeTab;
      document.querySelectorAll<HTMLButtonElement>('[data-subtool-tab]').forEach((b) => {
        const selected = b.dataset.subtoolTab === activeTab;
        b.setAttribute('aria-current', selected ? 'page' : 'false');
        b.classList.toggle('border-[#2563EB]', selected);
        b.classList.toggle('bg-[#2563EB]/10', selected);
        b.classList.toggle('text-[#2563EB]', selected);
        b.classList.toggle('font-semibold', selected);
      });
      const sub = manifest?.sub_tools?.find((s: any) => s.id === activeTab);
      if (sub) {
        if (tabTitle) tabTitle.textContent = sub.title;
        if (tabSummary) tabSummary.textContent = sub.summary;
      }
      const url = new URL(window.location.href);
      url.searchParams.set('tab', activeTab);
      window.history.replaceState({}, '', url.toString());
    });
  });

  // In-memory file tray
  const fileInput = document.getElementById('sq-file-input') as HTMLInputElement | null;
  const fileTray = document.getElementById('sq-file-tray');
  const renderFileTray = (): void => {
    if (!fileTray) return;
    fileTray.textContent = loadedFiles.length
      ? `In memory (${loadedFiles.length}): ${loadedFiles.map((f) => f.name).join(', ')}`
      : '';
  };
  fileInput?.addEventListener('change', () => {
    loadedFiles = Array.from(fileInput.files || []);
    renderFileTray();
  });

  // 1-click Load Sample
  const loadSample = (): void => {
    const sampleFile = new File(['Solviqua sample workspace payload'], `${slug || 'studio'}-sample.txt`, {
      type: 'text/plain',
    });
    loadedFiles = [sampleFile];
    renderFileTray();
  };
  document.getElementById('sq-load-sample')?.addEventListener('click', loadSample);
  document.querySelectorAll('[data-guide-load-sample="true"]').forEach((el) => {
    el.addEventListener('click', loadSample);
  });

  // Preset selection + Run Action + Interactive Output Stage + Cmd+Enter shortcut
  let selectedPreset = 'balanced';
  const presetBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-preset-id]'));
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedPreset = btn.dataset.presetId || 'balanced';
      presetBtns.forEach((other) => {
        const active = other.dataset.presetId === selectedPreset;
        other.classList.toggle('border-[#2563EB]', active);
        other.classList.toggle('bg-[#2563EB]/8', active);
      });
    });
  });

  const runBtn = document.getElementById('sq-run-primary') as HTMLButtonElement | null;
  const outputStage = document.getElementById('sq-result-output');
  const outputBody = document.getElementById('sq-result-body');
  const copyBtn = document.getElementById('sq-copy-output');
  const downloadBtn = document.getElementById('sq-download-output');
  let lastOutputText = '';

  const runPrimaryAction = (): void => {
    if (!outputStage || !outputBody) return;
    outputStage.hidden = false;
    if (loadedFiles.length === 0) {
      lastOutputText = 'Drop at least one file above or click Load Sample to try this tab first.';
      outputBody.textContent = lastOutputText;
      return;
    }
    const subTitle = tabTitle?.textContent || name || 'Studio action';
    lastOutputText = `Prepared "${subTitle}" on ${loadedFiles.length} ${loadedFiles.length === 1 ? 'file' : 'files'} (${loadedFiles.map((f) => f.name).join(', ')}) using the ${selectedPreset} preset.`;
    outputBody.textContent = lastOutputText;
  };

  runBtn?.addEventListener('click', runPrimaryAction);
  copyBtn?.addEventListener('click', async () => {
    if (!lastOutputText || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(lastOutputText);
      copyBtn.textContent = 'Copied';
      setTimeout(() => {
        copyBtn.textContent = 'Copy';
      }, 1400);
    } catch {
      // Ignore restricted clipboard
    }
  });
  downloadBtn?.addEventListener('click', () => {
    if (!lastOutputText) return;
    const prefixInput = document.getElementById('sq-opt-prefix') as HTMLInputElement | null;
    const prefix = (prefixInput?.value || 'solviqua-output').replace(/[^a-zA-Z0-9._-]+/g, '-');
    const blob = new Blob([lastOutputText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${prefix}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      runPrimaryAction();
    }
  });

  // Pin studio button
  const pinBtn = document.getElementById('sq-pin-studio');
  pinBtn?.addEventListener('click', () => {
    const current = readJsonList<{ slug: string; name: string }>(PINNED_KEY);
    const exists = current.some((p) => p.slug === slug);
    const next = exists ? current.filter((p) => p.slug !== slug) : [{ slug, name }, ...current].slice(0, 8);
    writeJsonList(PINNED_KEY, next);
    pinBtn.textContent = exists ? 'Pin Studio' : 'Pinned';
  });

  // Floating 3-page Corner Guide widget (? shortcut + first-visit pulse)
  const guideToggle = document.getElementById('sq-guide-toggle');
  const guidePanel = document.getElementById('sq-guide-panel');
  const guideClose = document.getElementById('sq-guide-close');
  if (guideToggle && guidePanel) {
    try {
      if (!localStorage.getItem(GUIDE_SEEN_KEY)) {
        guideToggle.classList.add('sq-guide-pulse');
      }
    } catch {
      // Ignore
    }

    const setOpen = (open: boolean): void => {
      guidePanel.hidden = !open;
      guideToggle.setAttribute('aria-expanded', String(open));
      if (open) {
        guideToggle.classList.remove('sq-guide-pulse');
        try {
          localStorage.setItem(GUIDE_SEEN_KEY, '1');
        } catch {
          // Ignore
        }
      }
    };

    guideToggle.addEventListener('click', () => setOpen(Boolean(guidePanel.hidden)));
    guideClose?.addEventListener('click', () => setOpen(false));

    document.querySelectorAll<HTMLButtonElement>('[data-guide-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const idx = tabBtn.dataset.guideTab;
        document.querySelectorAll<HTMLButtonElement>('[data-guide-tab]').forEach((b) => {
          const active = b.dataset.guideTab === idx;
          b.setAttribute('aria-selected', String(active));
          b.classList.toggle('border-[#2563EB]', active);
          b.classList.toggle('text-[#2563EB]', active);
          b.classList.toggle('border-transparent', !active);
        });
        document.querySelectorAll<HTMLElement>('[data-guide-page]').forEach((page) => {
          page.hidden = page.dataset.guidePage !== idx;
        });
      });
    });

    document.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (!typing && e.key === '?') {
        e.preventDefault();
        setOpen(Boolean(guidePanel.hidden));
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initSettingsAndTheme();
  initUnifiedSearchPalette();
  initCategoryHashFilters();
  initStudioShell();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }
});
