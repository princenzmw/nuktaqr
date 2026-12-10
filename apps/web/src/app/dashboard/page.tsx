import { QR_SOLUTIONS } from "@nuktaqr/solutions";

const MODULES = [
  "QR Codes & Folders",
  "Scan Analytics",
  "Bulk Upload & Print Sheets",
  "Contacts & Lead Exchange",
  "Form & Feedback Responses",
  "Event Tickets & Check-In",
  "File & Asset Manager",
  "White-Label Custom Domains",
  "Sub-Accounts, RBAC & SSO",
  "API Keys, Webhooks & MCP",
];

export default function DashboardPage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="text-2xl font-bold">NuktaQR Workspace Dashboard</h1>
      <p className="mt-1 text-sm text-zinc-600">
        All {QR_SOLUTIONS.length} QR solutions and workspace modules wired to PostgreSQL + Drizzle.
      </p>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((mod) => (
          <div
            key={mod}
            className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
          >
            <h2 className="font-semibold text-zinc-900">{mod}</h2>
            <p className="mt-1 text-xs text-zinc-500">Ready for database-backed CRUD</p>
          </div>
        ))}
      </section>
    </main>
  );
}
