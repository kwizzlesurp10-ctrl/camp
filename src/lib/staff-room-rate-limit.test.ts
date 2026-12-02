import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkStaffRoomRateLimit,
  resetStaffRoomRateLimitMemoryForTests,
} from "@/lib/staff-room-rate-limit";

afterEach(() => {
  vi.unstubAllEnvs();
  resetStaffRoomRateLimitMemoryForTests();
});

describe("checkStaffRoomRateLimit", () => {
  it("allows the first request for a client key", async () => {
    const result = await checkStaffRoomRateLimit("203.0.113.1");
    expect(result).toEqual({ ok: true, value: "allowed" });
  });

  it("blocks after the configured limit is exceeded", async () => {
    vi.stubEnv("STAFF_ROOM_RATE_LIMIT_MAX", "2");
    vi.stubEnv("STAFF_ROOM_RATE_LIMIT_WINDOW_SEC", "60");

    const key = "203.0.113.9";
    expect((await checkStaffRoomRateLimit(key)).ok).toBe(true);
    expect((await checkStaffRoomRateLimit(key)).ok).toBe(true);

    const blocked = await checkStaffRoomRateLimit(key);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.error.status).toBe(429);
      expect(blocked.error.retryAfterSec).toBeGreaterThan(0);
    }
  });
});