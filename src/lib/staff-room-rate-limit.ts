import { err, ok, type Result } from "@/lib/result";

export type RateLimitConfig = {
  maxRequests: number;
  windowMs: number;
};

export type RateLimitVerdict = {
  status: 429;
  error: string;
  retryAfterSec: number;
};

type Bucket = {
  count: number;
  windowStartMs: number;
};

const DEFAULT_MAX = 12;
const DEFAULT_WINDOW_SEC = 60;

const memoryBuckets = new Map<string, Bucket>();

function readLimitConfig(): RateLimitConfig {
  const maxRaw = Number.parseInt(process.env.STAFF_ROOM_RATE_LIMIT_MAX ?? "", 10);
  const windowSecRaw = Number.parseInt(
    process.env.STAFF_ROOM_RATE_LIMIT_WINDOW_SEC ?? "",
    10,
  );
  const maxRequests =
    Number.isFinite(maxRaw) && maxRaw > 0 ? maxRaw : DEFAULT_MAX;
  const windowMs =
    Number.isFinite(windowSecRaw) && windowSecRaw > 0
      ? windowSecRaw * 1000
      : DEFAULT_WINDOW_SEC * 1000;
  return { maxRequests, windowMs };
}

function upstashConfigured(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim() ?? "";
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? "";
  return url.length > 0 && token.length > 0;
}

async function consumeUpstash(
  key: string,
  config: RateLimitConfig,
): Promise<Result<number, string>> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim() ?? "";
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? "";
  const windowSec = Math.max(1, Math.ceil(config.windowMs / 1000));
  const pipeline = [
    ["INCR", key],
    ["EXPIRE", key, windowSec, "NX"],
    ["TTL", key],
  ];

  let response: Response;
  try {
    response = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(pipeline),
    });
  } catch {
    return err("Upstash unreachable");
  }

  if (!response.ok) {
    return err(`Upstash responded ${response.status}`);
  }

  const payload = (await response.json()) as { result?: unknown };
  const results = payload.result;
  if (!Array.isArray(results) || results.length < 3) {
    return err("Upstash pipeline returned an unexpected shape");
  }

  const countRaw = results[0] as { result?: number };
  const count = countRaw.result;
  if (typeof count !== "number" || !Number.isFinite(count)) {
    return err("Upstash INCR returned an invalid count");
  }
  return ok(count);
}

function consumeMemory(key: string, config: RateLimitConfig, nowMs: number): number {
  const bucket = memoryBuckets.get(key);
  if (!bucket || nowMs - bucket.windowStartMs >= config.windowMs) {
    memoryBuckets.set(key, { count: 1, windowStartMs: nowMs });
    return 1;
  }
  bucket.count += 1;
  return bucket.count;
}

export function resetStaffRoomRateLimitMemoryForTests(): void {
  memoryBuckets.clear();
}

export async function checkStaffRoomRateLimit(
  clientKey: string,
): Promise<Result<"allowed", RateLimitVerdict>> {
  const config = readLimitConfig();
  const key = `staff-room:${clientKey}`;
  const nowMs = Date.now();

  let count: number;
  if (upstashConfigured()) {
    const remote = await consumeUpstash(key, config);
    if (!remote.ok) {
      count = consumeMemory(key, config, nowMs);
    } else {
      count = remote.value;
    }
  } else {
    count = consumeMemory(key, config, nowMs);
  }

  if (count > config.maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil(config.windowMs / 1000));
    return err({
      status: 429,
      error: "Staff room is cooling off — try again in a minute.",
      retryAfterSec,
    });
  }

  return ok("allowed");
}