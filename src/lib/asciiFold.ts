const LATIN_WITHOUT_DECOMPOSITION: Record<string, string> = {
  "ł": "l",
  "Ł": "L",
  "ø": "o",
  "Ø": "O",
  "æ": "ae",
  "Æ": "AE",
  "œ": "oe",
  "Œ": "OE",
  "ß": "ss",
};

/// ASCII-fold a string — strip combining marks, replace
/// typographic punctuation (em-dash, smart quotes) with
/// ASCII equivalents, drop any remaining non-ASCII.
/// Mirrors the ASCII normalization in iOS's
/// `PaymentProvider.paymentNote(merchantName:)` — Venmo's
/// URL parser rejects multi-byte UTF-8 in note query
/// values with "URL is not valid", so we have to fold
/// down before encoding.
export function asciiFold(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[łŁøØæÆœŒß]/g, (ch) => LATIN_WITHOUT_DECOMPOSITION[ch])
    .replace(/[—–]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x00-\x7f]/g, "");
}

export function foldedNoteName(name: string | null | undefined): string {
  return asciiFold(name ?? "").replace(/\s+/g, " ").trim();
}
