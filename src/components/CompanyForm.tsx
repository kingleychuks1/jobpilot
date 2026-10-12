"use client";

import { useActionState } from "react";
import { addCompany } from "@/app/actions";

export function CompanyForm() {
  const [msg, action, pending] = useActionState(addCompany, null);
  return (
    <form action={action} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
        <input name="board" required placeholder="https://jobs.lever.co/company or a slug" className="input" />
        <select name="ats" defaultValue="greenhouse" className="input" aria-label="Platform (only needed for a bare slug)">
          <option value="greenhouse">Greenhouse</option>
          <option value="lever">Lever</option>
          <option value="ashby">Ashby</option>
        </select>
        <input name="name" placeholder="Display name (optional)" className="input" />
        <button className="btn-primary" disabled={pending}>{pending ? "Adding..." : "Add"}</button>
      </div>
      {msg && <p className="text-sm">{msg}</p>}
    </form>
  );
}
