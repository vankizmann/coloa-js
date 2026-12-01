import { test, expect, beforeAll, afterAll } from "bun:test";
import { makeApp } from "../support/app.ts";
import { timedTest } from "../support/timing.ts";

// Spec: docs/development/tests/health.md
let app : any = null;

beforeAll(async () => {
    app = await makeApp({ workers: 2, waiting: 3 });
}, 60000);

afterAll(async () => {
    await app.shutdown();
});

const health = () => {
    return app.inject({ method: 'GET', url: '/health' });
};

// Jobs that hold their slot until released, to fill the queue on purpose.
const hold = () => {

    let release : any = null;
    let done = new Promise((resolve) => release = resolve);

    return {
        job: () => done, release,
    };
};

test('HEALTH-01 ready', async () => {

    let response = await health();

    expect(response.statusCode).toBe(200);
    expect(response.json().status).toBe('ready');
});

test('HEALTH-02 starting while the model loads', async () => {

    let status = app.detector.status;

    app.detector.status = 'starting';

    let response = await health();

    app.detector.status = status;

    expect(response.statusCode).toBe(503);
    expect(response.json().status).toBe('starting');
});

test('HEALTH-03 shutting down', async () => {

    app.stopping = true;

    let response = await health();

    app.stopping = false;

    expect(response.statusCode).toBe(503);
    expect(response.json().status).toBe('stopping');
});

test('HEALTH-04 queue in the answer', async () => {

    let jobs = [
        hold(), hold()
    ];

    let running = jobs.map((entry) => app.queue.run(entry.job));
    let response = await health();

    expect(response.json().running).toBe(2);
    expect(response.json().waiting).toBe(0);

    jobs.forEach((entry) => entry.release());
    await Promise.all(running);
});

timedTest('HEALTH-05 not slowed by a full queue', async () => {

    let jobs = [...Array(5).keys()].map(() => hold());
    let running = jobs.map((entry) => app.queue.run(entry.job));

    let started = performance.now();
    let response = await health();
    let elapsed = performance.now() - started;

    expect(response.json().waiting).toBe(3);
    expect(elapsed).toBeLessThanOrEqual(50);

    jobs.forEach((entry) => entry.release());
    await Promise.all(running);
});