"use client";

import { useState } from "react";
import { QR_SOLUTIONS } from "@nuktaqr/solutions";

export function QrStudioPreview() {
  const [solution, setSolution] = useState("digital-business-card");
  const [targetUrl, setTargetUrl] = useState("https://q.nzamuwe.com/demo");
  const [bodyShape, setBodyShape] = useState("rounded");
  const [frameStyle, setFrameStyle] = useState("scan-me-bottom");
  const [frameText, setFrameText] = useState("SCAN ME");
  const [fgColor, setFgColor] = useState("#111827");
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function renderPreview() {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/qr/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: targetUrl,
          design: {
            bodyShape,
            frameStyle,
            frameText,
            foregroundColor: fgColor,
            frameColor: fgColor,
          },
        }),
      });
      if (res.ok) {
        setSvgMarkup(await res.text());
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Live QR Studio ({QR_SOLUTIONS.length} Solutions)</h2>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">Solution Type</label>
          <select
            value={solution}
            onChange={(e) => setSolution(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          >
            {QR_SOLUTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.category})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">Destination / Short Link</label>
          <input
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Body Shape</label>
            <select
              value={bodyShape}
              onChange={(e) => setBodyShape(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            >
              <option value="square">Square</option>
              <option value="rounded">Rounded</option>
              <option value="dots">Dots</option>
              <option value="diamond">Diamond</option>
              <option value="extra-rounded">Extra Rounded</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">CTA Frame</label>
            <select
              value={frameStyle}
              onChange={(e) => setFrameStyle(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            >
              <option value="none">None</option>
              <option value="scan-me-bottom">Bottom Banner</option>
              <option value="scan-me-top">Top Banner</option>
              <option value="pill">Pill CTA</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">CTA Label</label>
            <input
              value={frameText}
              onChange={(e) => setFrameText(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Foreground Color</label>
            <input
              type="color"
              value={fgColor}
              onChange={(e) => setFgColor(e.target.value)}
              className="h-9 w-full rounded-lg border border-zinc-300 p-1"
            />
          </div>
        </div>

        <button
          onClick={renderPreview}
          disabled={loading}
          className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          {loading ? "Rendering..." : "Generate Styled SVG QR"}
        </button>
      </div>

      <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        {svgMarkup ? (
          <div
            className="w-64"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <p className="text-sm text-zinc-500">
            Click &ldquo;Generate Styled SVG QR&rdquo; to preview the live renderer.
          </p>
        )}
      </div>
    </div>
  );
}
