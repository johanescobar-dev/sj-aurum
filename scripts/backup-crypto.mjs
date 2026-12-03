import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const magic = Buffer.from("AURUM001");
function key(value) {
  if (!/^[a-f0-9]{64}$/i.test(value ?? "")) throw Error("A 256-bit backup key is required");
  return Buffer.from(value, "hex");
}
export function encrypt(data, secret) {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  cipher.setAAD(magic);
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([magic, iv, cipher.getAuthTag(), body]);
}
export function decrypt(data, secret) {
  if (data.length < 36 || !data.subarray(0, 8).equals(magic)) throw Error("Invalid backup format");
  const cipher = createDecipheriv("aes-256-gcm", key(secret), data.subarray(8, 20));
  cipher.setAAD(magic); cipher.setAuthTag(data.subarray(20, 36));
  return Buffer.concat([cipher.update(data.subarray(36)), cipher.final()]);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [operation, input, output] = process.argv.slice(2);
  if (!["encrypt", "decrypt"].includes(operation) || !input || !output) throw Error("Usage: backup-crypto.mjs encrypt|decrypt input output");
  const result = (operation === "encrypt" ? encrypt : decrypt)(readFileSync(input), process.env.BACKUP_ENCRYPTION_KEY);
  writeFileSync(output, result, { flag: "wx", mode: 0o600 });
  console.log(`Backup ${operation} complete`);
}
