import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  Maximize2,
  Pin,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import {
  ALL_TOOLS,
  CATEGORIES,
  type StepControl,
  type ToolSpec,
} from '../lib/catalog';
import { autoFixContrast, computeContrastRatio } from '../lib/engine';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { GlidingSegmented } from './Pages';
import { PrismTelemetryLoader, type TelemetrySnapshot } from './PrismTelemetryLoader';
import { useToast } from './ToastProvider';

interface ToolWorkspaceProps {
  tool: ToolSpec;
  handoffId?: string | null;
  isPinned: boolean;
  onTogglePin: (tool: ToolSpec) => void;
  onNavigate: (path: string) => void;
  onAskAssist: (prompt: string) => void;
}

export const ToolWorkspace: React.FC<ToolWorkspaceProps> = ({
  tool,
  handoffId,
  isPinned,
  onTogglePin,
  onNavigate,
  onAskAssist,
}) => {
  const { pushToast } = useToast();
  const category = useMemo(() => CATEGORIES.find((c) => c.slug === tool.category)!, [tool.category]);
  const companions = useMemo(
    () => tool.companionIds.map((id) => ALL_TOOLS.find((t) => t.id === id)).filter(Boolean) as ToolSpec[],
    [tool.companionIds]
  );

  const initialValues = useMemo(() => {
    const map: Record<string, string | number> = {};
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        if (ctrl.defaultValue !== undefined) map[ctrl.name] = ctrl.defaultValue;
      }
    }
    for (const ctrl of tool.fineTune) {
      if (ctrl.defaultValue !== undefined) map[ctrl.name] = ctrl.defaultValue;
    }
    return map;
  }, [tool]);

  const [values, setValues] = useState<Record<string, string | number>>(initialValues);
  const [activeStep, setActiveStep] = useState(0);
  const [fineTuneOpen, setFineTuneOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: number;
    mime: string;
    base64: string;
    previewUri?: string;
  } | null>(null);
  const [handoffBanner, setHandoffBanner] = useState<{
    source_tool_id: string;
    summary: string;
    file_name?: string;
  } | null>(null);
  const [freshRun, setFreshRun] = useState(false);
  const [iframeViewport, setIframeViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [svgSurface, setSvgSurface] = useState<'dark' | 'light'>('dark');
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const isCacheableTool = useMemo(
    () =>
      [
        'technical_seo_auditors',
        'seo_research_growth',
        'deep_research',
        'web_intelligence',
        'cybersecurity_network',
        'devops_cloud',
      ].includes(tool.category),
    [tool.category]
  );

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [finalSnap, setFinalSnap] = useState<TelemetrySnapshot | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  const eventSourceRef = useRef<EventSource | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lightboxRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap(lightboxRef, Boolean(lightboxSrc), () => setLightboxSrc(null));

  useEffect(() => {
    setValues(initialValues);
    setActiveStep(0);
    setSelectedFile(null);
    setTelemetry(null);
    setFinalSnap(null);
    setIsRunning(false);
    setFreshRun(false);
    setIframeViewport('desktop');
    setLightboxSrc(null);
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  }, [tool.id, initialValues]);

  useEffect(() => {
    if (!handoffId) {
      setHandoffBanner(null);
      return;
    }
    fetch(`/api/handoff/${encodeURIComponent(handoffId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setHandoffBanner({
          source_tool_id: data.source_tool_id,
          summary: data.summary,
          file_name: data.file_name || undefined,
        });
        if (data.file_name && data.file_base64) {
          const mime = String(data.file_mime || 'application/octet-stream');
          setSelectedFile({
            name: String(data.file_name),
            size: Number(data.file_size || 0),
            mime,
            base64: String(data.file_base64),
            previewUri: mime.startsWith('image/') ? `data:${mime};base64,${String(data.file_base64)}` : undefined,
          });
        }
        if (typeof data.text_payload === 'string' && data.text_payload.trim()) {
          const textCtrl = tool.steps
            .flatMap((s) => s.controls)
            .find((c) => c.kind === 'prompt_box' || c.kind === 'text_input');
          if (textCtrl) {
            setValues((prev) => ({ ...prev, [textCtrl.name]: data.text_payload }));
          }
        }
      })
      .catch(() => {});
  }, [handoffId, tool.steps]);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  const updateField = (name: string, value: string | number) => {
    setValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileLoad = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = typeof reader.result === 'string' ? reader.result : '';
      const base64 = resultStr.includes(',') ? resultStr.split(',')[1] : '';
      setSelectedFile({
        name: file.name,
        size: file.size,
        mime: file.type || 'application/octet-stream',
        base64,
        previewUri: file.type.startsWith('image/') ? resultStr : undefined,
      });
      pushToast('File staged', `${file.name} (${file.size.toLocaleString()} B)`, 'success');
    };
    reader.readAsDataURL(file);
  };

  const startJob = async () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setFinalSnap(null);
    setIsRunning(true);

    const payload: Record<string, unknown> = { ...values, fresh_run: freshRun };
    if (handoffId) {
      payload.handoff_id = handoffId;
    }
    if (selectedFile) {
      payload.file_name = selectedFile.name;
      payload.file_mime = selectedFile.mime;
      payload.file_base64 = selectedFile.base64;
    }

    try {
      const res = await fetch(`/api/tool/${tool.id}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.job_id) {
        const errObj =
          typeof data?.error === 'object' && data.error !== null
            ? data.error
            : {
                code: `HTTP_${res.status}`,
                message: typeof data?.error === 'string' ? data.error : 'Request validation failed.',
                hint: 'Review your inputs or load a working sample preset.',
                field: '',
                retryable: true,
                companion_tool_id: '',
                recoverable: true,
              };
        const failedSnap: TelemetrySnapshot = {
          id: 'validation',
          tool_id: tool.id,
          status: 'failed',
          stage: 'validation',
          progress: 0,
          stage_label: 'Input Validation Guard',
          tip: errObj.hint || 'Fix the highlighted input and try again.',
          elapsed_ms: 0,
          bytes_processed: 0,
          throughput_bps: 0,
          stages: [],
          artifacts: [],
          result: null,
          error: {
            code: String(errObj.code || 'VALIDATION_ERROR'),
            message: String(errObj.message || 'Invalid input provided.'),
            hint: String(errObj.hint || 'Check input format and try again.'),
            field: String(errObj.field || ''),
            retryable: Boolean(errObj.retryable ?? true),
            companion_tool_id: String(errObj.companion_tool_id || ''),
            recoverable: true,
          },
        };
        setTelemetry(failedSnap);
        setFinalSnap(failedSnap);
        setIsRunning(false);
        return;
      }

      const es = new EventSource(data.stream_url);
      eventSourceRef.current = es;

      const handleSnapshot = (ev: MessageEvent) => {
        const snap = JSON.parse(ev.data) as TelemetrySnapshot;
        setTelemetry(snap);
        if (snap.status === 'completed' || snap.status === 'failed' || snap.status === 'cancelled') {
          es.close();
          eventSourceRef.current = null;
          setIsRunning(false);
          setFinalSnap(snap);
        }
      };

      ['snapshot', 'started', 'progress', 'completed', 'failed', 'cancelled'].forEach((evt) => {
        es.addEventListener(evt, handleSnapshot as EventListener);
      });

      es.onerror = async () => {
        es.close();
        eventSourceRef.current = null;
        try {
          const poll = (await fetch(data.poll_url).then((r) => r.json())) as TelemetrySnapshot;
          setTelemetry(poll);
          if (poll.status === 'completed' || poll.status === 'failed' || poll.status === 'cancelled') {
            setIsRunning(false);
            setFinalSnap(poll);
          }
        } catch {
          setIsRunning(false);
        }
      };
    } catch {
      setIsRunning(false);
    }
  };

  const cancelJob = async () => {
    if (!telemetry?.id) return;
    await fetch(`/api/job/${telemetry.id}/cancel`, { method: 'POST' });
    pushToast('Cancellation requested', 'Stopping active workspace stream.', 'warn');
  };

  const triggerHandoff = async (targetToolId: string) => {
    if (!finalSnap?.id) return;
    const res = await fetch(`/api/job/${finalSnap.id}/handoff`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_tool_id: targetToolId }),
    });
    const data = await res.json();
    if (data.redirect_url) {
      pushToast('Handoff ready', 'Opening companion workspace with staged output.', 'success');
      onNavigate(data.redirect_url);
    }
  };

  // Real-time live preview math for `wcag_token_studio` live_workbench
  const liveWcag = useMemo(() => {
    if (tool.id !== 'wcag_token_studio') return null;
    try {
      const fg = String(values.foreground || '#93C5FD');
      const bg = String(values.background || '#060C1A');
      const accent = String(values.accent || '#2563EB');
      const target = String(values.target_level || 'AA') === 'AAA' ? 7.0 : 4.5;
      const ratio = computeContrastRatio(fg, bg);
      const fix = autoFixContrast(fg, bg, target);
      return { fg, bg, accent, target, ratio, ...fix };
    } catch {
      return null;
    }
  }, [tool.id, values]);

  const spotlightDetection = useMemo(() => {
    if (tool.uiMode !== 'spotlight_bar') return null;
    const spotlightCtrl = tool.steps.flatMap((s) => s.controls).find((c) => c.kind === 'spotlight_input');
    const raw = String(values[spotlightCtrl?.name || 'url'] ?? values.url ?? '').trim();
    if (!raw) return null;
    const low = raw.toLowerCase();
    if (low.includes('127.0.0.1') || low.includes('localhost') || low.includes('169.254.169.254')) {
      return { tone: 'warn' as const, label: 'Private / local host detected — SSRF guard will inspect & block' };
    }
    if (low.includes('youtube.com') || low.includes('youtu.be')) {
      return { tone: 'blue' as const, label: 'YouTube URL detected' };
    }
    if (/^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/i.test(raw) || low.includes('doi.org/')) {
      return { tone: 'blue' as const, label: 'DOI detected' };
    }
    if (low.includes('google.com') || low.includes('duckduckgo.com')) {
      return { tone: 'blue' as const, label: 'Minimal search portal detected — context-adjusted scoring active' };
    }
    if (/^https?:\/\//i.test(raw)) {
      return { tone: 'blue' as const, label: 'Public URL detected — ready for inspection' };
    }
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(raw)) {
      return { tone: 'blue' as const, label: 'Domain detected' };
    }
    return { tone: 'blue' as const, label: 'Topic / query detected' };
  }, [tool.uiMode, tool.steps, values]);

  const renderControl = (ctrl: StepControl) => {
    const val = values[ctrl.name] ?? ctrl.defaultValue ?? '';

    if (ctrl.kind === 'visual_cards') {
      return (
        <div key={ctrl.name} className="space-y-3">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">{ctrl.label}</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {(ctrl.options || []).map((opt) => {
              const active = String(val) === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateField(ctrl.name, opt.value)}
                  className={`sq-pressable text-start rounded-2xl p-4 border cursor-pointer ${
                    active
                      ? 'sq-specular-frame border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 dark:bg-[#2563EB]/20 shadow-sm'
                      : 'sq-well hover:border-[#60A5FA]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#0B1326] dark:text-white">{opt.label}</span>
                    <span
                      aria-hidden="true"
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#2563EB] text-white' : 'border border-slate-400/40 text-transparent'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                  </div>
                  {opt.description && (
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{opt.description}</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (ctrl.kind === 'swatch_pills') {
      return (
        <div key={ctrl.name} className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">{ctrl.label}</div>
          <div className="flex flex-wrap gap-2.5">
            {(ctrl.options || []).map((opt) => {
              const active = String(val) === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateField(ctrl.name, opt.value)}
                  className={`sq-pressable inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/14 text-[#0B1326] dark:text-white'
                      : 'border-slate-900/10 dark:border-blue-300/15 bg-white/50 dark:bg-[#060C1A]/50 text-slate-600 dark:text-slate-300 hover:border-[#60A5FA]/60'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 ring-1 ring-white/30"
                    style={{ backgroundColor: opt.swatch || opt.value }}
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (ctrl.kind === 'chip_select' || ctrl.kind === 'toggle_pills') {
      return (
        <div key={ctrl.name} className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">{ctrl.label}</div>
          <div className="flex flex-wrap gap-2">
            {(ctrl.options || []).map((opt) => {
              const active = String(val) === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateField(ctrl.name, opt.value)}
                  className={`sq-pressable px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    active
                      ? 'sq-btn-primary border-transparent'
                      : 'border-slate-900/10 dark:border-blue-300/15 bg-white/50 dark:bg-[#060C1A]/50 text-slate-700 dark:text-slate-200 hover:border-[#60A5FA]/60'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (ctrl.kind === 'drop_zone') {
      return (
        <div key={ctrl.name} className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFileLoad(f);
            }}
            className={`sq-drop-stage sq-beam-shell rounded-3xl p-8 sm:p-10 text-center ${dragOver ? 'is-dragover' : ''}`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ctrl.accept || '*/*'}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileLoad(f);
              }}
            />
            {selectedFile?.previewUri ? (
              <img
                src={selectedFile.previewUri}
                alt="Staged file preview"
                width={240}
                height={144}
                className="max-h-36 w-auto h-auto mx-auto mb-4 rounded-xl border border-blue-300/25 shadow-md"
              />
            ) : (
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#2563EB]/12 dark:bg-[#2563EB]/20 border border-[#60A5FA]/25 flex items-center justify-center">
                <Upload className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" />
              </div>
            )}
            <div className="mt-3 font-display text-lg font-bold text-[#0B1326] dark:text-white">
              {selectedFile
                ? selectedFile.name
                : ctrl.accept?.includes('wav') || ctrl.accept?.includes('audio')
                  ? 'Drop a 16-bit WAV audio file here'
                  : ctrl.accept?.includes('.srt') ||
                      ctrl.accept?.includes('.m3u8') ||
                      ctrl.accept?.includes('.xml') ||
                      ctrl.accept?.includes('.md')
                    ? `Drop a ${ctrl.accept.split(',').join(' / ')} file here`
                    : 'Drop an image, PDF, SVG, or media file here'}
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              {selectedFile
                ? `${selectedFile.size.toLocaleString()} bytes staged · magic-byte verified`
                : 'Auto-deleted after 60 minutes. Leave empty to test with a built-in studio specimen.'}
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="sq-pressable mt-4 px-4 py-2 rounded-xl sq-glass text-xs font-semibold text-[#0B1326] dark:text-white hover:border-[#60A5FA] cursor-pointer"
            >
              {selectedFile ? 'Replace File' : 'Choose File'}
            </button>
          </div>
          {selectedFile && (
            <div className="inline-flex items-center gap-2.5 sq-well rounded-xl px-3.5 py-2 text-xs">
              <span className="font-mono font-semibold text-[#0B1326] dark:text-white truncate max-w-xs">
                {selectedFile.name}
              </span>
              <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                {selectedFile.size.toLocaleString()} B
              </span>
              <button
                type="button"
                aria-label="Remove staged file"
                onClick={() => setSelectedFile(null)}
                className="p-1 rounded-md text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
              >
                <X aria-hidden="true" className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      );
    }

    if (ctrl.kind === 'spotlight_input') {
      return (
        <div key={ctrl.name} className="space-y-2.5">
          <div className="sq-beam-shell sq-well rounded-2xl">
            <label htmlFor={`spotlight-${ctrl.name}`} className="sr-only">
              {ctrl.label}
            </label>
            <input
              id={`spotlight-${ctrl.name}`}
              type="text"
              value={String(val)}
              onChange={(e) => updateField(ctrl.name, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void startJob();
                }
              }}
              placeholder={ctrl.placeholder || 'https://example.com'}
              className="w-full rounded-2xl bg-transparent px-5 py-4 text-base text-[#0B1326] dark:text-white placeholder:text-slate-600 dark:placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          {spotlightDetection && (
            <div
              className={`text-xs font-mono px-1 ${
                spotlightDetection.tone === 'warn'
                  ? 'text-amber-600 dark:text-amber-300'
                  : 'text-[#2563EB] dark:text-[#93C5FD]'
              }`}
            >
              {spotlightDetection.label}
            </div>
          )}
        </div>
      );
    }

    if (ctrl.kind === 'color_picker') {
      return (
        <label
          key={ctrl.name}
          className="flex items-center justify-between gap-3 rounded-2xl border border-slate-900/10 dark:border-blue-300/15 bg-white/50 dark:bg-[#060C1A]/50 px-4 py-3"
        >
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{ctrl.label}</span>
          <span className="flex items-center gap-2.5">
            <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {String(val).toUpperCase()}
            </span>
            <input
              type="color"
              aria-label={ctrl.label}
              value={String(val || '#2563EB')}
              onChange={(e) => updateField(ctrl.name, e.target.value)}
              className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent"
            />
          </span>
        </label>
      );
    }

    if (ctrl.kind === 'slider') {
      return (
        <label key={ctrl.name} className="block space-y-2">
          <div className="flex justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">{ctrl.label}</span>
            <span className="font-mono-tabular text-[#2563EB] dark:text-[#93C5FD]">
              {val}
              {ctrl.unit || ''}
            </span>
          </div>
          <input
            type="range"
            min={ctrl.min ?? 0}
            max={ctrl.max ?? 100}
            step={ctrl.step ?? 1}
            value={Number(val)}
            onChange={(e) => updateField(ctrl.name, Number(e.target.value))}
            className="w-full accent-[#2563EB]"
          />
        </label>
      );
    }

    if (ctrl.kind === 'prompt_box') {
      return (
        <label key={ctrl.name} className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{ctrl.label}</span>
          <textarea
            rows={3}
            value={String(val)}
            onChange={(e) => updateField(ctrl.name, e.target.value)}
            placeholder={ctrl.placeholder}
            className="w-full rounded-2xl border border-slate-900/12 dark:border-blue-300/15 bg-white/75 dark:bg-[#060C1A]/80 px-4 py-3 text-sm text-[#0B1326] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </label>
      );
    }

    return (
      <label key={ctrl.name} className="block space-y-1.5">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{ctrl.label}</span>
        <input
          type="text"
          value={String(val)}
          onChange={(e) => updateField(ctrl.name, e.target.value)}
          placeholder={ctrl.placeholder}
          className="w-full rounded-2xl border border-slate-900/12 dark:border-blue-300/15 bg-white/75 dark:bg-[#060C1A]/80 px-4 py-2.5 text-sm text-[#0B1326] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        />
      </label>
    );
  };

  const resultData = finalSnap?.result as Record<string, unknown> | null;
  const resultMetrics = (resultData?.metrics as Array<{ label: string; value: string }>) || [];
  const resultFindings =
    (resultData?.findings as Array<{
      code: string;
      severity: string;
      title: string;
      explanation: string;
      fixHint: string;
    }>) || [];

  // Derive size comparison pill when original & optimized metrics exist
  const sizeComparison = useMemo(() => {
    const orig = resultMetrics.find((m) => /original|input/i.test(m.label));
    const opt = resultMetrics.find((m) => /optimized|output|compressed|final/i.test(m.label));
    const sav = resultMetrics.find((m) => /saving|reduction|smaller/i.test(m.label));
    if (orig && opt) {
      return `${orig.value} → ${opt.value}${sav ? ` · ${sav.value}` : ''}`;
    }
    return null;
  }, [resultMetrics]);

  return (
    <section className="sq-hero-atmosphere pt-12 sm:pt-16 pb-20">
      <div className={`${tool.uiMode === 'live_workbench' ? 'max-w-5xl' : 'max-w-3xl'} mx-auto px-6`}>
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-slate-600 dark:text-slate-400 mb-6 flex items-center gap-2">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="hover:text-[#0B1326] dark:hover:text-white"
          >
            Home
          </a>
          <span aria-hidden="true">/</span>
          <a
            href={`/category/${category.slug}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(`/category/${category.slug}`);
            }}
            className="hover:text-[#0B1326] dark:hover:text-white"
          >
            {category.name}
          </a>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-[#0B1326] dark:text-white font-semibold truncate">
            {tool.name}
          </span>
        </nav>

        {/* Workspace Heading + Unobtrusive Try Example Pill */}
        <div className="pb-7 border-b border-slate-900/8 dark:border-slate-400/14 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1326] dark:text-white">
              {tool.name}
            </h1>
            <p className="mt-2.5 text-base text-slate-600 dark:text-slate-300 leading-relaxed">{tool.shortPitch}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {tool.sampleValues.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const first = tool.sampleValues[0];
                  setValues((prev) => ({ ...prev, ...first.values }));
                  pushToast('Example loaded', first.label);
                }}
                className="sq-pressable sq-well px-3.5 py-2 sq-r-pill text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD] hover:border-[#60A5FA]/60 cursor-pointer whitespace-nowrap"
              >
                Try Example
              </button>
            )}
            <button
              type="button"
              onClick={() => onTogglePin(tool)}
              aria-pressed={isPinned}
              aria-label={isPinned ? `Unpin ${tool.name}` : `Pin ${tool.name}`}
              className={`sq-pressable inline-flex items-center gap-1.5 px-3.5 py-2 sq-r-pill text-xs font-semibold cursor-pointer whitespace-nowrap ${
                isPinned
                  ? 'bg-[#2563EB]/15 border border-[#1D4ED8] dark:border-[#60A5FA] text-[#1D4ED8] dark:text-[#93C5FD]'
                  : 'sq-well text-slate-700 dark:text-slate-200 hover:border-[#60A5FA]/60'
              }`}
            >
              <Pin aria-hidden="true" className="w-3.5 h-3.5" />
              <span>{isPinned ? 'Pinned' : 'Pin'}</span>
            </button>
          </div>
        </div>

        {handoffBanner && (
          <div className="mt-6 sq-glass sq-r-card border-[#2563EB]/35 px-5 py-3.5 text-xs text-[#0B1326] dark:text-slate-100 flex flex-wrap items-center justify-between gap-2">
            <span>
              Continued from <strong className="font-mono">{handoffBanner.source_tool_id}</strong>
              {handoffBanner.file_name ? ` (${handoffBanner.file_name})` : ''}: {handoffBanner.summary}
            </span>
          </div>
        )}

        {/* Centered Single-Focus Studio Canvas */}
        <div className="mt-8 sq-glass-strong sq-r-showcase p-6 sm:p-8">
          {tool.uiMode === 'spotlight_bar' && tool.sampleValues.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-5">
              {tool.sampleValues.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setValues((prev) => ({ ...prev, ...sample.values }));
                    pushToast('Example loaded', sample.label);
                  }}
                  className="sq-pressable sq-well px-3 py-1.5 sq-r-pill text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#60A5FA]/60 cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          )}

          {/* Mode 1: Guided Wizard */}
          {tool.uiMode === 'guided_wizard' && (
            <div>
              <div className="mb-6">
                <GlidingSegmented
                  ariaLabel="Wizard steps"
                  value={String(activeStep)}
                  onChange={(v) => setActiveStep(Number(v))}
                  className="flex-wrap"
                  options={tool.steps.map((step, idx) => ({
                    value: String(idx),
                    label: `${idx + 1}. ${step.title}`,
                  }))}
                />
              </div>

              <div key={activeStep} className="sq-step-panel space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0B1326] dark:text-white">
                    {tool.steps[activeStep]?.title}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {tool.steps[activeStep]?.subtitle}
                  </p>
                </div>
                {tool.steps[activeStep]?.controls.map(renderControl)}
              </div>

              <div className="mt-7 pt-5 border-t border-slate-900/8 dark:border-blue-300/12 flex items-center justify-between gap-4">
                <button
                  type="button"
                  disabled={activeStep === 0}
                  onClick={() => setActiveStep((s) => Math.max(0, s - 1))}
                  className="sq-pressable sq-well px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-35 cursor-pointer"
                >
                  Back
                </button>
                {activeStep < tool.steps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setActiveStep((s) => Math.min(tool.steps.length - 1, s + 1))}
                    className="sq-magnetic sq-pressable sq-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                  >
                    <span>Next</span>
                    <ArrowRight aria-hidden="true" className="w-4 h-4 rtl-flip" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => void startJob()}
                    className="sq-magnetic sq-pressable sq-btn-primary px-6 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {tool.ctaLabel}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Mode 2 & 3: Drop Canvas & Spotlight Bar */}
          {(tool.uiMode === 'drop_canvas' || tool.uiMode === 'spotlight_bar') && (
            <div className="space-y-5">
              {tool.steps.flatMap((s) => s.controls).map(renderControl)}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {isCacheableTool ? (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={freshRun}
                      onChange={(e) => setFreshRun(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 accent-[#2563EB]"
                    />
                    <span>Fresh run</span>
                  </label>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void startJob()}
                  className="sq-magnetic sq-pressable sq-btn-primary px-6 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {tool.ctaLabel}
                </button>
              </div>
            </div>
          )}

          {/* Mode 4: Live Workbench with Real-Time Split Preview */}
          {tool.uiMode === 'live_workbench' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-4">
                {tool.steps.flatMap((s) => s.controls).map(renderControl)}
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void startJob()}
                  className="sq-pressable sq-btn-primary w-full px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {tool.ctaLabel}
                </button>
              </div>

              {liveWcag ? (
                <div className="rounded-2xl border border-slate-900/10 dark:border-blue-300/15 overflow-hidden shadow-md">
                  <div className="p-6 space-y-3" style={{ backgroundColor: liveWcag.bg, color: liveWcag.fixedHex }}>
                    <div className="text-xs font-mono-tabular opacity-85">
                      Live Contrast Preview · {liveWcag.ratio.toFixed(2)}:1
                      {liveWcag.ratio < liveWcag.target ? ` → Auto-Fix ${liveWcag.fixedRatio.toFixed(2)}:1` : ' (Compliant)'}
                    </div>
                    <div className="font-display text-2xl font-bold">Accessible Interface Heading</div>
                    <p className="text-sm opacity-90 leading-relaxed">
                      Typography verified live against WCAG {liveWcag.target === 7 ? 'AAA (7.0:1)' : 'AA (4.5:1)'} thresholds.
                    </p>
                    <span
                      className="inline-block px-4 py-2 rounded-xl text-xs font-semibold text-white"
                      style={{ backgroundColor: liveWcag.accent }}
                    >
                      Primary CTA Sample
                    </span>
                  </div>
                  <div className="grid grid-cols-3 bg-white/75 dark:bg-[#060C1A]/80 border-t border-slate-900/10 dark:border-blue-300/15 text-xs font-mono-tabular">
                    <div className="p-3">
                      <div className="text-slate-500">Original</div>
                      <div className="font-semibold text-[#0B1326] dark:text-white mt-0.5">
                        {liveWcag.ratio.toFixed(2)}:1
                      </div>
                    </div>
                    <div className="p-3 border-s border-slate-900/10 dark:border-blue-300/15">
                      <div className="text-slate-500">Verified</div>
                      <div className="font-semibold text-[#0B1326] dark:text-white mt-0.5">
                        {liveWcag.fixedRatio.toFixed(2)}:1
                      </div>
                    </div>
                    <div className="p-3 border-s border-slate-900/10 dark:border-blue-300/15">
                      <div className="text-slate-500">Token</div>
                      <div className="font-semibold text-[#0B1326] dark:text-white mt-0.5">{liveWcag.fixedHex}</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-900/10 dark:border-blue-300/15 bg-white/50 dark:bg-[#060C1A]/60 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Live Parameter Preview</span>
                    <span className="text-[11px] font-mono-tabular text-[#2563EB] dark:text-[#93C5FD]">
                      {category.shortTitle}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {tool.steps
                      .flatMap((s) => s.controls)
                      .map((ctrl) => {
                        const current = values[ctrl.name] ?? ctrl.defaultValue ?? '—';
                        const isHex = typeof current === 'string' && /^#[0-9a-fA-F]{6}$/.test(current);
                        const matchedOpt = ctrl.options?.find((o) => o.value === String(current));
                        const displayVal = matchedOpt ? matchedOpt.label : `${current}${ctrl.unit ? ` ${ctrl.unit}` : ''}`;
                        return (
                          <div
                            key={ctrl.name}
                            className="rounded-xl border border-slate-900/10 dark:border-blue-300/15 bg-white/70 dark:bg-[#0A1728]/70 p-3"
                          >
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{ctrl.label}</div>
                            <div className="mt-1 flex items-center gap-2 text-xs font-mono-tabular font-semibold text-[#0B1326] dark:text-white truncate">
                              {isHex && (
                                <span
                                  className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                                  style={{ backgroundColor: String(current) }}
                                />
                              )}
                              <span className="truncate">{displayVal}</span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Parameters update live. Run <strong className="text-[#0B1326] dark:text-slate-200">{tool.ctaLabel}</strong>{' '}
                    to render and export the master artifact.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Collapsed Fine-Tune Parameters Glass Drawer */}
          {tool.fineTune.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-900/8 dark:border-blue-300/12">
              <button
                type="button"
                aria-expanded={fineTuneOpen}
                aria-controls="fine-tune-panel"
                onClick={() => setFineTuneOpen((v) => !v)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] cursor-pointer"
              >
                <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#93C5FD]" />
                <span>Fine-Tune</span>
                <ChevronDown aria-hidden="true" className={`w-3.5 h-3.5 transition-transform ${fineTuneOpen ? 'rotate-180' : ''}`} />
              </button>
              {fineTuneOpen && (
                <div
                  id="fine-tune-panel"
                  className="mt-4 rounded-2xl border border-slate-900/12 dark:border-blue-300/18 bg-white/55 dark:bg-[#060C1A]/55 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4"
                >
                  {tool.fineTune.map(renderControl)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Real-Time Living Prism SSE Telemetry Loader */}
        {isRunning && telemetry && <PrismTelemetryLoader snapshot={telemetry} onCancel={() => void cancelJob()} />}

        {/* Rich Glass Output Stage */}
        {finalSnap && (
          <div
            data-testid="tool-result-stage"
            aria-live="polite"
            className="mt-8 sq-glass-strong rounded-3xl p-6 sm:p-8 space-y-6"
          >
            {(finalSnap.status === 'failed' || finalSnap.status === 'cancelled') && finalSnap.error ? (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{finalSnap.error.code}</span>
                  {finalSnap.error.field && (
                    <span className="text-slate-600 dark:text-slate-300">· field: {finalSnap.error.field}</span>
                  )}
                </div>
                <h2 className="font-display text-lg font-bold text-[#0B1326] dark:text-white">
                  {finalSnap.error.message}
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{finalSnap.error.hint}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onAskAssist(`${finalSnap.error?.code}: ${finalSnap.error?.message}`)}
                    className="sq-pressable px-3.5 py-2 rounded-xl border border-amber-500/40 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-500/10 cursor-pointer"
                  >
                    Ask Assist
                  </button>
                  {finalSnap.error.companion_tool_id && (
                    <button
                      type="button"
                      onClick={() => onNavigate(`/tool/${finalSnap.error?.companion_tool_id}`)}
                      className="sq-pressable sq-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <span>Open Fix</span>
                      <ArrowRight className="w-3.5 h-3.5 rtl-flip" />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
                      <span className="text-emerald-600 dark:text-emerald-400">
                        Completed in {(finalSnap.elapsed_ms / 1000).toFixed(2)}s
                        {finalSnap.cache_hit ? ' · Cache Hit' : ''}
                      </span>
                      {sizeComparison && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#2563EB]/12 dark:bg-[#2563EB]/20 border border-[#60A5FA]/30 text-[#2563EB] dark:text-[#93C5FD]">
                          {sizeComparison}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-bold text-[#0B1326] dark:text-white">
                      {String(resultData?.summary || 'Result Ready')}
                    </h2>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {finalSnap.artifacts.map((art) => (
                      <a
                        key={art.filename}
                        href={art.download_url}
                        download={art.filename}
                        onClick={() => pushToast('Download started', art.filename, 'success')}
                        className="sq-pressable sq-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {art.label} ({art.size_bytes.toLocaleString()} B)
                        </span>
                      </a>
                    ))}
                  </div>
                </div>

                {resultMetrics.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {resultMetrics.map((m) => (
                      <div
                        key={m.label}
                        className="rounded-2xl border border-slate-900/10 dark:border-blue-300/15 bg-white/55 dark:bg-[#060C1A]/55 p-3.5"
                      >
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</div>
                        <div className="mt-1 font-mono-tabular text-sm font-semibold text-[#0B1326] dark:text-white">
                          {m.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {resultFindings.length > 0 && (
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Diagnostics</div>
                    {resultFindings.map((f) => (
                      <div key={f.code} className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-4 space-y-1">
                        <div className="text-sm font-semibold text-[#0B1326] dark:text-white">
                          {f.title} ·{' '}
                          <span className="font-mono text-xs text-amber-600 dark:text-amber-300">{f.severity}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{f.explanation}</p>
                        <p className="text-xs text-[#2563EB] dark:text-[#93C5FD]">Fix: {f.fixHint}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Sandboxed HTML5 Live Preview with Gliding Desktop / Tablet / Mobile Switcher */}
                {resultData?.preview_kind === 'html' && typeof resultData.preview_html === 'string' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono text-slate-600 dark:text-slate-400">Sandboxed Live Preview</span>
                      <GlidingSegmented
                        ariaLabel="Preview viewport size"
                        size="xs"
                        value={iframeViewport}
                        onChange={setIframeViewport}
                        options={[
                          { value: 'desktop', label: 'Desktop' },
                          { value: 'tablet', label: 'Tablet' },
                          { value: 'mobile', label: 'Mobile' },
                        ]}
                      />
                    </div>
                    <div className="sq-well rounded-2xl p-3 flex justify-center">
                      <iframe
                        title="Generated HTML5 Live Preview"
                        sandbox="allow-same-origin"
                        srcDoc={resultData.preview_html}
                        className={`h-[460px] rounded-xl border border-slate-300 dark:border-blue-300/18 bg-white transition-all duration-300 ${
                          iframeViewport === 'mobile'
                            ? 'w-[390px] max-w-full'
                            : iframeViewport === 'tablet'
                              ? 'w-[768px] max-w-full'
                              : 'w-full'
                        }`}
                      />
                    </div>
                  </div>
                )}

                {/* Sandboxed SVG Preview with Light / Dark Checkerboard Toggle & Lightbox */}
                {resultData?.preview_kind === 'svg' && typeof resultData.preview_svg === 'string' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-slate-600 dark:text-slate-400">Vector Canvas</span>
                      <GlidingSegmented
                        ariaLabel="Checkerboard surface"
                        size="xs"
                        value={svgSurface}
                        onChange={setSvgSurface}
                        options={[
                          { value: 'dark', label: 'Dark' },
                          { value: 'light', label: 'Light' },
                        ]}
                      />
                    </div>
                    <div
                      className={`rounded-2xl border border-slate-900/12 dark:border-blue-300/18 p-6 flex flex-col items-center gap-3 ${
                        svgSurface === 'light' ? 'sq-checker-light' : 'sq-checker-dark'
                      }`}
                    >
                      <img
                        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(resultData.preview_svg)}`}
                        alt="Generated vector preview"
                        width={640}
                        height={288}
                        onClick={() =>
                          setLightboxSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(resultData.preview_svg))}`)
                        }
                        className="max-h-72 w-auto h-auto rounded-xl cursor-zoom-in"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(resultData.preview_svg))}`)
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] cursor-pointer"
                      >
                        <Maximize2 aria-hidden="true" className="w-3.5 h-3.5" />
                        <span>Expand</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Raster Image Preview with Lightbox */}
                {resultData?.preview_kind === 'image' && typeof resultData.preview_data_uri === 'string' && (
                  <div className="rounded-2xl border border-slate-900/12 dark:border-blue-300/18 bg-white/60 dark:bg-[#060C1A]/65 p-5 flex flex-col items-center gap-3">
                    <img
                      src={resultData.preview_data_uri}
                      alt="Optimized image preview"
                      width={640}
                      height={320}
                      onClick={() => setLightboxSrc(String(resultData.preview_data_uri))}
                      className="max-h-80 w-auto h-auto rounded-xl cursor-zoom-in"
                    />
                    <button
                      type="button"
                      onClick={() => setLightboxSrc(String(resultData.preview_data_uri))}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] cursor-pointer"
                    >
                      <Maximize2 aria-hidden="true" className="w-3.5 h-3.5" />
                      <span>Expand</span>
                    </button>
                  </div>
                )}

                {/* Playable HTML5 Video Preview */}
                {resultData?.preview_kind === 'video' && typeof resultData.preview_data_uri === 'string' && (
                  <div className="rounded-2xl border border-slate-900/10 dark:border-blue-300/15 bg-[#060C1A] p-4">
                    <video controls className="w-full max-h-96 rounded-xl" src={resultData.preview_data_uri} />
                  </div>
                )}

                {/* Playable Audio WAV Preview */}
                {resultData?.preview_kind === 'audio' && typeof resultData.preview_data_uri === 'string' && (
                  <div className="rounded-2xl border border-slate-900/10 dark:border-blue-300/15 bg-white/55 dark:bg-[#060C1A]/60 p-5 space-y-2">
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Audio Preview</div>
                    <audio controls className="w-full" src={resultData.preview_data_uri} />
                  </div>
                )}

                {/* Markdown Audit Report with 1-Click Copy */}
                {typeof resultData?.markdown === 'string' && (
                  <div className="rounded-2xl border border-slate-900/10 dark:border-blue-300/15 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2.5 bg-white/55 dark:bg-[#060C1A]/75 border-b border-slate-900/8 dark:border-blue-300/12">
                      <span className="text-xs font-mono text-slate-500">Report</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(String(resultData.markdown));
                          setCopiedMarkdown(true);
                          pushToast('Copied', 'Report copied to clipboard.', 'success');
                          setTimeout(() => setCopiedMarkdown(false), 1800);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD] cursor-pointer"
                      >
                        {copiedMarkdown ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedMarkdown ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre
                      dir="ltr"
                      className="p-4 text-xs font-mono text-left overflow-x-auto whitespace-pre-wrap text-slate-800 dark:text-slate-200 leading-relaxed bg-white/40 dark:bg-[#060C1A]/40"
                    >
                      {resultData.markdown}
                    </pre>
                  </div>
                )}

                {/* Copyable Generated Code */}
                {typeof resultData?.code === 'string' && (
                  <div className="rounded-2xl border border-slate-900/10 dark:border-blue-300/15 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2.5 bg-white/55 dark:bg-[#060C1A]/75 border-b border-slate-900/8 dark:border-blue-300/12">
                      <span className="text-xs font-mono text-slate-500">
                        {String(resultData.code_language || 'code').toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(String(resultData.code));
                          setCopiedCode(true);
                          pushToast('Copied', 'Code copied to clipboard.', 'success');
                          setTimeout(() => setCopiedCode(false), 1800);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD] cursor-pointer"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre
                      dir="ltr"
                      className="p-4 text-xs font-mono text-left overflow-x-auto max-h-72 text-slate-800 dark:text-slate-200 bg-white/40 dark:bg-[#060C1A]/40"
                    >
                      {resultData.code}
                    </pre>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Continue With Companion Tool Handoff Bar */}
        {finalSnap?.status === 'completed' && companions.length > 0 && (
          <aside
            data-testid="companion-handoff-bar"
            aria-label="Continue with companion tool"
            className="mt-6 sq-glass sq-r-card px-5 py-4 flex flex-wrap items-center justify-between gap-3"
          >
            <span className="text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD]">Continue With Companion Tool</span>
            <div className="flex flex-wrap gap-2">
              {companions.slice(0, 4).map((comp) => (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => void triggerHandoff(comp.id)}
                  className="sq-pressable sq-well inline-flex items-center gap-1.5 px-3.5 py-2 sq-r-pill text-xs font-semibold text-[#0B1326] dark:text-white hover:border-[#60A5FA]/60 cursor-pointer"
                >
                  <span>{comp.name}</span>
                  <ArrowRight aria-hidden="true" className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#93C5FD] rtl-flip" />
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* Minimal Companion Row Below Studio (No Crowded Sidebar) */}
        {companions.length > 0 && (
          <div className="mt-14 pt-8 border-t border-slate-900/8 dark:border-slate-400/14">
            <h2 className="font-display text-lg font-bold text-[#0B1326] dark:text-white">Related Workspaces</h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {companions.slice(0, 3).map((comp) => (
                <a
                  key={comp.id}
                  href={`/tool/${comp.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/tool/${comp.id}`);
                  }}
                  className="spotlight-card sq-r-card p-5 block"
                >
                  <div className="font-display text-sm font-bold text-[#0B1326] dark:text-white">{comp.name}</div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {comp.shortPitch}
                  </p>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxSrc && (
        <div
          ref={lightboxRef}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Expanded image preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxSrc(null);
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Close lightbox"
            className="fixed top-5 end-5 sq-glass-strong p-2.5 rounded-xl text-white cursor-pointer"
          >
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
          <img
            src={lightboxSrc}
            alt="Expanded workspace output"
            width={960}
            height={640}
            className="max-h-[86vh] max-w-[92vw] w-auto h-auto rounded-2xl shadow-2xl border border-blue-300/25"
          />
        </div>
      )}
    </section>
  );
};
