"use client";

import { useState } from "react";

interface Props {
  slug: string;
  name: string;
  solutionType: string;
  payload: Record<string, unknown>;
  passcodeLocked: boolean;
}

function parsePipeLines(raw: unknown): Array<string[]> {
  return String(raw ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split("|").map((p) => p.trim()));
}

export function PublicSolutionClient({
  slug,
  name,
  solutionType,
  payload,
  passcodeLocked,
}: Props) {
  const [unlocked, setUnlocked] = useState(!passcodeLocked);
  const [passcode, setPasscode] = useState("");
  const [lockError, setLockError] = useState<string | null>(null);

  // Contact Exchange modal state
  const [showExchange, setShowExchange] = useState(false);
  const [exName, setExName] = useState("");
  const [exEmail, setExEmail] = useState("");
  const [exPhone, setExPhone] = useState("");
  const [exNotes, setExNotes] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Form & Feedback state
  const [rating, setRating] = useState(5);
  const [formAnswers, setFormAnswers] = useState<Record<string, string>>({});

  // Wallet modal state
  const [walletStatus, setWalletStatus] = useState<string | null>(null);

  const str = (k: string) => String(payload[k] ?? "").trim();

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setLockError(null);
    const res = await fetch(`/api/v1/public/${slug}/unlock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    });
    if (!res.ok) {
      setLockError("Incorrect passcode.");
      return;
    }
    setUnlocked(true);
  }

  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
        <form
          onSubmit={handleUnlock}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm"
        >
          <h1 className="text-xl font-bold">Passcode Protected</h1>
          <p className="text-xs text-zinc-600">Enter the passcode to view {name}.</p>
          <input
            type="password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
          {lockError && <p className="text-xs text-red-600">{lockError}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-zinc-900 py-2 text-sm font-medium text-white"
          >
            Unlock Page
          </button>
        </form>
      </main>
    );
  }

  async function submitContactExchange(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/v1/public/${slug}/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: exName,
        email: exEmail,
        phone: exPhone,
        notes: exNotes,
      }),
    });
    if (res.ok) {
      setShowExchange(false);
      setStatusMsg("Contact details shared successfully!");
      setExName("");
      setExEmail("");
      setExPhone("");
      setExNotes("");
    }
  }

  async function requestWallet(provider: "google" | "apple") {
    const res = await fetch("/api/v1/wallet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        serialNumber: `nukta-${slug}`,
        fullName: [str("firstName"), str("lastName")].filter(Boolean).join(" ") || name,
        jobTitle: str("title") || undefined,
        company: str("organization") || undefined,
        qrUrl: window.location.href,
      }),
    });
    const data = await res.json();
    if (provider === "google" && data.mode === "live") {
      window.open(data.saveUrl, "_blank");
    } else {
      setWalletStatus(
        `${provider === "google" ? "Google" : "Apple"} Wallet pass generated in ${data.mode} mode (configure env keys for live signing).`
      );
    }
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/v1/public/${slug}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: formAnswers,
        rating: solutionType === "feedback" ? rating : undefined,
      }),
    });
    if (res.ok) {
      setStatusMsg("Thank you! Your response has been recorded.");
      if (solutionType === "feedback" && rating >= 4 && str("googleReviewUrl")) {
        window.open(str("googleReviewUrl"), "_blank");
      }
    }
  }

  async function sendPetAlert(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/v1/public/${slug}/pet-alert`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        finderName: exName,
        finderPhone: exPhone,
        locationNote: exNotes,
      }),
    });
    if (res.ok) {
      setStatusMsg("Owner alert logged! Thank you for helping reunite this pet.");
      setExName("");
      setExPhone("");
      setExNotes("");
    }
  }

  // --- 1. Digital Business Card ---
  if (solutionType === "digital-business-card") {
    const fullName = [str("firstName"), str("lastName")].filter(Boolean).join(" ") || name;
    const initials = fullName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("");

    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-lg">
          <div className="bg-zinc-900 px-6 py-8 text-center text-white">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/15 text-2xl font-bold">
              {initials || "NQ"}
            </div>
            <h1 className="mt-4 text-2xl font-bold">{fullName}</h1>
            {(str("title") || str("organization")) && (
              <p className="mt-1 text-sm text-zinc-300">
                {[str("title"), str("organization")].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>

          <div className="space-y-4 p-6">
            {str("bio") && <p className="text-center text-sm text-zinc-600">{str("bio")}</p>}

            <div className="grid grid-cols-2 gap-2">
              <a
                href={`/api/v1/public/${slug}/vcard`}
                className="rounded-xl bg-zinc-900 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-zinc-800"
              >
                Save Contact (.vcf)
              </a>
              <button
                onClick={() => setShowExchange((v) => !v)}
                className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-medium hover:bg-zinc-50"
              >
                Exchange Contact
              </button>
            </div>

            <div className="space-y-2 text-sm">
              {str("phone") && (
                <a href={`tel:${str("phone")}`} className="block rounded-xl bg-zinc-50 px-4 py-3 hover:bg-zinc-100">
                  Phone: <strong>{str("phone")}</strong>
                </a>
              )}
              {str("email") && (
                <a href={`mailto:${str("email")}`} className="block rounded-xl bg-zinc-50 px-4 py-3 hover:bg-zinc-100">
                  Email: <strong>{str("email")}</strong>
                </a>
              )}
              {str("website") && (
                <a href={str("website")} target="_blank" className="block rounded-xl bg-zinc-50 px-4 py-3 hover:bg-zinc-100">
                  Website: <strong>{str("website")}</strong>
                </a>
              )}
              {str("address") && (
                <div className="rounded-xl bg-zinc-50 px-4 py-3">
                  Location: <strong>{str("address")}</strong>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={() => requestWallet("google")}
                className="rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium hover:bg-zinc-50"
              >
                Add to Google Wallet
              </button>
              <button
                onClick={() => requestWallet("apple")}
                className="rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium hover:bg-zinc-50"
              >
                Add to Apple Wallet
              </button>
            </div>

            {walletStatus && (
              <p className="rounded-lg bg-zinc-100 p-2.5 text-xs text-zinc-700">{walletStatus}</p>
            )}
            {statusMsg && (
              <p className="rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-700">{statusMsg}</p>
            )}

            {showExchange && (
              <form onSubmit={submitContactExchange} className="space-y-2.5 rounded-xl border border-zinc-200 p-4">
                <h2 className="text-sm font-semibold">Share Your Contact</h2>
                <input
                  required
                  placeholder="Your Name"
                  value={exName}
                  onChange={(e) => setExName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
                <input
                  type="email"
                  placeholder="Your Email"
                  value={exEmail}
                  onChange={(e) => setExEmail(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
                <input
                  placeholder="Your Phone"
                  value={exPhone}
                  onChange={(e) => setExPhone(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
                <textarea
                  placeholder="Note (optional)"
                  value={exNotes}
                  onChange={(e) => setExNotes(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-medium text-white"
                >
                  Send Contact
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    );
  }

  // --- 2. Multi-URL & Social Media Hub ---
  if (solutionType === "multi-url" || solutionType === "social-media") {
    const links = parsePipeLines(payload.linksText);
    return (
      <main className="mx-auto max-w-md px-4 py-12 text-center">
        <h1 className="text-2xl font-bold">{str("headline") || name}</h1>
        {str("bio") && <p className="mt-2 text-sm text-zinc-600">{str("bio")}</p>}
        <div className="mt-6 space-y-3">
          {links.map(([label, href], idx) => (
            <a
              key={idx}
              href={href || "#"}
              target="_blank"
              className="block rounded-2xl border border-zinc-200 bg-white px-5 py-3.5 text-sm font-semibold shadow-sm hover:bg-zinc-50"
            >
              {label}
            </a>
          ))}
        </div>
      </main>
    );
  }

  // --- 3. Form QR & Feedback QR ---
  if (solutionType === "form" || solutionType === "feedback") {
    const questions = String(payload.questionsText ?? "Your Name\nYour Email\nComments")
      .split(/\r?\n/)
      .map((q) => q.trim())
      .filter(Boolean);

    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <form onSubmit={submitForm} className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold">{str("headline") || name}</h1>
          {str("description") && <p className="text-sm text-zinc-600">{str("description")}</p>}

          {solutionType === "feedback" && (
            <div className="flex items-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-bold ${
                    star <= rating ? "bg-amber-400 text-zinc-900" : "bg-zinc-100 text-zinc-400"
                  }`}
                >
                  {star}★
                </button>
              ))}
            </div>
          )}

          {questions.map((q) => (
            <div key={q}>
              <label className="mb-1 block text-xs font-medium text-zinc-700">{q}</label>
              <input
                required
                value={formAnswers[q] ?? ""}
                onChange={(e) => setFormAnswers((prev) => ({ ...prev, [q]: e.target.value }))}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
          ))}

          <button type="submit" className="w-full rounded-lg bg-zinc-900 py-2.5 text-sm font-medium text-white">
            Submit
          </button>
          {statusMsg && <p className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">{statusMsg}</p>}
        </form>
      </main>
    );
  }

  // --- 4. Pet ID Tag ---
  if (solutionType === "pet-id-tag") {
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <div className="space-y-4 rounded-3xl border border-amber-200 bg-white p-6 shadow-sm">
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
            PET ID TAG
          </span>
          <h1 className="text-2xl font-bold">{str("petName") || name}</h1>
          {str("breed") && <p className="text-sm text-zinc-600">{str("breed")}</p>}
          {str("notes") && <p className="rounded-xl bg-zinc-50 p-3 text-sm">{str("notes")}</p>}
          {str("ownerPhone") && (
            <a
              href={`tel:${str("ownerPhone")}`}
              className="block rounded-xl bg-zinc-900 py-3 text-center text-sm font-semibold text-white"
            >
              Call Owner ({str("ownerName") || str("ownerPhone")})
            </a>
          )}

          <form onSubmit={sendPetAlert} className="space-y-2 border-t border-zinc-100 pt-4">
            <h2 className="text-sm font-semibold">Alert Owner You Found This Pet</h2>
            <input
              required
              placeholder="Your Name"
              value={exName}
              onChange={(e) => setExName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Your Phone"
              value={exPhone}
              onChange={(e) => setExPhone(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
            />
            <input
              placeholder="Where you found the pet"
              value={exNotes}
              onChange={(e) => setExNotes(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
            />
            <button type="submit" className="w-full rounded-lg bg-amber-500 py-2 text-xs font-semibold text-zinc-950">
              Send Owner Alert
            </button>
            {statusMsg && <p className="text-xs text-emerald-700">{statusMsg}</p>}
          </form>
        </div>
      </main>
    );
  }

  // --- 5. Medical Alert ID ---
  if (solutionType === "medical-alert") {
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <div className="overflow-hidden rounded-3xl border border-red-200 bg-white shadow-sm">
          <div className="bg-red-600 p-6 text-white">
            <p className="text-xs font-bold uppercase tracking-widest">Emergency Medical Alert</p>
            <h1 className="mt-1 text-2xl font-bold">{str("patientName") || name}</h1>
            {str("bloodType") && <p className="mt-1 text-sm">Blood Type: {str("bloodType")}</p>}
          </div>
          <div className="space-y-3 p-6 text-sm">
            {str("allergies") && (
              <div className="rounded-xl bg-red-50 p-3">
                <p className="text-xs font-semibold text-red-800">ALLERGIES</p>
                <p>{str("allergies")}</p>
              </div>
            )}
            {str("medications") && (
              <div className="rounded-xl bg-zinc-50 p-3">
                <p className="text-xs font-semibold text-zinc-600">MEDICATIONS</p>
                <p>{str("medications")}</p>
              </div>
            )}
            {str("emergencyContactPhone") && (
              <a
                href={`tel:${str("emergencyContactPhone")}`}
                className="block rounded-xl bg-red-600 py-3 text-center font-semibold text-white"
              >
                Call ICE: {str("emergencyContactName")} ({str("emergencyContactPhone")})
              </a>
            )}
          </div>
        </div>
      </main>
    );
  }

  // --- 6. Coupon ---
  if (solutionType === "coupon") {
    return (
      <main className="mx-auto max-w-md px-4 py-12 text-center">
        <div className="rounded-3xl border-2 border-dashed border-zinc-900 bg-white p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">{str("brand") || name}</p>
          <h1 className="mt-2 text-3xl font-extrabold">{str("offerHeadline") || "Special Discount"}</h1>
          <div className="mt-6 rounded-xl bg-zinc-900 px-4 py-3 font-mono text-xl font-bold tracking-widest text-white">
            {str("couponCode") || "SAVE20"}
          </div>
          {str("validUntil") && <p className="mt-3 text-xs text-zinc-500">Valid until {str("validUntil")}</p>}
          {str("terms") && <p className="mt-4 text-xs text-zinc-600">{str("terms")}</p>}
        </div>
      </main>
    );
  }

  // --- 7. Restaurant Menu ---
  if (solutionType === "menu") {
    const items = parsePipeLines(payload.itemsText);
    const currency = str("currency") || "KES";
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <h1 className="text-2xl font-bold">{str("restaurantName") || name}</h1>
        <div className="mt-6 space-y-3">
          {items.map(([cat, item, price, desc], idx) => (
            <div key={idx} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className="text-xs font-medium uppercase text-zinc-400">{cat}</span>
                  <h2 className="font-semibold text-zinc-900">{item}</h2>
                </div>
                {price && <span className="font-semibold text-zinc-900">{currency} {price}</span>}
              </div>
              {desc && <p className="mt-1 text-xs text-zinc-600">{desc}</p>}
            </div>
          ))}
        </div>
      </main>
    );
  }

  // --- 8. Celebration QR ---
  if (solutionType === "celebration") {
    return (
      <main className="mx-auto max-w-md px-4 py-14 text-center">
        <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-8 text-white shadow-xl">
          <p className="text-xs font-semibold uppercase tracking-widest opacity-80">Celebration</p>
          <h1 className="mt-2 text-3xl font-extrabold">{str("occasion") || name}</h1>
          {str("recipient") && <p className="mt-2 text-lg font-medium">For {str("recipient")}</p>}
          <p className="mt-6 rounded-2xl bg-white/15 p-5 text-sm leading-relaxed">
            {str("message") || "Wishing you all the best!"}
          </p>
          {str("sender") && <p className="mt-4 text-xs opacity-85">— {str("sender")}</p>}
        </div>
      </main>
    );
  }

  // --- 9. Universal Renderer for Product, GS1, PDF/Gallery, Image Gallery, Event, Event Ticket, Business, App Download, Facebook ---
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium uppercase text-zinc-700">
          {solutionType}
        </span>
        <h1 className="text-2xl font-bold">
          {str("headline") || str("productName") || str("eventName") || str("businessName") || str("appName") || name}
        </h1>
        {str("gtin") && (
          <p className="rounded-lg bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-700">
            GS1 GTIN: {str("gtin")} {str("lot") ? `· LOT ${str("lot")}` : ""} {str("serial") ? `· SN ${str("serial")}` : ""}
          </p>
        )}
        {str("description") && <p className="text-sm text-zinc-700">{str("description")}</p>}

        {str("pdfUrl") && (
          <a
            href={str("pdfUrl")}
            target="_blank"
            className="block rounded-xl bg-zinc-900 py-3 text-center text-sm font-medium text-white"
          >
            Open / Download PDF
          </a>
        )}

        {payload.pdfsText ? (
          <div className="space-y-2">
            {parsePipeLines(payload.pdfsText).map(([title, url], i) => (
              <a key={i} href={url || "#"} target="_blank" className="block rounded-xl border border-zinc-200 p-3 text-sm font-medium hover:bg-zinc-50">
                {title} →
              </a>
            ))}
          </div>
        ) : null}

        {payload.imagesText ? (
          <div className="grid grid-cols-2 gap-3">
            {parsePipeLines(payload.imagesText).map(([caption, url], i) => (
              <figure key={i} className="overflow-hidden rounded-xl border border-zinc-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={caption} className="h-36 w-full object-cover" />
                {caption && <figcaption className="p-2 text-xs text-zinc-600">{caption}</figcaption>}
              </figure>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2 pt-2">
          {str("iosUrl") && (
            <a href={str("iosUrl")} target="_blank" className="rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white">
              Download on App Store
            </a>
          )}
          {str("androidUrl") && (
            <a href={str("androidUrl")} target="_blank" className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-medium text-white">
              Get it on Google Play
            </a>
          )}
          {(str("buyUrl") || str("rsvpUrl") || str("facebookUrl") || str("ctaUrl") || str("website")) && (
            <a
              href={str("buyUrl") || str("rsvpUrl") || str("facebookUrl") || str("ctaUrl") || str("website")}
              target="_blank"
              className="rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white"
            >
              {str("ctaLabel") || "Open Link"}
            </a>
          )}
        </div>
      </div>
    </main>
  );
}
