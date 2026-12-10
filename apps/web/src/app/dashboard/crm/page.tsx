"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface ContactRow {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  source: string;
  notes: string | null;
  createdAt: string;
}

interface SubmissionRow {
  id: string;
  qrName: string;
  solutionType: string;
  rating: number | null;
  answers: Record<string, unknown>;
  submittedAt: string;
}

export default function CrmPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [ticketCode, setTicketCode] = useState("");
  const [checkInMsg, setCheckInMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/v1/contacts"), fetch("/api/v1/submissions")]).then(
      async ([cRes, sRes]) => {
        if (cRes.status === 401 || sRes.status === 401) {
          router.push("/login");
          return;
        }
        if (cRes.ok) setContacts((await cRes.json()).data);
        if (sRes.ok) setSubmissions((await sRes.json()).data);
      }
    );
  }, [router]);

  async function handleCheckIn(e: React.FormEvent) {
    e.preventDefault();
    setCheckInMsg(null);
    const res = await fetch("/api/v1/tickets/checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCheckInMsg(`Error: ${data.error}`);
      return;
    }
    setCheckInMsg(`Checked in ${data.ticket.attendeeName} (${data.ticket.ticketCode})`);
    setTicketCode("");
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-6 py-10">
      <div className="flex items-center justify-between">
        <div>
          <a href="/dashboard" className="text-xs text-zinc-600 underline">
            ← Back to Dashboard
          </a>
          <h1 className="mt-2 text-2xl font-bold">Collected Leads, Form Responses & Ticket Check-In</h1>
        </div>
      </div>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold">Event Ticket Check-In Scanner</h2>
        <form onSubmit={handleCheckIn} className="mt-3 flex flex-wrap gap-2">
          <input
            required
            placeholder="Enter ticket code (e.g. TKT-A1B2C3D4)"
            value={ticketCode}
            onChange={(e) => setTicketCode(e.target.value)}
            className="w-72 rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
          >
            Validate & Check In
          </button>
        </form>
        {checkInMsg && <p className="mt-2 text-xs text-zinc-700">{checkInMsg}</p>}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold">Contacts & Pet Alerts ({contacts.length})</h2>
        {contacts.length === 0 ? (
          <p className="mt-2 text-xs text-zinc-500">No contacts collected yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-zinc-100 text-sm">
            {contacts.map((c) => (
              <div key={c.id} className="py-3">
                <div className="flex items-center gap-2">
                  <strong>{c.fullName}</strong>
                  <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs">{c.source}</span>
                </div>
                <p className="text-xs text-zinc-600">
                  {[c.email, c.phone, c.notes].filter(Boolean).join(" · ")}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold">Form & Feedback Responses ({submissions.length})</h2>
        {submissions.length === 0 ? (
          <p className="mt-2 text-xs text-zinc-500">No form submissions yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-zinc-100 text-sm">
            {submissions.map((s) => (
              <div key={s.id} className="py-3">
                <p className="font-medium">
                  {s.qrName} {s.rating ? `(${s.rating}★)` : ""}
                </p>
                <pre className="mt-1 overflow-x-auto rounded bg-zinc-50 p-2 text-xs">
                  {JSON.stringify(s.answers, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
