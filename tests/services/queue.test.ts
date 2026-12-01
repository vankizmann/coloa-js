import { test, expect } from "bun:test";
import { Queue } from "#src/services/queue.ts";
import { Storage } from "#src/services/storage.ts";
import { mkdtemp, rm, readdir, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const hold = () => {

    let release : any = null;
    let done = new Promise((resolve) => release = resolve);

    return {
        job: () => done, release,
    };
};

test('runs no more jobs than slots, the rest in order', async () => {

    let queue = new Queue({ workers: 2, waiting: 10 });
    let jobs = [...Array(4).keys()].map(() => hold());
    let order : number[] = [];

    let running = jobs.map((entry, index) => queue.run(() => entry.job().then(() => order.push(index))));

    expect(queue.stats()).toEqual({ running: 2, waiting: 2 });

    jobs.forEach((entry) => entry.release());
    await Promise.all(running);

    expect(order).toEqual([0, 1, 2, 3]);
});

test('refuses with 503 when the waiting list is full', async () => {

    let queue = new Queue({ workers: 1, waiting: 1 });
    let jobs = [hold(), hold()];
    let running = jobs.map((entry) => queue.run(entry.job));

    expect(() => queue.run(async () => null)).toThrow(expect.objectContaining({ statusCode: 503 }));

    jobs.forEach((entry) => entry.release());
    await Promise.all(running);
});

test('heavy jobs use one slot at a time, light ones pass them', async () => {

    let queue = new Queue({ workers: 3, waiting: 10 });
    let [heavyA, heavyB, light] = [hold(), hold(), hold()];

    let running = [
        queue.run(heavyA.job, true),
        queue.run(heavyB.job, true),
        queue.run(light.job),
    ];

    expect(queue.stats()).toEqual({ running: 2, waiting: 1 });

    [heavyA, heavyB, light].forEach((entry) => entry.release());
    await Promise.all(running);
});

test('a failing job frees its slot', async () => {

    let queue = new Queue({ workers: 1, waiting: 5 });

    await expect(queue.run(async () => { throw new Error('broken'); })).rejects.toThrow('broken');
    expect(await queue.run(async () => 'next')).toBe('next');
});

test('storage gives every result a new name and removes old ones', async () => {

    let folder = await mkdtemp(join(tmpdir(), 'coloa-storage-'));
    let storage = new Storage({ storage: folder, appUrl: 'http://x', resultTtlSeconds: 60 });

    let [first, second] = [
        await storage.write('600-600', Buffer.from('a')), await storage.write('600-600', Buffer.from('a'))
    ];

    expect(first).not.toBe(second);
    expect(first).toMatch(/^http:\/\/x\/dist\/600-600\/[0-9a-f-]{36}\.webp$/);
    expect(storage.path('../etc', 'passwd')).toBeNull();

    let old = join(folder, '600-600', first.split('/').pop() as string);
    let past = new Date(Date.now() - 120 * 1000);

    await utimes(old, past, past);

    expect(await storage.cleanup()).toBe(1);
    expect((await readdir(join(folder, '600-600'))).length).toBe(1);

    await rm(folder, { recursive: true, force: true });
});