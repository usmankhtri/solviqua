import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, Pin, ChevronDown, ArrowRight, Copy, Check, Download } from 'lucide-react';
import type { StudioManifest } from '../lib/platformTypes';
import { CornerGuide } from './CornerGuide';

interface StudioShellProps {
  studio: StudioManifest;
  initialTab?: string;
  isPinned: boolean;
  onTogglePin: (slug: string, name: string) => void;
  onNavigate: (path: string) => void;
}

interface MountedStudioHandle {
  setTab: (tabId: string) => void;
  loadSample: () => Promise<void>;
  destroy: () => void;
}

declare global {
  interface Window {
    SolviquaStudios?: Record<
      string,
      {
        mount: (
          container: HTMLElement,
          ctx: {
            activeTab: string;
            onTabChange?: (tabId: string) => void;
            registerLoadSample?: (fn: () => Promise<void>) => void;
          },
        ) => MountedStudioHandle;
      }
    >;
  }
}

const DRAWER_KEY = 'solviqua_detailed_open';

export const StudioShell: React.FC<StudioShellProps> = ({
  studio,
  initialTab,
  isPinned,
  onTogglePin,
  onNavigate,
}) => {
  const [activeTabId, setActiveTabId] = useState(
    initialTab && studio.sub_tools.some((t) => t.id === initialTab)
      ? initialTab
      : studio.sub_tools[0]?.id || '',
  );
  const [filesInMemory, setFilesInMemory] = useState<File[]>([]);
  const [selectedPreset, setSelectedPreset] = useState('balanced');
  const [detailedOpen, setDetailedOpen] = useState(() => {
    try {
      return localStorage.getItem(DRAWER_KEY) === 'open';
    } catch {
      return false;
    }
  });
  const [outputPrefix, setOutputPrefix] = useState('solviqua-output');
  const [stripMeta, setStripMeta] = useState(false);
  const [outputText, setOutputText] = useState('');
  const [copied, setCopied] = useState(false);

  // Generic studio-agnostic bundle host for any studio providing `static/studios/<slug>.js`
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<MountedStudioHandle | null>(null);
  const customSampleRef = useRef<(() => Promise<void>) | null>(null);
  const hasClientBundle = Boolean(studio.client_bundle_url);

  useEffect(() => {
    if (initialTab && studio.sub_tools.some((t) => t.id === initialTab)) {
      setActiveTabId(initialTab);
    }
  }, [initialTab, studio.sub_tools]);

  useEffect(() => {
    if (!hasClientBundle || !studio.client_bundle_url || !hostRef.current) return;
    let cancelled = false;

    const mountBundle = () => {
      if (cancelled || !hostRef.current) return;
      const entry = window.SolviquaStudios?.[studio.slug];
      if (!entry) return;
      handleRef.current?.destroy();
      handleRef.current = entry.mount(hostRef.current, {
        activeTab: activeTabId,
        onTabChange: (tabId) => setActiveTabId(tabId),
        registerLoadSample: (fn) => {
          customSampleRef.current = fn;
        },
      });
    };

    if (window.SolviquaStudios?.[studio.slug]) {
      mountBundle();
    } else {
      const existing = document.querySelector<HTMLScriptElement>(`script[data-sq-studio="${studio.slug}"]`);
      if (existing) {
        existing.addEventListener('load', mountBundle, { once: true });
      } else {
        const script = document.createElement('script');
        script.src = studio.client_bundle_url;
        script.async = true;
        script.dataset.sqStudio = studio.slug;
        script.addEventListener('load', mountBundle, { once: true });
        document.body.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      handleRef.current?.destroy();
      handleRef.current = null;
      customSampleRef.current = null;
    };
  }, [hasClientBundle, studio.client_bundle_url, studio.slug]);

  useEffect(() => {
    handleRef.current?.setTab(activeTabId);
  }, [activeTabId]);

  const activeSub = studio.sub_tools.find((s) => s.id === activeTabId) || studio.sub_tools[0];

  const presets =
    studio.presets && studio.presets.length > 0
      ? studio.presets.slice(0, 3)
      : [
          { id: 'balanced', label: 'Balanced', hint: 'Clean defaults for everyday use' },
          { id: 'compact', label: 'Compact', hint: 'Smaller output for fast sharing' },
          { id: 'archival', label: 'Highest Clarity', hint: 'Preserve full original fidelity' },
        ];

  const handleTabSwitch = (id: string) => {
    setActiveTabId(id);
    setOutputText('');
    const url = new URL(window.location.href);
    url.searchParams.set('tab', id);
    window.history.replaceState({}, '', url.toString());
  };

  const handleLoadSample = () => {
    if (customSampleRef.current) {
      void customSampleRef.current();
      return;
    }
    const sample = new File(['Solviqua sample studio payload'], `${studio.slug}-sample.txt`, {
      type: 'text/plain',
    });
    setFilesInMemory([sample]);
    setOutputText(`Loaded sample file into memory (${sample.name}). Switch tabs freely without re-uploading.`);
  };

  const handleToggleDrawer = () => {
    setDetailedOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(DRAWER_KEY, next ? 'open' : 'closed');
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleRun = useCallback(() => {
    if (hasClientBundle) return;
    if (filesInMemory.length === 0) {
      setOutputText('Drop at least one file above or click Load Sample to try this tab first.');
      return;
    }
    setOutputText(
      `Prepared "${activeSub?.title || studio.name}" on ${filesInMemory.length} ${filesInMemory.length === 1 ? 'file' : 'files'} (${filesInMemory.map((f) => f.name).join(', ')}) using the ${selectedPreset} preset.`,
    );
  }, [activeSub?.title, filesInMemory, hasClientBundle, selectedPreset, studio.name]);

  useEffect(() => {
    if (hasClientBundle) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRun();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleRun, hasClientBundle]);

  const handleCopy = async () => {
    if (!outputText || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore restricted clipboard
    }
  };

  const handleDownload = () => {
    if (!outputText) return;
    const safePrefix = (outputPrefix || 'solviqua-output').replace(/[^a-zA-Z0-9._-]+/g, '-');
    const blob = new Blob([outputText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safePrefix}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      {/* Clean Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)]">
        <div className="space-y-1.5">
          <nav aria-label="Breadcrumb" className="text-xs text-[#64748B] dark:text-[#94A3B8] flex items-center gap-2">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="hover:text-[#0F172A] dark:hover:text-white"
            >
              Home
            </a>
            <span>/</span>
            <a
              href={studio.primary_category_url}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(studio.primary_category_url);
              }}
              className="hover:text-[#0F172A] dark:hover:text-white"
            >
              {studio.primary_category_name}
            </a>
            <span>/</span>
            <span className="text-[#0F172A] dark:text-[#F8FAFC]">{studio.name}</span>
          </nav>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#0F172A] dark:text-[#F8FAFC]">
            {studio.name}
          </h1>
          <p className="text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1]">{studio.tagline}</p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <span className="text-xs text-[#64748B] dark:text-[#93C5FD]">
            {studio.local_only ? 'Private · On your device' : 'Cloud assisted'}
          </span>
          <button
            type="button"
            onClick={() => onTogglePin(studio.slug, studio.name)}
            className="h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] bg-[#FFFFFF] dark:bg-[#0A1728] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#2563EB] dark:hover:border-[#60A5FA] inline-flex items-center gap-1.5 transition-colors"
          >
            <Pin className="w-3.5 h-3.5" />
            <span>{isPinned ? 'Pinned' : 'Pin Studio'}</span>
          </button>
        </div>
      </div>

      {/* Two-Level Giant Studio Shell */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Persistent Sub-Tool Rail */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] mb-2.5 hidden lg:block px-2">
            Studio Tabs
          </div>
          <nav aria-label="Studio sub-tools" className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {studio.sub_tools.map((sub) => {
              const active = sub.id === activeTabId;
              return (
                <button
                  key={sub.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleTabSwitch(sub.id)}
                  className={`shrink-0 text-start px-3.5 py-2.5 rounded-lg border text-sm transition-colors ${
                    active
                      ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/10 text-[#2563EB] dark:text-[#93C5FD] font-semibold'
                      : 'border-transparent hover:bg-[#F1F5F9] dark:hover:bg-[#0F1D32] text-[#334155] dark:text-[#CBD5E1]'
                  }`}
                >
                  {sub.title}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Level-1 Primary Canvas + Level-2 Detailed Options + Interactive Output Stage */}
        <section className="lg:col-span-9 space-y-6">
          <div className="rounded-2xl sq-surface p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display font-semibold text-xl text-[#0F172A] dark:text-[#F8FAFC]">
                  {activeSub?.title || studio.name}
                </h2>
                {activeSub?.summary && (
                  <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">{activeSub.summary}</p>
                )}
              </div>
              {!hasClientBundle && (
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#F8FAFC] dark:bg-[#0F1D32] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] transition-colors"
                >
                  {studio.sample_label || 'Load Sample'}
                </button>
              )}
            </div>

            {hasClientBundle ? (
              <div ref={hostRef} className="min-h-[260px]" />
            ) : (
              <>
                {/* Spacious Drop / Input Zone */}
                <label className="block rounded-xl border-2 border-dashed border-[#CBD5E1] dark:border-[rgba(148,163,184,0.26)] bg-[#F8FAFC] dark:bg-[#060C1A]/60 p-8 sm:p-10 text-center space-y-2 hover:border-[#2563EB] dark:hover:border-[#60A5FA] cursor-pointer transition-colors">
                  <input
                    type="file"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      const list = Array.from(e.target.files || []);
                      setFilesInMemory(list);
                    }}
                  />
                  <Upload className="w-6 h-6 mx-auto text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                  <span className="block font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">
                    Drop files here or browse from your device
                  </span>
                  <span className="block text-sm text-[#64748B] dark:text-[#94A3B8]">
                    Your loaded files stay in memory as you move across tabs in this studio.
                  </span>
                  {filesInMemory.length > 0 && (
                    <div className="pt-2 text-xs font-mono text-[#2563EB] dark:text-[#93C5FD]">
                      In memory ({filesInMemory.length}): {filesInMemory.map((f) => f.name).join(', ')}
                    </div>
                  )}
                </label>

                {/* 3 Plain-Language Visual Presets */}
                <div className="space-y-2.5">
                  <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Quick Presets</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {presets.map((preset) => {
                      const active = selectedPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setSelectedPreset(preset.id)}
                          className={`text-start p-4 rounded-xl border transition-colors ${
                            active
                              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/8'
                              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#F8FAFC] dark:bg-[#0F1D32]/60 hover:border-[#2563EB] dark:hover:border-[#60A5FA]'
                          }`}
                        >
                          <span className="block text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                            {preset.label}
                          </span>
                          <span className="block text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">{preset.hint}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Always-Visible High-Stakes Notice (Never hidden inside Level 2) */}
                {!studio.local_only && (
                  <div className="p-3.5 rounded-xl sq-callout text-xs text-[#0F172A] dark:text-[#F8FAFC]">
                    <strong>Cloud-assisted processing:</strong> Files for this tab are encrypted in transit and deleted automatically right after your download finishes.
                  </div>
                )}

                {/* Level 2: Clearly Labeled Expandable Drawer */}
                <div className="rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] bg-[#F8FAFC] dark:bg-[#0F1D32]/50">
                  <button
                    type="button"
                    aria-expanded={detailedOpen}
                    onClick={handleToggleDrawer}
                    className="w-full px-4 py-3.5 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] flex items-center justify-between"
                  >
                    <span>Quality &amp; output options</span>
                    <ChevronDown className={`w-4 h-4 text-[#64748B] transition-transform ${detailedOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {detailedOpen && (
                    <div className="px-4 pb-4 pt-3 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.14)] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <label className="block space-y-1.5">
                        <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Output filename prefix</span>
                        <input
                          type="text"
                          value={outputPrefix}
                          onChange={(e) => setOutputPrefix(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#0A1728] text-sm text-[#0F172A] dark:text-[#F8FAFC]"
                        />
                      </label>
                      <label className="flex items-center gap-2.5 pt-6">
                        <input
                          type="checkbox"
                          checked={stripMeta}
                          onChange={(e) => setStripMeta(e.target.checked)}
                          className="rounded border-[#CBD5E1]"
                        />
                        <span className="text-xs text-[#334155] dark:text-[#CBD5E1]">Remove hidden file metadata on export</span>
                      </label>
                    </div>
                  )}
                </div>

                {/* 1 High-Contrast Primary Action Button */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Shortcut: <kbd className="font-mono px-1.5 py-0.5 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)]">⌘Enter</kbd> to run
                  </span>
                  <button
                    type="button"
                    onClick={handleRun}
                    className="h-11 px-6 rounded-lg sq-btn-primary text-sm font-semibold"
                  >
                    Run Action
                  </button>
                </div>

                {/* Dedicated Interactive Output Stage */}
                {outputText && (
                  <div aria-live="polite" className="rounded-xl sq-surface-alt p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]">Output Preview</h3>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleCopy}
                          className="h-8 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] inline-flex items-center gap-1.5"
                        >
                          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownload}
                          className="h-8 px-3 rounded-lg sq-btn-primary text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">{outputText}</p>
                  </div>
                )}
              </>
            )}
          </div>

          {studio.workflow_links && studio.workflow_links.length > 0 && (
            <div className="rounded-xl sq-surface p-5 flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-[#334155] dark:text-[#CBD5E1]">Continue with a related studio:</span>
              <div className="flex flex-wrap gap-4">
                {studio.workflow_links.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(link.url);
                    }}
                    className="font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
                  >
                    <span>{link.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <CornerGuide studioName={studio.name} pages={studio.guide_pages} onLoadSample={handleLoadSample} />
    </div>
  );
};
