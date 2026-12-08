import { createClient } from "https://esm.sh/@supabase/supabase-js@2.116.0";
import { handleDeleteAccount } from "./handler.js";

Deno.serve((request) => {
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  return handleDeleteAccount(request, admin);
});
