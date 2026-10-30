import { describe, expect, it } from "vitest";
import { loadPoints, openPoints, savePoints, sealPoints, type QueuedPoint } from "./offline-queue";

const point = (runId: string, offset: number): QueuedPoint => ({
  runId,
  latitude: 6.5 + offset * 0.0001,
  longitude: 3.37 + offset * 0.0001,
  accuracy: 5,
  speed: null,
  timestamp: new Date(1_700_000_000_000 + offset * 10_000).toISOString(),
});

const memoryCache = () => {
  let value: string | null = null;
  return {
    read: () => value,
    write: (next: string | null) => { value = next; },
    peek: () => value,
  };
};

const key = () => crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);

describe("offline queue encryption", () => {
  it("leaves no coordinates in the sealed payload", async () => {
    const points = [point("run-1", 0), point("run-1", 1)];
    const sealed = await sealPoints(points, await key());

    expect(sealed).not.toContain("latitude");
    expect(await openPoints(sealed, await key())).toEqual([]);
  });

  it("returns the original points with the same key", async () => {
    const points = [point("run-1", 0), point("run-1", 1)];
    const shared = await key();

    expect(await openPoints(await sealPoints(points, shared), shared)).toEqual(points);
  });

  it("drops a tampered payload instead of throwing", async () => {
    const shared = await key();
    const sealed = await sealPoints([point("run-1", 0)], shared);
    const tampered = `${sealed.slice(0, -4)}AAAA`;

    expect(await openPoints(tampered, shared)).toEqual([]);
    expect(await openPoints("not-base64-at-all", shared)).toEqual([]);
  });

  it("writes null once the queue is empty", async () => {
    const cache = memoryCache();
    const shared = await key();

    await savePoints(cache, [point("run-1", 0)], shared);
    expect(cache.peek()).toBeTruthy();
    expect(await loadPoints(cache, shared)).toHaveLength(1);

    await savePoints(cache, [], shared);
    expect(cache.peek()).toBeNull();
    expect(await loadPoints(cache, shared)).toEqual([]);
  });
});
