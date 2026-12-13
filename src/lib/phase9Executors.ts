import { ToolEngineError, escapeHtml } from './engine';
import type { ArtifactSpec, Phase1ExecutionOutput, StageReporter } from './phase1Executors';

function mdOut(
  filename: string,
  md: string,
  summary: string,
  metrics: Array<{ label: string; value: string }>,
  code?: string,
  codeLang = 'text',
  extra: ArtifactSpec[] = []
): Phase1ExecutionOutput {
  const result: Record<string, unknown> = { summary, preview_kind: 'markdown', markdown: md, metrics };
  if (code !== undefined) {
    result.code = code;
    result.code_language = codeLang;
  }
  return {
    stages: [
      { key: 'compute', label: 'Running esports, media & performance engine' },
      { key: 'package', label: 'Packaging interactive output & downloadable artifact' },
    ],
    result,
    artifacts: [{ filename, content: md, mimeType: 'text/markdown', previewKind: 'markdown', label: `Report (${filename})` }, ...extra],
  };
}

function svgOut(
  filename: string,
  svg: string,
  summary: string,
  metrics: Array<{ label: string; value: string }>,
  code?: string,
  codeLang = 'text',
  extra: ArtifactSpec[] = []
): Phase1ExecutionOutput {
  const result: Record<string, unknown> = {
    summary,
    preview_kind: 'svg',
    preview_svg: svg,
    code: code ?? svg,
    code_language: code ? codeLang : 'xml',
    metrics,
  };
  return {
    stages: [
      { key: 'render', label: 'Composing precision SVG graphic & parameters' },
      { key: 'package', label: 'Finalizing vector artifact' },
    ],
    result,
    artifacts: [{ filename, content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: `SVG (${filename})` }, ...extra],
  };
}

function parseTimeSec(raw: string): number {
  const parts = raw.trim().split(':').map((p) => Number(p.trim()));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) throw new ToolEngineError(`Invalid time format "${raw}". Use MM:SS or HH:MM:SS.`, 'INVALID_TIME');
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return Number(raw) || 0;
}

function fmtTimeSec(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_MAP: Record<string, string> = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };

function transposeNote(note: string, semitones: number): string {
  const norm = FLAT_MAP[note] ?? note;
  const idx = NOTES_SHARP.indexOf(norm);
  if (idx < 0) return note;
  return NOTES_SHARP[(idx + (semitones % 12) + 12) % 12];
}

export async function executePhase9Tool(
  toolId: string,
  params: Record<string, unknown>,
  report?: StageReporter
): Promise<Phase1ExecutionOutput | null> {
  const step = async (key: string, pct: number, msg: string) => {
    if (report) await report(key, pct, msg);
  };

  switch (toolId) {
    // =========================================================================
    // CATEGORY 25: GAMING, ESPORTS & STREAMING TOOLS
    // =========================================================================
    case 'fps_cm360_edpi_converter': {
      await step('compute', 50, 'Calculating cm/360° & cross-title yaw equivalents');
      const game = String(params.source_game ?? 'cs2');
      const dpi = Math.max(100, Number(params.dpi ?? 800));
      const sens = Math.max(0.01, Number(params.sens ?? 1.1));
      const yaws: Record<string, { label: string; yaw: number }> = {
        cs2: { label: 'CS2 / Apex Legends / Quake', yaw: 0.022 },
        valorant: { label: 'Valorant', yaw: 0.07 },
        ow2: { label: 'Overwatch 2', yaw: 0.0066 },
        fortnite: { label: 'Fortnite (%)', yaw: 0.00555 },
      };
      const src = yaws[game] ?? yaws.cs2;
      const degPerCount = sens * src.yaw;
      const countsPer360 = 360 / degPerCount;
      const in360 = countsPer360 / dpi;
      const cm360 = in360 * 2.54;
      const edpi = dpi * sens;
      const rows = Object.entries(yaws).map(([, info]) => {
        const eqSens = 360 / (countsPer360 * info.yaw);
        return `| ${info.label} | ${eqSens.toFixed(4)} | ${(eqSens * dpi).toFixed(1)} |`;
      });
      const md = `# FPS Sensitivity & cm/360° Report\n\n- **Source:** ${src.label} @ ${dpi} DPI × ${sens}\n- **eDPI:** \`${edpi.toFixed(1)}\`\n- **cm/360°:** **${cm360.toFixed(2)} cm** (${in360.toFixed(2)} in/360°)\n\n| Target Game | Matched Sensitivity (at ${dpi} DPI) | Equivalent eDPI |\n|---|---:|---:|\n${rows.join('\n')}`;
      return mdOut('fps-sensitivity-cm360.md', md, `${cm360.toFixed(2)} cm/360° (${edpi.toFixed(0)} eDPI).`, [
        { label: 'cm/360°', value: `${cm360.toFixed(2)} cm` },
        { label: 'in/360°', value: `${in360.toFixed(2)} in` },
        { label: 'eDPI', value: `${edpi.toFixed(0)}` },
      ]);
    }

    case 'fps_crosshair_cs2_studio': {
      await step('render', 55, 'Rendering tactical crosshair SVG & CS2 console block');
      const len = Math.max(2, Math.min(24, Number(params.length ?? 8)));
      const thick = Math.max(1, Math.min(6, Number(params.thickness ?? 2)));
      const gap = Math.max(0, Math.min(16, Number(params.gap ?? 4)));
      const color = String(params.color ?? '#00FF88');
      const cx = 180;
      const cy = 110;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" width="360" height="220">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#0F172A"/><stop offset="50%" stop-color="#1E293B"/><stop offset="50%" stop-color="#CBD5E1"/><stop offset="100%" stop-color="#94A3B8"/></linearGradient>
  </defs>
  <rect width="360" height="220" rx="14" fill="url(#bg)"/>
  <circle cx="${cx}" cy="${cy}" r="52" fill="none" stroke="rgba(255,255,255,0.22)" stroke-dasharray="4 4"/>
  <g fill="${escapeHtml(color)}" stroke="#020617" stroke-width="0.7">
    <rect x="${cx - gap - len * 2}" y="${cy - thick}" width="${len * 2}" height="${thick * 2}"/>
    <rect x="${cx + gap}" y="${cy - thick}" width="${len * 2}" height="${thick * 2}"/>
    <rect x="${cx - thick}" y="${cy - gap - len * 2}" width="${thick * 2}" height="${len * 2}"/>
    <rect x="${cx - thick}" y="${cy + gap}" width="${thick * 2}" height="${len * 2}"/>
  </g>
  <text x="16" y="202" fill="#E2E8F0" font-family="monospace" font-size="11">DARK WALL</text>
  <text x="275" y="202" fill="#0F172A" font-family="monospace" font-size="11">BRIGHT SKY</text>
</svg>`;
      const cfg = `cl_crosshairsize ${(len / 2).toFixed(1)}; cl_crosshairthickness ${(thick / 2).toFixed(1)}; cl_crosshairgap ${gap - 4}; cl_crosshair_drawoutline 1; cl_crosshairdot 0; cl_crosshairalpha 255;`;
      return svgOut('fps-crosshair.svg', svg, `Crosshair generated (L:${len} T:${thick} G:${gap}) with dark/bright split check.`, [
        { label: 'Length', value: `${len}px` },
        { label: 'Thickness', value: `${thick}px` },
        { label: 'Gap', value: `${gap}px` },
      ], cfg, 'bash');
    }

    case 'fov_aspect_ratio_converter': {
      await step('compute', 50, 'Projecting spherical HFOV ↔ VFOV angles');
      const hfov = Math.max(40, Math.min(150, Number(params.hfov ?? 103)));
      const aspect = String(params.aspect ?? '16:9');
      const ratios: Record<string, number> = { '16:9': 16 / 9, '4:3': 4 / 3, '21:9': 21 / 9, '16:10': 16 / 10 };
      const r = ratios[aspect] ?? 16 / 9;
      const hRad = (hfov * Math.PI) / 180;
      const vRad = 2 * Math.atan(Math.tan(hRad / 2) / r);
      const vfov = (vRad * 180) / Math.PI;
      const h169 = (2 * Math.atan(Math.tan(vRad / 2) * (16 / 9)) * 180) / Math.PI;
      const h43 = (2 * Math.atan(Math.tan(vRad / 2) * (4 / 3)) * 180) / Math.PI;
      const md = `# FOV Aspect Ratio Projection\n\n- **Input HFOV (${aspect}):** \`${hfov}°\`\n- **Exact Vertical FOV (VFOV):** **${vfov.toFixed(2)}°**\n- **Matched 16:9 HFOV:** \`${h169.toFixed(2)}°\`\n- **Matched 4:3 HFOV:** \`${h43.toFixed(2)}°\`\n- **4:3 Stretched Horizontal Scale:** \`1.333×\` wider visual targets (horizontal mouse speed appears faster visually, identical cm/360°).`;
      return mdOut('fov-conversion.md', md, `HFOV ${hfov}° (${aspect}) equals ${vfov.toFixed(2)}° VFOV.`, [
        { label: 'VFOV', value: `${vfov.toFixed(2)}°` },
        { label: '16:9 HFOV', value: `${h169.toFixed(1)}°` },
        { label: '4:3 HFOV', value: `${h43.toFixed(1)}°` },
      ]);
    }

    case 'tournament_bracket_svg_studio': {
      await step('render', 55, 'Laying out seeded single-elimination SVG bracket');
      const title = String(params.tournament_title ?? 'Apex Circuit Invitational').trim();
      const raw = String(params.teams ?? '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const slots = raw.length <= 4 ? 4 : 8;
      const padded = [...raw];
      while (padded.length < slots) padded.push('BYE');
      const pairs = slots === 4 ? [[0, 3], [1, 2]] : [[0, 7], [3, 4], [1, 6], [2, 5]];
      const boxes: string[] = [];
      pairs.forEach(([a, b], i) => {
        const y1 = 68 + i * (slots === 4 ? 110 : 72);
        const y2 = y1 + 28;
        boxes.push(`<rect x="28" y="${y1}" width="175" height="24" rx="5" fill="#1E293B" stroke="#334155"/><text x="38" y="${y1 + 16}" fill="#F8FAFC" font-size="11" font-family="system-ui">#${a + 1} ${escapeHtml(padded[a].slice(0, 18))}</text>`);
        boxes.push(`<rect x="28" y="${y2}" width="175" height="24" rx="5" fill="#1E293B" stroke="#334155"/><text x="38" y="${y2 + 16}" fill="#CBD5E1" font-size="11" font-family="system-ui">#${b + 1} ${escapeHtml(padded[b].slice(0, 18))}</text>`);
        const midY = y1 + 26;
        boxes.push(`<path d="M203 ${y1 + 12} H225 V${y2 + 12} H203 M225 ${midY} H255" fill="none" stroke="#38BDF8" stroke-width="1.5"/>`);
        boxes.push(`<rect x="255" y="${midY - 12}" width="150" height="24" rx="5" fill="#0F172A" stroke="#38BDF8"/><text x="265" y="${midY + 4}" fill="#94A3B8" font-size="11" font-family="system-ui">Winner M${i + 1}</text>`);
      });
      boxes.push(`<rect x="455" y="${slots === 4 ? 132 : 176}" width="165" height="32" rx="6" fill="#2563EB"/><text x="472" y="${slots === 4 ? 152 : 196}" fill="#FFFFFF" font-size="12" font-weight="700" font-family="system-ui">CHAMPION</text>`);
      const h = slots === 4 ? 290 : 380;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 650 ${h}" width="650" height="${h}">
  <rect width="650" height="${h}" rx="14" fill="#0B1120"/>
  <text x="28" y="38" fill="#F8FAFC" font-size="18" font-weight="700" font-family="system-ui">${escapeHtml(title)}</text>
  <text x="28" y="54" fill="#64748B" font-size="11" font-family="system-ui">${slots}-Team Single Elimination Bracket</text>
  ${boxes.join('\n  ')}
</svg>`;
      return svgOut('tournament-bracket.svg', svg, `${slots}-team seeded tournament bracket rendered for ${title}.`, [
        { label: 'Bracket Size', value: `${slots} teams` },
        { label: 'Round 1 Matches', value: String(pairs.length) },
      ]);
    }

    case 'twitch_panel_banner_svg': {
      await step('render', 55, 'Composing 640×180 vector stream panel');
      const heading = String(params.heading ?? 'STREAM SCHEDULE').trim();
      const subline = String(params.subline ?? 'Tue · Thu · Sat — 19:00 UTC').trim();
      const accent = String(params.accent ?? '#8B5CF6');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 180" width="640" height="180">
  <rect width="640" height="180" rx="16" fill="#090D16"/>
  <rect x="0" y="0" width="12" height="180" fill="${escapeHtml(accent)}"/>
  <rect x="16" y="16" width="608" height="148" rx="12" fill="none" stroke="${escapeHtml(accent)}" stroke-opacity="0.35" stroke-width="1.5"/>
  <text x="42" y="84" fill="#F8FAFC" font-size="34" font-weight="800" letter-spacing="1.5" font-family="system-ui">${escapeHtml(heading)}</text>
  <text x="42" y="124" fill="#CBD5E1" font-size="18" font-family="system-ui">${escapeHtml(subline)}</text>
</svg>`;
      return svgOut('stream-panel.svg', svg, `Generated 640×180 vector panel for "${heading}".`, [
        { label: 'Canvas', value: '640 × 180' },
        { label: 'Accent', value: accent },
      ]);
    }

    case 'monitor_frametime_hz_lab': {
      await step('compute', 50, 'Computing display refresh & VRR cap targets');
      const hz = Math.max(30, Number(params.hz ?? 240));
      const fps = Math.max(15, Number(params.avg_fps ?? 260));
      const frameBudget = 1000 / hz;
      const actualFrame = 1000 / fps;
      const vrrCap = hz - 3;
      const md = `# Display Refresh & Frame-Time Analysis\n\n- **Monitor Refresh:** \`${hz} Hz\` → **${frameBudget.toFixed(2)} ms/frame**\n- **Measured FPS:** \`${fps} FPS\` → **${actualFrame.toFixed(2)} ms/frame**\n- **Optimal G-Sync / FreeSync Cap:** **${vrrCap} FPS** (-3 FPS prevents V-Sync back-pressure latency spikes)\n- **Status:** ${fps >= hz ? 'Exceeds monitor refresh — cap at ' + vrrCap + ' FPS for lowest consistent VRR latency.' : 'GPU/CPU bound below refresh — enable Reflex/Anti-Lag and lower shadow settings.'}`;
      return mdOut('monitor-frametime.md', md, `${hz}Hz = ${frameBudget.toFixed(2)}ms budget; optimal VRR cap is ${vrrCap} FPS.`, [
        { label: 'Frame Budget', value: `${frameBudget.toFixed(2)} ms` },
        { label: 'Optimal VRR Cap', value: `${vrrCap} FPS` },
      ]);
    }

    case 'esports_elo_win_predictor': {
      await step('compute', 50, 'Calculating Elo win expectancy & K-factor swings');
      const ra = Number(params.rating_a ?? 1850);
      const rb = Number(params.rating_b ?? 1720);
      const k = Number(params.k_factor ?? 32);
      const expA = 1 / (1 + Math.pow(10, (rb - ra) / 400));
      const winDelta = Math.round(k * (1 - expA));
      const lossDelta = Math.round(k * (0 - expA));
      const md = `# Elo Match Prediction (K=${k})\n\n- **Team A (${ra}) Win Probability:** **${(expA * 100).toFixed(1)}%**\n- **Team B (${rb}) Win Probability:** **${((1 - expA) * 100).toFixed(1)}%**\n- **If Team A Wins:** \`+${winDelta}\` Elo (→ ${ra + winDelta})\n- **If Team A Loses:** \`${lossDelta}\` Elo (→ ${ra + lossDelta})`;
      return mdOut('elo-prediction.md', md, `Team A win odds: ${(expA * 100).toFixed(1)}% (+${winDelta} / ${lossDelta} Elo).`, [
        { label: 'Team A Win %', value: `${(expA * 100).toFixed(1)}%` },
        { label: 'Win / Loss Delta', value: `+${winDelta} / ${lossDelta}` },
      ]);
    }

    case 'stream_bitrate_encoder_calc': {
      await step('compute', 50, 'Computing OBS video/audio bitrate headroom');
      const res = String(params.resolution ?? '1080p60');
      const upload = Math.max(1, Number(params.upload_mbps ?? 15));
      const targetKbps = res === '720p60' ? 4500 : res === '1440p60' ? 12000 : 6000;
      const safeCap = Math.round(upload * 1000 * 0.75);
      const recommended = Math.min(targetKbps, Math.max(1500, safeCap - 160));
      const md = `# OBS Bitrate & Encoder Blueprint\n\n- **Target Output:** \`${res}\` | **Upload Speed:** \`${upload} Mbps\`\n- **Safe Upload Budget (75%):** \`${safeCap} kbps\`\n- **Recommended Video Bitrate:** **${recommended} kbps CBR** (+160 kbps AAC Audio)\n- **Keyframe Interval:** \`2 seconds\` | **Preset:** \`NVENC P5 / x264 veryfast\``;
      return mdOut('obs-bitrate.md', md, `Set OBS to ${recommended} kbps CBR (${res}) for zero dropped frames.`, [
        { label: 'Video Bitrate', value: `${recommended} kbps` },
        { label: 'Safe Cap', value: `${safeCap} kbps` },
      ]);
    }

    case 'loot_drop_binomial_calc': {
      await step('compute', 50, 'Evaluating binomial cumulative drop probability');
      const pct = Math.max(0.001, Math.min(99.9, Number(params.drop_pct ?? 1.5)));
      const n = Math.max(1, Number(params.attempts ?? 100));
      const p = pct / 100;
      const atLeastOne = (1 - Math.pow(1 - p, n)) * 100;
      const medianTries = Math.ceil(Math.log(0.5) / Math.log(1 - p));
      const p95Tries = Math.ceil(Math.log(0.05) / Math.log(1 - p));
      const md = `# Loot Drop & Dry-Streak Probability\n\n- **Drop Rate:** \`${pct}%\` | **Runs:** \`${n}\`\n- **Chance of ≥ 1 Drop:** **${atLeastOne.toFixed(2)}%**\n- **Expected Average Drops:** \`${(n * p).toFixed(2)}\`\n- **50% Median Runs:** \`${medianTries}\` runs | **95% Guarantee Runs:** \`${p95Tries}\` runs`;
      return mdOut('loot-probability.md', md, `${atLeastOne.toFixed(2)}% chance of >=1 drop in ${n} runs (50% median: ${medianTries}).`, [
        { label: 'P(>=1 Drop)', value: `${atLeastOne.toFixed(2)}%` },
        { label: 'Median Runs', value: String(medianTries) },
        { label: '95% Runs', value: String(p95Tries) },
      ]);
    }

    case 'dps_ttk_weapon_comparator': {
      await step('compute', 50, 'Computing weapon TTK and DPS');
      const dmg = Math.max(1, Number(params.damage ?? 28));
      const rpm = Math.max(30, Number(params.rpm ?? 720));
      const hp = Math.max(10, Number(params.target_hp ?? 150));
      const rps = rpm / 60;
      const dps = dmg * rps;
      const btk = Math.ceil(hp / dmg);
      const ttkMs = ((btk - 1) / rps) * 1000;
      const md = `# Weapon DPS & TTK Report\n\n- **Damage:** ${dmg} | **Fire Rate:** ${rpm} RPM (${rps.toFixed(2)} rounds/sec)\n- **Raw DPS:** **${dps.toFixed(1)} HP/s**\n- **Bullets to Kill (${hp} HP):** **${btk} shots**\n- **Time-to-Kill (TTK):** **${ttkMs.toFixed(0)} ms** (0 ms on first instant shot)`;
      return mdOut('weapon-ttk.md', md, `TTK: ${ttkMs.toFixed(0)} ms (${btk} shots) | ${dps.toFixed(1)} DPS.`, [
        { label: 'TTK', value: `${ttkMs.toFixed(0)} ms` },
        { label: 'Shots to Kill', value: String(btk) },
        { label: 'DPS', value: dps.toFixed(1) },
      ]);
    }

    case 'ping_tickrate_latency_lab': {
      await step('compute', 50, 'Computing netcode tick interval & total round-trip delay');
      const ping = Math.max(1, Number(params.ping_ms ?? 32));
      const tick = Math.max(10, Number(params.tickrate ?? 128));
      const tickMs = 1000 / tick;
      const total = ping + tickMs * 1.5;
      const md = `# Server Tickrate & Latency Breakdown\n\n- **Network RTT Ping:** \`${ping} ms\`\n- **Server Tick Interval (${tick} Hz):** \`${tickMs.toFixed(2)} ms\`\n- **Estimated Total Action-to-Confirm Delay:** **${total.toFixed(1)} ms** (RTT + 1.5× tick interpolation)`;
      return mdOut('tickrate-latency.md', md, `${tick}Hz tick = ${tickMs.toFixed(2)}ms; combined action delay ~${total.toFixed(1)}ms.`, [
        { label: 'Tick Interval', value: `${tickMs.toFixed(2)} ms` },
        { label: 'Total Delay', value: `${total.toFixed(1)} ms` },
      ]);
    }

    case 'ranked_climb_games_estimator': {
      await step('compute', 50, 'Estimating ranked matches to target division');
      const pts = Math.max(10, Number(params.points_needed ?? 400));
      const wr = Math.max(50.5, Math.min(95, Number(params.winrate_pct ?? 56))) / 100;
      const gain = Math.max(5, Number(params.gain_per_win ?? 22));
      const netPerGame = gain * (2 * wr - 1);
      const games = Math.ceil(pts / netPerGame);
      const hours = (games * 32) / 60;
      const md = `# Ranked Climb Projection\n\n- **Target Climb:** ${pts} points @ ${(wr * 100).toFixed(1)}% win rate (±${gain} pts)\n- **Net Expected Gain / Match:** **+${netPerGame.toFixed(2)} pts**\n- **Estimated Matches Required:** **${games} games** (~${hours.toFixed(1)} hours at 32 min/match)`;
      return mdOut('ranked-climb.md', md, `~${games} games (${hours.toFixed(1)} hrs) needed at ${(wr * 100).toFixed(0)}% win rate.`, [
        { label: 'Est. Games', value: String(games) },
        { label: 'Net Pts/Game', value: `+${netPerGame.toFixed(2)}` },
      ]);
    }

    case 'obs_scene_checklist_builder': {
      await step('compute', 50, 'Drafting isolated-track OBS studio scene blueprint');
      const platform = String(params.platform ?? 'twitch');
      const rig = String(params.dual_pc ?? 'single');
      const md = `# OBS Studio Scene & Audio Routing (${platform.toUpperCase()} · ${rig === 'dual' ? 'Dual PC' : 'Single PC'})\n\n## Core Scenes\n1. \`01_STARTING_SOON\` — Loop visual + countdown + Mic muted\n2. \`02_JUST_CHATTING\` — Full camera + chat box + ambient music\n3. \`03_GAMEPLAY\` — Game Capture (Hook Rate Normal) + Corner Cam + Alerts\n4. \`04_BRB_PRIVACY\` — Zero screen capture, muted mic\n\n## Multi-Track Audio Matrix\n- **Track 1 (Live Stream):** Mic + Game + Discord + Music + Alerts\n- **Track 2 (VOD Archive):** Mic + Game + Discord *(Music unchecked to avoid DMCA mutes)*\n- **Track 3–4 (Local Recording):** Isolated Mic & Isolated Game for crisp YouTube edits`;
      return mdOut('obs-blueprint.md', md, `OBS 4-scene + 4-track audio isolation checklist built for ${platform}.`, [
        { label: 'Audio Tracks', value: '4 isolated' },
        { label: 'Platform', value: platform.toUpperCase() },
      ]);
    }

    case 'discord_server_roles_architect': {
      await step('compute', 50, 'Architecting Discord channel categories and roles');
      const name = String(params.community_name ?? 'Apex Circuit Hub').trim();
      const focus = String(params.focus ?? 'esports');
      const md = `# Discord Blueprint: ${name} (${focus})\n\n## Role Hierarchy (Least Privilege)\n1. \`@Founder\` (Admin — 2FA required)\n2. \`@Moderators\` (Timeout, Manage Messages, Kick)\n3. \`@Verified Member\` (Post, Threads, Voice)\n4. \`@Newcomer\` (Read-only until rules onboarding complete)\n\n## Channel Categories\n- **START HERE:** \`#announcements\`, \`#rules-onboarding\`, \`#role-select\`\n- **COMMUNITY:** \`#general\`, \`#clips-highlights\`, \`#lfg-squads\`\n- **VOICE & SCRIMS:** \`Lobby 1\`, \`Lobby 2\`, \`VOD Review Room\``;
      return mdOut('discord-blueprint.md', md, `Discord server hierarchy generated for ${name}.`, [
        { label: 'Focus', value: focus },
        { label: 'Roles', value: '4 tiers' },
      ]);
    }

    case 'stream_chatbot_commands_pack': {
      await step('compute', 50, 'Compiling Nightbot / StreamElements commands');
      const handle = String(params.handle ?? 'NovaPlays').trim();
      const game = String(params.main_game ?? 'Valorant').trim();
      const code = `!addcom !discord Join the ${handle} Discord community: https://discord.gg/${handle.toLowerCase()}\n!addcom !sens Current ${game} mouse sensitivity: 800 DPI — check the panel below for cm/360°!\n!addcom !schedule Live Tue / Thu / Sat at 19:00 UTC. Turn notifications on!\n!addcom !lurk Thanks for lurking, $(user)! Enjoy the stream.\n!addcom !so Shoutout to $(touser) — go check out their channel at https://twitch.tv/$(touser)!`;
      return mdOut('chatbot-commands.md', `# Stream Chatbot Commands (${handle})\n\n\`\`\`text\n${code}\n\`\`\``, `Generated 5 core chat commands for ${handle}.`, [{ label: 'Commands', value: '5 ready' }], code, 'text');
    }

    case 'minecraft_nether_portal_calc': {
      await step('compute', 50, 'Dividing Overworld coordinates by 8 for Nether linking');
      const x = Number(params.x ?? 1240);
      const y = Number(params.y ?? 64);
      const z = Number(params.z ?? -864);
      const nx = Math.floor(x / 8);
      const nz = Math.floor(z / 8);
      const md = `# Minecraft Nether Portal Coordinates\n\n- **Overworld Portal:** \`X: ${x}, Y: ${y}, Z: ${z}\`\n- **Exact Nether Link:** **\`X: ${nx}, Y: ${y}, Z: ${nz}\`**\n- **Overworld Chunk:** \`(${Math.floor(x / 16)}, ${Math.floor(z / 16)})\` | **Nether Chunk:** \`(${Math.floor(nx / 16)}, ${Math.floor(nz / 16)})\``;
      return mdOut('nether-portal.md', md, `Build Nether portal at X: ${nx}, Y: ${y}, Z: ${nz}.`, [
        { label: 'Nether X/Z', value: `${nx}, ${nz}` },
        { label: 'Y Level', value: String(y) },
      ]);
    }

    case 'tabletop_dice_probability_lab': {
      await step('compute', 50, 'Evaluating polyhedral dice expression statistics');
      const expr = String(params.expr ?? '2d6+3').trim().toLowerCase();
      const m = expr.match(/^(\d+)d(\d+)(?:kh(\d+))?([+-]\d+)?$/);
      if (!m) throw new ToolEngineError('Use dice notation like 2d6+3, 1d20, or 4d6kh3.', 'INVALID_DICE');
      const count = Math.min(20, Math.max(1, Number(m[1])));
      const sides = Math.min(100, Math.max(2, Number(m[2])));
      const keep = m[3] ? Math.min(count, Number(m[3])) : count;
      const mod = m[4] ? Number(m[4]) : 0;
      const minVal = keep + mod;
      const maxVal = keep * sides + mod;
      const mean = keep === count ? count * ((sides + 1) / 2) + mod : keep * (sides * 0.68) + mod;
      const md = `# Tabletop Dice Analysis: \`${expr}\`\n\n- **Minimum Roll:** \`${minVal}\`\n- **Maximum Roll:** \`${maxVal}\`\n- **Expected Average:** **${mean.toFixed(2)}**\n- **Modifier Applied:** \`${mod >= 0 ? '+' : ''}${mod}\``;
      return mdOut('dice-odds.md', md, `${expr}: range ${minVal}–${maxVal}, mean ${mean.toFixed(2)}.`, [
        { label: 'Range', value: `${minVal}–${maxVal}` },
        { label: 'Mean', value: mean.toFixed(2) },
      ]);
    }

    case 'scrim_vod_review_template': {
      await step('compute', 50, 'Generating esports VOD coaching log');
      const team = String(params.team_name ?? 'Nova Five').trim();
      const map = String(params.map_name ?? 'Ascent').trim();
      const md = `# Esports VOD Review Sheet — ${team} (${map})\n\n| Round | Side | Timestamp | Death / Error Category | Concrete Fix Drill |\n|---|---|---|---|---|\n| R01 | ATK | 00:42 | Dry-peeked without flash | Wait for initiator flash timing |\n| R04 | ATK | 05:18 | Late rotation after spike plant | Assign dedicated anchor callout |\n| R09 | DEF | 12:04 | Over-aggression on eco advantage | Play crossfire trade setups |\n\n### Top 3 Practice Priorities\n1. Trade spacing within 0.4s on site entry.\n2. Economy buy discipline on bonus rounds.\n3. Comms clarity: Location + HP + Utility used.`;
      return mdOut('vod-review.md', md, `VOD review sheet created for ${team} on ${map}.`, [
        { label: 'Team', value: team },
        { label: 'Map', value: map },
      ]);
    }

    case 'pc_psu_wattage_headroom_calc': {
      await step('compute', 50, 'Sizing gaming PC PSU with transient spike headroom');
      const cpu = Number(params.cpu_tdp ?? 170);
      const gpu = Number(params.gpu_tdp ?? 320);
      const base = cpu + gpu + 90;
      const peak = Math.round(base * 1.35);
      const tiers = [550, 650, 750, 850, 1000, 1200, 1600];
      const rec = tiers.find((w) => w >= peak) ?? 1600;
      const md = `# Gaming PC PSU Wattage Sizing\n\n- **CPU + GPU + System Base Load:** \`${base} W\`\n- **Peak Transient Spike Allowance (1.35×):** \`${peak} W\`\n- **Recommended 80+ Gold / ATX 3.1 PSU:** **${rec} W** (keeps load near peak 55–65% efficiency curve)`;
      return mdOut('psu-sizing.md', md, `Recommended PSU: ${rec}W ATX 3.1 (estimated base ${base}W, transient peak ${peak}W).`, [
        { label: 'Base Load', value: `${base} W` },
        { label: 'Recommended PSU', value: `${rec} W` },
      ]);
    }

    case 'speedrun_splits_pacing_calc': {
      await step('compute', 50, 'Summing PB and Gold speedrun splits');
      const lines = String(params.splits ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let pbTotal = 0;
      let goldTotal = 0;
      const rows = lines.map((line) => {
        const [name, pbS, goldS] = line.split(',').map((s) => s.trim());
        const pb = Number(pbS) || 0;
        const gold = Number(goldS) || 0;
        pbTotal += pb;
        goldTotal += gold;
        return `| ${name || 'Split'} | ${fmtTimeSec(pb)} | ${fmtTimeSec(gold)} | -${Math.max(0, pb - gold)}s |`;
      });
      const save = Math.max(0, pbTotal - goldTotal);
      const md = `# Speedrun Sum of Best (SoB) Report\n\n- **Current PB:** \`${fmtTimeSec(pbTotal)}\` | **Sum of Best:** **${fmtTimeSec(goldTotal)}** | **Possible Time Save:** \`-${save}s\`\n\n| Split | PB | Gold | Saveable |\n|---|---:|---:|---:|\n${rows.join('\n')}`;
      return mdOut('speedrun-splits.md', md, `PB ${fmtTimeSec(pbTotal)} vs Sum of Best ${fmtTimeSec(goldTotal)} (-${save}s potential).`, [
        { label: 'Current PB', value: fmtTimeSec(pbTotal) },
        { label: 'Sum of Best', value: fmtTimeSec(goldTotal) },
        { label: 'Time Save', value: `-${save}s` },
      ]);
    }

    // =========================================================================
    // CATEGORY 26: CREATOR MEDIA, PHOTO, VIDEO & MUSIC
    // =========================================================================
    case 'ig_panorama_grid_splitter': {
      await step('render', 55, 'Computing Instagram panorama crop grid & SVG');
      const slides = Math.max(2, Math.min(6, Number(params.slides ?? 3)));
      const aspect = String(params.aspect ?? '4:5');
      const sw = 1080;
      const sh = aspect === '4:5' ? 1350 : 1080;
      const totalW = sw * slides;
      const panels = Array.from({ length: slides }, (_, i) => {
        const x = 20 + i * 110;
        return `<rect x="${x}" y="30" width="104" height="${aspect === '4:5' ? 130 : 104}" rx="6" fill="rgba(56,189,248,0.16)" stroke="#38BDF8" stroke-width="1.5"/><text x="${x + 12}" y="60" fill="#F8FAFC" font-size="13" font-weight="700" font-family="system-ui">Slide ${i + 1}</text><text x="${x + 12}" y="80" fill="#94A3B8" font-size="10" font-family="monospace">x=${i * sw}</text>`;
      }).join('');
      const svgW = 40 + slides * 110;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} 195" width="${svgW}" height="195"><rect width="${svgW}" height="195" rx="12" fill="#0F172A"/>${panels}<text x="20" y="182" fill="#CBD5E1" font-size="11" font-family="monospace">Master Canvas: ${totalW} × ${sh}px (${slides} × ${sw}×${sh})</text></svg>`;
      const ffmpeg = Array.from({ length: slides }, (_, i) => `ffmpeg -i master.jpg -vf "crop=${sw}:${sh}:${i * sw}:0" slide_${i + 1}.jpg`).join('\n');
      return svgOut('ig-panorama-grid.svg', svg, `Master canvas ${totalW}×${sh}px sliced into ${slides} seamless ${aspect} slides.`, [
        { label: 'Master Canvas', value: `${totalW}×${sh}` },
        { label: 'Slides', value: String(slides) },
      ], ffmpeg, 'bash');
    }

    case 'cinematic_film_grade_lab': {
      await step('render', 55, 'Synthesizing film emulation swatches & FFmpeg eq chain');
      const stock = String(params.stock ?? 'portra400');
      const pct = Number(params.intensity ?? 80) / 100;
      const profiles: Record<string, { label: string; palette: string[]; css: string; ffmpeg: string }> = {
        portra400: { label: 'Warm Portra 400', palette: ['#FDE68A', '#F59E0B', '#B45309', '#451A03'], css: `contrast(${(1 + 0.08 * pct).toFixed(2)}) saturate(${(1 + 0.14 * pct).toFixed(2)}) sepia(${(0.18 * pct).toFixed(2)})`, ffmpeg: `eq=contrast=1.06:saturation=1.12:gamma_r=1.04:gamma_b=0.95` },
        cinestill800t: { label: 'CineStill 800T', palette: ['#0EA5E9', '#0F766E', '#F97316', '#090D16'], css: `contrast(${(1 + 0.18 * pct).toFixed(2)}) saturate(${(1 + 0.18 * pct).toFixed(2)}) hue-rotate(-8deg)`, ffmpeg: `eq=contrast=1.15:saturation=1.15,colorbalance=bs=0.08:rh=0.06` },
        velvia50: { label: 'Vivid Velvia 50', palette: ['#10B981', '#2563EB', '#EC4899', '#1E1B4B'], css: `contrast(${(1 + 0.22 * pct).toFixed(2)}) saturate(${(1 + 0.42 * pct).toFixed(2)})`, ffmpeg: `eq=contrast=1.18:saturation=1.35` },
        tri_x: { label: 'Classic Tri-X 400 B&W', palette: ['#F8FAFC', '#94A3B8', '#334155', '#020617'], css: `grayscale(1) contrast(${(1 + 0.35 * pct).toFixed(2)})`, ffmpeg: `hue=s=0,eq=contrast=1.28:brightness=-0.02` },
      };
      const p = profiles[stock] ?? profiles.portra400;
      const swatches = p.palette.map((hex, i) => `<rect x="${28 + i * 116}" y="76" width="104" height="72" rx="10" fill="${hex}"/><text x="${28 + i * 116}" y="166" fill="#94A3B8" font-size="11" font-family="monospace">${hex}</text>`).join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 510 190" width="510" height="190"><rect width="510" height="190" rx="14" fill="#0B1120"/><text x="28" y="42" fill="#F8FAFC" font-size="20" font-weight="700" font-family="system-ui">${escapeHtml(p.label)}</text><text x="28" y="60" fill="#64748B" font-size="11" font-family="monospace">Intensity ${Math.round(pct * 100)}%</text>${swatches}</svg>`;
      const code = `/* CSS Filter */\n.film-grade { filter: ${p.css}; }\n\n# FFmpeg Video Grade\nffmpeg -i input.mp4 -vf "${p.ffmpeg}" graded.mp4`;
      return svgOut('film-grade.svg', svg, `${p.label} CSS + FFmpeg color grade generated.`, [{ label: 'Film Stock', value: p.label }], code, 'css');
    }

    case 'podcast_cover_art_svg': {
      await step('render', 55, 'Composing 3000×3000 scalable podcast cover art SVG');
      const title = String(params.show_title ?? 'SIGNAL & CRAFT').trim();
      const host = String(params.host ?? 'WITH ALEX RIVERA').trim();
      const accent = String(params.accent ?? '#F97316');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
  <rect width="600" height="600" fill="#090D16"/>
  <circle cx="480" cy="120" r="190" fill="${escapeHtml(accent)}" fill-opacity="0.18"/>
  <rect x="48" y="48" width="96" height="10" rx="5" fill="${escapeHtml(accent)}"/>
  <text x="48" y="290" fill="#FFFFFF" font-size="56" font-weight="900" font-family="system-ui">${escapeHtml(title.slice(0, 22))}</text>
  <text x="48" y="346" fill="#CBD5E1" font-size="22" letter-spacing="2" font-family="system-ui">${escapeHtml(host.slice(0, 32))}</text>
  <g stroke="${escapeHtml(accent)}" stroke-width="6" stroke-linecap="round">
    <line x1="48" y1="510" x2="48" y2="540"/><line x1="68" y1="485" x2="68" y2="540"/><line x1="88" y1="498" x2="88" y2="540"/><line x1="108" y1="468" x2="108" y2="540"/><line x1="128" y1="504" x2="128" y2="540"/>
  </g>
</svg>`;
      return svgOut('podcast-cover-3000.svg', svg, `Scalable square podcast cover generated for "${title}".`, [
        { label: 'Aspect Ratio', value: '1:1 (Apple/Spotify)' },
        { label: 'Accent', value: accent },
      ]);
    }

    case 'video_bitrate_filesize_calc': {
      await step('compute', 50, 'Computing exact video + audio export size');
      const mins = Math.max(1, Number(params.minutes ?? 18));
      const vMbps = Math.max(0.5, Number(params.video_mbps ?? 25));
      const aKbps = Math.max(64, Number(params.audio_kbps ?? 320));
      const secs = mins * 60;
      const totalMB = ((vMbps * 1000 + aKbps) * secs) / 8 / 1024 * 1.02;
      const totalGB = totalMB / 1024;
      const md = `# Video Export File Size Estimate\n\n- **Duration:** \`${mins} min\` (${secs}s)\n- **Bitrate:** \`${vMbps} Mbps\` video + \`${aKbps} kbps\` audio (+2% mux overhead)\n- **Estimated File Size:** **${totalGB >= 1 ? totalGB.toFixed(2) + ' GB' : totalMB.toFixed(0) + ' MB'}** (${totalMB.toFixed(0)} MB)`;
      return mdOut('video-filesize.md', md, `Estimated export size: ${totalGB.toFixed(2)} GB (${totalMB.toFixed(0)} MB).`, [
        { label: 'File Size', value: totalGB >= 1 ? `${totalGB.toFixed(2)} GB` : `${totalMB.toFixed(0)} MB` },
        { label: 'Combined Bitrate', value: `${(vMbps + aKbps / 1000).toFixed(2)} Mbps` },
      ]);
    }

    case 'music_bpm_delay_reverb_sync': {
      await step('compute', 50, 'Calculating musical note divisions in ms and Hz');
      const bpm = Math.max(40, Math.min(260, Number(params.bpm ?? 124)));
      const q = 60000 / bpm;
      const rows = [
        ['1/1 Whole', q * 4],
        ['1/2 Half', q * 2],
        ['1/4 Quarter', q],
        ['1/8 Eighth', q / 2],
        ['1/16 Sixteenth', q / 4],
        ['1/32 Thirty-Second', q / 8],
        ['1/8 Dotted', (q / 2) * 1.5],
        ['1/8 Triplet', (q / 2) * (2 / 3)],
      ].map(([label, ms]) => `| ${label} | ${(ms as number).toFixed(1)} ms | ${(1000 / (ms as number)).toFixed(2)} Hz |`);
      const md = `# BPM Delay & Reverb Sync (${bpm} BPM)\n\n| Subdivision | Delay / Pre-Delay | LFO Rate |\n|---|---:|---:|\n${rows.join('\n')}`;
      return mdOut('bpm-sync-table.md', md, `${bpm} BPM quarter note = ${q.toFixed(1)} ms (1/8 dotted = ${((q / 2) * 1.5).toFixed(1)} ms).`, [
        { label: '1/4 Note', value: `${q.toFixed(1)} ms` },
        { label: '1/8 Dotted', value: `${((q / 2) * 1.5).toFixed(1)} ms` },
      ]);
    }

    case 'chord_key_transposer_lab': {
      await step('compute', 50, 'Transposing chord symbols across semitone intervals');
      const input = String(params.chords ?? 'C G Am F C/E Dm7 G7').trim();
      const semi = Number(params.semitones ?? 2);
      const transposed = input.replace(/\b([A-G][#b]?)(m|maj7|min7|dim|aug|sus[24]?|add9|[0-9]+)?(\/[A-G][#b]?)?\b/g, (_m, root, qual = '', slash = '') => {
        const nr = transposeNote(root, semi);
        const ns = slash ? '/' + transposeNote(slash.slice(1), semi) : '';
        return `${nr}${qual}${ns}`;
      });
      const md = `# Chord Transposition (${semi >= 0 ? '+' : ''}${semi} semitones)\n\n- **Original:** \`${input}\`\n- **Transposed:** **\`${transposed}\`**`;
      return mdOut('transposed-chords.md', md, `Transposed (${semi >= 0 ? '+' : ''}${semi}): ${transposed}`, [
        { label: 'Shift', value: `${semi >= 0 ? '+' : ''}${semi} st` },
        { label: 'Output', value: transposed.slice(0, 28) },
      ], transposed, 'text');
    }

    case 'three_point_lighting_svg': {
      await step('render', 55, 'Drawing top-down 3-point studio lighting floorplan SVG');
      const mood = String(params.mood ?? 'cinematic');
      const kelvin = Number(params.kelvin ?? 5600);
      const ratio = mood === 'bright' ? '2:1 Soft' : mood === 'noir' ? '8:1 Dramatic' : '4:1 Cinematic';
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 320" width="520" height="320">
  <rect width="520" height="320" rx="14" fill="#0F172A"/>
  <circle cx="260" cy="145" r="24" fill="#38BDF8"/><text x="234" y="185" fill="#F8FAFC" font-size="12" font-family="system-ui">SUBJECT</text>
  <rect x="235" y="255" width="50" height="30" rx="6" fill="#64748B"/><text x="234" y="302" fill="#CBD5E1" font-size="11" font-family="system-ui">CAMERA</text>
  <circle cx="110" cy="230" r="18" fill="#F59E0B"/><line x1="126" y1="220" x2="240" y2="155" stroke="#F59E0B" stroke-dasharray="5 4" stroke-width="2"/><text x="58" y="264" fill="#FDE68A" font-size="11" font-family="system-ui">KEY 45° (${kelvin}K)</text>
  <circle cx="410" cy="230" r="15" fill="#93C5FD"/><line x1="395" y1="222" x2="282" y2="155" stroke="#93C5FD" stroke-dasharray="5 4" stroke-width="1.5"/><text x="364" y="264" fill="#BFDBFE" font-size="11" font-family="system-ui">FILL (${ratio})</text>
  <circle cx="380" cy="58" r="14" fill="#A78BFA"/><line x1="368" y1="68" x2="278" y2="132" stroke="#A78BFA" stroke-dasharray="4 4" stroke-width="1.5"/><text x="342" y="36" fill="#DDD6FE" font-size="11" font-family="system-ui">HAIR / RIM</text>
</svg>`;
      return svgOut('three-point-lighting.svg', svg, `3-point studio floorplan rendered (${ratio}, ${kelvin}K key).`, [
        { label: 'Key:Fill Ratio', value: ratio },
        { label: 'Key Color Temp', value: `${kelvin}K` },
      ]);
    }

    case 'camera_sdcard_runtime_calc': {
      await step('compute', 50, 'Calculating usable GiB card runtime');
      const gb = Number(params.card_gb ?? 256);
      const mbps = Math.max(5, Number(params.bitrate_mbps ?? 150));
      const usableMB = gb * 1000 * 0.93;
      const secs = (usableMB * 8) / mbps;
      const rawPhotos = Math.floor(usableMB / 45);
      const md = `# Media Card Capacity (${gb} GB @ ${mbps} Mbps)\n\n- **Formatted Usable Space (~93%):** \`${(usableMB / 1024).toFixed(1)} GiB\`\n- **Continuous Video Runtime:** **${fmtTimeSec(secs)}** (${(secs / 60).toFixed(0)} min)\n- **Estimated 45MB RAW Photos:** ~**${rawPhotos.toLocaleString()}** frames`;
      return mdOut('sdcard-runtime.md', md, `${gb}GB card holds ${fmtTimeSec(secs)} at ${mbps} Mbps (~${rawPhotos} RAW photos).`, [
        { label: 'Video Runtime', value: fmtTimeSec(secs) },
        { label: 'Est. RAW Photos', value: rawPhotos.toLocaleString() },
      ]);
    }

    case 'camera_exposure_triangle_ev': {
      await step('compute', 50, 'Computing EV100 & cinema ND filter stops');
      const f = Number(params.aperture ?? 2.8);
      const denom = Number(params.shutter_denom ?? 125);
      const iso = Number(params.iso ?? 400);
      const ev100 = Math.log2((f * f) * denom) - Math.log2(iso / 100);
      const ndStops = Math.max(0, Math.log2(denom / 50));
      const md = `# Exposure Triangle & EV100 Report\n\n- **Settings:** \`f/${f}\` · \`1/${denom}s\` · \`ISO ${iso}\`\n- **Scene Brightness (EV100):** **${ev100.toFixed(2)} EV**\n- **Cinema 180° Rule (1/50s) ND Needed:** **${ndStops.toFixed(1)} stops** (approx ND${Math.pow(2, Math.round(ndStops))})`;
      return mdOut('exposure-ev.md', md, `EV100 = ${ev100.toFixed(2)} (requires ~${ndStops.toFixed(1)} stops ND for 1/50s cinema shutter).`, [
        { label: 'EV100', value: `${ev100.toFixed(2)} EV` },
        { label: '1/50s ND Stops', value: `${ndStops.toFixed(1)} stops` },
      ]);
    }

    case 'youtube_thumbnail_safezone_svg': {
      await step('render', 55, 'Rendering platform UI safe-zone overlay SVG');
      const fmt = String(params.format ?? 'youtube_16_9');
      const isShort = fmt === 'shorts_9_16';
      const svg = isShort
        ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 270 480" width="270" height="480"><rect width="270" height="480" rx="14" fill="#0F172A"/><rect x="14" y="64" width="194" height="296" rx="8" fill="rgba(16,185,129,0.16)" stroke="#10B981" stroke-dasharray="6 4" stroke-width="2"/><rect x="216" y="210" width="42" height="175" rx="8" fill="rgba(239,68,68,0.28)" stroke="#EF4444"/><rect x="14" y="372" width="242" height="92" rx="8" fill="rgba(239,68,68,0.28)" stroke="#EF4444"/><text x="48" y="215" fill="#6EE7B7" font-size="14" font-weight="700" font-family="system-ui">SAFE 9:16 ZONE</text><text x="64" y="424" fill="#FCA5A5" font-size="12" font-family="system-ui">CAPTION / UI OVERLAP</text></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 270" width="480" height="270"><rect width="480" height="270" rx="14" fill="#0F172A"/><rect x="24" y="24" width="432" height="222" rx="8" fill="rgba(16,185,129,0.14)" stroke="#10B981" stroke-dasharray="6 4" stroke-width="2"/><rect x="376" y="212" width="88" height="40" rx="6" fill="rgba(239,68,68,0.35)" stroke="#EF4444"/><text x="155" y="140" fill="#6EE7B7" font-size="16" font-weight="700" font-family="system-ui">YOUTUBE 16:9 SAFE ZONE</text><text x="386" y="236" fill="#FCA5A5" font-size="11" font-family="monospace">12:34</text></svg>`;
      return svgOut('safe-zone-overlay.svg', svg, `Rendered ${isShort ? '9:16 Shorts/Reels' : '16:9 YouTube'} UI safe-zone template.`, [
        { label: 'Format', value: isShort ? '9:16 Vertical' : '16:9 Widescreen' },
      ]);
    }

    case 'timelapse_interval_planner': {
      await step('compute', 50, 'Computing timelapse shutter interval & total frames');
      const eventMin = Math.max(1, Number(params.event_mins ?? 60));
      const clipSec = Math.max(1, Number(params.clip_secs ?? 15));
      const fps = Number(params.fps ?? 30);
      const shots = clipSec * fps;
      const intervalSec = (eventMin * 60) / shots;
      const md = `# Timelapse Shoot Plan\n\n- **Total Frames Needed:** **${shots} photos** (${clipSec}s @ ${fps}fps)\n- **Shooting Interval:** **${intervalSec.toFixed(2)} seconds**\n- **Max Shutter Speed (180° motion blur):** \`${(intervalSec / 2).toFixed(2)}s\` or faster\n- **Est. RAW Storage (35MB/shot):** \`${((shots * 35) / 1024).toFixed(2)} GB\``;
      return mdOut('timelapse-plan.md', md, `Shoot 1 frame every ${intervalSec.toFixed(2)}s (${shots} total frames).`, [
        { label: 'Interval', value: `${intervalSec.toFixed(2)} s` },
        { label: 'Total Shots', value: String(shots) },
      ]);
    }

    case 'lens_focal_crop_dof_calc': {
      await step('compute', 50, 'Calculating 35mm equivalent focal length & hyperfocal distance');
      const fl = Number(params.focal_mm ?? 35);
      const crop = Number(params.crop ?? 1.5);
      const fstop = Math.max(0.95, Number(params.fstop ?? 1.8));
      const eqFl = fl * crop;
      const eqF = fstop * crop;
      const coc = 0.03 / crop;
      const hyperMm = (fl * fl) / (fstop * coc) + fl;
      const md = `# Equivalent Lens & Hyperfocal Distance\n\n- **35mm Full-Frame Equivalent:** **${eqFl.toFixed(0)}mm f/${eqF.toFixed(1)}** (DoF equivalence)\n- **Hyperfocal Distance (at f/${fstop}):** **${(hyperMm / 1000).toFixed(2)} meters** (everything from ${(hyperMm / 2000).toFixed(2)}m to ∞ sharp)`;
      return mdOut('lens-hyperfocal.md', md, `${fl}mm (${crop}× crop) = ${eqFl.toFixed(0)}mm eq., hyperfocal ${(hyperMm / 1000).toFixed(2)}m.`, [
        { label: '35mm Eq.', value: `${eqFl.toFixed(0)}mm` },
        { label: 'Hyperfocal', value: `${(hyperMm / 1000).toFixed(2)} m` },
      ]);
    }

    case 'audio_lufs_headroom_calc': {
      await step('compute', 50, 'Computing LUFS mastering gain delta');
      const measured = Number(params.measured_lufs ?? -18.5);
      const targetKey = String(params.target_platform ?? 'spotify');
      const target = targetKey === 'podcast' ? -16 : targetKey === 'broadcast' ? -23 : -14;
      const delta = target - measured;
      const md = `# Loudness (LUFS) Normalization Delta\n\n- **Measured Integrated Loudness:** \`${measured.toFixed(1)} LUFS\`\n- **Target (${targetKey}):** \`${target} LUFS\` (True Peak ceiling \`-1.0 dBTP\`)\n- **Required Gain Change:** **${delta >= 0 ? '+' : ''}${delta.toFixed(1)} dB**`;
      return mdOut('lufs-delta.md', md, `Apply ${delta >= 0 ? '+' : ''}${delta.toFixed(1)} dB gain to reach ${target} LUFS.`, [
        { label: 'Gain Delta', value: `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} dB` },
        { label: 'Target', value: `${target} LUFS` },
      ]);
    }

    case 'aspect_ratio_crop_studio': {
      await step('compute', 50, 'Simplifying GCD pixel ratio & crop frames');
      const w = Math.max(64, Number(params.width ?? 3840));
      const h = Math.max(64, Number(params.height ?? 2160));
      const g = gcd(w, h);
      const crop916W = Math.min(w, Math.round((h * 9) / 16));
      const md = `# Aspect Ratio & Crop Dimensions\n\n- **Resolution:** \`${w} × ${h} px\` (${((w * h) / 1e6).toFixed(2)} MP)\n- **Simplified Ratio:** **${w / g}:${h / g}** (${(w / h).toFixed(3)}:1)\n- **Vertical 9:16 Center Crop:** \`${crop916W} × ${h} px\``;
      return mdOut('aspect-ratio.md', md, `${w}×${h} simplifies to ${w / g}:${h / g}.`, [
        { label: 'Aspect Ratio', value: `${w / g}:${h / g}` },
        { label: 'Megapixels', value: `${((w * h) / 1e6).toFixed(2)} MP` },
      ]);
    }

    case 'print_dpi_megapixel_calc': {
      await step('compute', 50, 'Computing gallery & poster print dimensions');
      const w = Math.max(100, Number(params.px_w ?? 6000));
      const h = Math.max(100, Number(params.px_h ?? 4000));
      const mp = (w * h) / 1e6;
      const md = `# Fine-Art Print Size Matrix (${mp.toFixed(1)} MP)\n\n| Print Quality | Max Inches | Max Centimeters |\n|---|---:|---:|\n| Gallery Sharp (300 DPI) | ${(w / 300).toFixed(1)}" × ${(h / 300).toFixed(1)}" | ${((w / 300) * 2.54).toFixed(1)} × ${((h / 300) * 2.54).toFixed(1)} cm |\n| Editorial (200 DPI) | ${(w / 200).toFixed(1)}" × ${(h / 200).toFixed(1)}" | ${((w / 200) * 2.54).toFixed(1)} × ${((h / 200) * 2.54).toFixed(1)} cm |\n| Wall Poster (150 DPI) | ${(w / 150).toFixed(1)}" × ${(h / 150).toFixed(1)}" | ${((w / 150) * 2.54).toFixed(1)} × ${((h / 150) * 2.54).toFixed(1)} cm |`;
      return mdOut('print-dpi.md', md, `${mp.toFixed(1)} MP prints up to ${(w / 300).toFixed(1)}"×${(h / 300).toFixed(1)}" at 300 DPI.`, [
        { label: '300 DPI Max', value: `${(w / 300).toFixed(1)}" × ${(h / 300).toFixed(1)}"` },
        { label: 'Megapixels', value: `${mp.toFixed(1)} MP` },
      ]);
    }

    case 'guitar_capo_key_mapper': {
      await step('compute', 50, 'Mapping open chord shapes to capo frets');
      const target = String(params.target_key ?? 'Bb');
      const norm = FLAT_MAP[target] ?? target;
      const targetIdx = Math.max(0, NOTES_SHARP.indexOf(norm));
      const shapes = ['C', 'A', 'G', 'E', 'D'];
      const rows = shapes.map((shape) => {
        const sIdx = NOTES_SHARP.indexOf(shape);
        const fret = (targetIdx - sIdx + 12) % 12;
        return `| Play **${shape}** shapes | Capo **Fret ${fret}** | ${fret <= 5 ? 'Recommended (bright, open)' : 'High register shimmer'} |`;
      });
      const md = `# Guitar Capo Map for Key of ${target}\n\n| Open Shape Family | Capo Position | Tone Note |\n|---|---|---|\n${rows.join('\n')}`;
      return mdOut('guitar-capo-map.md', md, `Mapped all 5 CAGED open shapes for concert key ${target}.`, [{ label: 'Concert Key', value: target }]);
    }

    case 'video_script_teleprompter_pacer': {
      await step('compute', 50, 'Timing script words & paragraph cut density');
      const script = String(params.script ?? '').trim();
      const wpm = Math.max(80, Number(params.wpm ?? 145));
      const words = script.split(/\s+/).filter(Boolean).length;
      const totalSec = (words / wpm) * 60;
      const paras = script.split(/\n\s*\n/).filter(Boolean);
      const md = `# Teleprompter Pacing Report\n\n- **Total Words:** \`${words}\` @ \`${wpm} WPM\`\n- **Estimated Voiceover Runtime:** **${fmtTimeSec(totalSec)}**\n- **Segments:** ${paras.length} paragraphs (insert visual B-roll cut every ~12–15 seconds).`;
      return mdOut('teleprompter-pace.md', md, `${words} words ≈ ${fmtTimeSec(totalSec)} at ${wpm} WPM.`, [
        { label: 'Runtime', value: fmtTimeSec(totalSec) },
        { label: 'Word Count', value: String(words) },
      ]);
    }

    case 'storyboard_shotlist_generator': {
      await step('compute', 50, 'Structuring shoot-day shot list table');
      const project = String(params.project ?? 'Brand Launch Documentary').trim();
      const scenes = String(params.scenes ?? 'Intro, B-Roll, Macro, CTA').split(',').map((s) => s.trim()).filter(Boolean);
      const rows = scenes.map((s, i) => `| S${String(i + 1).padStart(2, '0')} | ${s} | ${i % 2 === 0 ? 'A-Roll 35mm f/2' : 'B-Roll 85mm 60fps'} | Lav + Boom |`);
      const md = `# Production Shot List: ${project}\n\n| Shot | Scene Description | Lens / Framing | Audio |\n|---|---|---|---|\n${rows.join('\n')}`;
      return mdOut('shot-list.md', md, `Generated ${scenes.length}-shot production schedule for ${project}.`, [{ label: 'Scenes', value: String(scenes.length) }]);
    }

    case 'podcast_episode_shownotes_kit': {
      await step('compute', 50, 'Drafting RSS-ready podcast show notes');
      const ep = String(params.episode_title ?? 'EP 42 — Designing Tools That Respect Attention').trim();
      const guest = String(params.guest ?? 'Jordan Lee').trim();
      const md = `# ${ep}\n\nIn this conversation with **${guest}**, we unpack practical craft principles, workflow trade-offs, and lessons learned shipping resilient digital tools.\n\n## Episode Chapters\n- \`00:00\` — Cold open & guest introduction\n- \`06:30\` — Core mental models & anti-patterns\n- \`24:15\` — Production case study & rapid Q&A\n- \`41:00\` — Key takeaways & where to follow ${guest.split(',')[0]}\n\n## Subscribe & Links\n- Share feedback via the show newsletter or RSS feed.`;
      return mdOut('podcast-shownotes.md', md, `Generated structured show notes and chapter skeleton for "${ep}".`, [{ label: 'Chapters', value: '4 markers' }]);
    }

    case 'sponsor_media_kit_rate_calc': {
      await step('compute', 50, 'Computing tiered sponsorship CPM quotes');
      const views = Math.max(500, Number(params.avg_views ?? 45000));
      const cpm = Math.max(5, Number(params.cpm ?? 28));
      const midroll = Math.round((views / 1000) * cpm);
      const dedicated = Math.round(midroll * 2.4);
      const bundle3 = Math.round(midroll * 3 * 0.88);
      const md = `# Creator Sponsorship Rate Card\n\n- **30-Day Avg Views:** \`${views.toLocaleString()}\` | **Benchmark CPM:** \`$${cpm}\`\n- **60s Mid-Roll Integration:** **$${midroll.toLocaleString()}**\n- **Dedicated Integration / Feature:** **$${dedicated.toLocaleString()}**\n- **3-Episode Package (12% off):** **$${bundle3.toLocaleString()}**`;
      return mdOut('sponsor-rate-card.md', md, `Fair mid-roll rate: $${midroll.toLocaleString()} (3-pack: $${bundle3.toLocaleString()}).`, [
        { label: 'Mid-Roll Rate', value: `$${midroll.toLocaleString()}` },
        { label: 'Dedicated', value: `$${dedicated.toLocaleString()}` },
      ]);
    }

    // =========================================================================
    // CATEGORY 27: FITNESS, SPORTS & PERFORMANCE LAB
    // =========================================================================
    case 'tdee_mifflin_macro_planner': {
      await step('compute', 50, 'Computing Mifflin-St Jeor BMR, TDEE & macro targets');
      const sex = String(params.sex ?? 'male');
      const w = Number(params.weight_kg ?? 76);
      const h = Number(params.height_cm ?? 178);
      const age = Number(params.age ?? 29);
      const act = Number(params.activity ?? 1.55);
      const bmr = 10 * w + 6.25 * h - 5 * age + (sex === 'female' ? -161 : 5);
      const tdee = Math.round(bmr * act);
      const cut = tdee - 400;
      const bulk = tdee + 250;
      const prot = Math.round(w * 2.0);
      const fat = Math.round((tdee * 0.27) / 9);
      const carbs = Math.max(50, Math.round((tdee - prot * 4 - fat * 9) / 4));
      const md = `# TDEE & Macronutrient Blueprint\n\n- **Resting BMR:** \`${Math.round(bmr)} kcal/day\`\n- **Maintenance TDEE:** **${tdee} kcal/day**\n- **Fat-Loss Target (-400):** \`${cut} kcal/day\` | **Lean Bulk (+250):** \`${bulk} kcal/day\`\n\n## Maintenance Macro Split\n- **Protein:** ${prot}g (${prot * 4} kcal) | **Fat:** ${fat}g (${fat * 9} kcal) | **Carbs:** ${carbs}g (${carbs * 4} kcal)`;
      return mdOut('tdee-macros.md', md, `TDEE: ${tdee} kcal/day (BMR ${Math.round(bmr)}) — ${prot}g P / ${carbs}g C / ${fat}g F.`, [
        { label: 'TDEE', value: `${tdee} kcal` },
        { label: 'BMR', value: `${Math.round(bmr)} kcal` },
        { label: 'Protein Target', value: `${prot}g/day` },
      ]);
    }

    case 'riegel_race_time_predictor': {
      await step('compute', 50, 'Projecting equivalent race distances with Riegel 1.06 exponent');
      const d1 = Math.max(1, Number(params.distance_km ?? 5));
      const t1 = parseTimeSec(String(params.time_mmss ?? '23:30'));
      const targets: Array<[string, number]> = [['5K', 5], ['10K', 10], ['Half Marathon', 21.0975], ['Marathon', 42.195]];
      const rows = targets.map(([label, d2]) => {
        const pred = t1 * Math.pow(d2 / d1, 1.06);
        return `| ${label} | **${fmtTimeSec(pred)}** | ${fmtTimeSec(pred / d2)} /km |`;
      });
      const md = `# Riegel Race Time Predictions\n\n- **Baseline:** ${d1} km in \`${fmtTimeSec(t1)}\` (${fmtTimeSec(t1 / d1)} /km)\n\n| Distance | Predicted Finish | Target Pace |\n|---|---:|---:|\n${rows.join('\n')}`;
      const mar = t1 * Math.pow(42.195 / d1, 1.06);
      return mdOut('riegel-race-predictor.md', md, `Projected 10K: ${fmtTimeSec(t1 * Math.pow(10 / d1, 1.06))} | Marathon: ${fmtTimeSec(mar)}.`, [
        { label: '10K Pred', value: fmtTimeSec(t1 * Math.pow(10 / d1, 1.06)) },
        { label: 'Marathon Pred', value: fmtTimeSec(mar) },
      ]);
    }

    case 'one_rm_strength_percent_lab': {
      await step('compute', 50, 'Averaging Epley & Brzycki 1RM strength curves');
      const w = Math.max(5, Number(params.weight ?? 100));
      const r = Math.max(1, Math.min(15, Number(params.reps ?? 5)));
      const epley = r === 1 ? w : w * (1 + r / 30);
      const brzycki = r === 1 ? w : w * (36 / (37 - r));
      const avg = (epley + brzycki) / 2;
      const pcts = [95, 90, 85, 80, 75, 70, 65];
      const rows = pcts.map((p) => `| ${p}% | **${((avg * p) / 100).toFixed(1)} kg** | ${p >= 90 ? '1–3 reps' : p >= 80 ? '4–6 reps' : '8–12 reps'} |`);
      const md = `# 1RM Strength & Training Load Chart\n\n- **Epley 1RM:** ${epley.toFixed(1)} kg | **Brzycki 1RM:** ${brzycki.toFixed(1)} kg\n- **Consensus 1RM:** **${avg.toFixed(1)} kg**\n\n| % of 1RM | Load (kg) | Rep Zone |\n|---|---:|---|\n${rows.join('\n')}`;
      return mdOut('one-rm-chart.md', md, `Estimated 1RM: ${avg.toFixed(1)} kg (80% working load: ${(avg * 0.8).toFixed(1)} kg).`, [
        { label: 'Est. 1RM', value: `${avg.toFixed(1)} kg` },
        { label: '80% Load', value: `${(avg * 0.8).toFixed(1)} kg` },
      ]);
    }

    case 'karvonen_hr_zones_lab': {
      await step('compute', 50, 'Computing Karvonen Heart-Rate Reserve bands');
      const age = Number(params.age ?? 30);
      const rhr = Number(params.resting_hr ?? 58);
      const maxHr = Math.round(208 - 0.7 * age);
      const hrr = Math.max(40, maxHr - rhr);
      const bands: Array<[string, number, number, string]> = [
        ['Zone 1 — Recovery', 0.5, 0.6, 'Active recovery & warm-up'],
        ['Zone 2 — Aerobic Base', 0.6, 0.7, 'Mitochondrial density & fat oxidation'],
        ['Zone 3 — Tempo', 0.7, 0.8, 'Aerobic endurance pace'],
        ['Zone 4 — Lactate Threshold', 0.8, 0.9, 'Race pace threshold intervals'],
        ['Zone 5 — VO2max', 0.9, 1.0, 'Maximal anaerobic / HIIT'],
      ];
      const rows = bands.map(([name, lo, hi, desc]) => `| ${name} | **${Math.round(rhr + hrr * lo)}–${Math.round(rhr + hrr * hi)} bpm** | ${desc} |`);
      const md = `# Karvonen Heart-Rate Training Zones\n\n- **Est. Max HR (Tanaka):** \`${maxHr} bpm\` | **Resting HR:** \`${rhr} bpm\` | **HR Reserve:** \`${hrr} bpm\`\n\n| Zone | Target BPM | Adaptation |\n|---|---:|---|\n${rows.join('\n')}`;
      return mdOut('karvonen-hr-zones.md', md, `Zone 2 aerobic base: ${Math.round(rhr + hrr * 0.6)}–${Math.round(rhr + hrr * 0.7)} bpm (Max ${maxHr}).`, [
        { label: 'Max HR', value: `${maxHr} bpm` },
        { label: 'Zone 2 Base', value: `${Math.round(rhr + hrr * 0.6)}–${Math.round(rhr + hrr * 0.7)} bpm` },
      ]);
    }

    case 'progressive_overload_split_builder': {
      await step('compute', 50, 'Building 4-week progressive overload mesocycle');
      const split = String(params.split ?? 'upper_lower');
      const goal = String(params.goal ?? 'hypertrophy');
      const reps = goal === 'strength' ? '4×4–6' : '3×8–12';
      const md = `# 4-Week Progressive Overload Mesocycle (${split.replace('_', ' ').toUpperCase()} · ${goal})\n\n| Week | Intensity (RPE) | Progression Rule | Rep Target |\n|---|---|---|---|\n| Week 1 | RPE 7 | Establish clean technical baseline | ${reps} |\n| Week 2 | RPE 8 | +1 rep per set or +2.5% load | ${reps} |\n| Week 3 | RPE 8.5–9 | Add 1 top working set on primary compounds | ${reps} |\n| Week 4 | Deload (RPE 6) | Reduce total sets by 40%, keep bar speed crisp | 2×6 |`;
      return mdOut('progressive-split.md', md, `4-week ${split} ${goal} progression built with Week 4 deload.`, [
        { label: 'Split', value: split.replace('_', '/') },
        { label: 'Rep Scheme', value: reps },
      ]);
    }

    case 'wilks_dots_powerlifting_score': {
      await step('compute', 50, 'Evaluating official IPF DOTS polynomial');
      const sex = String(params.sex ?? 'male');
      const bw = Math.max(40, Math.min(210, Number(params.bodyweight_kg ?? 82)));
      const tot = Math.max(50, Number(params.total_kg ?? 520));
      const c = sex === 'female'
        ? [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706]
        : [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093];
      const denom = c[0] + c[1] * bw + c[2] * bw ** 2 + c[3] * bw ** 3 + c[4] * bw ** 4;
      const dots = (500 / denom) * tot;
      const md = `# IPF DOTS Relative Strength Score\n\n- **Division:** ${sex === 'female' ? 'Women’s' : 'Men’s'} | **Bodyweight:** \`${bw} kg\` | **Total:** \`${tot} kg\`\n- **DOTS Score:** **${dots.toFixed(2)}**\n- **Classification:** ${dots >= 450 ? 'Elite National/International' : dots >= 375 ? 'Advanced Competitive' : dots >= 300 ? 'Intermediate Lifter' : 'Developing Lifter'}`;
      return mdOut('dots-score.md', md, `DOTS Score: ${dots.toFixed(2)} (${tot}kg @ ${bw}kg).`, [
        { label: 'DOTS Score', value: dots.toFixed(2) },
        { label: 'Bodyweight Ratio', value: `${(tot / bw).toFixed(2)}× BW` },
      ]);
    }

    case 'barbell_plate_loader_svg': {
      await step('render', 55, 'Calculating IPF per-side barbell plates & SVG diagram');
      const target = Math.max(20, Number(params.target_kg ?? 142.5));
      let perSide = Math.max(0, (target - 20) / 2);
      const specs: Array<{ w: number; color: string; h: number }> = [
        { w: 25, color: '#EF4444', h: 120 },
        { w: 20, color: '#2563EB', h: 120 },
        { w: 15, color: '#EAB308', h: 108 },
        { w: 10, color: '#22C55E', h: 96 },
        { w: 5, color: '#F8FAFC', h: 74 },
        { w: 2.5, color: '#1E293B', h: 60 },
        { w: 1.25, color: '#94A3B8', h: 48 },
      ];
      const loaded: Array<{ w: number; color: string; h: number }> = [];
      for (const p of specs) {
        while (perSide >= p.w - 0.001) {
          loaded.push(p);
          perSide -= p.w;
        }
      }
      const actual = 20 + loaded.reduce((s, p) => s + p.w * 2, 0);
      const leftPlates = loaded.map((p, i) => `<rect x="${170 - i * 16}" y="${105 - p.h / 2}" width="13" height="${p.h}" rx="3" fill="${p.color}" stroke="#020617"/>`).join('');
      const rightPlates = loaded.map((p, i) => `<rect x="${317 + i * 16}" y="${105 - p.h / 2}" width="13" height="${p.h}" rx="3" fill="${p.color}" stroke="#020617"/>`).join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 210" width="500" height="210"><rect width="500" height="210" rx="14" fill="#0F172A"/><rect x="40" y="99" width="420" height="12" rx="4" fill="#94A3B8"/>${leftPlates}${rightPlates}<text x="20" y="28" fill="#F8FAFC" font-size="16" font-weight="700" font-family="system-ui">Loaded Bar: ${actual} kg (20kg Olympic Bar)</text><text x="20" y="194" fill="#CBD5E1" font-size="11" font-family="monospace">Per side: ${loaded.map((p) => p.w + 'kg').join(' + ') || 'Empty bar'}</text></svg>`;
      return svgOut('barbell-loader.svg', svg, `${actual} kg loaded: per side [${loaded.map((p) => p.w).join(', ') || '0'}] kg.`, [
        { label: 'Total Bar Weight', value: `${actual} kg` },
        { label: 'Plates / Side', value: String(loaded.length) },
      ]);
    }

    case 'running_pace_split_converter': {
      await step('compute', 50, 'Converting min/km pace to min/mile & treadmill speed');
      const secKm = Math.max(120, parseTimeSec(String(params.pace_km ?? '5:00')));
      const secMi = secKm * 1.609344;
      const kmh = 3600 / secKm;
      const mph = kmh / 1.609344;
      const md = `# Running Pace & Speed Conversion\n\n- **Pace per km:** **${fmtTimeSec(secKm)} /km**\n- **Pace per mile:** **${fmtTimeSec(secMi)} /mi**\n- **Treadmill Speed:** \`${kmh.toFixed(2)} km/h\` (\`${mph.toFixed(2)} mph\`)\n- **5K Split:** \`${fmtTimeSec(secKm * 5)}\` | **10K Split:** \`${fmtTimeSec(secKm * 10)}\``;
      return mdOut('running-pace.md', md, `${fmtTimeSec(secKm)}/km = ${fmtTimeSec(secMi)}/mi (${kmh.toFixed(1)} km/h).`, [
        { label: 'min/mi', value: `${fmtTimeSec(secMi)} /mi` },
        { label: 'Speed', value: `${kmh.toFixed(2)} km/h` },
      ]);
    }

    case 'water_electrolyte_sweat_calc': {
      await step('compute', 50, 'Estimating daily water & exercise sodium needs');
      const w = Number(params.weight_kg ?? 75);
      const mins = Number(params.workout_mins ?? 60);
      const climate = String(params.climate ?? 'moderate');
      const baseL = w * 0.035;
      const sweatRate = climate === 'hot' ? 1.2 : climate === 'cool' ? 0.55 : 0.85;
      const workoutL = (mins / 60) * sweatRate;
      const sodiumMg = Math.round(workoutL * 850);
      const md = `# Hydration & Electrolyte Plan\n\n- **Daily Baseline Fluid:** \`${baseL.toFixed(2)} L\`\n- **Session Replacement (${mins} min, ${climate}):** \`+${workoutL.toFixed(2)} L\`\n- **Total Daily Fluid Target:** **${(baseL + workoutL).toFixed(2)} L**\n- **Workout Sodium Replacement:** **~${sodiumMg} mg**`;
      return mdOut('hydration-plan.md', md, `Target ${(baseL + workoutL).toFixed(2)} L/day + ~${sodiumMg} mg workout sodium.`, [
        { label: 'Total Fluid', value: `${(baseL + workoutL).toFixed(2)} L` },
        { label: 'Workout Sodium', value: `${sodiumMg} mg` },
      ]);
    }

    case 'body_whtr_bmi_reference': {
      await step('compute', 50, 'Evaluating WHtR and BMI health bands');
      const h = Number(params.height_cm ?? 178);
      const w = Number(params.weight_kg ?? 76);
      const waist = Number(params.waist_cm ?? 82);
      const whtr = waist / h;
      const bmi = w / ((h / 100) ** 2);
      const md = `# WHtR & BMI Reference\n\n- **Waist-to-Height Ratio (WHtR):** **${whtr.toFixed(3)}** (${whtr < 0.5 ? 'Healthy (<0.50 guideline)' : whtr < 0.6 ? 'Increased central risk' : 'High central risk'})\n- **BMI:** **${bmi.toFixed(1)} kg/m²** *(note: BMI does not distinguish lean muscle mass)*`;
      return mdOut('whtr-bmi.md', md, `WHtR: ${whtr.toFixed(3)} | BMI: ${bmi.toFixed(1)}.`, [
        { label: 'WHtR', value: whtr.toFixed(3) },
        { label: 'BMI', value: bmi.toFixed(1) },
      ]);
    }

    case 'hiit_tabata_interval_builder': {
      await step('compute', 50, 'Timing HIIT work/rest intervals');
      const work = Number(params.work_sec ?? 30);
      const rest = Number(params.rest_sec ?? 30);
      const rounds = Number(params.rounds ?? 12);
      const totalSec = (work + rest) * rounds;
      const md = `# HIIT Interval Protocol (${rounds} Rounds)\n\n- **Structure:** \`${work}s WORK / ${rest}s REST\` (Ratio 1:${(rest / work).toFixed(2)})\n- **Total Main Block:** **${fmtTimeSec(totalSec)}** (Active work: \`${fmtTimeSec(work * rounds)}\`)\n- **Session Total (+5m warm-up / +3m cool-down):** \`${fmtTimeSec(totalSec + 480)}\``;
      return mdOut('hiit-protocol.md', md, `${rounds}×(${work}s/${rest}s) HIIT block = ${fmtTimeSec(totalSec)} main work.`, [
        { label: 'Main Block', value: fmtTimeSec(totalSec) },
        { label: 'Active Work', value: fmtTimeSec(work * rounds) },
      ]);
    }

    case 'vo2max_cooper_test_calc': {
      await step('compute', 50, 'Computing Cooper 12-minute VO2max');
      const d = Number(params.distance_m ?? 2650);
      const vo2 = Math.max(15, (d - 504.9) / 44.73);
      const rating = vo2 >= 55 ? 'Superior' : vo2 >= 46 ? 'Excellent' : vo2 >= 38 ? 'Good' : 'Developing';
      const md = `# Cooper 12-Minute VO2max Estimate\n\n- **Distance Covered:** \`${d} m\`\n- **Estimated VO2max:** **${vo2.toFixed(1)} mL/kg/min** (${rating})`;
      return mdOut('vo2max-cooper.md', md, `Estimated VO2max: ${vo2.toFixed(1)} mL/kg/min (${rating}).`, [
        { label: 'VO2max', value: `${vo2.toFixed(1)}` },
        { label: 'Rating', value: rating },
      ]);
    }

    case 'cycling_ftp_power_zones': {
      await step('compute', 50, 'Generating Coggan 7-zone FTP power bands');
      const ftp = Number(params.ftp_watts ?? 265);
      const w = Number(params.weight_kg ?? 74);
      const wkg = ftp / w;
      const zones: Array<[string, number, number]> = [
        ['Z1 Active Recovery', 0, 0.55],
        ['Z2 Endurance', 0.56, 0.75],
        ['Z3 Tempo', 0.76, 0.9],
        ['Z4 Lactate Threshold', 0.91, 1.05],
        ['Z5 VO2max', 1.06, 1.2],
        ['Z6 Anaerobic Capacity', 1.21, 1.5],
      ];
      const rows = zones.map(([z, a, b]) => `| ${z} | ${Math.round(ftp * a)}–${Math.round(ftp * b)} W |`);
      const md = `# Cycling Coggan FTP Zones (${ftp}W · ${wkg.toFixed(2)} W/kg)\n\n| Zone | Power Band |\n|---|---:|\n${rows.join('\n')}\n| Z7 Neuromuscular | > ${Math.round(ftp * 1.5)} W |`;
      return mdOut('cycling-ftp.md', md, `FTP ${ftp}W = ${wkg.toFixed(2)} W/kg (Z2: ${Math.round(ftp * 0.56)}–${Math.round(ftp * 0.75)}W).`, [
        { label: 'W/kg', value: `${wkg.toFixed(2)} W/kg` },
        { label: 'Z2 Endurance', value: `${Math.round(ftp * 0.56)}–${Math.round(ftp * 0.75)} W` },
      ]);
    }

    case 'protein_intake_bodyweight_calc': {
      await step('compute', 50, 'Calculating per-meal protein distribution');
      const w = Number(params.weight_kg ?? 76);
      const meals = Math.max(2, Number(params.meals ?? 4));
      const goal = String(params.goal ?? 'hypertrophy');
      const mult = goal === 'cut' ? 2.1 : goal === 'general' ? 1.4 : 1.8;
      const daily = Math.round(w * mult);
      const perMeal = Math.round(daily / meals);
      const md = `# Daily Protein Distribution (${goal})\n\n- **Daily Target (${mult} g/kg):** **${daily} g/day**\n- **Per Meal (${meals} meals):** **${perMeal} g/meal** (${perMeal >= 25 ? 'Exceeds ~2.5g leucine MPS threshold' : 'Consider consolidating into fewer meals to hit 30g/meal'})`;
      return mdOut('protein-plan.md', md, `${daily}g/day protein (${perMeal}g across ${meals} meals).`, [
        { label: 'Daily Protein', value: `${daily} g` },
        { label: 'Per Meal', value: `${perMeal} g` },
      ]);
    }

    case 'sleep_cycle_recovery_planner': {
      await step('compute', 50, 'Back-calculating 90-minute sleep cycles');
      const wake = String(params.wake_time ?? '06:30').trim();
      const [hh, mm] = wake.split(':').map((n) => Number(n));
      if (Number.isNaN(hh) || Number.isNaN(mm)) throw new ToolEngineError('Use 24-hour HH:MM format (e.g. 06:30).', 'INVALID_TIME');
      const wakeMin = hh * 60 + mm;
      const opts = [6, 5, 4].map((cycles) => {
        const bedMin = ((wakeMin - cycles * 90 - 15) % 1440 + 1440) % 1440;
        const bh = String(Math.floor(bedMin / 60)).padStart(2, '0');
        const bm = String(bedMin % 60).padStart(2, '0');
        return `- **${cycles} Cycles (${(cycles * 1.5).toFixed(1)}h sleep):** Lights out at **${bh}:${bm}**`;
      });
      const md = `# 90-Minute Sleep Cycle Planner (Wake ${wake})\n\nIncludes 15 minutes average sleep onset latency:\n\n${opts.join('\n')}`;
      return mdOut('sleep-cycles.md', md, `Computed 4, 5, and 6-cycle bedtimes for a ${wake} wake-up.`, [{ label: 'Wake Target', value: wake }]);
    }

    case 'training_volume_tonnage_calc': {
      await step('compute', 50, 'Summing workout tonnage and working sets');
      const lines = String(params.log ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let tonnage = 0;
      let totalSets = 0;
      const rows = lines.map((l) => {
        const [ex, s, r, w] = l.split(',').map((p) => p.trim());
        const vol = (Number(s) || 0) * (Number(r) || 0) * (Number(w) || 0);
        tonnage += vol;
        totalSets += Number(s) || 0;
        return `| ${ex || 'Exercise'} | ${s}×${r} @ ${w}kg | **${vol.toLocaleString()} kg** |`;
      });
      const md = `# Workout Volume & Tonnage Audit\n\n- **Total Working Sets:** \`${totalSets}\` | **Session Tonnage:** **${tonnage.toLocaleString()} kg**\n\n| Exercise | Prescription | Tonnage |\n|---|---|---:|\n${rows.join('\n')}`;
      return mdOut('workout-tonnage.md', md, `Session tonnage: ${tonnage.toLocaleString()} kg across ${totalSets} sets.`, [
        { label: 'Total Tonnage', value: `${tonnage.toLocaleString()} kg` },
        { label: 'Working Sets', value: String(totalSets) },
      ]);
    }

    case 'swimming_css_pace_calc': {
      await step('compute', 50, 'Computing Critical Swim Speed (CSS)');
      const t400 = Number(params.t400_sec ?? 390);
      const t200 = Number(params.t200_sec ?? 185);
      if (t400 <= t200) throw new ToolEngineError('400m time must exceed 200m time.', 'INVALID_SWIM_TIMES');
      const cssMs = 200 / (t400 - t200);
      const pace100 = 100 / cssMs;
      const md = `# Critical Swim Speed (CSS) Report\n\n- **CSS Speed:** \`${cssMs.toFixed(3)} m/s\`\n- **CSS Threshold Pace:** **${fmtTimeSec(pace100)} / 100m**\n- **Easy Aerobic Pace (+8s):** \`${fmtTimeSec(pace100 + 8)} / 100m\``;
      return mdOut('swimming-css.md', md, `CSS threshold pace: ${fmtTimeSec(pace100)} per 100m.`, [{ label: 'CSS / 100m', value: fmtTimeSec(pace100) }]);
    }

    case 'creatine_caffeine_dosing_ref': {
      await step('compute', 50, 'Scaling evidence-based ergogenic dosing ranges');
      const w = Number(params.weight_kg ?? 76);
      const md = `# Sports Nutrition Reference (${w} kg)\n\n- **Creatine Monohydrate (Daily):** **${(w * 0.05).toFixed(1)}–${(w * 0.07).toFixed(1)} g/day** (typically 5g daily, no loading required)\n- **Pre-Workout Caffeine (3–6 mg/kg):** **${Math.round(w * 3)}–${Math.round(w * 6)} mg** taken 45–60 min pre-session *(stay under 400mg/day general ceiling)*`;
      return mdOut('ergogenic-dosing.md', md, `Creatine ~${(w * 0.06).toFixed(1)}g/day; caffeine ${Math.round(w * 3)}–${Math.min(400, Math.round(w * 5))}mg.`, [
        { label: 'Creatine', value: `${(w * 0.05).toFixed(1)}–${(w * 0.07).toFixed(1)} g` },
        { label: 'Caffeine (3mg/kg)', value: `${Math.round(w * 3)} mg` },
      ]);
    }

    case 'caffeine_halflife_cutoff_calc': {
      await step('compute', 50, 'Modeling 5-hour exponential caffeine clearance');
      const dose = Number(params.dose_mg ?? 200);
      const hrs = Number(params.hours_before_bed ?? 8);
      const rem = dose * Math.pow(0.5, hrs / 5);
      const md = `# Caffeine Clearance Model (${dose} mg, ${hrs}h before bed)\n\n- **At +2h:** \`${(dose * Math.pow(0.5, 2 / 5)).toFixed(0)} mg\`\n- **At +5h (1 half-life):** \`${(dose / 2).toFixed(0)} mg\`\n- **At Bedtime (+${hrs}h):** **${rem.toFixed(0)} mg remaining** (${rem <= 50 ? 'Low sleep-disruption risk' : 'Elevated — move intake earlier to stay under 50mg at bedtime'})`;
      return mdOut('caffeine-clearance.md', md, `~${rem.toFixed(0)} mg caffeine still active at bedtime (+${hrs}h).`, [
        { label: 'At Bedtime', value: `${rem.toFixed(0)} mg` },
        { label: 'Sleep Impact', value: rem <= 50 ? 'Low' : 'Elevated' },
      ]);
    }

    case 'warmup_mobility_flow_builder': {
      await step('compute', 50, 'Sequencing 10-minute RAMP dynamic warm-up');
      const session = String(params.session ?? 'lower');
      const flows: Record<string, string[]> = {
        lower: ['3 min brisk incline walk / bike', '90/90 Hip Switches × 10/side', 'World’s Greatest Stretch × 6/side', 'Glute Bridges × 15 + Bodyweight Squats × 12', 'Empty Bar × 10 → 50% × 5 → 75% × 3'],
        upper: ['3 min row / arm swings', 'Thoracic Open Books × 8/side', 'Band Pull-Aparts × 20 + Scapular Push-Ups × 12', 'External Rotations × 12/side', 'Empty Bar × 12 → 50% × 6 → 75% × 3'],
        run: ['3 min easy jog + ankle hops', 'Leg Swings (Front & Lateral) × 12/side', 'Walking Lunges with Twist × 10', 'A-Skips & High Knees × 2×25m', '3 × 60m progressive strides'],
      };
      const stepsList = flows[session] ?? flows.lower;
      const md = `# 10-Minute RAMP Warm-Up (${session.toUpperCase()})\n\n${stepsList.map((s, i) => `${i + 1}. ${s}`).join('\n')}`;
      return mdOut('warmup-flow.md', md, `5-step RAMP dynamic warm-up built for ${session} training.`, [{ label: 'Protocol', value: '10-Min RAMP' }]);
    }

    default:
      return null;
  }
}
