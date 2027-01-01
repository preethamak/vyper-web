export const runtime = "nodejs";

// Hosted Sarvam requests require authenticated admission, an enforceable
// usage budget, and bounded provider inputs/outputs. A configured owner API
// key alone is not authorization. Do not read request bodies or invoke the
// provider until those controls exist.
export async function POST() {
  return Response.json(
    {
      error: "Hosted Sarvam Assist is unavailable pending authenticated usage controls. No analysis was sent to Sarvam.",
      code: "sarvam_assist_unavailable",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
