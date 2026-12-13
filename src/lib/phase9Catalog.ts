import type { InteractiveStep, StepControl, ToolSpec, UIMode } from './catalog';

function t(
  id: string,
  name: string,
  shortPitch: string,
  category: string,
  uiMode: UIMode,
  ctaLabel: string,
  keywords: string[],
  companionIds: string[],
  title: string,
  subtitle: string,
  controls: StepControl[]
): ToolSpec {
  const steps: InteractiveStep[] = [{ id: 'main', title, subtitle, controls }];
  return { id, name, shortPitch, category, uiMode, ctaLabel, keywords, companionIds, sampleValues: [], steps, fineTune: [] };
}

export const PHASE9_TOOLS: ToolSpec[] = [
  // =========================================================================
  // CATEGORY 25: GAMING, ESPORTS & STREAMING TOOLS (20 TOOLS)
  // =========================================================================
  t('fps_cm360_edpi_converter', 'FPS cm/360° & eDPI Sensitivity Converter', 'Convert mouse DPI and in-game sensitivity across CS2, Valorant, Apex Legends, Overwatch 2, and Fortnite with exact cm/360° and in/360°.', 'gaming_esports', 'live_workbench', 'Convert FPS Sensitivity', ['fps', 'cm/360', 'edpi', 'valorant', 'cs2', 'apex', 'sensitivity'], ['fps_crosshair_cs2_studio', 'fov_aspect_ratio_converter'], 'Mouse DPI & Source Game', 'Uses exact yaw coefficients (0.022 CS2/Apex, 0.07 Valorant, 0.0066 OW2).', [
    { name: 'source_game', label: 'Source Game', kind: 'chip_select', defaultValue: 'cs2', options: [{ value: 'cs2', label: 'CS2 / Apex (0.022)' }, { value: 'valorant', label: 'Valorant (0.07)' }, { value: 'ow2', label: 'Overwatch 2 (0.0066)' }, { value: 'fortnite', label: 'Fortnite (0.00555)' }] },
    { name: 'dpi', label: 'Mouse DPI', kind: 'slider', defaultValue: 800, min: 200, max: 6400, step: 50 },
    { name: 'sens', label: 'In-Game Sensitivity', kind: 'text_input', defaultValue: '1.10', required: true },
  ]),
  t('fps_crosshair_cs2_studio', 'FPS Crosshair SVG Preview & CS2 Config', 'Design a precision esports crosshair with live SVG preview and ready-to-paste CS2 console commands.', 'gaming_esports', 'live_workbench', 'Generate Crosshair & Config', ['crosshair', 'cs2', 'valorant', 'esports', 'svg', 'config'], ['fps_cm360_edpi_converter', 'monitor_frametime_hz_lab'], 'Crosshair Geometry & Color', 'Renders a crisp tactical reticle over a dark/light contrast target.', [
    { name: 'length', label: 'Line Length (px)', kind: 'slider', defaultValue: 8, min: 2, max: 24, step: 1 },
    { name: 'thickness', label: 'Thickness (px)', kind: 'slider', defaultValue: 2, min: 1, max: 6, step: 1 },
    { name: 'gap', label: 'Center Gap (px)', kind: 'slider', defaultValue: 4, min: 0, max: 16, step: 1 },
    { name: 'color', label: 'Reticle Color', kind: 'color_picker', defaultValue: '#00FF88' },
  ]),
  t('fov_aspect_ratio_converter', 'Horizontal / Vertical FOV & Stretched Lab', 'Convert Horizontal FOV (HFOV) to Vertical FOV (VFOV) across 16:9, 21:9 ultrawide, and 4:3 stretched esports resolutions.', 'gaming_esports', 'live_workbench', 'Convert FOV Angles', ['fov', 'hfov', 'vfov', 'stretched', '4:3', 'ultrawide', 'gaming'], ['fps_cm360_edpi_converter', 'monitor_frametime_hz_lab'], 'FOV & Display Aspect Ratio', 'Uses exact spherical tangent projection formulas.', [
    { name: 'hfov', label: 'Horizontal FOV (degrees)', kind: 'slider', defaultValue: 103, min: 60, max: 130, step: 1, unit: '°' },
    { name: 'aspect', label: 'Target Aspect Ratio', kind: 'chip_select', defaultValue: '16:9', options: [{ value: '16:9', label: '16:9 Widescreen' }, { value: '4:3', label: '4:3 Stretched' }, { value: '21:9', label: '21:9 Ultrawide' }, { value: '16:10', label: '16:10' }] },
  ]),
  t('tournament_bracket_svg_studio', 'Esports Tournament Bracket SVG Studio', 'Generate a clean single-elimination SVG bracket for 4, 8, or 16 teams with automatic seed matchups (1v8, 4v5, 2v7, 3v6).', 'gaming_esports', 'guided_wizard', 'Generate Bracket SVG', ['tournament', 'bracket', 'esports', 'svg', 'seeding'], ['esports_elo_win_predictor', 'twitch_panel_banner_svg'], 'Seeded Team Roster', 'One team per line in seed order (pads BYE slots automatically).', [
    { name: 'tournament_title', label: 'Tournament Name', kind: 'text_input', defaultValue: 'Apex Circuit Invitational', required: true },
    { name: 'teams', label: 'Seeded Teams (one per line)', kind: 'prompt_box', defaultValue: 'Nova Five\nCobalt Vanguard\nVortex Esports\nCrimson Pulse\nAegis Gaming\nSolaris Core\nRift Runners\nIronclad Squad' },
  ]),
  t('twitch_panel_banner_svg', 'Twitch / Kick Panel & Offline Banner SVG', 'Design crisp vector stream info panels (About, Schedule, Specs, Rules) with custom neon/minimal palettes.', 'gaming_esports', 'guided_wizard', 'Build Stream Panel SVG', ['twitch', 'kick', 'panel', 'banner', 'streaming', 'svg'], ['stream_bitrate_encoder_calc', 'obs_scene_checklist_builder'], 'Panel Title & Accent', 'Exports a crisp 640×180 vector panel ready for Twitch/Kick.', [
    { name: 'heading', label: 'Panel Heading', kind: 'text_input', defaultValue: 'STREAM SCHEDULE', required: true },
    { name: 'subline', label: 'Subtitle / Info Line', kind: 'text_input', defaultValue: 'Tue · Thu · Sat — 19:00 UTC' },
    { name: 'accent', label: 'Accent Color', kind: 'color_picker', defaultValue: '#8B5CF6' },
  ]),
  t('monitor_frametime_hz_lab', 'Refresh Rate, Frame Time & Input Lag Lab', 'Compute per-frame budget (ms), G-Sync/FreeSync optimal FPS cap (-3 FPS), and pixel motion persistence across 60Hz–540Hz.', 'gaming_esports', 'live_workbench', 'Analyze Frame Budget', ['refresh rate', 'hz', 'frametime', 'input lag', 'gsync', 'fps'], ['fps_cm360_edpi_converter', 'ping_tickrate_latency_lab'], 'Display Refresh Rate', 'Shows exact millisecond budget per frame and VRR cap target.', [
    { name: 'hz', label: 'Monitor Refresh Rate (Hz)', kind: 'chip_select', defaultValue: '240', options: [{ value: '60', label: '60 Hz' }, { value: '144', label: '144 Hz' }, { value: '240', label: '240 Hz' }, { value: '360', label: '360 Hz' }, { value: '540', label: '540 Hz' }] },
    { name: 'avg_fps', label: 'Measured Average FPS', kind: 'slider', defaultValue: 260, min: 30, max: 1000, step: 10 },
  ]),
  t('esports_elo_win_predictor', 'Esports Elo Rating & Match Win Predictor', 'Calculate expected win probabilities and post-match Elo rating swings across K-factors (16, 24, 32, 40) for ranked ladders.', 'gaming_esports', 'live_workbench', 'Compute Elo Odds', ['elo', 'mmr', 'rating', 'esports', 'matchmaking', 'win probability'], ['tournament_bracket_svg_studio', 'ranked_climb_games_estimator'], 'Player / Team Ratings', 'Uses standard logistic Elo expectation E = 1 / (1 + 10^((Rb - Ra)/400)).', [
    { name: 'rating_a', label: 'Team A Elo', kind: 'slider', defaultValue: 1850, min: 400, max: 3200, step: 25 },
    { name: 'rating_b', label: 'Team B Elo', kind: 'slider', defaultValue: 1720, min: 400, max: 3200, step: 25 },
    { name: 'k_factor', label: 'K-Factor', kind: 'chip_select', defaultValue: '32', options: [{ value: '16', label: '16 (Pro Stable)' }, { value: '24', label: '24 (Tournament)' }, { value: '32', label: '32 (Standard)' }, { value: '40', label: '40 (Placement)' }] },
  ]),
  t('stream_bitrate_encoder_calc', 'Live Stream Bitrate & Upload Safety Calc', 'Compute optimal OBS video + audio bitrate for 720p/1080p/1440p at 30/60fps against your measured upload bandwidth.', 'gaming_esports', 'live_workbench', 'Calculate OBS Bitrate', ['obs', 'bitrate', 'twitch', 'youtube live', 'streaming', 'nvenc'], ['obs_scene_checklist_builder', 'twitch_panel_banner_svg'], 'Resolution & Upload Speed', 'Leaves a 25% upload headroom margin to prevent dropped frames.', [
    { name: 'resolution', label: 'Target Output', kind: 'chip_select', defaultValue: '1080p60', options: [{ value: '720p60', label: '720p 60fps' }, { value: '1080p60', label: '1080p 60fps' }, { value: '1440p60', label: '1440p 60fps (YouTube)' }] },
    { name: 'upload_mbps', label: 'Upload Bandwidth (Mbps)', kind: 'slider', defaultValue: 15, min: 2, max: 200, step: 1, unit: 'Mbps' },
  ]),
  t('loot_drop_binomial_calc', 'RPG Loot Drop & Gacha Pity Probability', 'Compute exact binomial probability of getting at least 1 drop in N attempts, median tries needed, and 95% dry-streak threshold.', 'gaming_esports', 'live_workbench', 'Calculate Drop Odds', ['loot', 'drop rate', 'rng', 'binomial', 'rpg', 'probability'], ['dps_ttk_weapon_comparator', 'ranked_climb_games_estimator'], 'Drop Chance & Attempts', 'Calculates P(>=1) = 1 - (1 - p)^n accurately.', [
    { name: 'drop_pct', label: 'Drop Rate (%)', kind: 'text_input', defaultValue: '1.5', required: true },
    { name: 'attempts', label: 'Number of Runs / Pulls', kind: 'slider', defaultValue: 100, min: 1, max: 2000, step: 5 },
  ]),
  t('dps_ttk_weapon_comparator', 'Weapon DPS & Time-To-Kill (TTK) Lab', 'Compare two weapons by base damage, RPM fire rate, headshot multiplier, and magazine reload cycle against target HP.', 'gaming_esports', 'live_workbench', 'Compare Weapon TTK', ['dps', 'ttk', 'weapons', 'fps', 'rpg', 'balance'], ['loot_drop_binomial_calc', 'ping_tickrate_latency_lab'], 'Weapon Stats vs Target HP', 'Computes bullets-to-kill, raw TTK (ms), and sustained DPS.', [
    { name: 'damage', label: 'Weapon A Damage / Shot', kind: 'slider', defaultValue: 28, min: 5, max: 250, step: 1 },
    { name: 'rpm', label: 'Weapon A Fire Rate (RPM)', kind: 'slider', defaultValue: 720, min: 60, max: 1500, step: 10 },
    { name: 'target_hp', label: 'Target Health + Armor', kind: 'slider', defaultValue: 150, min: 50, max: 500, step: 10 },
  ]),
  t('ping_tickrate_latency_lab', 'Server Tickrate & Peekers-Advantage Lab', 'Calculate server tick interval (20Hz/64Hz/128Hz), interpolation buffer, and total round-trip action latency.', 'gaming_esports', 'live_workbench', 'Analyze Netcode Latency', ['tickrate', 'ping', 'latency', 'netcode', '128 tick', 'esports'], ['monitor_frametime_hz_lab', 'fps_cm360_edpi_converter'], 'Ping & Tickrate', 'Breaks down network RTT + tick interval + render pipeline delay.', [
    { name: 'ping_ms', label: 'Average Ping (ms)', kind: 'slider', defaultValue: 32, min: 1, max: 250, step: 1, unit: 'ms' },
    { name: 'tickrate', label: 'Server Tickrate (Hz)', kind: 'chip_select', defaultValue: '128', options: [{ value: '20', label: '20 Hz (Battle Royale)' }, { value: '64', label: '64 Hz (Standard)' }, { value: '128', label: '128 Hz (Competitive)' }] },
  ]),
  t('ranked_climb_games_estimator', 'Ranked Ladder Climb Games Estimator', 'Estimate total matches and play hours needed to climb target LP/RR/SR given your current win rate and per-win gain.', 'gaming_esports', 'live_workbench', 'Estimate Climb Time', ['ranked', 'climb', 'winrate', 'mmr', 'lp', 'rr', 'gaming'], ['esports_elo_win_predictor', 'scrim_vod_review_template'], 'Current Winrate & Target Points', 'Computes net points per match and realistic session schedule.', [
    { name: 'points_needed', label: 'Points to Target Rank (LP/RR)', kind: 'slider', defaultValue: 400, min: 50, max: 3000, step: 50 },
    { name: 'winrate_pct', label: 'Win Rate (%)', kind: 'slider', defaultValue: 56, min: 51, max: 85, step: 1, unit: '%' },
    { name: 'gain_per_win', label: 'Points per Win/Loss', kind: 'slider', defaultValue: 22, min: 10, max: 50, step: 1 },
  ]),
  t('obs_scene_checklist_builder', 'OBS Studio Scene & Audio Routing Blueprint', 'Generate a structured OBS scene collection checklist separating Mic, Game, Discord, and Alerts onto isolated audio tracks.', 'gaming_esports', 'guided_wizard', 'Generate OBS Blueprint', ['obs', 'scenes', 'audio tracks', 'streaming', 'vod track'], ['stream_bitrate_encoder_calc', 'twitch_panel_banner_svg'], 'Stream Format & Audio Setup', 'Includes Twitch VOD Track 2 separation and hotkey assignments.', [
    { name: 'platform', label: 'Primary Platform', kind: 'chip_select', defaultValue: 'twitch', options: [{ value: 'twitch', label: 'Twitch' }, { value: 'youtube', label: 'YouTube Live' }, { value: 'kick', label: 'Kick' }] },
    { name: 'dual_pc', label: 'Rig Setup', kind: 'chip_select', defaultValue: 'single', options: [{ value: 'single', label: 'Single PC (NVENC)' }, { value: 'dual', label: 'Dual PC Capture Card' }] },
  ]),
  t('discord_server_roles_architect', 'Discord Gaming Community Roles & Channels', 'Generate a clean Discord server hierarchy with channel categories, permission bitmasks, and anti-raid onboarding rules.', 'gaming_esports', 'guided_wizard', 'Build Discord Blueprint', ['discord', 'roles', 'channels', 'community', 'gaming', 'moderation'], ['tournament_bracket_svg_studio', 'stream_chatbot_commands_pack'], 'Community Size & Focus', 'Prevents role sprawl with least-privilege channel overrides.', [
    { name: 'community_name', label: 'Server Name', kind: 'text_input', defaultValue: 'Apex Circuit Hub', required: true },
    { name: 'focus', label: 'Server Focus', kind: 'chip_select', defaultValue: 'esports', options: [{ value: 'esports', label: 'Competitive Team / Scrims' }, { value: 'creator', label: 'Streamer Community' }, { value: 'guild', label: 'MMO / RPG Guild' }] },
  ]),
  t('stream_chatbot_commands_pack', 'Stream Chatbot Commands & Timers Pack', 'Generate copy-ready Nightbot / StreamElements `!commands` and interval timers for socials, specs, sensitivity, and Discord.', 'gaming_esports', 'guided_wizard', 'Generate Bot Commands', ['nightbot', 'streamelements', 'chatbot', 'commands', 'twitch'], ['discord_server_roles_architect', 'twitch_panel_banner_svg'], 'Channel Handle & Links', 'Formats clean chat responses without spamming viewers.', [
    { name: 'handle', label: 'Channel Handle', kind: 'text_input', defaultValue: 'NovaPlays', required: true },
    { name: 'main_game', label: 'Main Game', kind: 'text_input', defaultValue: 'Valorant' },
  ]),
  t('minecraft_nether_portal_calc', 'Minecraft Nether / Overworld Portal Linker', 'Convert Overworld (X, Y, Z) coordinates to exact 1:8 Nether portal coordinates and check chunk border boundaries.', 'gaming_esports', 'live_workbench', 'Link Portal Coordinates', ['minecraft', 'nether', 'portal', 'coordinates', 'chunk', 'gaming'], ['tabletop_dice_probability_lab', 'scrim_vod_review_template'], 'Overworld Coordinates', 'Divides X and Z cleanly by 8 while keeping Y aligned.', [
    { name: 'x', label: 'Overworld X', kind: 'text_input', defaultValue: '1240', required: true },
    { name: 'y', label: 'Overworld Y', kind: 'text_input', defaultValue: '64', required: true },
    { name: 'z', label: 'Overworld Z', kind: 'text_input', defaultValue: '-864', required: true },
  ]),
  t('tabletop_dice_probability_lab', 'Tabletop RPG Dice Expression & Odds Lab', 'Analyze polyhedral dice expressions (`2d6+3`, `4d6kh3`, `1d20`, `3d8`) for min, max, exact mean, and distribution table.', 'gaming_esports', 'live_workbench', 'Analyze Dice Roll', ['dnd', 'dice', 'rpg', 'probability', 'tabletop', 'd20'], ['loot_drop_binomial_calc', 'minecraft_nether_portal_calc'], 'Dice Notation', 'Supports `NdS`, `+mod`, `-mod`, and drop-lowest `4d6kh3` stat rolls.', [
    { name: 'expr', label: 'Dice Expression', kind: 'text_input', defaultValue: '2d6+3', required: true },
  ]),
  t('scrim_vod_review_template', 'Esports VOD Review & Timestamp Log Kit', 'Generate a structured coach VOD review sheet tracking round economy, death causes, utility waste, and micro-fixes.', 'gaming_esports', 'guided_wizard', 'Generate VOD Review Sheet', ['vod review', 'esports', 'coaching', 'scrim', 'tactics'], ['ranked_climb_games_estimator', 'esports_elo_win_predictor'], 'Match Context', 'Turns raw replay watching into actionable drill goals.', [
    { name: 'team_name', label: 'Team / Player Name', kind: 'text_input', defaultValue: 'Nova Five', required: true },
    { name: 'map_name', label: 'Map / Arena', kind: 'text_input', defaultValue: 'Ascent' },
  ]),
  t('pc_psu_wattage_headroom_calc', 'Gaming PC PSU Wattage & Efficiency Lab', 'Estimate full-load gaming rig power draw (CPU + GPU transient spikes + peripherals) and recommend optimal 80+ Gold PSU size.', 'gaming_esports', 'live_workbench', 'Size Gaming PSU', ['psu', 'pc build', 'wattage', 'gpu', 'hardware', 'gaming'], ['monitor_frametime_hz_lab', 'obs_scene_checklist_builder'], 'CPU & GPU TDP', 'Applies 1.35× transient GPU spike headroom for stable 50–70% PSU efficiency.', [
    { name: 'cpu_tdp', label: 'CPU Max Turbo Power (W)', kind: 'slider', defaultValue: 170, min: 45, max: 350, step: 5, unit: 'W' },
    { name: 'gpu_tdp', label: 'GPU Board Power (W)', kind: 'slider', defaultValue: 320, min: 75, max: 600, step: 10, unit: 'W' },
  ]),
  t('speedrun_splits_pacing_calc', 'Speedrun Sum-of-Best & Pace Tracker', 'Calculate Sum of Best (SoB), gold split headroom, and required pace delta across speedrun splits.', 'gaming_esports', 'live_workbench', 'Analyze Speedrun Splits', ['speedrun', 'livesplit', 'sum of best', 'splits', 'pb', 'gaming'], ['scrim_vod_review_template', 'monitor_frametime_hz_lab'], 'Splits (Name, PB sec, Gold sec)', 'One split per line to measure potential time save.', [
    { name: 'splits', label: 'Splits Table', kind: 'prompt_box', defaultValue: 'Prologue, 145, 138\nForest Temple, 312, 298\nCitadel Ascent, 420, 405\nFinal Boss, 198, 189' },
  ]),

  // =========================================================================
  // CATEGORY 26: CREATOR MEDIA, PHOTO, VIDEO & MUSIC (20 TOOLS)
  // =========================================================================
  t('ig_panorama_grid_splitter', 'Instagram Seamless Panorama Crop Planner', 'Compute exact pixel slice coordinates and render an SVG multi-slide preview for seamless 2–5 slide Instagram carousels.', 'creator_entertainment', 'live_workbench', 'Plan Panorama Slices', ['instagram', 'panorama', 'carousel', 'crop', 'splitter', 'creator'], ['youtube_thumbnail_safezone_svg', 'aspect_ratio_crop_studio'], 'Source Image Dimensions & Slides', 'Outputs exact pixel offsets (`x`, `width`, `height`) and FFmpeg crop commands.', [
    { name: 'slides', label: 'Number of Slides', kind: 'slider', defaultValue: 3, min: 2, max: 6, step: 1 },
    { name: 'aspect', label: 'Slide Aspect Ratio', kind: 'chip_select', defaultValue: '4:5', options: [{ value: '4:5', label: '4:5 Portrait (1080×1350)' }, { value: '1:1', label: '1:1 Square (1080×1080)' }] },
  ]),
  t('cinematic_film_grade_lab', 'Cinematic Film Look & CSS/LUT Filter Lab', 'Preview classic film stocks (Kodak Portra 400, CineStill 800T, Fuji Velvia, Noir B&W) with SVG visual card + CSS/FFmpeg eq strings.', 'creator_entertainment', 'live_workbench', 'Generate Film Grade', ['film look', 'color grading', 'lut', 'portra', 'cinestill', 'photo'], ['podcast_cover_art_svg', 'three_point_lighting_svg'], 'Select Film Stock Emulation', 'Exports both CSS `filter` and FFmpeg `eq`/`colorbalance` parameters.', [
    { name: 'stock', label: 'Film Emulation', kind: 'chip_select', defaultValue: 'portra400', options: [{ value: 'portra400', label: 'Warm Portra 400' }, { value: 'cinestill800t', label: 'CineStill 800T Teal/Amber' }, { value: 'velvia50', label: 'Vivid Velvia 50' }, { value: 'tri_x', label: 'Classic Tri-X 400 B&W' }] },
    { name: 'intensity', label: 'Grade Strength (%)', kind: 'slider', defaultValue: 80, min: 20, max: 100, step: 5, unit: '%' },
  ]),
  t('podcast_cover_art_svg', 'Podcast 3000×3000 Cover Art SVG Studio', 'Design Apple/Spotify-compliant square podcast cover artwork with bold legible typography at tiny thumbnail sizes.', 'creator_entertainment', 'guided_wizard', 'Build Podcast Cover SVG', ['podcast', 'cover art', 'spotify', 'apple podcasts', 'svg', 'creator'], ['podcast_episode_shownotes_kit', 'audio_lufs_headroom_calc'], 'Show Title, Host & Theme', 'Engineered for high legibility even at 55×55px mobile list view.', [
    { name: 'show_title', label: 'Podcast Title', kind: 'text_input', defaultValue: 'SIGNAL & CRAFT', required: true },
    { name: 'host', label: 'Host Line', kind: 'text_input', defaultValue: 'WITH ALEX RIVERA' },
    { name: 'accent', label: 'Accent Color', kind: 'color_picker', defaultValue: '#F97316' },
  ]),
  t('video_bitrate_filesize_calc', 'Video Bitrate & Export File Size Calculator', 'Compute exact video + audio file size (MB/GB) across H.264, H.265, and ProRes 422 for any duration and bitrate.', 'creator_entertainment', 'live_workbench', 'Calculate Export Size', ['video', 'bitrate', 'filesize', 'prores', 'h264', 'export'], ['camera_sdcard_runtime_calc', 'stream_bitrate_encoder_calc'], 'Duration & Codec Bitrate', 'Separates video stream, PCM/AAC audio, and ~2% container mux overhead.', [
    { name: 'minutes', label: 'Video Duration (Minutes)', kind: 'slider', defaultValue: 18, min: 1, max: 240, step: 1, unit: 'min' },
    { name: 'video_mbps', label: 'Video Bitrate (Mbps)', kind: 'slider', defaultValue: 25, min: 2, max: 250, step: 1, unit: 'Mbps' },
    { name: 'audio_kbps', label: 'Audio Bitrate (kbps)', kind: 'chip_select', defaultValue: '320', options: [{ value: '192', label: '192 kbps AAC' }, { value: '320', label: '320 kbps AAC' }, { value: '1536', label: '1536 kbps PCM WAV' }] },
  ]),
  t('music_bpm_delay_reverb_sync', 'Music BPM to Millisecond Delay & Reverb Table', 'Convert track BPM into exact millisecond delay times and Hz LFO rates for 1/1 through 1/32 notes, dotted, and triplet feels.', 'creator_entertainment', 'live_workbench', 'Compute BPM Sync Table', ['bpm', 'delay', 'reverb', 'pre-delay', 'music production', 'daw'], ['chord_key_transposer_lab', 'audio_lufs_headroom_calc'], 'Track Tempo (BPM)', 'Essential DAW reference for tight vocal slapback and tempo-synced sidechains.', [
    { name: 'bpm', label: 'Tempo (BPM)', kind: 'slider', defaultValue: 124, min: 50, max: 220, step: 1, unit: 'BPM' },
  ]),
  t('chord_key_transposer_lab', 'Musical Key & Chord Progression Transposer', 'Transpose any chord progression up or down by semitones (-11 to +11) and show relative minor/major scale notes.', 'creator_entertainment', 'live_workbench', 'Transpose Chords', ['chords', 'transpose', 'music theory', 'key', 'guitar', 'piano'], ['music_bpm_delay_reverb_sync', 'guitar_capo_key_mapper'], 'Chord Progression & Semitones', 'Handles major, minor, 7th, sus, and slash bass chords cleanly.', [
    { name: 'chords', label: 'Chord Progression', kind: 'text_input', defaultValue: 'C G Am F C/E Dm7 G7', required: true },
    { name: 'semitones', label: 'Transpose Semitones', kind: 'slider', defaultValue: 2, min: -11, max: 11, step: 1 },
  ]),
  t('three_point_lighting_svg', 'Studio 3-Point Lighting Diagram SVG', 'Render a top-down studio lighting floorplan (Key, Fill, Hair/Rim light, Subject, Camera) for interviews and product shoots.', 'creator_entertainment', 'guided_wizard', 'Render Lighting Diagram', ['lighting', '3-point', 'studio', 'video production', 'svg', 'photography'], ['camera_exposure_triangle_ev', 'cinematic_film_grade_lab'], 'Lighting Mood Ratio', 'Visualizes key-to-fill contrast ratio (2:1 soft vs 8:1 dramatic).', [
    { name: 'mood', label: 'Contrast Style', kind: 'chip_select', defaultValue: 'cinematic', options: [{ value: 'bright', label: 'Bright Commercial (2:1)' }, { value: 'cinematic', label: 'Cinematic Interview (4:1)' }, { value: 'noir', label: 'Dramatic Chiaroscuro (8:1)' }] },
    { name: 'kelvin', label: 'Key Light Temp (K)', kind: 'slider', defaultValue: 5600, min: 2700, max: 6500, step: 100, unit: 'K' },
  ]),
  t('camera_sdcard_runtime_calc', 'Camera SD Card / SSD Recording Capacity Lab', 'Calculate exact remaining recording hours and RAW photo capacity on 64GB–2TB media cards with 93% formatted usable space.', 'creator_entertainment', 'live_workbench', 'Calculate Card Capacity', ['sd card', 'cfexpress', 'camera', 'storage', '4k', 'raw'], ['video_bitrate_filesize_calc', 'timelapse_interval_planner'], 'Card Size & Recording Bitrate', 'Accounts for decimal-to-binary GB/GiB formatting reality.', [
    { name: 'card_gb', label: 'Media Card Size (GB)', kind: 'chip_select', defaultValue: '256', options: [{ value: '64', label: '64 GB' }, { value: '128', label: '128 GB' }, { value: '256', label: '256 GB' }, { value: '512', label: '512 GB' }, { value: '1000', label: '1 TB' }] },
    { name: 'bitrate_mbps', label: 'Camera Bitrate (Mbps)', kind: 'slider', defaultValue: 150, min: 20, max: 800, step: 10, unit: 'Mbps' },
  ]),
  t('camera_exposure_triangle_ev', 'Camera Exposure Triangle & EV Equivalent Lab', 'Compute Exposure Value (EV100) from Aperture (f-stop), Shutter Speed, and ISO, plus equivalent low-light/ND filter pairs.', 'creator_entertainment', 'live_workbench', 'Compute EV100 & ND', ['exposure', 'ev', 'aperture', 'shutter', 'iso', 'nd filter', 'photography'], ['lens_focal_crop_dof_calc', 'three_point_lighting_svg'], 'Camera Settings', 'Shows exact stops of ND filtration required for 180° cinema shutter rule.', [
    { name: 'aperture', label: 'Aperture (f-stop)', kind: 'chip_select', defaultValue: '2.8', options: [{ value: '1.4', label: 'f/1.4' }, { value: '2.0', label: 'f/2.0' }, { value: '2.8', label: 'f/2.8' }, { value: '4.0', label: 'f/4.0' }, { value: '8.0', label: 'f/8.0' }] },
    { name: 'shutter_denom', label: 'Shutter Speed (1/N sec)', kind: 'chip_select', defaultValue: '125', options: [{ value: '50', label: '1/50s' }, { value: '125', label: '1/125s' }, { value: '250', label: '1/250s' }, { value: '500', label: '1/500s' }, { value: '1000', label: '1/1000s' }] },
    { name: 'iso', label: 'ISO Sensitivity', kind: 'chip_select', defaultValue: '400', options: [{ value: '100', label: 'ISO 100' }, { value: '400', label: 'ISO 400' }, { value: '800', label: 'ISO 800' }, { value: '1600', label: 'ISO 1600' }, { value: '3200', label: 'ISO 3200' }] },
  ]),
  t('youtube_thumbnail_safezone_svg', 'YouTube & Shorts Safe-Zone Overlay SVG', 'Render a 16:9 YouTube or 9:16 Shorts/Reels UI safe-zone template highlighting timestamp badges, action buttons, and title overlaps.', 'creator_entertainment', 'guided_wizard', 'Render Safe-Zone SVG', ['youtube', 'shorts', 'reels', 'thumbnail', 'safe zone', 'svg'], ['ig_panorama_grid_splitter', 'aspect_ratio_crop_studio'], 'Platform Overlay Format', 'Prevents UI overlays from covering critical text or faces.', [
    { name: 'format', label: 'Canvas Format', kind: 'chip_select', defaultValue: 'youtube_16_9', options: [{ value: 'youtube_16_9', label: 'YouTube 16:9 Thumbnail' }, { value: 'shorts_9_16', label: 'Shorts / Reels 9:16 Vertical' }] },
  ]),
  t('timelapse_interval_planner', 'Timelapse Interval & Shot Count Calculator', 'Calculate shooting interval, total shutter actuations, and storage needed for a smooth 24/30/60fps timelapse clip.', 'creator_entertainment', 'live_workbench', 'Plan Timelapse Shoot', ['timelapse', 'intervalometer', 'photography', 'fps', 'shutter'], ['camera_sdcard_runtime_calc', 'camera_exposure_triangle_ev'], 'Event & Output Clip Length', 'Recommends motion-blur shutter speed and exact interval seconds.', [
    { name: 'event_mins', label: 'Real Event Duration (min)', kind: 'slider', defaultValue: 60, min: 5, max: 720, step: 5, unit: 'min' },
    { name: 'clip_secs', label: 'Final Clip Length (sec)', kind: 'slider', defaultValue: 15, min: 3, max: 120, step: 1, unit: 's' },
    { name: 'fps', label: 'Playback FPS', kind: 'chip_select', defaultValue: '30', options: [{ value: '24', label: '24 fps' }, { value: '30', label: '30 fps' }, { value: '60', label: '60 fps' }] },
  ]),
  t('lens_focal_crop_dof_calc', 'Lens Crop-Factor & Hyperfocal Distance Lab', 'Compute 35mm full-frame equivalent focal length, aperture depth-of-field equivalent, and hyperfocal focus distance.', 'creator_entertainment', 'live_workbench', 'Compute Equivalent Lens', ['lens', 'focal length', 'crop factor', 'apsc', 'mft', 'hyperfocal'], ['camera_exposure_triangle_ev', 'print_dpi_megapixel_calc'], 'Sensor & Lens Specs', 'Supports Full Frame (1.0×), APS-C (1.5×/1.6×), and Micro Four Thirds (2.0×).', [
    { name: 'focal_mm', label: 'Lens Focal Length (mm)', kind: 'slider', defaultValue: 35, min: 10, max: 400, step: 1, unit: 'mm' },
    { name: 'crop', label: 'Sensor Crop Factor', kind: 'chip_select', defaultValue: '1.5', options: [{ value: '1.0', label: 'Full Frame (1.0×)' }, { value: '1.5', label: 'APS-C Sony/Nikon/Fuji (1.5×)' }, { value: '1.6', label: 'APS-C Canon (1.6×)' }, { value: '2.0', label: 'Micro Four Thirds (2.0×)' }] },
    { name: 'fstop', label: 'Aperture (f-stop)', kind: 'text_input', defaultValue: '1.8' },
  ]),
  t('audio_lufs_headroom_calc', 'Loudness Target (LUFS) & True-Peak Reference', 'Calculate required gain change in dB to hit Spotify (-14 LUFS), Apple (-16 LUFS), YouTube (-14 LUFS), or Broadcast (-23 LUFS).', 'creator_entertainment', 'live_workbench', 'Compute LUFS Gain Delta', ['lufs', 'loudness', 'mastering', 'spotify', 'podcast', 'audio'], ['podcast_cover_art_svg', 'music_bpm_delay_reverb_sync'], 'Measured Integrated Loudness', 'Prevents streaming platform limiter pumping by keeping -1.0 dBTP headroom.', [
    { name: 'measured_lufs', label: 'Measured Track LUFS', kind: 'text_input', defaultValue: '-18.5', required: true },
    { name: 'target_platform', label: 'Destination Platform', kind: 'chip_select', defaultValue: 'spotify', options: [{ value: 'spotify', label: 'Spotify / YouTube (-14 LUFS)' }, { value: 'podcast', label: 'Apple Podcasts (-16 LUFS)' }, { value: 'broadcast', label: 'EBU R128 Broadcast (-23 LUFS)' }] },
  ]),
  t('aspect_ratio_crop_studio', 'Resolution & Aspect Ratio Scaler Lab', 'Compute exact pixel dimensions, simplified GCD aspect ratio, and letterbox/pillarbox crop bars for any target screen.', 'creator_entertainment', 'live_workbench', 'Compute Aspect Ratio', ['aspect ratio', 'resolution', '4k', 'crop', 'dimensions', 'video'], ['ig_panorama_grid_splitter', 'youtube_thumbnail_safezone_svg'], 'Source Width × Height', 'Outputs simplified ratio plus exact 16:9, 4:5, and 9:16 crop boxes.', [
    { name: 'width', label: 'Width (px)', kind: 'slider', defaultValue: 3840, min: 320, max: 7680, step: 16 },
    { name: 'height', label: 'Height (px)', kind: 'slider', defaultValue: 2160, min: 240, max: 4320, step: 16 },
  ]),
  t('print_dpi_megapixel_calc', 'Fine-Art Print Size & DPI Megapixel Lab', 'Calculate maximum gallery-sharp (300 DPI) and poster-viewing (150 DPI) print inches/cm from camera pixel dimensions.', 'creator_entertainment', 'live_workbench', 'Calculate Max Print Size', ['dpi', 'ppi', 'print', 'megapixels', 'photo', 'poster'], ['lens_focal_crop_dof_calc', 'aspect_ratio_crop_studio'], 'Image Pixel Dimensions', 'Shows megapixels plus crisp print limits at 300, 200, and 150 DPI.', [
    { name: 'px_w', label: 'Photo Width (px)', kind: 'slider', defaultValue: 6000, min: 1000, max: 12000, step: 100 },
    { name: 'px_h', label: 'Photo Height (px)', kind: 'slider', defaultValue: 4000, min: 1000, max: 9000, step: 100 },
  ]),
  t('guitar_capo_key_mapper', 'Guitar Capo & Easy Chord Shape Mapper', 'Find the easiest open-chord shapes (C, G, D, A, E) and exact capo fret position for any song key.', 'creator_entertainment', 'live_workbench', 'Find Capo Positions', ['guitar', 'capo', 'chords', 'key', 'acoustic', 'music'], ['chord_key_transposer_lab', 'music_bpm_delay_reverb_sync'], 'Target Song Key', 'Lists all practical capo frets (1–7) mapped to open chord families.', [
    { name: 'target_key', label: 'Concert Key', kind: 'chip_select', defaultValue: 'Bb', options: [{ value: 'Bb', label: 'Bb Major' }, { value: 'Eb', label: 'Eb Major' }, { value: 'F', label: 'F Major' }, { value: 'Ab', label: 'Ab Major' }, { value: 'B', label: 'B Major' }, { value: 'F#', label: 'F# Major' }] },
  ]),
  t('video_script_teleprompter_pacer', 'Teleprompter Script WPM & Runtime Pacer', 'Calculate exact speaking runtime, pause markers, and shot-by-shot pacing from any YouTube or documentary script.', 'creator_entertainment', 'live_workbench', 'Pace Video Script', ['teleprompter', 'script', 'wpm', 'runtime', 'youtube', 'video'], ['podcast_episode_shownotes_kit', 'storyboard_shotlist_generator'], 'Script & Delivery Pace', 'Flags dense paragraphs exceeding 20 seconds without a visual cut.', [
    { name: 'script', label: 'Voiceover / Teleprompter Script', kind: 'prompt_box', defaultValue: 'Welcome back to the studio. Today we are breaking down why lighting contrast matters more than camera resolution.\n\nNotice how moving the key light forty-five degrees immediately adds depth to the frame without spending a dollar on new glass.' },
    { name: 'wpm', label: 'Speaking Pace (WPM)', kind: 'slider', defaultValue: 145, min: 90, max: 210, step: 5, unit: 'WPM' },
  ]),
  t('storyboard_shotlist_generator', 'Production Shot List & B-Roll Matrix', 'Generate a shoot-day shot list table grouping A-Roll, B-Roll cutaways, lens choices, and audio notes cleanly.', 'creator_entertainment', 'guided_wizard', 'Build Shot List', ['shot list', 'storyboard', 'b-roll', 'film', 'production', 'video'], ['three_point_lighting_svg', 'video_script_teleprompter_pacer'], 'Project Title & Scene Count', 'Formats an on-set printable Markdown + CSV production schedule.', [
    { name: 'project', label: 'Production Title', kind: 'text_input', defaultValue: 'Brand Launch Documentary', required: true },
    { name: 'scenes', label: 'Key Scenes (comma-separated)', kind: 'text_input', defaultValue: 'Founder Intro, Workshop B-Roll, Product Macro, Customer Story, Closing CTA' },
  ]),
  t('podcast_episode_shownotes_kit', 'Podcast Episode Show Notes & RSS Copy Kit', 'Generate structured episode show notes, guest bio block, chapter list, and sponsor read template ready for RSS feeds.', 'creator_entertainment', 'guided_wizard', 'Build Show Notes', ['podcast', 'show notes', 'rss', 'chapters', 'creator'], ['podcast_cover_art_svg', 'audio_lufs_headroom_calc'], 'Episode Details', 'Produces clean HTML + Markdown ready for Transistor, Buzzsprout, or Spotify.', [
    { name: 'episode_title', label: 'Episode Title', kind: 'text_input', defaultValue: 'EP 42 — Designing Tools That Respect Attention', required: true },
    { name: 'guest', label: 'Guest Name & Role', kind: 'text_input', defaultValue: 'Jordan Lee, Principal Product Designer' },
  ]),
  t('sponsor_media_kit_rate_calc', 'Creator Sponsorship CPM & Media Kit Calc', 'Estimate fair brand integration pricing for YouTube, Podcast, and Newsletter placements using tiered CPM benchmarks.', 'creator_entertainment', 'live_workbench', 'Calculate Sponsor Rates', ['sponsorship', 'cpm', 'creator', 'media kit', 'youtube', 'rates'], ['podcast_episode_shownotes_kit', 'video_script_teleprompter_pacer'], 'Average Views & Niche CPM', 'Calculates dedicated, mid-roll, and 3-pack bundle discounts.', [
    { name: 'avg_views', label: '30-Day Avg Views / Downloads', kind: 'slider', defaultValue: 45000, min: 1000, max: 1000000, step: 1000 },
    { name: 'cpm', label: 'Niche CPM ($ per 1k views)', kind: 'slider', defaultValue: 28, min: 8, max: 120, step: 2, unit: '$' },
  ]),

  // =========================================================================
  // CATEGORY 27: FITNESS, SPORTS & PERFORMANCE LAB (20 TOOLS)
  // =========================================================================
  t('tdee_mifflin_macro_planner', 'Mifflin-St Jeor TDEE & Macro Split Planner', 'Calculate exact BMR, daily Total Daily Energy Expenditure (TDEE), and protein/carb/fat gram targets for cut, maintain, or lean bulk.', 'fitness_performance', 'live_workbench', 'Calculate TDEE & Macros', ['tdee', 'bmr', 'macros', 'calories', 'nutrition', 'fitness'], ['protein_intake_bodyweight_calc', 'water_electrolyte_sweat_calc'], 'Body Metrics & Activity Level', 'Uses the clinically validated Mifflin-St Jeor equation.', [
    { name: 'sex', label: 'Biological Reference', kind: 'chip_select', defaultValue: 'male', options: [{ value: 'male', label: 'Male (+5)' }, { value: 'female', label: 'Female (-161)' }] },
    { name: 'weight_kg', label: 'Weight (kg)', kind: 'slider', defaultValue: 76, min: 40, max: 160, step: 1, unit: 'kg' },
    { name: 'height_cm', label: 'Height (cm)', kind: 'slider', defaultValue: 178, min: 140, max: 215, step: 1, unit: 'cm' },
    { name: 'age', label: 'Age (years)', kind: 'slider', defaultValue: 29, min: 16, max: 80, step: 1 },
    { name: 'activity', label: 'Activity Multiplier', kind: 'chip_select', defaultValue: '1.55', options: [{ value: '1.2', label: 'Sedentary (1.2×)' }, { value: '1.375', label: 'Light 1-3d (1.375×)' }, { value: '1.55', label: 'Moderate 3-5d (1.55×)' }, { value: '1.725', label: 'Active 6-7d (1.725×)' }] },
  ]),
  t('riegel_race_time_predictor', 'Riegel Race Time Predictor (5K to Marathon)', 'Predict equivalent finish times and target splits across 5K, 10K, Half Marathon, and Marathon using Peter Riegel’s exponent (1.06).', 'fitness_performance', 'live_workbench', 'Predict Race Times', ['running', 'riegel', '5k', '10k', 'marathon', 'race predictor', 'pace'], ['running_pace_split_converter', 'karvonen_hr_zones_lab'], 'Recent Race Distance & Finish Time', 'Formula: T2 = T1 × (D2 / D1)^1.06.', [
    { name: 'distance_km', label: 'Recent Race Distance', kind: 'chip_select', defaultValue: '5', options: [{ value: '5', label: '5K (5.0 km)' }, { value: '10', label: '10K (10.0 km)' }, { value: '21.0975', label: 'Half Marathon (21.1 km)' }] },
    { name: 'time_mmss', label: 'Finish Time (MM:SS or HH:MM:SS)', kind: 'text_input', defaultValue: '23:30', required: true },
  ]),
  t('one_rm_strength_percent_lab', '1RM Strength Estimator & % Load Chart', 'Calculate One-Rep Max (1RM) averaging Epley and Brzycki formulas and output a complete 50%–95% training load table.', 'fitness_performance', 'live_workbench', 'Compute 1RM & Loads', ['1rm', 'strength', 'epley', 'brzycki', 'powerlifting', 'gym'], ['barbell_plate_loader_svg', 'wilks_dots_powerlifting_score'], 'Working Weight & Reps', 'Most accurate for sets of 1–10 reps.', [
    { name: 'weight', label: 'Lifted Weight (kg)', kind: 'slider', defaultValue: 100, min: 20, max: 350, step: 2.5, unit: 'kg' },
    { name: 'reps', label: 'Completed Reps', kind: 'slider', defaultValue: 5, min: 1, max: 12, step: 1 },
  ]),
  t('karvonen_hr_zones_lab', 'Karvonen Heart-Rate Training Zones Lab', 'Compute personalized Zone 1–Zone 5 heart-rate bpm bands using Heart Rate Reserve (HRR = Max HR - Resting HR).', 'fitness_performance', 'live_workbench', 'Calculate HR Zones', ['heart rate', 'karvonen', 'zone 2', 'cardio', 'vo2max', 'running'], ['riegel_race_time_predictor', 'vo2max_cooper_test_calc'], 'Age & Resting Heart Rate', 'Far more accurate for trained athletes than naive % of Max HR.', [
    { name: 'age', label: 'Age (years)', kind: 'slider', defaultValue: 30, min: 16, max: 80, step: 1 },
    { name: 'resting_hr', label: 'Morning Resting HR (bpm)', kind: 'slider', defaultValue: 58, min: 35, max: 100, step: 1, unit: 'bpm' },
  ]),
  t('progressive_overload_split_builder', '4-Week Progressive Overload Split Builder', 'Generate a structured 4-week mesocycle (Upper/Lower or Push/Pull/Legs) with automatic weekly volume & RPE progression.', 'fitness_performance', 'guided_wizard', 'Build 4-Week Split', ['workout', 'progressive overload', 'hypertrophy', 'split', 'strength'], ['one_rm_strength_percent_lab', 'training_volume_tonnage_calc'], 'Split Style & Training Days', 'Includes Week 4 deload/peak option and rest intervals.', [
    { name: 'split', label: 'Program Split', kind: 'chip_select', defaultValue: 'upper_lower', options: [{ value: 'full_body', label: '3-Day Full Body' }, { value: 'upper_lower', label: '4-Day Upper / Lower' }, { value: 'ppl', label: '6-Day Push / Pull / Legs' }] },
    { name: 'goal', label: 'Primary Adaptation', kind: 'chip_select', defaultValue: 'hypertrophy', options: [{ value: 'hypertrophy', label: 'Muscle Hypertrophy (8-12 reps)' }, { value: 'strength', label: 'Max Strength (3-6 reps)' }] },
  ]),
  t('wilks_dots_powerlifting_score', 'DOTS Powerlifting Relative Strength Score', 'Compute official IPF DOTS score comparing Squat + Bench + Deadlift totals fairly across bodyweights.', 'fitness_performance', 'live_workbench', 'Compute DOTS Score', ['dots', 'wilks', 'powerlifting', 'squat', 'bench', 'deadlift'], ['one_rm_strength_percent_lab', 'barbell_plate_loader_svg'], 'Bodyweight & 3-Lift Total (kg)', 'Uses the 4th-order polynomial DOTS coefficient curve.', [
    { name: 'sex', label: 'Division', kind: 'chip_select', defaultValue: 'male', options: [{ value: 'male', label: 'Men’s Formula' }, { value: 'female', label: 'Women’s Formula' }] },
    { name: 'bodyweight_kg', label: 'Bodyweight (kg)', kind: 'slider', defaultValue: 82, min: 45, max: 150, step: 1, unit: 'kg' },
    { name: 'total_kg', label: 'SBD Total (kg)', kind: 'slider', defaultValue: 520, min: 150, max: 1100, step: 5, unit: 'kg' },
  ]),
  t('barbell_plate_loader_svg', 'Barbell Plate Loader Visualizer SVG', 'Calculate exact plates needed per side on a 20kg Olympic bar and render a color-coded IPF barbell loading diagram SVG.', 'fitness_performance', 'live_workbench', 'Visualize Barbell Load', ['barbell', 'plates', 'gym', 'svg', 'powerlifting', 'weight'], ['one_rm_strength_percent_lab', 'wilks_dots_powerlifting_score'], 'Target Barbell Weight (kg)', 'Uses official IPF plate colors (Red 25, Blue 20, Yellow 15, Green 10, White 5).', [
    { name: 'target_kg', label: 'Target Weight (kg)', kind: 'slider', defaultValue: 142.5, min: 20, max: 320, step: 2.5, unit: 'kg' },
  ]),
  t('running_pace_split_converter', 'Running Pace (min/km ↔ min/mi) & Speed Lab', 'Convert between min/km pace, min/mile pace, km/h, mph, and generate exact 1km/1mi split sheets for races.', 'fitness_performance', 'live_workbench', 'Convert Pace & Splits', ['pace', 'running', 'min/km', 'min/mi', 'treadmill', 'splits'], ['riegel_race_time_predictor', 'karvonen_hr_zones_lab'], 'Target Pace (min/km)', 'Handy for setting treadmill speeds accurately.', [
    { name: 'pace_km', label: 'Pace per km (MM:SS)', kind: 'text_input', defaultValue: '5:00', required: true },
  ]),
  t('water_electrolyte_sweat_calc', 'Hydration & Sodium Sweat-Rate Calculator', 'Estimate daily baseline hydration plus workout fluid & sodium electrolyte replacement based on duration and heat.', 'fitness_performance', 'live_workbench', 'Plan Hydration & Sodium', ['hydration', 'water', 'electrolytes', 'sodium', 'sweat', 'endurance'], ['tdee_mifflin_macro_planner', 'cycling_ftp_power_zones'], 'Bodyweight & Session Conditions', 'Prevents both dehydration and exercise-associated hyponatremia.', [
    { name: 'weight_kg', label: 'Bodyweight (kg)', kind: 'slider', defaultValue: 75, min: 40, max: 140, step: 1, unit: 'kg' },
    { name: 'workout_mins', label: 'Exercise Duration (min)', kind: 'slider', defaultValue: 60, min: 0, max: 240, step: 15, unit: 'min' },
    { name: 'climate', label: 'Heat / Sweat Intensity', kind: 'chip_select', defaultValue: 'moderate', options: [{ value: 'cool', label: 'Cool / Indoor' }, { value: 'moderate', label: 'Moderate' }, { value: 'hot', label: 'Hot & Humid' }] },
  ]),
  t('body_whtr_bmi_reference', 'Waist-to-Height Ratio (WHtR) & BMI Lab', 'Evaluate Waist-to-Height Ratio (superior central adiposity indicator) alongside BMI and healthy reference bands.', 'fitness_performance', 'live_workbench', 'Compute WHtR & BMI', ['whtr', 'bmi', 'waist', 'health', 'body composition', 'fitness'], ['tdee_mifflin_macro_planner', 'protein_intake_bodyweight_calc'], 'Height, Weight & Waist', 'Keeps waist < 0.50 × height as the evidence-backed baseline.', [
    { name: 'height_cm', label: 'Height (cm)', kind: 'slider', defaultValue: 178, min: 140, max: 215, step: 1, unit: 'cm' },
    { name: 'weight_kg', label: 'Weight (kg)', kind: 'slider', defaultValue: 76, min: 40, max: 160, step: 1, unit: 'kg' },
    { name: 'waist_cm', label: 'Waist Circumference (cm)', kind: 'slider', defaultValue: 82, min: 55, max: 140, step: 1, unit: 'cm' },
  ]),
  t('hiit_tabata_interval_builder', 'HIIT / Tabata Interval Protocol Sheet', 'Design a structured work/rest interval session with total active time, work-to-rest ratio, and warm-up/cool-down cues.', 'fitness_performance', 'guided_wizard', 'Build HIIT Protocol', ['hiit', 'tabata', 'intervals', 'conditioning', 'cardio', 'timer'], ['karvonen_hr_zones_lab', 'vo2max_cooper_test_calc'], 'Interval Structure', 'Calculates exact session duration and energy-system focus.', [
    { name: 'work_sec', label: 'Work Interval (sec)', kind: 'slider', defaultValue: 30, min: 10, max: 120, step: 5, unit: 's' },
    { name: 'rest_sec', label: 'Rest Interval (sec)', kind: 'slider', defaultValue: 30, min: 10, max: 120, step: 5, unit: 's' },
    { name: 'rounds', label: 'Total Rounds', kind: 'slider', defaultValue: 12, min: 4, max: 30, step: 1 },
  ]),
  t('vo2max_cooper_test_calc', 'VO2max Estimator (12-Min Cooper Run Test)', 'Estimate aerobic capacity (VO2max in mL/kg/min) from a 12-minute maximum distance run with age-adjusted percentile ratings.', 'fitness_performance', 'live_workbench', 'Estimate VO2max', ['vo2max', 'cooper test', 'cardio', 'aerobic', 'running', 'endurance'], ['karvonen_hr_zones_lab', 'riegel_race_time_predictor'], '12-Minute Distance Covered', 'Uses Cooper’s formula: VO2max = (distance_m - 504.9) / 44.73.', [
    { name: 'distance_m', label: 'Distance in 12 Minutes (meters)', kind: 'slider', defaultValue: 2650, min: 1200, max: 4200, step: 50, unit: 'm' },
  ]),
  t('cycling_ftp_power_zones', 'Cycling Coggan 7-Zone FTP Power Table', 'Generate Andy Coggan’s 7 cycling power zones (Watts + W/kg) from Functional Threshold Power and rider bodyweight.', 'fitness_performance', 'live_workbench', 'Compute Cycling Zones', ['cycling', 'ftp', 'watts', 'w/kg', 'coggan', 'zwift'], ['karvonen_hr_zones_lab', 'water_electrolyte_sweat_calc'], 'FTP & Rider Weight', 'Computes exact watt bands from Active Recovery through Neuromuscular Power.', [
    { name: 'ftp_watts', label: 'FTP (Watts)', kind: 'slider', defaultValue: 265, min: 100, max: 480, step: 5, unit: 'W' },
    { name: 'weight_kg', label: 'Rider Weight (kg)', kind: 'slider', defaultValue: 74, min: 45, max: 120, step: 1, unit: 'kg' },
  ]),
  t('protein_intake_bodyweight_calc', 'Daily Protein & Leucine Distribution Planner', 'Calculate optimal daily protein range (1.6–2.2 g/kg) and per-meal leucine-threshold servings based on training goal.', 'fitness_performance', 'live_workbench', 'Plan Protein Intake', ['protein', 'nutrition', 'leucine', 'hypertrophy', 'macros', 'fitness'], ['tdee_mifflin_macro_planner', 'creatine_caffeine_dosing_ref'], 'Bodyweight & Meal Frequency', 'Splits daily target evenly across 3–5 meals to maximize muscle protein synthesis.', [
    { name: 'weight_kg', label: 'Bodyweight (kg)', kind: 'slider', defaultValue: 76, min: 40, max: 150, step: 1, unit: 'kg' },
    { name: 'meals', label: 'Meals per Day', kind: 'slider', defaultValue: 4, min: 2, max: 6, step: 1 },
    { name: 'goal', label: 'Goal Phase', kind: 'chip_select', defaultValue: 'hypertrophy', options: [{ value: 'general', label: 'General Health (1.4 g/kg)' }, { value: 'hypertrophy', label: 'Muscle Gain (1.8 g/kg)' }, { value: 'cut', label: 'Fat Loss Retention (2.1 g/kg)' }] },
  ]),
  t('sleep_cycle_recovery_planner', '90-Minute Sleep Cycle & Recovery Planner', 'Compute optimal bedtimes and wake-up windows aligned to 90-minute ultradian sleep cycles plus 15-minute sleep-onset latency.', 'fitness_performance', 'live_workbench', 'Plan Sleep Windows', ['sleep', 'recovery', 'circadian', 'cycles', 'performance', 'health'], ['caffeine_halflife_cutoff_calc', 'karvonen_hr_zones_lab'], 'Target Wake-Up Time', 'Avoids waking mid deep-wave sleep by hitting 4, 5, or 6 complete cycles.', [
    { name: 'wake_time', label: 'Desired Wake Time (HH:MM 24h)', kind: 'text_input', defaultValue: '06:30', required: true },
  ]),
  t('training_volume_tonnage_calc', 'Workout Volume Tonnage & Weekly Set Auditor', 'Parse exercise log lines (`Exercise, Sets, Reps, Weight kg`) to compute total session tonnage and hypertrophy set-count adequacy.', 'fitness_performance', 'live_workbench', 'Calculate Session Tonnage', ['volume', 'tonnage', 'sets', 'reps', 'hypertrophy', 'log'], ['progressive_overload_split_builder', 'one_rm_strength_percent_lab'], 'Session Exercise Log', 'One lift per line: `Lift, Sets, Reps, WeightKg`.', [
    { name: 'log', label: 'Workout Log Lines', kind: 'prompt_box', defaultValue: 'Back Squat, 4, 6, 110\nRomanian Deadlift, 3, 8, 95\nBulgarian Split Squat, 3, 10, 40\nStanding Calf Raise, 4, 12, 70' },
  ]),
  t('swimming_css_pace_calc', 'Swimming Critical Swim Speed (CSS) Lab', 'Compute Critical Swim Speed (pace per 100m) from 400m and 200m time-trial results to anchor threshold pool sets.', 'fitness_performance', 'live_workbench', 'Compute CSS 100m Pace', ['swimming', 'css', 'triathlon', '100m', 'threshold', 'pace'], ['riegel_race_time_predictor', 'cycling_ftp_power_zones'], '400m & 200m Time Trials (seconds)', 'Formula: CSS (m/s) = (400 - 200) / (T400 - T200).', [
    { name: 't400_sec', label: '400m Time (seconds)', kind: 'slider', defaultValue: 390, min: 220, max: 720, step: 5, unit: 's' },
    { name: 't200_sec', label: '200m Time (seconds)', kind: 'slider', defaultValue: 185, min: 105, max: 350, step: 5, unit: 's' },
  ]),
  t('creatine_caffeine_dosing_ref', 'Ergogenic Evidence Dosing Reference', 'Calculate bodyweight-scaled evidence-based creatine monohydrate (0.05–0.07 g/kg) and pre-workout caffeine (3–6 mg/kg) ranges.', 'fitness_performance', 'live_workbench', 'Calculate Dosing Ranges', ['creatine', 'caffeine', 'supplements', 'preworkout', 'sports science'], ['caffeine_halflife_cutoff_calc', 'protein_intake_bodyweight_calc'], 'Athlete Bodyweight', 'Educational sports-nutrition reference using ISSN position stands.', [
    { name: 'weight_kg', label: 'Bodyweight (kg)', kind: 'slider', defaultValue: 76, min: 45, max: 140, step: 1, unit: 'kg' },
  ]),
  t('caffeine_halflife_cutoff_calc', 'Caffeine Half-Life & Sleep Cutoff Curve', 'Model residual blood caffeine (5-hour average half-life) from intake time to bedtime so sleep architecture stays protected.', 'fitness_performance', 'live_workbench', 'Model Caffeine Clearance', ['caffeine', 'half life', 'sleep', 'coffee', 'recovery', 'focus'], ['sleep_cycle_recovery_planner', 'creatine_caffeine_dosing_ref'], 'Caffeine Dose & Bedtime', 'Shows exact remaining mg at 2h, 5h, 8h, and target bedtime.', [
    { name: 'dose_mg', label: 'Caffeine Dose (mg)', kind: 'slider', defaultValue: 200, min: 40, max: 500, step: 20, unit: 'mg' },
    { name: 'hours_before_bed', label: 'Hours Before Bedtime', kind: 'slider', defaultValue: 8, min: 2, max: 16, step: 1, unit: 'h' },
  ]),
  t('warmup_mobility_flow_builder', 'Dynamic Warm-Up & Joint Mobility Sequencer', 'Generate a 10-minute joint-specific dynamic warm-up + ramp-up sets tailored to Lower Body, Upper Push/Pull, or Running sessions.', 'fitness_performance', 'guided_wizard', 'Build Warm-Up Sequence', ['warmup', 'mobility', 'stretching', 'injury prevention', 'gym', 'running'], ['progressive_overload_split_builder', 'barbell_plate_loader_svg'], 'Upcoming Session Focus', 'Uses RAMP protocol (Raise, Activate, Mobilize, Potentiate).', [
    { name: 'session', label: 'Session Type', kind: 'chip_select', defaultValue: 'lower', options: [{ value: 'lower', label: 'Squat / Deadlift Lower Body' }, { value: 'upper', label: 'Bench / Overhead Upper Body' }, { value: 'run', label: 'Track / Tempo Run' }] },
  ]),
];
