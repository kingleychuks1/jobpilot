import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto mt-16 max-w-sm">
      <div className="card">
        <h1 className="text-xl font-semibold">Sign in to JobPilot</h1>
        <p className="muted mb-4 text-sm">Enter the password set in APP_PASSWORD.</p>
        <LoginForm next={next ?? "/"} />
      </div>
    </div>
  );
}
