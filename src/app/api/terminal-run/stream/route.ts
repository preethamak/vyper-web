import { handleWorkbenchPost } from "../../../../lib/workbench-runtime.mjs";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleWorkbenchPost(request, true);
}
