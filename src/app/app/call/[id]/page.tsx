import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { LiveCall } from "@/components/live-call";

export default async function CallPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) notFound();

  // Read with the service role but scoped to this user, so the screen works
  // even before per-row read policies are in place. Realtime on the client
  // still relies on the table's own RLS for live pushes.
  const admin = createAdminClient();
  const { data: call } = await admin
    .from("calls")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!call) notFound();

  return <LiveCall initialCall={call} />;
}
