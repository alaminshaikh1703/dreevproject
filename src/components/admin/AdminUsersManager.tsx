"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Shield, Trash2, UserPlus } from "lucide-react";

interface TeamUser {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "STAFF";
  createdAt: string;
}

export function AdminUsersManager() {
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"STAFF" | "OWNER">("STAFF");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    const res = await fetch("/api/admin/users");
    if (!res.ok) return;
    const data = await res.json();
    setUsers(data.users ?? []);
    setCurrentUserId(data.currentUserId ?? null);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadUsers]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to add user");
      } else {
        setName("");
        setEmail("");
        setPassword("");
        setRole("STAFF");
        setMessage(
          `Created ${data.user.role === "OWNER" ? "Admin" : "Moderator"} account for ${data.user.email}.`
        );
        await loadUsers();
      }
    } catch {
      setError("Network error while creating user.");
    } finally {
      setBusy(false);
    }
  };

  const handleRoleToggle = async (user: TeamUser) => {
    const nextRole = user.role === "OWNER" ? "STAFF" : "OWNER";
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not update role");
      return;
    }
    setMessage(
      `${user.name} is now ${nextRole === "OWNER" ? "Admin" : "Moderator"}.`
    );
    await loadUsers();
  };

  const handleDelete = async (user: TeamUser) => {
    if (!window.confirm(`Remove ${user.name} (${user.email})?`)) return;
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not remove user");
      return;
    }
    setMessage(`Removed ${user.email}.`);
    await loadUsers();
  };

  return (
    <section className="space-y-5 rounded-2xl border border-[#ECEEF2] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] text-[#E11D2E] uppercase">
            <Shield className="h-3 w-3" />
            Role-Based Access
          </span>
          <h3 className="mt-1 font-sans text-sm font-bold text-[#111111]">
            Team Accounts (Admin &amp; Moderator)
          </h3>
          <p className="mt-0.5 font-sans text-xs text-[#6B7280]">
            Admins have full access. Moderators can use POS, Orders, Products, Barcodes &amp; Inventory, but cannot see Online Store, Reports, Settings, or Cost values.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#E11D2E]/30 bg-[#FFF1F2] px-3.5 py-2.5 font-sans text-xs font-medium text-[#C81626]">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 font-sans text-xs font-medium text-emerald-800">
          {message}
        </div>
      )}

      {/* Existing Users List */}
      <div className="divide-y divide-[#ECEEF2] rounded-xl border border-[#ECEEF2]">
        {users.map((u) => {
          const isSelf = u.id === currentUserId;
          const isAdmin = u.role === "OWNER";
          return (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate font-sans text-xs font-semibold text-[#111111]">
                    {u.name}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      isAdmin
                        ? "bg-[#FFF1F2] text-[#E11D2E]"
                        : "bg-[#F6F7F9] text-[#4B5563]"
                    }`}
                  >
                    {isAdmin ? "Admin" : "Moderator"}
                  </span>
                  {isSelf && (
                    <span className="font-mono text-[10px] text-[#6B7280]">
                      (You)
                    </span>
                  )}
                </div>
                <p className="font-mono text-[11px] text-[#6B7280]">
                  {u.email}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {!isSelf && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleRoleToggle(u)}
                      className="h-8 rounded-full border border-[#ECEEF2] bg-white px-3 font-sans text-[11px] font-semibold text-[#111111] transition-colors hover:border-[#111111]"
                    >
                      Make {isAdmin ? "Moderator" : "Admin"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(u)}
                      aria-label={`Remove ${u.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF1F2] text-[#E11D2E] transition-colors hover:bg-[#E11D2E] hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Moderator / Admin Form */}
      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-xl bg-[#F6F7F9] p-4"
      >
        <p className="flex items-center gap-1.5 font-sans text-xs font-bold text-[#111111]">
          <UserPlus className="h-3.5 w-3.5 text-[#E11D2E]" />
          Add New Moderator / Admin
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            placeholder="Full Name (e.g. Rahim POS)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 rounded-xl border border-[#ECEEF2] bg-white px-3 font-sans text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
          <input
            type="email"
            required
            placeholder="Email (e.g. staff@dreevv.com)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 rounded-xl border border-[#ECEEF2] bg-white px-3 font-sans text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (min 8 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-10 rounded-xl border border-[#ECEEF2] bg-white px-3 font-sans text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "STAFF" | "OWNER")}
            className="h-10 rounded-xl border border-[#ECEEF2] bg-white px-3 font-sans text-xs font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            <option value="STAFF">Moderator (Restricted POS Access)</option>
            <option value="OWNER">Admin (Full Access)</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#E11D2E] px-4 font-sans text-xs font-semibold text-white transition-colors hover:bg-[#C81626] disabled:opacity-50"
        >
          {busy ? "Creating..." : "Create Account"}
        </button>
      </form>
    </section>
  );
}
