import { test } from "node:test";
import assert from "node:assert/strict";
import { publicSnapshot, clearPublicSnapshots } from "../src/lib/public-cache";

test("public snapshots expire, isolate caller mutations, and remain disabled in development", async () => {
  const previous = process.env.APP_ENV;
  const originalNow = Date.now;
  let now = 1000, reads = 0;
  try {
    Date.now = () => now;
    process.env.APP_ENV = "showcase";
    clearPublicSnapshots();
    const load = async () => ({ name: "Example", read: ++reads });
    (await publicSnapshot("catalog", load)).name = "changed";
    assert.equal((await publicSnapshot("catalog", load)).name, "Example");
    assert.equal(reads, 1);
    now += 30001;
    assert.equal((await publicSnapshot("catalog", load)).read, 2);
    clearPublicSnapshots();
    assert.equal((await publicSnapshot("catalog", load)).read, 3);
    process.env.APP_ENV = "development";
    await publicSnapshot("catalog", load);
    await publicSnapshot("catalog", load);
    assert.equal(reads, 5);
  } finally {
    Date.now = originalNow;
    if (previous === undefined) delete process.env.APP_ENV;
    else process.env.APP_ENV = previous;
    clearPublicSnapshots();
  }
});
