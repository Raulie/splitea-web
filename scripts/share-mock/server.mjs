import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const root = join(fileURLToPath(new URL("../..", import.meta.url)), "dist");
const option = (name, fallback) => {
  const match = process.argv.find((a) => a.startsWith(`--${name}=`));
  return match ? Number(match.split("=")[1]) : fallback;
};
const port = option("port", 8811);
const receiptPath = process.argv.find((a) => a.startsWith("--receipt="))?.slice("--receipt=".length);
const receiptMimes = { ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

const types = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".wasm": "application/wasm",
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

const receiptPdf = ({ pages = 1, width = 240, height = 430, blocks = 1 } = {}) => {
  const block = [
    "LA PLACITA",
    "Calle Loiza 1802, San Juan",
    "",
    "1 Mofongo Relleno      19.00",
    "1 Pechuga Plancha      16.00",
    "1 Coca Cola             1.50",
    "",
    "SUBTOTAL               36.50",
    "TAX                     3.80",
    "TOTAL                  40.30",
    "",
  ];
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
  ];
  const kids = [];
  for (let page = 1; page <= pages; page += 1) {
    const lines = [];
    for (let index = 1; index <= blocks; index += 1) {
      lines.push(...block, `Page ${page} of ${pages}, part ${index} of ${blocks}`, "");
    }
    const text = lines.map((line) => `(${line}) Tj T*`).join("\n");
    const rule = `0.6 w 8 12 m 8 ${height - 12} l S`;
    const stream = `${rule}\nBT /F1 11 Tf 14 TL 18 ${height - 30} Td\n${text}\nET`;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
    kids.push(`${objects.length - 1} 0 R`);
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages} >>`;
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1").toString("base64");
};

const receiptPng = () => {
  const width = 240;
  const height = 430;
  const row = Buffer.alloc(1 + width * 3, 0xff);
  row[0] = 0;
  const ink = Buffer.from(row);
  ink.fill(0x33, 1 + 18 * 3, 1 + 222 * 3);
  const rows = [];
  for (let y = 0; y < height; y += 1) rows.push(y > 30 && y < 400 && y % 28 < 6 ? ink : row);
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    let crc = 0xffffffff;
    for (const byte of body) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    const head = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([head, body, tail]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ]).toString("base64");
};

const receiptFiles = {
  pdf: () => ({ receiptImageBase64: receiptPdf(), receiptMimeType: "application/pdf" }),
  "pdf-pages": () => ({ receiptImageBase64: receiptPdf({ pages: 3 }), receiptMimeType: "application/pdf" }),
  "pdf-tall": () => ({
    receiptImageBase64: receiptPdf({ width: 390, height: 3600, blocks: 19 }),
    receiptMimeType: "application/pdf",
  }),
  "pdf-broken": () => ({
    receiptImageBase64: Buffer.from("not a pdf").toString("base64"),
    receiptMimeType: "application/pdf",
  }),
  photo: () => ({ receiptImageBase64: receiptPng(), receiptMimeType: "image/png" }),
  file: () =>
    receiptPath
      ? {
          receiptImageBase64: readFileSync(receiptPath).toString("base64"),
          receiptMimeType: receiptMimes[extname(receiptPath).toLowerCase()] ?? "application/octet-stream",
        }
      : {},
};

const snapshotFor = (name) => {
  if (name === "amount") return amountSnapshot("Pizza night");
  if (name === "amount-untitled") return amountSnapshot(null);
  if (name === "amount-non-latin") return amountSnapshot("ピザの夜");
  if (name === "amount-paid") return amountSnapshot("Pizza night", 2);
  const unassigned = name.endsWith("-items");
  const base = unassigned ? name.slice(0, -"-items".length) : name;
  const people = rosters[base] ?? rosters.mock;
  const sharers = ids.filter((_, index) => people[index].share !== false);
  return {
    version: 1,
    receipt: { ...receipt, ...receiptFiles[base]?.() },
    items,
    contacts: people.map(({ share, ...names }, index) =>
      contact(ids[index], names, phones[index], index === 0, index + 1),
    ),
    assignments: [
      { id: "B1", itemId: items[0].id, contactId: sharers[0] },
      { id: "B2", itemId: items[1].id, contactId: sharers[1] },
      ...(unassigned
        ? []
        : sharers.map((contactId, index) => ({ id: `B${index + 3}`, itemId: items[2].id, contactId }))),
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

const live = process.argv.includes("--live");
const sockets = new Set();
let seq = 0;

const frame = (message) => {
  const body = Buffer.from(JSON.stringify(message));
  const head = body.length < 126 ? [0x81, body.length] : [0x81, 126, body.length >> 8, body.length & 255];
  return Buffer.concat([Buffer.from(head), body]);
};

const relay = (request, socket) => {
  const key = request.headers["sec-websocket-key"];
  if (!live || !key || !request.url.startsWith("/live/session/")) {
    socket.destroy();
    return;
  }
  const accept = createHash("sha1")
    .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest("base64");
  const protocol = request.headers["sec-websocket-protocol"]?.split(",")[0].trim();
  socket.write(
    [
      "HTTP/1.1 101 Switching Protocols",
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Accept: ${accept}`,
      ...(protocol ? [`Sec-WebSocket-Protocol: ${protocol}`] : []),
      "",
      "",
    ].join("\r\n"),
  );
  socket.write(frame({ type: "hello", editLocked: false, latestSeq: 0 }));
  let pending = Buffer.alloc(0);
  sockets.add(socket);
  socket.on("close", () => sockets.delete(socket));
  socket.on("error", () => socket.destroy());
  socket.on("data", (chunk) => {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length >= 2) {
      const short = pending[1] & 127;
      const header = short === 126 ? 4 : short === 127 ? 10 : 2;
      if (pending.length < header) return;
      const size = short === 126 ? pending.readUInt16BE(2) : short === 127 ? Number(pending.readBigUInt64BE(2)) : short;
      const total = header + 4 + size;
      if (pending.length < total) return;
      const mask = pending.subarray(header, header + 4);
      const body = Buffer.from(pending.subarray(header + 4, total).map((byte, index) => byte ^ mask[index % 4]));
      const opcode = pending[0] & 15;
      pending = pending.subarray(total);
      if (opcode === 8) {
        socket.end();
        return;
      }
      if (opcode === 1 && body.toString().includes('"ping"')) socket.write(frame({ type: "pong" }));
    }
  });
};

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
  if (live && request.method === "POST" && /^\/live\/receipt\/[^/]+\/claim$/.test(path)) {
    let body = "";
    for await (const chunk of request) body += chunk;
    const { contactId, paid } = JSON.parse(body);
    seq += 1;
    const op = { kind: "settlement.markPaid", payload: { contactId, paid, at: Date.now() } };
    for (const socket of sockets) socket.write(frame({ type: "mutation", seq, op }));
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end("{}");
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
})
  .on("upgrade", relay)
  .listen(port, "127.0.0.1", () => {
    console.log(`share mock on http://localhost:${port}/r/mock`);
  });
