declare module "vinext/server/app-router-entry" {
  const handler: { fetch(request: Request, env: unknown, context: unknown): Promise<Response> };
  export default handler;
}
