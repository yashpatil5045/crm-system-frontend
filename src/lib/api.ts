export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export const APP_NAME =
  process.env.NEXT_PUBLIC_APP_NAME || "Lead Hub";

export const TOKEN_KEY = "lh_token";

export interface Customer {
  id?: number;
  name: string;
}

export interface User {
  id?: number;
  name: string;
  email?: string | null;
  mobile?: string | null;
  customer?: Customer | null;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
  per_page?: number;
}

export interface Delivery {
  id: number;
  lead_id?: number;
  destination_id?: number;
  destination?: { id: number; name: string; url?: string } | null;
  destination_name?: string | null;
  lead?: { id: number; name?: string | null; source_type?: string | null } | null;
  status: "pending" | "success" | "failed" | "dead" | string;
  attempts: number;
  http_status?: number | null;
  response_body?: string | null;
  error?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface Lead {
  id: number;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  phone_e164?: string | null;
  source_type: string;
  source?: string | null;
  external_lead_id?: string | null;
  stage: string;
  data?: Record<string, unknown> | null;
  source_meta?: Record<string, unknown> | null;
  deliveries?: Delivery[];
  created_at: string;
}

export interface LeadSource {
  id: number;
  source_type: string;
  integration_mode: "connector" | "webhook" | string;
  name: string;
  external_id?: string | null;
  webhook_url?: string | null;
  inbound_secret?: string | null;
  leads_count: number;
  is_active: boolean;
  field_mapping?: Record<string, string> | null;
  config?: Record<string, unknown> | null;
  created_at?: string;
}

export interface FacebookPage {
  id: number;
  page_id?: string;
  name: string;
  page_url?: string | null;
  sources_count?: number;
  is_connected?: boolean;
  is_subscribed?: boolean;
  status?: string | null;
  last_error?: string | null;
}

export interface GoogleAdsAccount {
  id: number;
  customer_id?: string;
  name?: string | null;
  descriptive_name?: string | null;
  is_active: boolean;
  last_synced_at?: string | null;
  last_error?: string | null;
}

export interface Destination {
  id: number;
  name: string;
  type?: string;
  url: string;
  auth?: Record<string, string> | null;
  signing_secret?: string | null;
  filters?: { source_type?: string[] } | null;
  is_active: boolean;
  created_at?: string;
}

export interface InboundEvent {
  id: number;
  source_id?: number | null;
  source_type?: string | null;
  source?: { id: number; name: string; source_type: string } | null;
  source_name?: string | null;
  external_lead_id?: string | null;
  signature_valid?: boolean | null;
  processing_status?: string | null;
  status?: string | null;
  processing_error?: string | null;
  error?: string | null;
  payload?: unknown;
  headers?: unknown;
  created_at: string;
}

export interface SourceCountRow {
  source_type: string;
  count?: number;
  total?: number;
}

export interface StatsResponse {
  total_leads?: number;
  total?: number;
  today?: number;
  today_leads?: number;
  last_30_days?: number;
  failed_deliveries?: number;
  sources_count?: number;
  by_source?: SourceCountRow[];
  leads_by_source?: SourceCountRow[];
  recent_leads?: Lead[];
}

export const SOURCE_OPTIONS = [
  { value: "facebook", label: "Facebook" },
  { value: "google_ads", label: "Google Ads" },
  { value: "indiamart", label: "IndiaMART" },
  { value: "interakt", label: "Interakt" },
  { value: "webform", label: "Web form" },
] as const;

export const WEBHOOK_SOURCE_OPTIONS = [
  { value: "webform", label: "Web form" },
  { value: "indiamart", label: "IndiaMART" },
  { value: "interakt", label: "Interakt" },
  { value: "google_ads", label: "Google Ads (webhook)" },
] as const;

export const LEAD_STAGES = [
  "New",
  "Contacted",
  "Qualified",
  "Won",
  "Lost",
] as const;

export function sourceLabel(sourceType?: string | null): string {
  if (!sourceType) return "—";
  const match = SOURCE_OPTIONS.find((item) => item.value === sourceType);
  return match ? match.label : sourceType;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
}

export function buildQuery(
  params: Record<string, string | number | boolean | undefined | null>
): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      sp.set(key, String(value).trim());
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function maskSecret(value?: string | null): string {
  if (!value) return "—";
  if (value.length <= 6) return "••••••";
  return `••••••••${value.slice(-4)}`;
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");

  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const res = await fetch(`${API_URL}${normalizedPath}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }

  if (res.status === 401) {
    clearToken();
    if (unauthorizedHandler) {
      unauthorizedHandler();
    } else if (
      typeof window !== "undefined" &&
      window.location.pathname !== "/login"
    ) {
      window.location.replace("/login");
    }
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (data) {
      if (typeof data.message === "string" && data.message.trim()) {
        message = data.message;
      } else if (data.errors && typeof data.errors === "object") {
        const firstGroup = Object.values(data.errors as Record<string, unknown>)[0];
        if (Array.isArray(firstGroup) && typeof firstGroup[0] === "string") {
          message = firstGroup[0];
        } else if (typeof firstGroup === "string") {
          message = firstGroup;
        }
      }
    }
    throw new Error(message);
  }

  return data as T;
}
