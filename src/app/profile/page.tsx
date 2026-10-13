import { eq } from "drizzle-orm";
import { ProfileForm } from "@/components/ProfileForm";
import { getDb, schema } from "@/lib/db";

export const dynamic = "force-dynamic";
// CV import calls the AI from a server action on this page and can take a while.
export const maxDuration = 120;

export default async function ProfilePage() {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Your master profile</h1>
        <p className="muted text-sm">
          The single source of truth for matching and AI drafts. The more specific your experience (real numbers, real outcomes), the better every application gets. Nothing is ever invented beyond what is here.
        </p>
      </div>
      <ProfileForm profile={profile} />
    </div>
  );
}
