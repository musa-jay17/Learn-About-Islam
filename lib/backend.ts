import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config";
// Every operation carries the caller's JWT; the app never uses a service-role key.
export function backend(request: Request) {
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: request.headers.get("authorization") ?? "" } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
export type Row = Record<string, any>;
export function camelRow(row: Row): Row {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), value]));
}
export function snakeRow(row: Row): Row {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`), value instanceof Date ? value.toISOString() : value]));
}
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
type QueryResult = { data: unknown; error: { code?: string; message: string } | null };
export async function rows(query: PromiseLike<QueryResult>): Promise<Row[]> {
  const { data, error } = await query;
  if (error) {
    console.error("Backend operation failed", error.code);
    if (error.code === "23505") throw new ApiError(409, "This record already exists.");
    if (error.code === "42501") throw new ApiError(403, "You do not have access to this operation.");
    if (error.code === "23514" || error.code === "22023") throw new ApiError(400, "Please check the submitted information.");
    throw new ApiError(503, "The service could not complete this request. Please try again.");
  }
  if (data == null) return [];
  return (Array.isArray(data) ? data : [data]).map(value => camelRow(value as Row));
}
export function api<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      const request=args[0];
      if(request instanceof Request&&!['GET','HEAD','OPTIONS'].includes(request.method)&&request.headers.get('authorization')){
        const guard=await backend(request).rpc('lai_is_read_only_reviewer');
        if(guard.error)throw new ApiError(503,'Could not verify write permissions. Please try again.');
        if(guard.data===true)throw new ApiError(403,'Read-only review access cannot change institute records.');
      }
      const response = await handler(...args);
      response.headers.set("Cache-Control", "private, no-store");
      response.headers.set("X-Content-Type-Options", "nosniff");
      return response;
    } catch (error) {
      const status = error instanceof ApiError ? error.status : error instanceof SyntaxError ? 400 : 503;
      return Response.json({ error: error instanceof ApiError ? error.message : status === 400 ? "Invalid request." : "The service is temporarily unavailable. Please try again." }, { status, headers: { "Cache-Control": "no-store" } });
    }
  };
}
export function validId(value: unknown): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new ApiError(400, "Invalid record.");
  return id;
}
export const PRIVATE_BUCKET = "lai-private";
export const MAX_MATERIAL_BYTES = 50 * 1024 * 1024;

