export interface StudioSubTool {
  id: string;
  title: string;
  summary: string;
  intent_phrases: string[];
  aliases: string[];
  supports_batch: boolean;
  execution_tier: string;
  presets?: Array<{ id: string; label: string; hint: string }>;
  advanced_options?: Array<{ id: string; label: string; type: string; default?: string | number | boolean }>;
}

export interface StudioGuidePage {
  title: string;
  summary: string;
  bullets?: string[];
}

export interface StudioWorkflowLink {
  label: string;
  url: string;
}

export interface StudioManifest {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  execution_tier: 'browser' | 'vercel' | 'worker' | 'hybrid' | string;
  local_only: boolean;
  supports_batch: boolean;
  cross_origin_isolated: boolean;
  primary_category: string;
  primary_category_name: string;
  primary_category_url: string;
  secondary_categories: string[];
  affinity_score: number;
  sub_tools: StudioSubTool[];
  sub_tool_count: number;
  workflow_links: StudioWorkflowLink[];
  guide_pages: StudioGuidePage[];
  presets?: Array<{ id: string; label: string; hint: string }>;
  sample_label: string;
  sample_payload?: unknown;
  localized_aliases?: string[];
  client_bundle_url?: string | null;
  url: string;
}

export interface CategorySummary {
  slug: string;
  name: string;
  description: string;
  icon: string;
  studio_count: number;
  emergent: boolean;
}

export interface SearchIndexItem {
  id: string;
  kind: 'studio' | 'action' | 'guide';
  title: string;
  studio_name: string;
  studio_slug: string;
  tab_id?: string;
  summary: string;
  url: string;
  category: string;
  category_slug?: string;
  execution_tier?: string;
  local_only?: boolean;
  supports_batch?: boolean;
  intent_phrases: string[];
  aliases: string[];
  file_types?: string[];
  sub_tool_count?: number;
  workflow_links?: StudioWorkflowLink[];
}

export interface SearchIndexPayload {
  live_count: number;
  sub_tool_count: number;
  active_categories: number;
  items: SearchIndexItem[];
}

export interface CatalogPayload {
  live_count: number;
  sub_tool_count: number;
  categories: CategorySummary[];
  studios: StudioManifest[];
}

export type SupportedLang = 'en' | 'ar' | 'ur' | 'es' | 'fr';
