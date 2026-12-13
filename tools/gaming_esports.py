"""
Category 25: Gaming, Esports & Streamer Studio (tools/gaming_esports.py).
20 registered plugin tools powering Gaming, Esports & Streamer Studio.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="fps_cm360_edpi_converter",
    name="FPS cm/360° & eDPI Sensitivity Converter",
    short_pitch="Convert mouse DPI and in-game sensitivity across CS2, Valorant, Apex Legends, Overwatch 2, and Fortnite.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["fps", "cm/360", "edpi", "valorant", "cs2", "apex", "sensitivity"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert Sensitivity",
    companion_ids=["fps_crosshair_cs2_studio", "fov_aspect_ratio_converter"],
    steps=[{"id": "main", "title": "Mouse DPI & Source Game", "subtitle": "Uses exact yaw coefficients (0.022 CS2/Apex, 0.07 Valorant, 0.0066 OW2).", "controls": [{"name": "source_game", "label": "Source Game", "kind": "chip_select", "default": "cs2", "options": [{"value": "cs2", "label": "CS2 / Apex (0.022)"}, {"value": "valorant", "label": "Valorant (0.07)"}, {"value": "ow2", "label": "Overwatch 2 (0.0066)"}, {"value": "fortnite", "label": "Fortnite (0.00555)"}]}, {"name": "dpi", "label": "Mouse DPI", "kind": "slider", "default": 800, "min_value": 200, "max_value": 6400, "step": 50}, {"name": "sens", "label": "In-Game Sensitivity", "kind": "text_input", "default": "1.10", "required": True}]}],
    fine_tune=[],
)
def run_fps_cm360_edpi_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("fps_cm360_edpi_converter", "FPS cm/360° & eDPI Sensitivity Converter", "gaming_esports", ctx, params, files)

@register_tool(
    id="fps_crosshair_cs2_studio",
    name="FPS Crosshair SVG Preview & CS2 Config",
    short_pitch="Design a precision esports crosshair with live SVG preview and ready-to-paste CS2 console commands.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["crosshair", "cs2", "valorant", "esports", "svg", "config"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Config",
    companion_ids=["fps_cm360_edpi_converter", "monitor_frametime_hz_lab"],
    steps=[{"id": "main", "title": "Crosshair Geometry & Color", "subtitle": "Renders a crisp tactical reticle over a dark/light contrast target.", "controls": [{"name": "length", "label": "Line Length (px)", "kind": "slider", "default": 8, "min_value": 2, "max_value": 24, "step": 1}, {"name": "thickness", "label": "Thickness (px)", "kind": "slider", "default": 2, "min_value": 1, "max_value": 6, "step": 1}, {"name": "gap", "label": "Center Gap (px)", "kind": "slider", "default": 4, "min_value": 0, "max_value": 16, "step": 1}, {"name": "color", "label": "Reticle Color", "kind": "color_picker", "default": "#00FF88"}]}],
    fine_tune=[],
)
def run_fps_crosshair_cs2_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("fps_crosshair_cs2_studio", "FPS Crosshair SVG Preview & CS2 Config", "gaming_esports", ctx, params, files)

@register_tool(
    id="fov_aspect_ratio_converter",
    name="Horizontal / Vertical FOV & Stretched Lab",
    short_pitch="Convert Horizontal FOV (HFOV) to Vertical FOV (VFOV) across 16:9, 21:9 ultrawide, and 4:3 stretched.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["fov", "hfov", "vfov", "stretched", "4:3", "ultrawide", "gaming"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert Angles",
    companion_ids=["fps_cm360_edpi_converter", "monitor_frametime_hz_lab"],
    steps=[{"id": "main", "title": "FOV & Display Aspect Ratio", "subtitle": "Uses exact spherical tangent projection formulas.", "controls": [{"name": "hfov", "label": "Horizontal FOV (degrees)", "kind": "slider", "default": 103, "min_value": 60, "max_value": 130, "step": 1, "unit": "°"}, {"name": "aspect", "label": "Target Aspect Ratio", "kind": "chip_select", "default": "16:9", "options": [{"value": "16:9", "label": "16:9 Widescreen"}, {"value": "4:3", "label": "4:3 Stretched"}, {"value": "21:9", "label": "21:9 Ultrawide"}, {"value": "16:10", "label": "16:10"}]}]}],
    fine_tune=[],
)
def run_fov_aspect_ratio_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("fov_aspect_ratio_converter", "Horizontal / Vertical FOV & Stretched Lab", "gaming_esports", ctx, params, files)

@register_tool(
    id="tournament_bracket_svg_studio",
    name="Esports Tournament Bracket SVG Studio",
    short_pitch="Generate a clean single-elimination SVG bracket for 4, 8, or 16 teams with automatic seed matchups.",
    category="gaming_esports",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["tournament", "bracket", "esports", "svg", "seeding"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate SVG",
    companion_ids=["esports_elo_win_predictor", "twitch_panel_banner_svg"],
    steps=[{"id": "main", "title": "Seeded Team Roster", "subtitle": "One team per line in seed order (pads BYE slots automatically).", "controls": [{"name": "tournament_title", "label": "Tournament Name", "kind": "text_input", "default": "Apex Circuit Invitational", "required": True}, {"name": "teams", "label": "Seeded Teams (one per line)", "kind": "prompt_box", "default": "Nova Five\nCobalt Vanguard\nVortex Esports\nCrimson Pulse\nAegis Gaming\nSolaris Core\nRift Runners\nIronclad Squad"}]}],
    fine_tune=[],
)
def run_tournament_bracket_svg_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("tournament_bracket_svg_studio", "Esports Tournament Bracket SVG Studio", "gaming_esports", ctx, params, files)

@register_tool(
    id="twitch_panel_banner_svg",
    name="Twitch / Kick Panel & Offline Banner SVG",
    short_pitch="Design crisp vector stream info panels (About, Schedule, Specs, Rules) with custom neon/minimal palettes.",
    category="gaming_esports",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["twitch", "kick", "panel", "banner", "streaming", "svg"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build SVG",
    companion_ids=["stream_bitrate_encoder_calc", "obs_scene_checklist_builder"],
    steps=[{"id": "main", "title": "Panel Title & Accent", "subtitle": "Exports a crisp 640×180 vector panel ready for Twitch/Kick.", "controls": [{"name": "heading", "label": "Panel Heading", "kind": "text_input", "default": "STREAM SCHEDULE", "required": True}, {"name": "subline", "label": "Subtitle / Info Line", "kind": "text_input", "default": "Tue · Thu · Sat — 19:00 UTC"}, {"name": "accent", "label": "Accent Color", "kind": "color_picker", "default": "#8B5CF6"}]}],
    fine_tune=[],
)
def run_twitch_panel_banner_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("twitch_panel_banner_svg", "Twitch / Kick Panel & Offline Banner SVG", "gaming_esports", ctx, params, files)

@register_tool(
    id="monitor_frametime_hz_lab",
    name="Refresh Rate, Frame Time & Input Lag Lab",
    short_pitch="Compute per-frame budget (ms), G-Sync/FreeSync optimal FPS cap (-3 FPS), and pixel motion persistence across 60Hz–540Hz.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["refresh rate", "hz", "frametime", "input lag", "gsync", "fps"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Analyze Budget",
    companion_ids=["fps_cm360_edpi_converter", "ping_tickrate_latency_lab"],
    steps=[{"id": "main", "title": "Display Refresh Rate", "subtitle": "Shows exact millisecond budget per frame and VRR cap target.", "controls": [{"name": "hz", "label": "Monitor Refresh Rate (Hz)", "kind": "chip_select", "default": "240", "options": [{"value": "60", "label": "60 Hz"}, {"value": "144", "label": "144 Hz"}, {"value": "240", "label": "240 Hz"}, {"value": "360", "label": "360 Hz"}, {"value": "540", "label": "540 Hz"}]}, {"name": "avg_fps", "label": "Measured Average FPS", "kind": "slider", "default": 260, "min_value": 30, "max_value": 1000, "step": 10}]}],
    fine_tune=[],
)
def run_monitor_frametime_hz_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("monitor_frametime_hz_lab", "Refresh Rate, Frame Time & Input Lag Lab", "gaming_esports", ctx, params, files)

@register_tool(
    id="esports_elo_win_predictor",
    name="Esports Elo Rating & Match Win Predictor",
    short_pitch="Calculate expected win probabilities and post-match Elo rating swings across K-factors for ranked ladders.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["elo", "mmr", "rating", "esports", "matchmaking", "win probability"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Odds",
    companion_ids=["tournament_bracket_svg_studio", "ranked_climb_games_estimator"],
    steps=[{"id": "main", "title": "Player / Team Ratings", "subtitle": "Uses standard logistic Elo expectation E = 1 / (1 + 10^((Rb - Ra)/400)).", "controls": [{"name": "rating_a", "label": "Team A Elo", "kind": "slider", "default": 1850, "min_value": 400, "max_value": 3200, "step": 25}, {"name": "rating_b", "label": "Team B Elo", "kind": "slider", "default": 1720, "min_value": 400, "max_value": 3200, "step": 25}, {"name": "k_factor", "label": "K-Factor", "kind": "chip_select", "default": "32", "options": [{"value": "16", "label": "16 (Pro Stable)"}, {"value": "24", "label": "24 (Tournament)"}, {"value": "32", "label": "32 (Standard)"}, {"value": "40", "label": "40 (Placement)"}]}]}],
    fine_tune=[],
)
def run_esports_elo_win_predictor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("esports_elo_win_predictor", "Esports Elo Rating & Match Win Predictor", "gaming_esports", ctx, params, files)

@register_tool(
    id="stream_bitrate_encoder_calc",
    name="Live Stream Bitrate & Upload Safety Calc",
    short_pitch="Compute optimal OBS video + audio bitrate for 720p/1080p/1440p at 30/60fps against your measured upload bandwidth.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["obs", "bitrate", "twitch", "youtube live", "streaming", "nvenc"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Bitrate",
    companion_ids=["obs_scene_checklist_builder", "twitch_panel_banner_svg"],
    steps=[{"id": "main", "title": "Resolution & Upload Speed", "subtitle": "Leaves a 25% upload headroom margin to prevent dropped frames.", "controls": [{"name": "resolution", "label": "Target Output", "kind": "chip_select", "default": "1080p60", "options": [{"value": "720p60", "label": "720p 60fps"}, {"value": "1080p60", "label": "1080p 60fps"}, {"value": "1440p60", "label": "1440p 60fps (YouTube)"}]}, {"name": "upload_mbps", "label": "Upload Bandwidth (Mbps)", "kind": "slider", "default": 15, "min_value": 2, "max_value": 200, "step": 1, "unit": "Mbps"}]}],
    fine_tune=[],
)
def run_stream_bitrate_encoder_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("stream_bitrate_encoder_calc", "Live Stream Bitrate & Upload Safety Calc", "gaming_esports", ctx, params, files)

@register_tool(
    id="loot_drop_binomial_calc",
    name="RPG Loot Drop & Gacha Pity Probability",
    short_pitch="Compute exact binomial probability of getting at least 1 drop in N attempts, median tries.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["loot", "drop rate", "rng", "binomial", "rpg", "probability"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Odds",
    companion_ids=["dps_ttk_weapon_comparator", "ranked_climb_games_estimator"],
    steps=[{"id": "main", "title": "Drop Chance & Attempts", "subtitle": "Calculates P(>=1) = 1 - (1 - p)^n accurately.", "controls": [{"name": "drop_pct", "label": "Drop Rate (%)", "kind": "text_input", "default": "1.5", "required": True}, {"name": "attempts", "label": "Number of Runs / Pulls", "kind": "slider", "default": 100, "min_value": 1, "max_value": 2000, "step": 5}]}],
    fine_tune=[],
)
def run_loot_drop_binomial_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("loot_drop_binomial_calc", "RPG Loot Drop & Gacha Pity Probability", "gaming_esports", ctx, params, files)

@register_tool(
    id="dps_ttk_weapon_comparator",
    name="Weapon DPS & Time-To-Kill (TTK) Lab",
    short_pitch="Compare two weapons by base damage, RPM fire rate, headshot multiplier, and magazine reload cycle.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["dps", "ttk", "weapons", "fps", "rpg", "balance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compare TTK",
    companion_ids=["loot_drop_binomial_calc", "ping_tickrate_latency_lab"],
    steps=[{"id": "main", "title": "Weapon Stats vs Target HP", "subtitle": "Computes bullets-to-kill, raw TTK (ms), and sustained DPS.", "controls": [{"name": "damage", "label": "Weapon A Damage / Shot", "kind": "slider", "default": 28, "min_value": 5, "max_value": 250, "step": 1}, {"name": "rpm", "label": "Weapon A Fire Rate (RPM)", "kind": "slider", "default": 720, "min_value": 60, "max_value": 1500, "step": 10}, {"name": "target_hp", "label": "Target Health + Armor", "kind": "slider", "default": 150, "min_value": 50, "max_value": 500, "step": 10}]}],
    fine_tune=[],
)
def run_dps_ttk_weapon_comparator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("dps_ttk_weapon_comparator", "Weapon DPS & Time-To-Kill (TTK) Lab", "gaming_esports", ctx, params, files)

@register_tool(
    id="ping_tickrate_latency_lab",
    name="Server Tickrate & Peekers-Advantage Lab",
    short_pitch="Calculate server tick interval (20Hz/64Hz/128Hz), interpolation buffer, and total round-trip action latency.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["tickrate", "ping", "latency", "netcode", "128 tick", "esports"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Analyze Latency",
    companion_ids=["monitor_frametime_hz_lab", "fps_cm360_edpi_converter"],
    steps=[{"id": "main", "title": "Ping & Tickrate", "subtitle": "Breaks down network RTT + tick interval + render pipeline delay.", "controls": [{"name": "ping_ms", "label": "Average Ping (ms)", "kind": "slider", "default": 32, "min_value": 1, "max_value": 250, "step": 1, "unit": "ms"}, {"name": "tickrate", "label": "Server Tickrate (Hz)", "kind": "chip_select", "default": "128", "options": [{"value": "20", "label": "20 Hz (Battle Royale)"}, {"value": "64", "label": "64 Hz (Standard)"}, {"value": "128", "label": "128 Hz (Competitive)"}]}]}],
    fine_tune=[],
)
def run_ping_tickrate_latency_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ping_tickrate_latency_lab", "Server Tickrate & Peekers-Advantage Lab", "gaming_esports", ctx, params, files)

@register_tool(
    id="ranked_climb_games_estimator",
    name="Ranked Ladder Climb Games Estimator",
    short_pitch="Estimate total matches and play hours needed to climb target LP/RR/SR given your current win.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["ranked", "climb", "winrate", "mmr", "lp", "rr", "gaming"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Estimate Time",
    companion_ids=["esports_elo_win_predictor", "scrim_vod_review_template"],
    steps=[{"id": "main", "title": "Current Winrate & Target Points", "subtitle": "Computes net points per match and realistic session schedule.", "controls": [{"name": "points_needed", "label": "Points to Target Rank (LP/RR)", "kind": "slider", "default": 400, "min_value": 50, "max_value": 3000, "step": 50}, {"name": "winrate_pct", "label": "Win Rate (%)", "kind": "slider", "default": 56, "min_value": 51, "max_value": 85, "step": 1, "unit": "%"}, {"name": "gain_per_win", "label": "Points per Win/Loss", "kind": "slider", "default": 22, "min_value": 10, "max_value": 50, "step": 1}]}],
    fine_tune=[],
)
def run_ranked_climb_games_estimator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ranked_climb_games_estimator", "Ranked Ladder Climb Games Estimator", "gaming_esports", ctx, params, files)

@register_tool(
    id="obs_scene_checklist_builder",
    name="OBS Studio Scene & Audio Routing Blueprint",
    short_pitch="Generate a structured OBS scene collection checklist separating Mic, Game, Discord, and Alerts onto isolated.",
    category="gaming_esports",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["obs", "scenes", "audio tracks", "streaming", "vod track"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Blueprint",
    companion_ids=["stream_bitrate_encoder_calc", "twitch_panel_banner_svg"],
    steps=[{"id": "main", "title": "Stream Format & Audio Setup", "subtitle": "Includes Twitch VOD Track 2 separation and hotkey assignments.", "controls": [{"name": "platform", "label": "Primary Platform", "kind": "chip_select", "default": "twitch", "options": [{"value": "twitch", "label": "Twitch"}, {"value": "youtube", "label": "YouTube Live"}, {"value": "kick", "label": "Kick"}]}, {"name": "dual_pc", "label": "Rig Setup", "kind": "chip_select", "default": "single", "options": [{"value": "single", "label": "Single PC (NVENC)"}, {"value": "dual", "label": "Dual PC Capture Card"}]}]}],
    fine_tune=[],
)
def run_obs_scene_checklist_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("obs_scene_checklist_builder", "OBS Studio Scene & Audio Routing Blueprint", "gaming_esports", ctx, params, files)

@register_tool(
    id="discord_server_roles_architect",
    name="Discord Gaming Community Roles & Channels",
    short_pitch="Generate a clean Discord server hierarchy with channel categories, permission bitmasks, and anti-raid onboarding rules.",
    category="gaming_esports",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["discord", "roles", "channels", "community", "gaming", "moderation"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Blueprint",
    companion_ids=["tournament_bracket_svg_studio", "stream_chatbot_commands_pack"],
    steps=[{"id": "main", "title": "Community Size & Focus", "subtitle": "Prevents role sprawl with least-privilege channel overrides.", "controls": [{"name": "community_name", "label": "Server Name", "kind": "text_input", "default": "Apex Circuit Hub", "required": True}, {"name": "focus", "label": "Server Focus", "kind": "chip_select", "default": "esports", "options": [{"value": "esports", "label": "Competitive Team / Scrims"}, {"value": "creator", "label": "Streamer Community"}, {"value": "guild", "label": "MMO / RPG Guild"}]}]}],
    fine_tune=[],
)
def run_discord_server_roles_architect(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("discord_server_roles_architect", "Discord Gaming Community Roles & Channels", "gaming_esports", ctx, params, files)

@register_tool(
    id="stream_chatbot_commands_pack",
    name="Stream Chatbot Commands & Timers Pack",
    short_pitch="Generate copy-ready Nightbot / StreamElements `!commands` and interval timers for socials, specs, sensitivity, and Discord.",
    category="gaming_esports",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["nightbot", "streamelements", "chatbot", "commands", "twitch"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Commands",
    companion_ids=["discord_server_roles_architect", "twitch_panel_banner_svg"],
    steps=[{"id": "main", "title": "Channel Handle & Links", "subtitle": "Formats clean chat responses without spamming viewers.", "controls": [{"name": "handle", "label": "Channel Handle", "kind": "text_input", "default": "NovaPlays", "required": True}, {"name": "main_game", "label": "Main Game", "kind": "text_input", "default": "Valorant"}]}],
    fine_tune=[],
)
def run_stream_chatbot_commands_pack(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("stream_chatbot_commands_pack", "Stream Chatbot Commands & Timers Pack", "gaming_esports", ctx, params, files)

@register_tool(
    id="minecraft_nether_portal_calc",
    name="Minecraft Nether / Overworld Portal Linker",
    short_pitch="Convert Overworld (X, Y, Z) coordinates to exact 1:8 Nether portal coordinates and check chunk.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["minecraft", "nether", "portal", "coordinates", "chunk", "gaming"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Link Coordinates",
    companion_ids=["tabletop_dice_probability_lab", "scrim_vod_review_template"],
    steps=[{"id": "main", "title": "Overworld Coordinates", "subtitle": "Divides X and Z cleanly by 8 while keeping Y aligned.", "controls": [{"name": "x", "label": "Overworld X", "kind": "text_input", "default": "1240", "required": True}, {"name": "y", "label": "Overworld Y", "kind": "text_input", "default": "64", "required": True}, {"name": "z", "label": "Overworld Z", "kind": "text_input", "default": "-864", "required": True}]}],
    fine_tune=[],
)
def run_minecraft_nether_portal_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("minecraft_nether_portal_calc", "Minecraft Nether / Overworld Portal Linker", "gaming_esports", ctx, params, files)

@register_tool(
    id="tabletop_dice_probability_lab",
    name="Tabletop RPG Dice Expression & Odds Lab",
    short_pitch="Analyze polyhedral dice expressions (`2d6+3`, `4d6kh3`, `1d20`, `3d8`) for min, max, exact mean, and distribution table.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["dnd", "dice", "rpg", "probability", "tabletop", "d20"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Analyze Roll",
    companion_ids=["loot_drop_binomial_calc", "minecraft_nether_portal_calc"],
    steps=[{"id": "main", "title": "Dice Notation", "subtitle": "Supports `NdS`, `+mod`, `-mod`, and drop-lowest `4d6kh3` stat rolls.", "controls": [{"name": "expr", "label": "Dice Expression", "kind": "text_input", "default": "2d6+3", "required": True}]}],
    fine_tune=[],
)
def run_tabletop_dice_probability_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("tabletop_dice_probability_lab", "Tabletop RPG Dice Expression & Odds Lab", "gaming_esports", ctx, params, files)

@register_tool(
    id="scrim_vod_review_template",
    name="Esports VOD Review & Timestamp Log Kit",
    short_pitch="Generate a structured coach VOD review sheet tracking round economy, death causes, utility waste, and micro-fixes.",
    category="gaming_esports",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["vod review", "esports", "coaching", "scrim", "tactics"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Sheet",
    companion_ids=["ranked_climb_games_estimator", "esports_elo_win_predictor"],
    steps=[{"id": "main", "title": "Match Context", "subtitle": "Turns raw replay watching into actionable drill goals.", "controls": [{"name": "team_name", "label": "Team / Player Name", "kind": "text_input", "default": "Nova Five", "required": True}, {"name": "map_name", "label": "Map / Arena", "kind": "text_input", "default": "Ascent"}]}],
    fine_tune=[],
)
def run_scrim_vod_review_template(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("scrim_vod_review_template", "Esports VOD Review & Timestamp Log Kit", "gaming_esports", ctx, params, files)

@register_tool(
    id="pc_psu_wattage_headroom_calc",
    name="Gaming PC PSU Wattage & Efficiency Lab",
    short_pitch="Estimate full-load gaming rig power draw and recommend optimal 80+ Gold PSU size.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["psu", "pc build", "wattage", "gpu", "hardware", "gaming"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Size PSU",
    companion_ids=["monitor_frametime_hz_lab", "obs_scene_checklist_builder"],
    steps=[{"id": "main", "title": "CPU & GPU TDP", "subtitle": "Applies 1.35× transient GPU spike headroom for stable 50–70% PSU efficiency.", "controls": [{"name": "cpu_tdp", "label": "CPU Max Turbo Power (W)", "kind": "slider", "default": 170, "min_value": 45, "max_value": 350, "step": 5, "unit": "W"}, {"name": "gpu_tdp", "label": "GPU Board Power (W)", "kind": "slider", "default": 320, "min_value": 75, "max_value": 600, "step": 10, "unit": "W"}]}],
    fine_tune=[],
)
def run_pc_psu_wattage_headroom_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("pc_psu_wattage_headroom_calc", "Gaming PC PSU Wattage & Efficiency Lab", "gaming_esports", ctx, params, files)

@register_tool(
    id="speedrun_splits_pacing_calc",
    name="Speedrun Sum-of-Best & Pace Tracker",
    short_pitch="Calculate Sum of Best (SoB), gold split headroom, and required pace delta across speedrun splits.",
    category="gaming_esports",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["speedrun", "livesplit", "sum of best", "splits", "pb", "gaming"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Analyze Splits",
    companion_ids=["scrim_vod_review_template", "monitor_frametime_hz_lab"],
    steps=[{"id": "main", "title": "Splits (Name, PB sec, Gold sec)", "subtitle": "One split per line to measure potential time save.", "controls": [{"name": "splits", "label": "Splits Table", "kind": "prompt_box", "default": "Prologue, 145, 138\nForest Temple, 312, 298\nCitadel Ascent, 420, 405\nFinal Boss, 198, 189"}]}],
    fine_tune=[],
)
def run_speedrun_splits_pacing_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("speedrun_splits_pacing_calc", "Speedrun Sum-of-Best & Pace Tracker", "gaming_esports", ctx, params, files)
