import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { type CategoryMeta, type LangCode, type ToolSpec } from '../lib/catalog';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface AssistResponse {
  language: string;
  direction: 'ltr' | 'rtl';
  reply: string;
  error_code?: string | null;
  diagnosis: { title: string; explanation: string; steps: string[]; companion_tool_id?: string } | null;
  recommended_tools: ToolSpec[];
  recommended_categories: CategoryMeta[];
  workflow?: Array<{ step: string; tool_id: string; title: string; action: string }>;
}

interface AssistDrawerProps {
  open: boolean;
  lang: LangCode;
  initialPrompt?: string;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

const SAMPLE_PROMPTS = [
  'Audit my website SEO and security headers',
  'image compress karna hai',
  'أريد فحص تباين الألوان WCAG',
  'Why was 127.0.0.1 blocked?',
];

export const AssistDrawer: React.FC<AssistDrawerProps> = ({ open, lang, initialPrompt, onClose, onNavigate }) => {
  const [query, setQuery] = useState(initialPrompt || '');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AssistResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap(drawerRef, open, onClose);

  const submitMessage = async (msg: string) => {
    const clean = msg.trim();
    if (!clean) return;
    setQuery(clean);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: clean, lang }),
      });
      if (!res.ok) throw new Error('Assist service returned an error');
      const data = (await res.json()) as AssistResponse;
      setResponse(data);
    } catch {
      setError('Unable to reach Solviqua Assist right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && initialPrompt && initialPrompt.trim()) {
      void submitMessage(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPrompt]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitMessage(query);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="solviqua-assist-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={drawerRef}
        className="w-full max-w-md h-full sq-glass-strong border-s border-slate-900/12 dark:border-blue-300/18 flex flex-col p-6"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-900/12 dark:border-blue-300/18">
          <div>
            <h2
              id="solviqua-assist-title"
              className="font-display text-lg font-bold text-[#0B1326] dark:text-white flex items-center gap-2"
            >
              <Sparkles aria-hidden="true" className="w-4 h-4 text-[#1D4ED8] dark:text-[#93C5FD]" />
              <span>Solviqua Assist</span>
            </h2>
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
              EN · AR · UR · ES · FR
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Solviqua Assist"
            className="p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-5 space-y-5" aria-live="polite">
          {!response && !loading && !error && (
            <div className="space-y-4">
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                Describe a task or paste an error code in any supported language.
              </p>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Examples</div>
                <div className="flex flex-col gap-2">
                  {SAMPLE_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void submitMessage(prompt)}
                      className="sq-pressable text-start rounded-2xl border border-slate-900/15 dark:border-blue-300/18 bg-white/60 dark:bg-[#060C1A]/55 px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-200 hover:border-[#60A5FA] cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {loading && <p className="text-sm text-slate-700 dark:text-slate-300">Analyzing intent across 600 tools…</p>}
          {error && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          {response && !loading && (
            <div dir={response.direction} className="space-y-5">
              <p className="text-sm font-medium text-[#0B1326] dark:text-white leading-relaxed">{response.reply}</p>

              {response.diagnosis && (
                <div className="rounded-2xl border border-amber-600/45 bg-amber-500/10 p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">{response.diagnosis.title}</div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">{response.diagnosis.explanation}</p>
                  <ul className="list-disc ps-4 text-xs text-slate-800 dark:text-slate-200 space-y-1">
                    {response.diagnosis.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                  {response.diagnosis.companion_tool_id && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate(`/tool/${response.diagnosis?.companion_tool_id}`);
                      }}
                      className="sq-pressable sq-btn-primary mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <span>Open Fix</span>
                      <ArrowRight aria-hidden="true" className="w-3.5 h-3.5 rtl-flip" />
                    </button>
                  )}
                </div>
              )}

              {response.workflow && response.workflow.length > 1 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Recommended Multi-Step Workflow</div>
                  <div className="space-y-2">
                    {response.workflow.map((wf) => (
                      <button
                        key={`${wf.step}-${wf.tool_id}`}
                        type="button"
                        onClick={() => {
                          if (wf.tool_id) {
                            onClose();
                            onNavigate(`/tool/${wf.tool_id}`);
                          }
                        }}
                        className="sq-pressable w-full text-start rounded-2xl border border-slate-900/15 dark:border-blue-300/18 bg-white/60 dark:bg-[#060C1A]/55 p-3 hover:border-[#60A5FA] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-semibold text-[#0B1326] dark:text-white">
                            Step {wf.step}: {wf.title}
                          </div>
                          <div className="text-[11px] text-slate-700 dark:text-slate-300 mt-0.5">{wf.action}</div>
                        </div>
                        <ArrowRight aria-hidden="true" className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#93C5FD] shrink-0 rtl-flip" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {response.recommended_tools.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Matching Live Workspaces</div>
                  {response.recommended_tools.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate(`/tool/${tool.id}`);
                      }}
                      className="sq-pressable w-full text-start rounded-2xl border border-slate-900/15 dark:border-blue-300/18 bg-white/60 dark:bg-[#060C1A]/55 p-3.5 hover:border-[#60A5FA] flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#0B1326] dark:text-white">{tool.name}</div>
                        <div className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">{tool.shortPitch}</div>
                      </div>
                      <ArrowRight aria-hidden="true" className="w-4 h-4 text-[#1D4ED8] dark:text-[#93C5FD] shrink-0 rtl-flip" />
                    </button>
                  ))}
                </div>
              )}

              {response.recommended_categories.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Matching Categories</div>
                  {response.recommended_categories.map((cat) => (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate(`/category/${cat.slug}`);
                      }}
                      className="sq-pressable w-full text-start rounded-2xl border border-slate-900/15 dark:border-blue-300/18 bg-white/60 dark:bg-[#060C1A]/55 p-3.5 hover:border-[#60A5FA] cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-[#0B1326] dark:text-white">{cat.name}</div>
                      <div className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">{cat.tagline}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="pt-4 border-t border-slate-900/12 dark:border-blue-300/18 flex gap-2">
          <label htmlFor="assist-query-input" className="sr-only">
            Ask Solviqua Assist
          </label>
          <input
            id="assist-query-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Describe a task or error code..."
            required
            className="flex-1 rounded-xl border border-slate-900/18 dark:border-blue-300/20 bg-white/85 dark:bg-[#060C1A]/85 px-3.5 py-2.5 text-sm text-[#0B1326] dark:text-white placeholder:text-slate-600 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
          <button
            type="submit"
            disabled={loading}
            className="sq-pressable sq-btn-primary px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            Ask
          </button>
        </form>
      </div>
    </div>
  );
};
