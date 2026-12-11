"use client";

import { useEffect, useState } from "react";
import {
  QR_SOLUTIONS,
  getFieldsForSolution,
  buildDirectQrContent,
} from "@nuktaqr/solutions";
import { OUTER_SHAPES } from "@nuktaqr/qr-engine";

export function QrStudioPreview() {
  const [name, setName] = useState("My Branded QR");
  const [solutionType, setSolutionType] = useState("digital-business-card");
  const [mode, setMode] = useState<"dynamic" | "static">("dynamic");
  const [payload, setPayload] = useState<Record<string, unknown>>({
    firstName: "Prince",
    lastName: "Nzamuwe",
    title: "Creator",
    organization: "NuktaQR",
    website: "https://nzamuwe.com",
  });
  const [passcode, setPasscode] = useState("");
  const [bodyShape, setBodyShape] = useState("rounded");
  const [eyeFrameShape, setEyeFrameShape] = useState("rounded");
  const [eyeBallShape] = useState("circle");
  const [outerShape, setOuterShape] = useState("none");
  const [frameStyle, setFrameStyle] = useState("scan-me-bottom");
  const [frameText, setFrameText] = useState("SCAN ME");
  const [fgColor, setFgColor] = useState("#111827");
  const [fgGradEnd, setFgGradEnd] = useState("");
  const [bgColor, setBgColor] = useState("#FFFFFF");
  const [logoUrl, setLogoUrl] = useState("");
  const [bgImageUrl, setBgImageUrl] = useState("");
  const [pngResolution, setPngResolution] = useState(2048);

  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const fields = getFieldsForSolution(solutionType);
  const directContent =
    buildDirectQrContent(solutionType, payload) ??
    String(payload.targetUrl || "https://q.nzamuwe.com/demo");

  const designPayload = {
    bodyShape,
    eyeFrameShape,
    eyeBallShape,
    outerShape,
    frameStyle,
    frameText,
    foregroundColor: fgColor,
    ...(fgGradEnd ? { foregroundGradientEnd: fgGradEnd } : {}),
    backgroundColor: bgColor,
    frameColor: fgColor,
    ...(logoUrl.trim() ? { logoUrl: logoUrl.trim() } : {}),
    ...(bgImageUrl.trim() ? { backgroundImageUrl: bgImageUrl.trim() } : {}),
  };

  async function renderPreview() {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/qr/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: directContent,
          format: "svg",
          design: designPayload,
        }),
      });
      if (res.ok) setSvgMarkup(await res.text());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void renderPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function downloadVector(format: "svg" | "pdf" | "eps") {
    const res = await fetch("/api/v1/qr/render", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: directContent, format, design: designPayload }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "nuktaqr"}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadHighResPng() {
    if (!svgMarkup) return;
    const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const aspect = img.height / (img.width || 1);
      canvas.width = pngResolution;
      canvas.height = Math.round(pngResolution * aspect);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "nuktaqr"}-${pngResolution}px.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  async function saveToWorkspace() {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          mode,
          solutionType,
          targetUrl: typeof payload.targetUrl === "string" && payload.targetUrl ? payload.targetUrl : undefined,
          payload,
          designConfig: designPayload,
          passcode: passcode.trim() ? passcode.trim() : undefined,
        }),
      });
      if (res.status === 401) {
        setStatusMsg("Sign in at /login first to save QR codes to your dashboard.");
        return;
      }
      if (!res.ok) {
        const err = await res.json();
        setStatusMsg(`Save failed: ${JSON.stringify(err.error)}`);
        return;
      }
      const { data } = await res.json();
      setStatusMsg(`Saved! Live page: /p/${data.slug}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-7">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">NuktaQR Studio ({QR_SOLUTIONS.length} Solutions)</h2>
          <div className="flex rounded-lg border border-zinc-200 p-0.5 text-xs">
            {(["dynamic", "static"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`rounded-md px-3 py-1 font-medium capitalize ${
                  mode === m ? "bg-zinc-900 text-white" : "text-zinc-600"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">QR Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Solution Type</label>
            <select
              value={solutionType}
              onChange={(e) => {
                setSolutionType(e.target.value);
                setPayload({});
              }}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            >
              {QR_SOLUTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.category})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Dynamic Solution-Specific Fields */}
        <div className="space-y-3 rounded-xl bg-zinc-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Solution Content Fields
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.key} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
                {f.type === "checkbox" ? (
                  <label className="flex items-center gap-2 text-xs font-medium text-zinc-700">
                    <input
                      type="checkbox"
                      checked={Boolean(payload[f.key])}
                      onChange={(e) => setPayload((p) => ({ ...p, [f.key]: e.target.checked }))}
                    />
                    {f.label}
                  </label>
                ) : (
                  <>
                    <label className="mb-1 block text-xs font-medium text-zinc-600">{f.label}</label>
                    {f.type === "textarea" ? (
                      <textarea
                        rows={3}
                        placeholder={f.placeholder}
                        value={String(payload[f.key] ?? "")}
                        onChange={(e) => setPayload((p) => ({ ...p, [f.key]: e.target.value }))}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs"
                      />
                    ) : f.type === "select" ? (
                      <select
                        value={String(payload[f.key] ?? f.options?.[0] ?? "")}
                        onChange={(e) => setPayload((p) => ({ ...p, [f.key]: e.target.value }))}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {f.options?.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={f.type}
                        placeholder={f.placeholder}
                        value={String(payload[f.key] ?? "")}
                        onChange={(e) => setPayload((p) => ({ ...p, [f.key]: e.target.value }))}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs"
                      />
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              Passcode Protection (optional, 4+ chars)
            </label>
            <input
              type="password"
              placeholder="Leave blank for public access"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {/* Visual Designer Controls */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Body Pattern</label>
            <select
              value={bodyShape}
              onChange={(e) => setBodyShape(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-2 py-2 text-xs"
            >
              <option value="square">Square</option>
              <option value="rounded">Rounded</option>
              <option value="dots">Dots</option>
              <option value="diamond">Diamond</option>
              <option value="star">Star</option>
              <option value="vertical-bars">Vertical Bars</option>
              <option value="extra-rounded">Extra Rounded</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Eye Frame</label>
            <select
              value={eyeFrameShape}
              onChange={(e) => setEyeFrameShape(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-2 py-2 text-xs"
            >
              <option value="square">Square</option>
              <option value="rounded">Rounded</option>
              <option value="circle">Circle</option>
              <option value="leaf">Leaf</option>
              <option value="diamond">Diamond</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Outer Shape (21)</label>
            <select
              value={outerShape}
              onChange={(e) => setOuterShape(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-2 py-2 text-xs capitalize"
            >
              {OUTER_SHAPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Sticker / Frame</label>
            <select
              value={frameStyle}
              onChange={(e) => setFrameStyle(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-2 py-2 text-xs"
            >
              <option value="none">None</option>
              <option value="scan-me-bottom">Bottom Banner</option>
              <option value="scan-me-top">Top Banner</option>
              <option value="pill">Pill CTA</option>
              <option value="ribbon">Ribbon</option>
              <option value="3d-card">3D Card</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">CTA Text</label>
            <input
              value={frameText}
              onChange={(e) => setFrameText(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-2 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Primary Color</label>
            <input
              type="color"
              value={fgColor}
              onChange={(e) => setFgColor(e.target.value)}
              className="h-8 w-full rounded border border-zinc-300 p-0.5"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Gradient End</label>
            <input
              placeholder="#2563EB"
              value={fgGradEnd}
              onChange={(e) => setFgGradEnd(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-2 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Background</label>
            <input
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="h-8 w-full rounded border border-zinc-300 p-0.5"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Center Logo URL (optional)</label>
            <input
              placeholder="https://..."
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Decorate Picture URL (optional)</label>
            <input
              placeholder="https://..."
              value={bgImageUrl}
              onChange={(e) => setBgImageUrl(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={renderPreview}
            disabled={loading}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {loading ? "Rendering..." : "Update Preview"}
          </button>
          <button
            onClick={saveToWorkspace}
            disabled={saving}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save to Dashboard"}
          </button>
        </div>

        {statusMsg && (
          <p className="rounded-lg bg-zinc-100 px-3 py-2 text-xs text-zinc-800">{statusMsg}</p>
        )}
      </div>

      <div className="flex flex-col items-center justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-5">
        <div className="flex flex-1 items-center justify-center py-4">
          {svgMarkup ? (
            <div className="w-72 max-w-full [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
          ) : (
            <p className="text-sm text-zinc-500">Rendering preview...</p>
          )}
        </div>

        <div className="w-full space-y-3 border-t border-zinc-100 pt-4">
          <div className="flex items-center justify-between text-xs text-zinc-600">
            <span>PNG Resolution</span>
            <select
              value={pngResolution}
              onChange={(e) => setPngResolution(Number(e.target.value))}
              className="rounded border border-zinc-300 px-2 py-1 text-xs"
            >
              <option value={512}>512 x 512</option>
              <option value={1024}>1024 x 1024</option>
              <option value={2048}>2048 x 2048</option>
              <option value={4096}>4096 x 4096 (Print)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={downloadHighResPng} className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-50">
              Download PNG
            </button>
            <button onClick={() => downloadVector("svg")} className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-50">
              Download SVG
            </button>
            <button onClick={() => downloadVector("pdf")} className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-50">
              Download PDF
            </button>
            <button onClick={() => downloadVector("eps")} className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-50">
              Download EPS
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
