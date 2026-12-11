"use client";

interface Props {
  name: string;
  solutionType: string;
  payload: Record<string, unknown>;
}

function parsePipeLines(raw: unknown): Array<string[]> {
  return String(raw ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split("|").map((p) => p.trim()));
}

export function StudioMobilePreview({ name, solutionType, payload }: Props) {
  const str = (k: string) => String(payload[k] ?? "").trim();

  let body: React.ReactNode;

  if (solutionType === "digital-business-card") {
    const fullName = [str("firstName"), str("lastName")].filter(Boolean).join(" ") || name;
    const initials = fullName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("");
    body = (
      <div className="overflow-hidden rounded-2xl border border-[#E2E7EE] bg-white shadow-sm">
        <div className="bg-[#0E1726] px-4 py-5 text-center text-white">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#0D6E6E] text-sm font-bold">
            {initials || "NQ"}
          </div>
          <p className="mt-2.5 text-sm font-bold">{fullName}</p>
          {(str("title") || str("organization")) && (
            <p className="mt-0.5 text-[11px] text-slate-300">
              {[str("title"), str("organization")].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        <div className="space-y-2.5 p-3.5 text-left">
          {str("bio") && <p className="text-center text-[11px] text-[#526075]">{str("bio")}</p>}
          <div className="grid grid-cols-2 gap-1.5">
            <span className="rounded-lg bg-[#0D6E6E] py-1.5 text-center text-[11px] font-semibold text-white">
              Save Contact
            </span>
            <span className="rounded-lg border border-[#E2E7EE] py-1.5 text-center text-[11px] font-semibold text-[#0E1726]">
              Exchange
            </span>
          </div>
          {str("phone") && (
            <div className="rounded-lg bg-[#F7F8FA] px-2.5 py-1.5 text-[11px]">
              <span className="text-[#526075]">Phone: </span>
              <strong className="text-[#0E1726]">{str("phone")}</strong>
            </div>
          )}
          {str("email") && (
            <div className="rounded-lg bg-[#F7F8FA] px-2.5 py-1.5 text-[11px]">
              <span className="text-[#526075]">Email: </span>
              <strong className="text-[#0E1726]">{str("email")}</strong>
            </div>
          )}
          {str("website") && (
            <div className="truncate rounded-lg bg-[#F7F8FA] px-2.5 py-1.5 text-[11px]">
              <span className="text-[#526075]">Web: </span>
              <strong className="text-[#0D6E6E]">{str("website")}</strong>
            </div>
          )}
        </div>
      </div>
    );
  } else if (solutionType === "multi-url" || solutionType === "social-media") {
    const links = parsePipeLines(payload.linksText);
    body = (
      <div className="space-y-2.5 text-center">
        <p className="text-sm font-bold text-[#0E1726]">{str("headline") || name}</p>
        {str("bio") && <p className="text-[11px] text-[#526075]">{str("bio")}</p>}
        <div className="space-y-1.5 pt-1">
          {(links.length > 0 ? links : [["Website", "https://nzamuwe.com"]]).map(([label], i) => (
            <div
              key={i}
              className="rounded-xl border border-[#E2E7EE] bg-white px-3 py-2 text-xs font-semibold text-[#0E1726]"
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    );
  } else if (solutionType === "coupon") {
    body = (
      <div className="rounded-2xl border-2 border-dashed border-[#0E1726] bg-white p-4 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#526075]">
          {str("brand") || name}
        </p>
        <p className="mt-1 text-base font-extrabold text-[#0E1726]">
          {str("offerHeadline") || "Special Discount"}
        </p>
        <div className="mt-3 rounded-lg bg-[#0D6E6E] py-2 font-mono text-sm font-bold tracking-widest text-white">
          {str("couponCode") || "SAVE20"}
        </div>
      </div>
    );
  } else if (solutionType === "menu") {
    const items = parsePipeLines(payload.itemsText);
    const currency = str("currency") || "KES";
    body = (
      <div className="space-y-2 text-left">
        <p className="text-sm font-bold text-[#0E1726]">{str("restaurantName") || name}</p>
        {(items.length > 0 ? items : [["Mains", "Signature Dish", "950", "Freshly prepared"]]).slice(0, 4).map(([cat, item, price], i) => (
          <div key={i} className="flex items-center justify-between rounded-lg border border-[#E2E7EE] bg-white px-2.5 py-2 text-[11px]">
            <div>
              <span className="block text-[9px] uppercase text-[#526075]">{cat}</span>
              <strong className="text-[#0E1726]">{item}</strong>
            </div>
            {price && <span className="font-mono font-semibold text-[#0D6E6E]">{currency} {price}</span>}
          </div>
        ))}
      </div>
    );
  } else {
    body = (
      <div className="space-y-2 rounded-2xl border border-[#E2E7EE] bg-white p-4 text-left">
        <span className="inline-block rounded-full bg-[#0D6E6E]/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#0D6E6E]">
          {solutionType}
        </span>
        <p className="text-sm font-bold text-[#0E1726]">
          {str("headline") || str("productName") || str("eventName") || str("petName") || str("patientName") || name}
        </p>
        {(str("description") || str("notes") || str("message")) && (
          <p className="text-[11px] text-[#526075]">
            {str("description") || str("notes") || str("message")}
          </p>
        )}
        <div className="pt-1">
          <span className="inline-block rounded-lg bg-[#0D6E6E] px-3 py-1.5 text-[11px] font-semibold text-white">
            {str("ctaLabel") || "Open Page"}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-[240px] rounded-[28px] border-[5px] border-[#0E1726] bg-[#F7F8FA] p-3 shadow-md">
      <div className="mx-auto mb-2.5 h-1.5 w-12 rounded-full bg-slate-300" />
      <div className="max-h-[300px] overflow-y-auto">{body}</div>
    </div>
  );
}
