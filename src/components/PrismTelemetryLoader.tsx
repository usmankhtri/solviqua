import React from 'react';
import { Check, Loader2, XCircle } from 'lucide-react';

export interface TelemetrySnapshot {
  id: string;
  tool_id: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  stage?: string;
  progress: number;
  stage_label: string;
  message?: string;
  tip: string;
  elapsed_ms: number;
  bytes_processed: number;
  throughput?: number;
  throughput_bps: number;
  cache_hit?: boolean;
  cached_at?: number | null;
  stages: Array<{ key: string; label: string; status: 'pending' | 'active' | 'done' | 'error' }>;
  artifacts: Array<{
    filename: string;
    mime_type: string;
    size_bytes: number;
    preview_kind: string;
    label: string;
    download_url: string;
  }>;
  result: Record<string, unknown> | null;
  error: {
    code: string;
    message: string;
    hint: string;
    field?: string;
    retryable?: boolean;
    companion_tool_id?: string;
    recoverable: boolean;
  } | null;
}

interface PrismTelemetryLoaderProps {
  snapshot: TelemetrySnapshot;
  onCancel: () => void;
}

export const PrismTelemetryLoader: React.FC<PrismTelemetryLoaderProps> = ({ snapshot, onCancel }) => {
  const pct = Math.max(0, Math.min(100, Math.round(snapshot.progress || 0)));

  return (
    <div
      data-testid="prism-telemetry-loader"
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="mt-8 sq-glass-strong rounded-3xl p-6 sm:p-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* Animated Hexagonal Living Prism SVG */}
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg width={48} height={48} className="w-12 h-12 animate-prism-orbit" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <polygon
                points="32,4 56,18 56,46 32,60 8,46 8,18"
                stroke="#60A5FA"
                strokeWidth="2"
                strokeOpacity="0.4"
              />
              <polygon
                points="32,10 50,20 50,44 32,54 14,44 14,20"
                stroke="#93C5FD"
                strokeWidth="1.5"
                strokeOpacity="0.6"
              />
              <polygon points="32,10 50,20 32,32" fill="#93C5FD" fillOpacity="0.88" />
              <polygon points="32,32 50,20 50,44 32,54" fill="#2563EB" fillOpacity="0.88" />
            </svg>
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-white animate-prism-pulse absolute shadow-md" />
          </div>
          <div>
            <div className="font-display text-lg font-bold text-[#0B1326] dark:text-white">
              {snapshot.stage_label || 'Running workspace'}
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">{snapshot.tip}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-end font-mono-tabular text-xs text-slate-700 dark:text-slate-200">
            <div className="text-base font-bold text-[#1D4ED8] dark:text-[#93C5FD]">{pct}%</div>
            <div>
              {(snapshot.elapsed_ms / 1000).toFixed(2)}s &middot; {Math.round(snapshot.throughput_bps).toLocaleString()} B/s
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="sq-pressable px-3.5 py-2 rounded-xl border border-red-600/45 dark:border-red-400/45 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-500/10 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Job completion progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="mt-5 h-2 rounded-full bg-slate-900/10 dark:bg-blue-300/15 overflow-hidden"
      >
        <div
          className="h-full rounded-full sq-shimmer-bar transition-all duration-200"
          style={{ width: `${Math.max(4, pct)}%` }}
        />
      </div>

      {snapshot.stages.length > 0 && (
        <ul className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {snapshot.stages.map((stage) => (
            <li
              key={stage.key}
              className="rounded-2xl border border-slate-900/12 dark:border-blue-300/18 bg-white/60 dark:bg-[#060C1A]/55 px-3.5 py-2.5 flex items-center justify-between gap-2"
            >
              <span className="truncate text-slate-800 dark:text-slate-200">{stage.label}</span>
              {stage.status === 'done' && <Check aria-label="Done" className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300 shrink-0" />}
              {stage.status === 'active' && <Loader2 aria-label="In progress" className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#93C5FD] animate-spin shrink-0" />}
              {stage.status === 'error' && <XCircle aria-label="Error" className="w-3.5 h-3.5 text-red-700 dark:text-red-300 shrink-0" />}
              {stage.status === 'pending' && <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">Queued</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
