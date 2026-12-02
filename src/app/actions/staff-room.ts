"use server";

import {
  planStaffRoomConversation,
  planStaffRoomConversationWithAi,
  type TalkBeat,
} from "@/lib/camp-swarm-talk";
import { isStaffRoomLiveAiEnabled } from "@/lib/staff-room-ai-policy";
import { enforceStaffRoomGuards } from "@/lib/staff-room-guards";
import { err, type Result } from "@/lib/result";

export async function askStaffRoom(
  question: string,
): Promise<Result<TalkBeat[], string>> {
  try {
    const guarded = await enforceStaffRoomGuards(question);
    if (!guarded.ok) {
      return err(guarded.error.error);
    }

    if (!isStaffRoomLiveAiEnabled()) {
      return planStaffRoomConversation(guarded.value);
    }

    return await planStaffRoomConversationWithAi(guarded.value);
  } catch (error) {
    return err(error instanceof Error ? error.message : "Staff room went quiet");
  }
}
