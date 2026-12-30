import { backend } from "./backend";
export type VerifiedUser = { id: string; email: string; email_confirmed_at?: string; isAdmin: boolean };
export async function verifySupabaseRequest(request: Request): Promise<VerifiedUser | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return null;
  const client = backend(request);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user?.email || !data.user.email_confirmed_at) return null;
  const role = await client.rpc("lai_is_admin");
  if (role.error) throw new Error("Supabase migration is not configured.");
  return { id: data.user.id, email: data.user.email, email_confirmed_at: data.user.email_confirmed_at, isAdmin: role.data === true };
}
export function isAdmin(user: VerifiedUser | null) { return user?.isAdmin === true; }

