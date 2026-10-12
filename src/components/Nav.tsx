import Link from "next/link";
import { logout } from "@/app/actions";
import { authEnabled } from "@/lib/auth";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/jobs", label: "Queue" },
  { href: "/tracker", label: "Tracker" },
  { href: "/sources", label: "Sources" },
  { href: "/profile", label: "Profile" },
];

export function Nav() {
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-600 text-xs font-bold text-white">JP</span>
          <span className="hidden sm:inline">JobPilot</span>
        </Link>
        <nav className="-mx-1 flex flex-1 gap-1 overflow-x-auto text-sm">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="btn-ghost px-2.5 py-1.5">
              {l.label}
            </Link>
          ))}
        </nav>
        {authEnabled() && (
          <form action={logout}>
            <button className="btn-ghost px-2.5 py-1.5 text-sm">Log out</button>
          </form>
        )}
      </div>
    </header>
  );
}
