import assert from "node:assert/strict";
import { createLatestRequestGuard } from "../../lib/patient-portal/latest-request";

const g = createLatestRequestGuard();
const a = g.begin();
assert.equal(a.isLatest(), true);
assert.equal(a.signal.aborted, false);
const b = g.begin();
assert.equal(a.signal.aborted, true, "previous request aborted");
assert.equal(a.isLatest(), false, "stale request is not latest");
assert.equal(b.isLatest(), true);
assert.equal(b.signal.aborted, false);
g.cancel();
assert.equal(b.signal.aborted, true);
assert.equal(b.isLatest(), false);
console.log("ok");
