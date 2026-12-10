import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("../..", import.meta.url)), "dist");
const option = (name, fallback) => {
  const match = process.argv.find((a) => a.startsWith(`--${name}=`));
  return match ? Number(match.split("=")[1]) : fallback;
};
const port = option("port", 8811);

const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".json": "application/json",
};

const ids = [
  "3C1D5E80-9A64-4F27-8B0E-15D2C7A46E93",
  "6B84A2F1-0D37-4C59-9E28-4A61FB03D7C5",
  "8E2F7C40-1B95-4A3D-B6E1-70C9D2A5F318",
];
const phones = ["+17875550142", "+17875550168", "+17875550175"];
const rosters = {
  mock: [{ fullName: "Marisol Vega" }, { fullName: "Marisol Ortiz" }, { fullName: "Andrés Colón" }],
  "two-words": [
    { fullName: "María del Carmen Vega" },
    { fullName: "María Cristina Soto" },
    { fullName: "Andrés Colón" },
  ],
  "name-parts": [
    { fullName: "Dr. Juan Carlos Pérez Jr.", givenName: "Juan Carlos", familyName: "Pérez" },
    { fullName: "Juan Rivera", givenName: "Juan", familyName: "Rivera" },
    { fullName: "Andrés Colón" },
  ],
  "rtl-name": [{ fullName: "דוד כהן" }, { fullName: "דוד לוי" }, { fullName: "Andrés Colón" }],
  "no-share": [
    { fullName: "Marisol Vega" },
    { fullName: "Andrés Colón" },
    { fullName: "Marisol Ortiz", share: false },
  ],
};
const item = (id, itemDescription, price, tax, taxAmount, sortOrder) => ({
  id,
  itemDescription,
  price,
  tax,
  taxAmount,
  sortOrder,
  warningCodes: [],
});
const contact = (id, names, phoneNumber, isUserContact, shortId) => ({
  id,
  phoneNumber,
  contactIdentifier: null,
  ...names,
  isUserContact,
  paymentUsernames: isUserContact ? { venmo: "marisol-vega" } : null,
  avatarUrl: null,
  shortId,
  paid: false,
  paidAt: null,
  confirmed: false,
  confirmedAt: null,
});

const receipt = {
  id: "9F0C2A11-5B7E-4D63-A1C8-2E4F60B7D915",
  merchantName: "La Placita",
  receiptDate: 1795637418000,
  tipType: "percentage",
  tipValue: 0,
  tipPostTax: false,
  currencyCode: "USD",
  receiptImageBase64: null,
  receiptMimeType: "image/jpeg",
  warningCodes: [],
  taxRoundingMethod: "on_subtotal_half_up",
  taxInclusive: false,
  taxRate: null,
  printedTaxTotal: 3.8,
  payerPhoneNumber: "+17875550142",
};
const items = [
  item("A1000000-0000-4000-8000-000000000001", "Mofongo Relleno", 19, 10.5, 2.01, 0),
  item("A1000000-0000-4000-8000-000000000002", "Pechuga a la Plancha", 16, 10.5, 1.69, 1),
  item("A1000000-0000-4000-8000-000000000003", "Coca Cola", 1.5, 7, 0.1, 2),
];

const amountSnapshot = (merchantName, paidIndex = -1) => ({
  version: 1,
  receipt: {
    ...receipt,
    merchantName,
    splitKind: "amount",
    printedTaxTotal: null,
  },
  items: [
    item("C1000000-0000-4000-8000-00000000A500", merchantName ?? "", 33.34, null, null, 0),
    item("C1000000-0000-4000-8000-00000000A501", merchantName ?? "", 16.66, null, null, 1),
  ],
  contacts: rosters.mock.map((names, index) => ({
    ...contact(ids[index], names, phones[index], index === 0, index + 1),
    ...(index === paidIndex ? { paid: true, paidAt: 1795637500000 } : {}),
  })),
  assignments: [
    { id: "D1", itemId: "C1000000-0000-4000-8000-00000000A500", contactId: ids[0] },
    { id: "D2", itemId: "C1000000-0000-4000-8000-00000000A500", contactId: ids[1] },
    { id: "D3", itemId: "C1000000-0000-4000-8000-00000000A501", contactId: ids[2] },
  ],
});

const snapshotFor = (name) => {
  if (name === "amount") return amountSnapshot("Pizza night");
  if (name === "amount-untitled") return amountSnapshot(null);
  if (name === "amount-paid") return amountSnapshot("Pizza night", 2);
  const people = rosters[name] ?? rosters.mock;
  const sharers = ids.filter((_, index) => people[index].share !== false);
  return {
    version: 1,
    receipt,
    items,
    contacts: people.map(({ share, ...names }, index) =>
      contact(ids[index], names, phones[index], index === 0, index + 1),
    ),
    assignments: [
      { id: "B1", itemId: items[0].id, contactId: sharers[0] },
      { id: "B2", itemId: items[1].id, contactId: sharers[1] },
      ...sharers.map((contactId, index) => ({ id: `B${index + 3}`, itemId: items[2].id, contactId })),
    ],
  };
};

const shell = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Share mock</title>
<link rel="stylesheet" href="/assets/main.css">
</head>
<body>
<div id="root"></div>
<script type="module" src="/assets/main.js"></script>
</body>
</html>`;

createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  const share = /^\/r\/([^/]+)\/snapshot$/.exec(path);
  if (share) {
    response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    response.end(
      JSON.stringify({
        snapshot: JSON.stringify(snapshotFor(share[1])),
        createdAt: Date.now(),
        expiresAt: Date.now() + 30 * 86400000,
        snapshotSeq: 0,
      }),
    );
    return;
  }
  if (/^\/r\/[^/]+(\/c\/[^/]+)?$/.test(path)) {
    response.writeHead(200, { "Content-Type": "text/html", "Cache-Control": "no-store" });
    response.end(shell);
    return;
  }
  try {
    const file = normalize(join(root, path));
    if (!file.startsWith(root)) throw new Error("outside");
    const body = await readFile(file);
    response.writeHead(200, {
      "Content-Type": types[extname(file)] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(body);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain" });
    response.end("not found");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`share mock on http://localhost:${port}/r/mock`);
});
