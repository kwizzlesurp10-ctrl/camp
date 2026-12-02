import { afterEach, describe, expect, it, vi } from "vitest";
import { isStaffRoomLiveAiEnabled } from "@/lib/staff-room-ai-policy";
import { validateStaffRoomQuestion } from "@/lib/staff-room-guards";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("staff room guards", () => {
  it("rejects questions outside the schema bounds", () => {
    expect(validateStaffRoomQuestion("no").ok).toBe(false);
    expect(validateStaffRoomQuestion("x".repeat(281)).ok).toBe(false);
    const ok = validateStaffRoomQuestion("Kid wants to skip the swim test");
    expect(ok.ok).toBe(true);
  });

  it("honors STAFF_ROOM_AI_DISABLED kill switch", () => {
    vi.stubEnv("STAFF_ROOM_AI_DISABLED", "true");
    expect(isStaffRoomLiveAiEnabled()).toBe(false);
  });

  it("honors STAFF_ROOM_AI_ENABLED=false kill switch", () => {
    vi.stubEnv("STAFF_ROOM_AI_ENABLED", "false");
    expect(isStaffRoomLiveAiEnabled()).toBe(false);
  });
});