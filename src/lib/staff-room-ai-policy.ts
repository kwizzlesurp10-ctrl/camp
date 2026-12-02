import { isTruthyEnv } from "@/lib/runtime-env";

export function isStaffRoomLiveAiEnabled(): boolean {
  if (isTruthyEnv("STAFF_ROOM_AI_DISABLED")) return false;
  if (process.env.STAFF_ROOM_AI_ENABLED?.trim().toLowerCase() === "false") {
    return false;
  }
  return true;
}

export function parseStaffRoomMaxOutputTokens(): number {
  const raw = Number.parseInt(process.env.STAFF_ROOM_MAX_OUTPUT_TOKENS ?? "", 10);
  if (!Number.isFinite(raw) || raw <= 0) return 280;
  return Math.min(raw, 512);
}