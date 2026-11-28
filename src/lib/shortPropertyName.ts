/** Short display names for long house names, used only by the Staff Schedule screen and its PDF export. */
const SHORT_NAMES: Record<string, string> = {
  "grosvenor - penthouse": "Grosvenor PH",
  "grosvenor - 4.02": "Grosvenor 4.02",
  "montana - yellow stone club": "Montana YSC",
  "aman residence": "Aman Res.",
};

export function getShortPropertyName(name: string | null | undefined): string {
  if (!name) return name ?? "";
  const key = name.trim().replace(/\s+/g, " ").toLowerCase();
  return SHORT_NAMES[key] ?? name.trim();
}
