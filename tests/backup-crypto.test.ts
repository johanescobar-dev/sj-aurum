import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error standalone operational script has no declaration file
import { encrypt, decrypt } from "../scripts/backup-crypto.mjs";
test("backup encryption restores exact bytes and rejects tampering and incorrect keys", () => {
  const key = "ab".repeat(32), original = Buffer.from("private database fixture\0\xff");
  const encrypted = encrypt(original, key);
  assert.deepEqual(decrypt(encrypted, key), original);
  assert.notDeepEqual(encrypt(original, key), encrypted);
  const changed = Buffer.from(encrypted); changed[changed.length - 1] ^= 1;
  assert.throws(() => decrypt(changed, key));
  assert.throws(() => decrypt(encrypted, "cd".repeat(32)));
});
