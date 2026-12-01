import { test } from "bun:test";

// Cases that measure time (the -30 range of a spec) depend on the machine. They run
// locally and are skipped in GitHub Actions, which sets CI: its shared runners vary
// in speed, and a slow neighbour must not stop a release.
export const timedTest = test.skipIf(!! process.env.CI);
