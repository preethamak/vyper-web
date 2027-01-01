import { getWorkbenchStatus, handleWorkbenchPost } from "../../../lib/workbench-runtime.mjs";

export const runtime = "nodejs";

export async function GET() {
  return getWorkbenchStatus();
}

export async function POST(request: Request) {
  return handleWorkbenchPost(request);
}
