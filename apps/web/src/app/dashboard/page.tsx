"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface FolderRow {
  id: string;
  name: string;
}

interface QrRow {
  id: string;
  name: string;
  slug: string;
  mode: string;
  solutionType: string;
  targetUrl: string | null;
  folderId: string | null;
  scanCount: number;
  isActive: boolean;
  deletedAt: string | null;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; email: string; mfaEnabled: boolean } | null>(null);
  const [workspaceName, setWorkspaceName] = useState("");
  const [folders, setFolders] = useState<FolderRow[]>([]);
  const [qrs, setQrs] = useState<QrRow[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const [search, setSearch] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [editingQr, setEditingQr] = useState<QrRow | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [editName, setEditName] = useState("");

  async function loadAll(folderId = selectedFolder, trash = showTrash, q = search) {
    const meRes = await fetch("/api/v1/auth/me");
    if (meRes.status === 401) {
      router.push("/login");
      return;
    }
    const me = await meRes.json();
    setUser(me.user);
    setWorkspaceName(me.workspace.workspaceName);

    const [fRes, qrRes] = await Promise.all([
      fetch("/api/v1/folders"),
      fetch(
        `/api/v1/qr?trash=${trash}${folderId ? `&folderId=${folderId}` : ""}${q ? `&search=${encodeURIComponent(q)}` : ""}`
      ),
    ]);
    if (fRes.ok) setFolders((await fRes.json()).data);
    if (qrRes.ok) setQrs((await qrRes.json()).data);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await fetch("/api/v1/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newFolderName.trim() }),
    });
    setNewFolderName("");
    await loadAll();
  }

  async function toggleActive(qr: QrRow) {
    await fetch(`/api/v1/qr/${qr.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !qr.isActive }),
    });
    await loadAll();
  }

  async function duplicateQr(id: string) {
    await fetch(`/api/v1/qr/${id}/duplicate`, { method: "POST" });
    await loadAll();
  }

  async function moveToTrash(id: string, permanent = false) {
    await fetch(`/api/v1/qr/${id}${permanent ? "?permanent=true" : ""}`, { method: "DELETE" });
    await loadAll();
  }

  async function restoreQr(id: string) {
    await fetch(`/api/v1/qr/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restore: true }),
    });
    await loadAll();
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingQr) return;
    await fetch(`/api/v1/qr/${editingQr.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName, targetUrl: editUrl || null }),
    });
    setEditingQr(null);
    await loadAll();
  }

  async function logout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <div className="mx-auto grid min-h-screen max-w-7xl gap-6 px-6 py-8 lg:grid-cols-12">
      <aside className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-3">
        <div>
          <h1 className="text-xl font-bold">NuktaQR</h1>
          <p className="text-xs text-zinc-500">{workspaceName || "Loading..."}</p>
        </div>

        <nav className="space-y-1 text-sm">
          <Link
            href="/"
            className="block rounded-lg bg-zinc-900 px-3 py-2 text-center font-medium text-white hover:bg-zinc-800"
          >
            + Create QR Code
          </Link>
          <button
            onClick={() => {
              setSelectedFolder(null);
              setShowTrash(false);
              void loadAll(null, false, search);
            }}
            className={`w-full rounded-lg px-3 py-2 text-left ${
              !showTrash && !selectedFolder ? "bg-zinc-100 font-medium" : "hover:bg-zinc-50"
            }`}
          >
            All QR Codes
          </button>
          <button
            onClick={() => {
              setSelectedFolder(null);
              setShowTrash(true);
              void loadAll(null, true, search);
            }}
            className={`w-full rounded-lg px-3 py-2 text-left ${
              showTrash ? "bg-zinc-100 font-medium" : "hover:bg-zinc-50"
            }`}
          >
            Trash
          </button>
          <a
            href="/settings/security"
            className="block rounded-lg px-3 py-2 hover:bg-zinc-50"
          >
            Security & MFA {user?.mfaEnabled ? "(On)" : "(Off)"}
          </a>
        </nav>

        <div>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Folders
          </h2>
          <div className="space-y-1 text-sm">
            {folders.map((f) => (
              <button
                key={f.id}
                onClick={() => {
                  setSelectedFolder(f.id);
                  setShowTrash(false);
                  void loadAll(f.id, false, search);
                }}
                className={`w-full truncate rounded-lg px-3 py-1.5 text-left ${
                  selectedFolder === f.id ? "bg-zinc-100 font-medium" : "hover:bg-zinc-50"
                }`}
              >
                {f.name}
              </button>
            ))}
          </div>
          <form onSubmit={createFolder} className="mt-3 flex gap-1.5">
            <input
              placeholder="New folder"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white"
            >
              Add
            </button>
          </form>
        </div>

        {user && (
          <div className="border-t border-zinc-100 pt-4 text-xs text-zinc-600">
            <p className="font-medium text-zinc-900">{user.name}</p>
            <p className="truncate">{user.email}</p>
            <button onClick={logout} className="mt-2 text-red-600 underline">
              Sign out
            </button>
          </div>
        )}
      </aside>

      <main className="space-y-4 lg:col-span-9">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-semibold">
            {showTrash ? "Trash" : selectedFolder ? "Folder QR Codes" : "All QR Codes"} ({qrs.length})
          </h2>
          <input
            placeholder="Search QR codes..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              void loadAll(selectedFolder, showTrash, e.target.value);
            }}
            className="w-64 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
          />
        </div>

        {qrs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center text-sm text-zinc-500">
            {showTrash
              ? "Trash is empty."
              : "No QR codes here yet. Create one in NuktaQR Studio."}
          </div>
        ) : (
          <div className="space-y-3">
            {qrs.map((qr) => (
              <div
                key={qr.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-zinc-900">{qr.name}</h3>
                    <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-700">
                      {qr.solutionType}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        qr.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {qr.isActive ? "Active" : "Paused"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    Slug: <code>/{qr.slug}</code> · Scans: <strong>{qr.scanCount}</strong>
                    {qr.targetUrl ? ` · Target: ${qr.targetUrl}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {!showTrash ? (
                    <>
                      <a
                        href={`/p/${qr.slug}`}
                        target="_blank"
                        className="rounded-lg border border-zinc-300 px-2.5 py-1.5 hover:bg-zinc-50"
                      >
                        Preview
                      </a>
                      <button
                        onClick={() => {
                          setEditingQr(qr);
                          setEditName(qr.name);
                          setEditUrl(qr.targetUrl ?? "");
                        }}
                        className="rounded-lg border border-zinc-300 px-2.5 py-1.5 hover:bg-zinc-50"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => toggleActive(qr)}
                        className="rounded-lg border border-zinc-300 px-2.5 py-1.5 hover:bg-zinc-50"
                      >
                        {qr.isActive ? "Pause" : "Resume"}
                      </button>
                      <button
                        onClick={() => duplicateQr(qr.id)}
                        className="rounded-lg border border-zinc-300 px-2.5 py-1.5 hover:bg-zinc-50"
                      >
                        Duplicate
                      </button>
                      <button
                        onClick={() => moveToTrash(qr.id, false)}
                        className="rounded-lg border border-red-200 px-2.5 py-1.5 text-red-600 hover:bg-red-50"
                      >
                        Trash
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => restoreQr(qr.id)}
                        className="rounded-lg border border-emerald-300 px-2.5 py-1.5 text-emerald-700 hover:bg-emerald-50"
                      >
                        Restore
                      </button>
                      <button
                        onClick={() => moveToTrash(qr.id, true)}
                        className="rounded-lg border border-red-300 px-2.5 py-1.5 text-red-700 hover:bg-red-50"
                      >
                        Delete Forever
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {editingQr && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <form
              onSubmit={saveEdit}
              className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
            >
              <h3 className="text-lg font-semibold">Edit Dynamic QR (/{editingQr.slug})</h3>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600">Name</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  Target URL (updates live without reprinting)
                </label>
                <input
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingQr(null)}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
