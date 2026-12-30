import handler from "vinext/server/app-router-entry";

const currentPortal = "https://learn-about-islam-freetown.musajay17.chatgpt.site";
export default {
  async fetch(request: Request, env: { MIGRATION_PREVIEW?: string }, ctx: unknown): Promise<Response> {
    const url = new URL(request.url);
    if (env.MIGRATION_PREVIEW === "true") {
      if (url.pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        return Response.json({ error: "This website is a preview. Please use the current institute portal to submit changes." }, { status: 503, headers: { "Cache-Control": "no-store" } });
      }
      if (/^\/(admission|student|instructor|admin|applications|forgot-password|reset-password|portal)(\/|$)/.test(url.pathname)) {
        return new Response(null, { status: 302, headers: { Location: new URL(url.pathname + url.search, currentPortal).href, "Cache-Control": "no-store" } });
      }
    }
    const headers = new Headers(request.headers);
    headers.set("x-lai-migration-preview", env.MIGRATION_PREVIEW === "true" ? "true" : "false");
    return handler.fetch(new Request(request, { headers }), env, ctx);
  },
};
