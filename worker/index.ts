import handler from "vinext/server/fetch-handler";
import { secureFetch } from '../lib/security-headers.mjs';
import { SUPABASE_URL } from '../lib/supabase-config';
export default {
  ...handler,
  fetch(request: Request, ...args: Parameters<typeof handler.fetch> extends [Request, ...infer A] ? A : never) {
    return secureFetch(request, (secured: Request) => handler.fetch(secured, ...args), SUPABASE_URL);
  },
};
