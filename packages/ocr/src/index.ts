export interface ParsedBusinessCard {
  fullName?: string;
  email?: string;
  phone?: string;
  website?: string;
  company?: string;
  jobTitle?: string;
  rawText: string;
}

/**
 * Deterministic $0 parser that structures OCR text from Tesseract.js / PaddleOCR
 * into CRM contact fields (also serves as fallback when no BYOK vision LLM key is set).
 */
export function parseBusinessCardText(rawText: string): ParsedBusinessCard {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const email = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const phone = rawText.match(/(?:\+?\d[\d\s().-]{7,}\d)/)?.[0]?.trim();
  const website = rawText.match(/(?:https?:\/\/|www\.)[^\s,;]+/i)?.[0];

  const nonContactLines = lines.filter(
    (l) =>
      (!email || !l.includes(email)) &&
      (!phone || !l.includes(phone)) &&
      (!website || !l.includes(website))
  );

  return {
    fullName: nonContactLines[0],
    jobTitle: nonContactLines[1],
    company: nonContactLines[2],
    email,
    phone,
    website,
    rawText,
  };
}
