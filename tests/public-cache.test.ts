import { test } from "node:test";
import assert from "node:assert/strict";
import { publicSnapshot, clearPublicSnapshots, seedPublicSnapshots } from "../src/lib/public-cache";
import { workerContext } from "../src/lib/worker-context";

test("public build snapshot returns immediately and refreshes without leaking invalidated values", async () => {
  const previous = process.env.APP_ENV;
  process.env.APP_ENV = "showcase";
  clearPublicSnapshots();
  try {
    seedPublicSnapshots({ catalog: ["built"], secret: "must not seed" });
    const background: Promise<unknown>[] = [];
    let finish!: (value: string[]) => void;
    const deferred = new Promise<string[]>(resolve => { finish = resolve; });
    const value = await workerContext.run({ databaseUrl: "", background }, () => publicSnapshot("catalog", () => deferred));
    assert.deepEqual(value, ["built"]);
    assert.equal(background.length, 1);
    clearPublicSnapshots();
    finish(["stale refresh"]);
    await Promise.all(background);
    assert.deepEqual(await publicSnapshot("catalog", async () => ["current"]), ["current"]);
    assert.equal(await publicSnapshot("secret", async () => "safe"), "safe");
  } finally {
    clearPublicSnapshots();
    if (previous === undefined) delete process.env.APP_ENV; else process.env.APP_ENV = previous;
  }
});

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
