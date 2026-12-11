export interface ExtractedCard {
  fullName: string;
  jobTitle?: string;
  company?: string;
  email?: string;
  phone?: string;
  website?: string;
  provider: "gemini-vision" | "regex-local";
}

export function parseCardTextFallback(rawText: string): ExtractedCard {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const email = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0];
  const phone = rawText.match(/(?:\+?\d[\d\s\-()]{7,}\d)/)?.[0]?.trim();
  const website = rawText.match(/(?:https?:\/\/|www\.)[^\s]+/i)?.[0];

  const nonContactLines = lines.filter(
    (l) =>
      (!email || !l.includes(email)) &&
      (!phone || !l.includes(phone)) &&
      (!website || !l.includes(website))
  );

  return {
    fullName: nonContactLines[0] || "Scanned Contact",
    jobTitle: nonContactLines[1],
    company: nonContactLines[2],
    email,
    phone,
    website,
    provider: "regex-local",
  };
}

export async function extractBusinessCardWithVision(
  input: { rawText?: string; imageBase64?: string; mimeType?: string },
  fetchFn: typeof fetch = fetch
): Promise<ExtractedCard> {
  const apiKey = process.env.OCR_LLM_API_KEY;
  const provider = (process.env.OCR_PROVIDER || "tesseract").toLowerCase();

  if (input.imageBase64 && apiKey && provider === "gemini") {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetchFn(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: "Extract the business card fields as strict JSON with keys: fullName, jobTitle, company, email, phone, website. Omit missing keys.",
              },
              {
                inlineData: {
                  mimeType: input.mimeType || "image/jpeg",
                  data: input.imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });

    if (res.ok) {
      const payload = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        const parsed = JSON.parse(text) as Partial<ExtractedCard>;
        return {
          fullName: parsed.fullName || "Scanned Contact",
          jobTitle: parsed.jobTitle,
          company: parsed.company,
          email: parsed.email,
          phone: parsed.phone,
          website: parsed.website,
          provider: "gemini-vision",
        };
      }
    }
  }

  return parseCardTextFallback(input.rawText || "");
}
