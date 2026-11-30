/**
 * Safely normalizes an external URL for use in anchor href attributes.
 * Blocks dangerous schemes (javascript:, data:, vbscript:, file:) and only permits http: / https:.
 */
export function toSafeHttpUrl(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "#";
  const trimmed = raw.trim();
  if (!trimmed) return "#";

  // Allow relative same-origin paths (e.g. /uploads/... or /reviews/...) while blocking protocol-relative //evil.com
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return "#";
  }

  return "#";
}
