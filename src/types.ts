export type WorkspaceMode = 'wedding' | 'universal';

export interface PlaylistTrack {
  id: string;
  title: string;
  artist: string;
  seconds: number;
  phase: string;
  cover: number;
}

export interface WorkspaceProfile {
  music_playlist?: PlaylistTrack[];
  welcome_message?: string;
  story?: string;
  dress_code?: string;
  access_notes?: string;
  hashtag?: string;
  program_note?: string;
  organization?: string;
  contact_email?: string;
  /** Contexte métier choisi à la création. N’accorde aucun droit. */
  universe?: 'mariage' | 'famille' | 'association' | 'entreprise';
  preferred_role?: string;
}

export interface Workspace {
  slug: string;
  mode: WorkspaceMode;
  name: string;
  subtitle: string;
  event_date: string;
  location: string;
  headcount: number;
  budget_total: number;
  owner_name: string;
  currency: string;
  profile: WorkspaceProfile;
  created_at?: string;
  updated_at?: string;
}

export interface BudgetItem {
  id: number;
  workspace_slug: string;
  category: string;
  label: string;
  planned: number;
  committed: number;
  paid: number;
  quantity: number;
  unit_cost: number;
  notes?: string;
  updated_at?: string;
}

export type Attendance = 'confirmed' | 'pending' | 'declined';

export interface Contact {
  id: number;
  workspace_slug: string;
  name: string;
  role: string;
  group_name: string;
  email?: string;
  phone?: string;
  attendance: Attendance;
  dietary?: string;
  accessibility_needs?: string;
  plus_one: boolean;
  table_number: number;
  notes?: string;
}

export interface TaskItem {
  id: number;
  workspace_slug: string;
  title: string;
  due_date: string;
  category: string;
  owner: string;
  status: 'todo' | 'doing' | 'done';
  priority: 'low' | 'medium' | 'high';
  linked_app?: string;
}

export type VendorStatus = 'shortlist' | 'contacted' | 'booked';

export interface Vendor {
  id: number;
  workspace_slug: string;
  name: string;
  category: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  quoted_amount: number;
  status: VendorStatus;
  budget_category?: string;
  notes?: string;
  next_action?: string;
}

export interface LoanScenario {
  id: number;
  workspace_slug: string;
  name: string;
  principal: number;
  down_payment: number;
  annual_rate: number;
  duration_months: number;
  deferral_months: number;
  monthly_income: number;
  insurance_monthly: number;
  monthly_payment: number;
  total_interest: number;
  total_cost: number;
  created_at?: string;
}

export interface PropagationEvent {
  id: number;
  workspace_slug: string;
  source_app: string;
  field_key?: string | null;
  field_label?: string | null;
  old_value?: string | null;
  new_value?: string | null;
  affected_apps: string[];
  summary: string;
  created_at: string;
}

export interface AimeAction {
  label: string;
  kind: 'open_app' | 'switch_mode' | 'prompt' | 'open_credit' | 'open_invite' | 'toggle_voice';
  target?: string;
  prompt?: string;
}

export interface AimeMessage {
  id?: number;
  workspace_slug?: string;
  role: 'user' | 'aime';
  content: string;
  context_label?: string;
  actions?: AimeAction[];
  meta?: Record<string, unknown> | null;
  created_at?: string;
  pending?: boolean;
}

export interface MediaItem {
  id: number;
  workspace_slug: string;
  url: string;
  caption: string;
  uploader_name: string;
  created_at?: string;
}

export type AppId =
  | 'overview'
  | 'budget'
  | 'seating'
  | 'planning'
  | 'vendors'
  | 'briefs'
  | 'contracts'
  | 'logistics'
  | 'contacts'
  | 'website'
  | 'album'
  | 'accessibility'
  | 'causality'
  | 'aime';

export interface AimeContext {
  key: string;
  appId?: AppId;
  label: string;
  detail?: string;
  updatedAt: number;
}

export interface AccessibilitySettings {
  fontScale: number;
  highContrast: boolean;
  reduceMotion: boolean;
  voiceGuide: boolean;
  simplified: boolean;
  largeTargets: boolean;
}

export interface PropagationResult {
  count: number;
  destinations: string[];
  summaries: string[];
  at: string;
}

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}
