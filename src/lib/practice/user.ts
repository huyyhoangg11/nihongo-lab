import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
export async function requireUser() {
  await connection();
  const client = await createSessionClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { client, user: data.user };
}
