import { parseBody, route } from "@/lib/api/http";
import { rescheduleActivities } from "@/lib/api/repo-activities";
import { activityReschedule } from "@/lib/api/schemas";

export const POST = route("write", async (ctx, req) => rescheduleActivities(ctx, await parseBody(req, activityReschedule)));
