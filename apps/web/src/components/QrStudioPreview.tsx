"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  QR_SOLUTIONS,
  getFieldsForSolution,
  buildDirectQrContent,
} from "@nuktaqr/solutions";
import { OUTER_SHAPES } from "@nuktaqr/qr-engine";

const BODY_SHAPES = [
  { id: "square", label: "Square" },
  { id: "rounded", label: "Rounded" },
  { id: "dots", label: "Dots" },
  { id: "classy", label: "Classy" },
  { id: "diamond", label: "Diamond" },
  { id: "star", label: "Star" },
  { id: "extra-rounded", label: "Extra Round" },
  { id: "vertical-bars", label: "Bars" },
];

const EYE_FRAMES = [
  { id: "square", label: "Square" },
  { id: "rounded", label: "Rounded" },
  { id: "circle", label: "Circle" },
  { id: "leaf", label: "Leaf" },
  { id: "diamond", label: "Diamond" },
];

const EYE_BALLS = [
  { id: "square", label: "Square" },
  { id: "rounded", label: "Rounded" },
  { id: "circle", label: "Circle" },
  { id: "diamond", label: "Diamond" },
];

const FRAME_STYLES = [
  { id: "none", label: "None" },
  { id: "scan-me-bottom", label: "Bottom Banner" },
  { id: "scan-me-top", label: "Top Banner" },
  { id: "ribbon", label: "Ribbon" },
  { id: "pill", label: "Pill Badge" },
  { id: "bubble", label: "Bubble" },
  { id: "phone", label: "Phone" },
  { id: "3d-card", label: "3D Card" },
];

const COLOR_PRESETS = [
  { name: "Ink", fg: "#0E1726", bg: "#FFFFFF" },
  { name: "Teal", fg: "#0D6E6E", bg: "#FFFFFF" },
  { name: "Cobalt", fg: "#1D4ED8", bg: "#FFFFFF" },
  { name: "Forest", fg: "#166534", bg: "#FFFFFF" },
  { name: "Crimson", fg: "#991B1B", bg: "#FFFFFF" },
];

function hexToLuminance(hex: string): number {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function getContrastRatio(fg: string, bg: string): number {
  const l1 = hexToLuminance(fg);
  const l2 = hexToLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function QrStudioPreview() {
  const [name, setName] = useState("My Branded QR");
  const [solutionCategory, setSolutionCategory] = useState("all");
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
  const [eyeBallShape, setEyeBallShape] = useState("circle");
  const [outerShape, setOuterShape] = useState("none");
  const [frameStyle, setFrameStyle] = useState("scan-me-bottom");
  const [frameText, setFrameText] = useState("SCAN ME");
  const [fgColor, setFgColor] = useState("#0E1726");
  const [fgGradEnd, setFgGradEnd] = useState("");
  const [bgColor, setBgColor] = useState("#FFFFFF");
  const [logoUrl, setLogoUrl] = useState("");
  const [bgImageUrl, setBgImageUrl] = useState("");
  const [pngResolution, setPngResolution] = useState(2048);

  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(["all"]);
    for (const s of QR_SOLUTIONS) set.add(s.category);
    return Array.from(set);
  }, []);

  const filteredSolutions = useMemo(() => {
    if (solutionCategory === "all") return QR_SOLUTIONS;
    return QR_SOLUTIONS.filter((s) => s.category === solutionCategory);
  }, [solutionCategory]);

  const fields = getFieldsForSolution(solutionType);
  const directContent =
    buildDirectQrContent(solutionType, payload) ??
    String(payload.targetUrl || "https://q.nzamuwe.com/demo");

  const contrastRatio = useMemo(() => getContrastRatio(fgColor, bgColor), [fgColor, bgColor]);
  const lowContrast = contrastRatio < 3.0;

  const designPayload = useMemo(
    () => ({
      bodyShape,
      eyeFrameShape,
      eyeBallShape,
      outerShape,
      frameStyle,
      frameText,
      foregroundColor: fgColor,
      ...(fgGradEnd ? { foregroundGradientEnd: fgGradEnd } : {}),
      backgroundColor: bgColor,
      ...(logoUrl ? { logoUrl } : {}),
      ...(bgImageUrl ? { backgroundImageUrl: bgImageUrl } : {}),
    }),
    [
      bodyShape,
      eyeFrameShape,
      eyeBallShape,
      outerShape,
      frameStyle,
      frameText,
      fgColor,
      fgGradEnd,
      bgColor,
      logoUrl,
      bgImageUrl,
    ]
  );

  const renderPreview = useCallback(async () => {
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
      if (res.ok) {
        setSvgMarkup(await res.text());
      }
    } finally {
      setLoading(false);
    }
  }, [directContent, designPayload]);

  // Debounced instant live preview (350ms)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void renderPreview();
    }, 350);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [renderPreview]);

  async function handleLogoUpload(file: File | undefined) {
    if (!file) return;
    setUploadingLogo(true);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/assets", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({
          type: "error",
          text: res.status === 401 ? "Sign in first to upload assets to R2." : (data.error ?? "Upload failed"),
        });
        return;
      }
      const url = data.data?.url || data.url;
      if (url) {
        setLogoUrl(url);
        setStatusMsg({ type: "ok", text: "Logo uploaded to Cloudflare R2 and applied." });
      }
    } finally {
      setUploadingLogo(false);
    }
  }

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

  async function downloadHighResPng() {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = pngResolution;
      canvas.height = Math.round((img.height / img.width) * pngResolution) || pngResolution;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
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
          targetUrl: typeof payload.targetUrl === "string" ? payload.targetUrl : undefined,
          payload,
          designConfig: designPayload,
          passcode: passcode.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({
          type: "error",
          text: res.status === 401 ? "Sign in first to save QR codes to your dashboard." : (data.error ?? "Save failed"),
        });
        return;
      }
      const slug = data.data?.slug;
      const shortDomain = process.env.NEXT_PUBLIC_SHORT_DOMAIN || "https://q.nzamuwe.com";
      setStatusMsg({
        type: "ok",
        text: `Saved. Short link: ${shortDomain.replace(/\/+$/, "")}/${slug}`,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Studio Controls */}
      <div className="space-y-6 lg:col-span-7">
        {/* Solution Selector */}
        <section className="rounded-2xl border border-[#E2E7EE] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#0E1726]">1. Choose solution</h2>
            <div className="inline-flex rounded-lg border border-[#E2E7EE] bg-[#F7F8FA] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode("dynamic")}
                className={`rounded-md px-3 py-1 font-medium ${
                  mode === "dynamic" ? "bg-[#0D6E6E] text-white" : "text-[#526075]"
                }`}
              >
                Dynamic
              </button>
              <button
                type="button"
                onClick={() => setMode("static")}
                className={`rounded-md px-3 py-1 font-medium ${
                  mode === "static" ? "bg-[#0D6E6E] text-white" : "text-[#526075]"
                }`}
              >
                Static
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSolutionCategory(cat)}
                className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
                  solutionCategory === cat
                    ? "bg-[#0E1726] text-white"
                    : "bg-[#F7F8FA] text-[#526075] hover:bg-slate-200/70"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-3 grid max-h-52 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
            {filteredSolutions.map((sol) => {
              const selected = sol.id === solutionType;
              return (
                <button
                  key={sol.id}
                  type="button"
                  onClick={() => setSolutionType(sol.id)}
                  className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                    selected
                      ? "border-[#0D6E6E] bg-[#0D6E6E]/8 font-semibold text-[#0D6E6E]"
                      : "border-[#E2E7EE] bg-white text-[#0E1726] hover:border-slate-300 hover:bg-[#F7F8FA]"
                  }`}
                >
                  <span className="block truncate">{sol.name}</span>
                  <span className="mt-0.5 block truncate text-[11px] font-normal capitalize text-[#526075]">
                    {sol.category}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Content Fields */}
        <section className="rounded-2xl border border-[#E2E7EE] bg-white p-5">
          <h2 className="text-base font-semibold text-[#0E1726]">2. Content details</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#526075]">QR code name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm focus:border-[#0D6E6E] focus:outline-none"
              />
            </div>

            {fields.map((field) => {
              const val = String(payload[field.key] ?? "");
              if (field.type === "checkbox") {
                const checked = Boolean(payload[field.key]);
                return (
                  <label
                    key={field.key}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#E2E7EE] bg-[#F7F8FA] px-3 py-2 text-xs font-medium text-[#0E1726] sm:col-span-2"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setPayload((p) => ({ ...p, [field.key]: e.target.checked }))}
                      className="h-4 w-4 rounded border-slate-300 accent-[#0D6E6E]"
                    />
                    <span>{field.label}</span>
                  </label>
                );
              }
              return (
                <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
                  <label className="mb-1 block text-xs font-medium text-[#526075]">
                    {field.label}
                  </label>
                  {field.type === "textarea" ? (
                    <textarea
                      rows={2}
                      placeholder={field.placeholder}
                      value={val}
                      onChange={(e) => setPayload((p) => ({ ...p, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm focus:border-[#0D6E6E] focus:outline-none"
                    />
                  ) : field.type === "select" && field.options ? (
                    <select
                      value={val || field.options[0]}
                      onChange={(e) => setPayload((p) => ({ ...p, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm focus:border-[#0D6E6E] focus:outline-none"
                    >
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={field.type === "number" ? "number" : "text"}
                      placeholder={field.placeholder}
                      value={val}
                      onChange={(e) => setPayload((p) => ({ ...p, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm focus:border-[#0D6E6E] focus:outline-none"
                    />
                  )}
                </div>
              );
            })}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#526075]">
                Passcode lock (optional)
              </label>
              <input
                type="password"
                placeholder="Leave blank for public access"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-sm focus:border-[#0D6E6E] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Visual Design & Branding */}
        <section className="space-y-4 rounded-2xl border border-[#E2E7EE] bg-white p-5">
          <h2 className="text-base font-semibold text-[#0E1726]">3. Design & branding</h2>

          {/* Color Presets + Custom Pickers */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-[#526075]">Color presets</span>
              <span className="font-mono text-[11px] text-[#526075]">
                Contrast {contrastRatio.toFixed(1)}:1
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setFgColor(preset.fg);
                    setBgColor(preset.bg);
                    setFgGradEnd("");
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-[#E2E7EE] bg-white px-2.5 py-1 text-xs font-medium text-[#0E1726] hover:border-slate-300"
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/10"
                    style={{ backgroundColor: preset.fg }}
                  />
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block text-xs font-medium text-[#526075]">
              Foreground
              <input
                type="color"
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-[#E2E7EE]"
              />
            </label>
            <label className="block text-xs font-medium text-[#526075]">
              Gradient end
              <input
                type="color"
                value={fgGradEnd || fgColor}
                onChange={(e) => setFgGradEnd(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-[#E2E7EE]"
              />
            </label>
            <label className="block text-xs font-medium text-[#526075]">
              Background
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-[#E2E7EE]"
              />
            </label>
          </div>

          {/* Body Pattern Chips */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[#526075]">Dot pattern</span>
            <div className="grid grid-cols-4 gap-1.5">
              {BODY_SHAPES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBodyShape(b.id)}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-medium ${
                    bodyShape === b.id
                      ? "border-[#0D6E6E] bg-[#0D6E6E]/10 text-[#0D6E6E]"
                      : "border-[#E2E7EE] bg-white text-[#526075] hover:bg-slate-50"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Eye Frame & Eye Ball */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#526075]">Corner eye frame</span>
              <div className="flex flex-wrap gap-1.5">
                {EYE_FRAMES.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setEyeFrameShape(e.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      eyeFrameShape === e.id
                        ? "border-[#0D6E6E] bg-[#0D6E6E]/10 text-[#0D6E6E]"
                        : "border-[#E2E7EE] bg-white text-[#526075]"
                    }`}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#526075]">Corner eye center</span>
              <div className="flex flex-wrap gap-1.5">
                {EYE_BALLS.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setEyeBallShape(e.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      eyeBallShape === e.id
                        ? "border-[#0D6E6E] bg-[#0D6E6E]/10 text-[#0D6E6E]"
                        : "border-[#E2E7EE] bg-white text-[#526075]"
                    }`}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Outer Shape & Sticker Frame */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#526075]">Outer shape</label>
              <select
                value={outerShape}
                onChange={(e) => setOuterShape(e.target.value)}
                className="w-full rounded-lg border border-[#E2E7EE] bg-white px-2.5 py-2 text-xs"
              >
                {OUTER_SHAPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#526075]">Sticker frame</label>
              <select
                value={frameStyle}
                onChange={(e) => setFrameStyle(e.target.value)}
                className="w-full rounded-lg border border-[#E2E7EE] bg-white px-2.5 py-2 text-xs"
              >
                {FRAME_STYLES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#526075]">Frame label</label>
              <input
                value={frameText}
                onChange={(e) => setFrameText(e.target.value)}
                className="w-full rounded-lg border border-[#E2E7EE] bg-white px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          {/* Logo Upload (Cloudflare R2) + Decorate Picture */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#526075]">
                Center logo (URL or upload)
              </label>
              <div className="flex gap-1.5">
                <input
                  placeholder="https://assets.nzamuwe.com/..."
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-[#E2E7EE] px-2.5 py-1.5 text-xs"
                />
                <label className="cursor-pointer rounded-lg border border-[#E2E7EE] bg-[#F7F8FA] px-2.5 py-1.5 text-xs font-medium text-[#0E1726] hover:bg-slate-200/70">
                  {uploadingLogo ? "..." : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleLogoUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#526075]">
                Decorate picture URL
              </label>
              <input
                placeholder="https://assets.nzamuwe.com/..."
                value={bgImageUrl}
                onChange={(e) => setBgImageUrl(e.target.value)}
                className="w-full rounded-lg border border-[#E2E7EE] px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Right Sticky Preview Stage */}
      <aside className="rounded-2xl border border-[#E2E7EE] bg-white p-5 lg:sticky lg:top-20 lg:col-span-5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[#0E1726]">Live preview</span>
          <span className="text-xs text-[#526075]">
            {loading ? "Updating..." : "Auto-synced"}
          </span>
        </div>

        <div className="studio-stage mt-4 flex min-h-[320px] items-center justify-center rounded-xl border border-[#E2E7EE] p-6">
          {svgMarkup ? (
            <div
              className="w-64 max-w-full rounded-xl bg-white p-3 shadow-sm [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          ) : (
            <div className="h-56 w-56 animate-pulse rounded-xl bg-slate-200" />
          )}
        </div>

        {lowContrast && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Low color contrast ({contrastRatio.toFixed(1)}:1). Darker foreground ink on a lighter background scans more reliably.
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={saveToWorkspace}
            disabled={saving}
            className="w-full rounded-lg bg-[#0D6E6E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5757] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save QR code"}
          </button>

          {statusMsg && (
            <p
              className={`rounded-lg px-3 py-2 text-xs ${
                statusMsg.type === "ok"
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {statusMsg.text}
            </p>
          )}
        </div>

        <div className="mt-5 space-y-3 border-t border-[#E2E7EE] pt-4">
          <div className="flex items-center justify-between text-xs text-[#526075]">
            <span>Export resolution</span>
            <select
              value={pngResolution}
              onChange={(e) => setPngResolution(Number(e.target.value))}
              className="rounded-lg border border-[#E2E7EE] bg-white px-2.5 py-1 font-mono text-xs text-[#0E1726]"
            >
              <option value={512}>512 × 512</option>
              <option value={1024}>1024 × 1024</option>
              <option value={2048}>2048 × 2048</option>
              <option value={4096}>4096 × 4096 (Print)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={downloadHighResPng}
              className="rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-xs font-semibold text-[#0E1726] hover:bg-[#F7F8FA]"
            >
              Download PNG
            </button>
            <button
              type="button"
              onClick={() => downloadVector("svg")}
              className="rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-xs font-semibold text-[#0E1726] hover:bg-[#F7F8FA]"
            >
              Download SVG
            </button>
            <button
              type="button"
              onClick={() => downloadVector("pdf")}
              className="rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-xs font-semibold text-[#0E1726] hover:bg-[#F7F8FA]"
            >
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => downloadVector("eps")}
              className="rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-xs font-semibold text-[#0E1726] hover:bg-[#F7F8FA]"
            >
              Download EPS
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
