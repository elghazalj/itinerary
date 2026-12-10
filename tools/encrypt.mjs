// Encrypts a plaintext trip into data/<file-id>.bin and lists it in data/index.json.
// Each trip gets one random data key, kept in private/keys.json so later edits keep working
// on devices that already opened the trip. The data key is wrapped once per password.
//
// Usage: node tools/encrypt.mjs <trip.json> <file-id|new> <password> [password ...]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { webcrypto as crypto, randomBytes } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ITER = 250000;
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [src, idArg, ...pws] = process.argv.slice(2);
if (!src || !idArg || !pws.length) { console.error("Usage: node tools/encrypt.mjs <trip.json> <file-id|new> <password> [password ...]"); process.exit(1); }

const keysPath = join(root, "../private/keys.json");
const keys = existsSync(keysPath) ? JSON.parse(readFileSync(keysPath, "utf8")) : {};
const id = idArg === "new" ? randomBytes(9).toString("hex") : idArg;
const dataKey = keys[id] ? Buffer.from(keys[id], "base64") : randomBytes(32);
keys[id] = dataKey.toString("base64");

const enc = new TextEncoder(), b64 = (u) => Buffer.from(u).toString("base64");
const dk = await crypto.subtle.importKey("raw", dataKey, { name: "AES-GCM" }, false, ["encrypt"]);
const iv = randomBytes(12);
const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, dk, enc.encode(readFileSync(src, "utf8").trim()));
const wraps = [];
for (const pw of pws) {
  const salt = randomBytes(16), wiv = randomBytes(12);
  const base = await crypto.subtle.importKey("raw", enc.encode(pw.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  const kek = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: ITER, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  wraps.push({ salt: b64(salt), iv: b64(wiv), wk: b64(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: wiv }, kek, dataKey))) });
}
wraps.sort(() => Math.random() - 0.5);
writeFileSync(join(root, `data/${id}.bin`), JSON.stringify({ v: 2, iv: b64(iv), ct: b64(new Uint8Array(ct)), wraps }));
writeFileSync(keysPath, JSON.stringify(keys, null, 2) + "\n");

const idxPath = join(root, "data/index.json");
const index = existsSync(idxPath) ? JSON.parse(readFileSync(idxPath, "utf8")) : { trips: [] };
if (!index.trips.includes(id)) index.trips.push(id);
index.trips.sort(() => Math.random() - 0.5);
writeFileSync(idxPath, JSON.stringify(index, null, 2) + "\n");
console.log(`${JSON.parse(readFileSync(src, "utf8")).name} -> data/${id}.bin (${pws.length} password${pws.length > 1 ? "s" : ""})`);
