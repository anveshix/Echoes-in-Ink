import crypto from "node:crypto";

export const IDEMPOTENCY_KEY_RE = /^[a-zA-Z0-9._-]{8,128}$/;

export function isValidIdempotencyKey(raw: unknown): raw is string {
  return typeof raw === "string" && IDEMPOTENCY_KEY_RE.test(raw.trim());
}

export function normalizeIdempotencyKey(raw: unknown): string | null {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return IDEMPOTENCY_KEY_RE.test(trimmed) ? trimmed : null;
}

/** Stable JSON serialization with sorted object keys for request fingerprinting. */
function canonicalize(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(canonicalize);
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
      sorted[key] = canonicalize(obj[key]);
    }
    return sorted;
  }
  return value;
}

export function computeRequestFingerprint(payload: unknown): string {
  const serialized = JSON.stringify(canonicalize(payload ?? {})) ?? "";
  return crypto.createHash("sha256").update(serialized).digest("hex");
}

export interface StoredIdempotentResponse {
  status: number;
  body: unknown;
  fingerprint: string;
  storedAt: number;
  expiresAt: number;
}

export interface IdempotencyCheckResult {
  kind: "new" | "replay" | "in_flight" | "conflict";
  record?: StoredIdempotentResponse;
}

interface StoreEntry {
  fingerprint: string;
  status?: number;
  body?: unknown;
  inFlight: boolean;
  storedAt: number;
  expiresAt: number;
}

export interface IdempotencyStoreOptions {
  maxEntries?: number;
  ttlMs?: number;
  maxBodyBytes?: number;
}

/**
 * Bounded LRU + TTL idempotency registry for preventing duplicate execution
 * of expensive or mutating requests (generation, TTS, image engraving, exports).
 */
export class IdempotencyStore {
  private readonly items = new Map<string, StoreEntry>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private readonly maxBodyBytes: number;

  constructor(opts: IdempotencyStoreOptions = {}) {
    this.maxEntries = Math.max(1, opts.maxEntries ?? 250);
    this.ttlMs = Math.max(1_000, opts.ttlMs ?? 5 * 60_000);
    this.maxBodyBytes = Math.max(1024, opts.maxBodyBytes ?? 2 * 1024 * 1024);
  }

  private sweepExpired(now: number): void {
    for (const [k, v] of this.items) {
      if (!v.inFlight && v.expiresAt <= now) {
        this.items.delete(k);
      }
    }
  }

  private evictIfNeeded(): void {
    while (this.items.size > this.maxEntries) {
      const oldest = this.items.keys().next();
      if (oldest.done) break;
      this.items.delete(oldest.value);
    }
  }

  private touch(key: string, entry: StoreEntry): void {
    this.items.delete(key);
    this.items.set(key, entry);
  }

  begin(scopeKey: string, fingerprint: string, now = Date.now()): IdempotencyCheckResult {
    this.sweepExpired(now);
    const existing = this.items.get(scopeKey);
    if (existing) {
      if (existing.fingerprint !== fingerprint) {
        return { kind: "conflict" };
      }
      this.touch(scopeKey, existing);
      if (existing.inFlight) {
        return { kind: "in_flight" };
      }
      return {
        kind: "replay",
        record: {
          status: existing.status ?? 200,
          body: existing.body,
          fingerprint: existing.fingerprint,
          storedAt: existing.storedAt,
          expiresAt: existing.expiresAt,
        },
      };
    }

    const entry: StoreEntry = {
      fingerprint,
      inFlight: true,
      storedAt: now,
      expiresAt: now + this.ttlMs,
    };
    this.items.set(scopeKey, entry);
    this.evictIfNeeded();
    return { kind: "new" };
  }

  complete(scopeKey: string, fingerprint: string, status: number, body: unknown, now = Date.now()): boolean {
    const existing = this.items.get(scopeKey);
    if (!existing || existing.fingerprint !== fingerprint) return false;
    // Never cache 5xx errors or overly large payloads so transient failures stay retryable and RAM stays bounded.
    if (status >= 500) {
      this.items.delete(scopeKey);
      return false;
    }
    let estimatedBytes = 0;
    try {
      estimatedBytes = Buffer.byteLength(JSON.stringify(body ?? null) ?? "", "utf8");
    } catch {
      this.items.delete(scopeKey);
      return false;
    }
    if (estimatedBytes > this.maxBodyBytes) {
      this.items.delete(scopeKey);
      return false;
    }
    this.touch(scopeKey, {
      fingerprint,
      status,
      body,
      inFlight: false,
      storedAt: now,
      expiresAt: now + this.ttlMs,
    });
    return true;
  }

  release(scopeKey: string, fingerprint?: string): void {
    const existing = this.items.get(scopeKey);
    if (!existing) return;
    if (fingerprint && existing.fingerprint !== fingerprint) return;
    if (existing.inFlight) {
      this.items.delete(scopeKey);
    }
  }

  get size(): number {
    return this.items.size;
  }
}

export function buildIdempotencyScope(route: string, clientScope: string, key: string): string {
  return `${route}::${clientScope}::${key}`;
}
