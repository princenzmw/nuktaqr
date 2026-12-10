export function DashboardNavLinks() {
  return (
    <div className="space-y-1 border-t border-zinc-100 pt-3 text-sm">
      <a href="/dashboard/analytics" className="block rounded-lg px-3 py-2 hover:bg-zinc-50">
        Analytics & Pixels
      </a>
      <a href="/dashboard/bulk" className="block rounded-lg px-3 py-2 hover:bg-zinc-50">
        Bulk QR & Print Sheets
      </a>
      <a href="/dashboard/assets" className="block rounded-lg px-3 py-2 hover:bg-zinc-50">
        File / Asset Manager
      </a>
      <a href="/dashboard/crm" className="block rounded-lg px-3 py-2 hover:bg-zinc-50">
        Contacts, Forms & Tickets
      </a>
    </div>
  );
}
