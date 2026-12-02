import { afterEach, describe, expect, it, vi } from "vitest";
import { resetStaffRoomRateLimitMemoryForTests } from "@/lib/staff-room-rate-limit";

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers({ "x-forwarded-for": "198.51.100.4" })),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  resetStaffRoomRateLimitMemoryForTests();
});

describe("askStaffRoom", () => {
  it("returns draft beats when live AI is disabled", async () => {
    vi.stubEnv("STAFF_ROOM_AI_DISABLED", "true");
    const { askStaffRoom } = await import("@/app/actions/staff-room");
    const result = await askStaffRoom("Kid wants to skip the swim test");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.length).toBeGreaterThan(0);
    }
  });

  it("surfaces rate limiting errors as action failures", async () => {
    vi.stubEnv("STAFF_ROOM_RATE_LIMIT_MAX", "1");
    const { askStaffRoom } = await import("@/app/actions/staff-room");

    const first = await askStaffRoom("Kid wants to skip the swim test");
    expect(first.ok).toBe(true);

    const second = await askStaffRoom("Another kid is homesick at midnight");
    expect(second.ok).toBe(false);
  });
});