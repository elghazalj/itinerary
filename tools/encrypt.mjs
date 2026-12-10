// Encrypts a plaintext trip JSON into data/<id>.bin and lists it in data/index.json.
// Usage: node tools/encrypt.mjs <trip.json> <password> [existing-file-id]
// Plaintext trips live in ../private and are never committed.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { webcrypto as crypto, randomBytes } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ITER = 250000;
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [src, pw, idArg] = process.argv.slice(2);
if (!src || !pw) { console.error("Usage: node tools/encrypt.mjs <trip.json> <password> [file-id]"); process.exit(1); }

const trip = JSON.parse(readFileSync(src, "utf8"));
const idxPath = join(root, "data/index.json");
const index = existsSync(idxPath) ? JSON.parse(readFileSync(idxPath, "utf8")) : { trips: [] };
const id = idArg || randomBytes(9).toString("hex");

const salt = randomBytes(16), iv = randomBytes(12);
const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: ITER, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(trip)));
const b64 = (u) => Buffer.from(u).toString("base64");

writeFileSync(join(root, `data/${id}.bin`), JSON.stringify({ v: 1, salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)) }));
if (!index.trips.includes(id)) index.trips.push(id);
// Shuffle so the order doesn't hint at which trip is which.
index.trips.sort(() => Math.random() - 0.5);
writeFileSync(idxPath, JSON.stringify(index, null, 2) + "\n");
console.log(`Encrypted ${trip.name} -> data/${id}.bin`);
