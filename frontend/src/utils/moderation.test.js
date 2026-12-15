import test from "node:test";
import assert from "node:assert/strict";
import {
    buildReportedIdSet,
    deriveModeratorReportOverviewFromData,
    deriveModeratorReportOverviewFromError,
} from "./moderation.js";

test("deriveModeratorReportOverviewFromError handles 403 without showing 0", () => {
    const state = deriveModeratorReportOverviewFromError({
        response: {
            status: 403,
            data: { message: "Moderator or administrator privileges required" },
        },
    });
    assert.equal(state.status, "forbidden");
    assert.equal(state.pendingCount, "Restricted");
    assert.notEqual(state.pendingCount, 0);
    assert.match(state.message, /Moderator|communities/i);
});

test("deriveModeratorReportOverviewFromData counts PENDING reports and warns when empty", () => {
    const emptyState = deriveModeratorReportOverviewFromData([]);
    assert.equal(emptyState.status, "ok");
    assert.equal(emptyState.pendingCount, 0);
    assert.match(emptyState.message, /Admin-only/i);

    const activeState = deriveModeratorReportOverviewFromData([
        { reportId: 1, status: "PENDING" },
        { reportId: 2, status: "RESOLVED" },
        { reportId: 3, status: "PENDING" },
    ]);
    assert.equal(activeState.status, "ok");
    assert.equal(activeState.pendingCount, 2);
    assert.equal(activeState.totalCount, 3);
    assert.equal(activeState.message, "");
});

test("buildReportedIdSet preserves reported IDs after page reload", () => {
    const persisted = buildReportedIdSet([5, "9", 24]);
    assert.equal(persisted.has(5), true);
    assert.equal(persisted.has(9), true);
    assert.equal(persisted.has(24), true);
    assert.equal(persisted.has(99), false);
});
