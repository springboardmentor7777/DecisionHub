export const MAX_MENTIONS_PER_COMMENT = 10;

export function normalizeRole(user) {
    return String(user?.role || "").toLowerCase();
}

export function isAdminUser(user) {
    return normalizeRole(user) === "admin";
}

export function isSameEmail(a, b) {
    if (!a || !b) return false;
    return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}

export function isDiscussionAuthor(discussion, user) {
    return isSameEmail(discussion?.createdByEmail, user?.email);
}

export function isCommentAuthor(comment, user) {
    if (comment?.userId != null && user?.id != null) {
        return Number(comment.userId) === Number(user.id);
    }
    return isSameEmail(comment?.userEmail, user?.email);
}

/**
 * Mirrors backend CommunitySecurity.requireModerationScope:
 * - Global ADMIN can moderate any discussion/comment (community or global).
 * - Community creator / approved Community MODERATOR can moderate discussions
 *   belonging to their community.
 * - Regular discussion authors cannot moderate unless they also moderate that community.
 */
export function canModerateDiscussion(discussion, user, moderatedCommunityIds) {
    if (isAdminUser(user)) return true;
    const communityId = discussion?.communityId;
    if (communityId == null) return false;
    if (!moderatedCommunityIds) return false;
    if (moderatedCommunityIds instanceof Set) {
        return moderatedCommunityIds.has(Number(communityId));
    }
    if (Array.isArray(moderatedCommunityIds)) {
        return moderatedCommunityIds.map(Number).includes(Number(communityId));
    }
    return false;
}

/**
 * Resolves the set of community IDs where the current signed-in user is
 * either the creator or an APPROVED community MODERATOR.
 */
export async function resolveModeratedCommunityIds(user, communityApi, targetCommunityIds = null) {
    if (!user || isAdminUser(user)) {
        return new Set();
    }

    const moderatedIds = new Set();
    const { data } = await communityApi.getAll();
    const communities = Array.isArray(data) ? data : [];

    const idFilter = Array.isArray(targetCommunityIds)
        ? new Set(targetCommunityIds.filter((v) => v != null).map(Number))
        : null;

    const candidates = communities.filter((c) => {
        if (idFilter && !idFilter.has(Number(c.communityId))) {
            return false;
        }
        if (isSameEmail(c.createdByEmail, user.email)) {
            moderatedIds.add(Number(c.communityId));
            return false;
        }
        return true;
    });

    await Promise.all(
        candidates.map(async (c) => {
            try {
                const res = await communityApi.getMyMembershipStatus(c.communityId);
                const status = res?.data;
                if (status?.status === "APPROVED" && status?.role === "MODERATOR") {
                    moderatedIds.add(Number(c.communityId));
                }
            } catch {
                // Ignore transient status lookup failures per community
            }
        })
    );

    return moderatedIds;
}

export function buildReportedIdSet(ids) {
    if (!Array.isArray(ids)) return new Set();
    return new Set(ids.map((id) => Number(id)).filter((n) => Number.isFinite(n)));
}

/**
 * Detects an active @mention token immediately before cursorPos in a textarea.
 * Matches `@` at start of string or preceded by whitespace, followed by non-whitespace/non-@ chars.
 * Returns { start, end, query } or null.
 */
export function findActiveMentionToken(text, cursorPos) {
    if (typeof text !== "string" || cursorPos == null || cursorPos < 0) {
        return null;
    }
    const beforeCursor = text.slice(0, cursorPos);
    const match = beforeCursor.match(/(?:^|\s)@([^\s@]*)$/);
    if (!match) return null;
    const atIndex = beforeCursor.lastIndexOf("@");
    if (atIndex < 0) return null;
    return {
        start: atIndex,
        end: cursorPos,
        query: match[1] ?? "",
    };
}

/**
 * Translates Axios / backend HTTP errors from GET /api/users/search
 * into clear, actionable user-facing messages.
 */
export function formatMentionSearchError(err) {
    const status = err?.response?.status;
    const backendMsg = String(err?.response?.data?.message || "").trim();

    if (status === 401) {
        return "Your session has expired. Please log in again to tag users.";
    }
    if (status === 403) {
        return backendMsg || "Approved community membership is required to search and tag members in this discussion.";
    }
    if (status === 404) {
        return backendMsg || "This discussion could not be found.";
    }
    if (status === 400) {
        if (backendMsg.toLowerCase().includes("invalid request format or parameter")) {
            return "User search endpoint returned a parameter mismatch (400). Restart the backend server so the latest /api/users/search endpoint is active.";
        }
        return backendMsg || "Enter at least 1 character after @ to search users.";
    }
    if (!err?.response) {
        return "Unable to reach the backend server to search users.";
    }
    return backendMsg || "Could not search eligible users.";
}

export function deriveModeratorReportOverviewFromData(data) {
    const list = Array.isArray(data) ? data : [];
    const pendingCount = list.filter((r) => r.status === "PENDING").length;
    return {
        status: "ok",
        pendingCount,
        totalCount: list.length,
        message:
            list.length === 0
                ? "No community-scoped reports found for your moderated communities. Global (non-community) reports remain Admin-only."
                : "",
    };
}

export function deriveModeratorReportOverviewFromError(err) {
    if (err?.response?.status === 403) {
        return {
            status: "forbidden",
            pendingCount: "Restricted",
            totalCount: 0,
            message:
                err.response?.data?.message ||
                "No moderated communities assigned. Community moderators can only review reports in their assigned communities; global reports are Admin-only.",
        };
    }
    return {
        status: "error",
        pendingCount: "Error",
        totalCount: 0,
        message: err?.response?.data?.message || "Could not load moderator reports.",
    };
}

export const REPORT_TYPE_BADGES = {
    DECISION: "bg-sunset/10 text-sunset",
    BOARD: "bg-sunset/10 text-sunset",
    COMMENT: "bg-sky-100 text-sky-700",
    DISCUSSION: "bg-burgundy/10 text-burgundy",
    DISCUSSION_COMMENT: "bg-purple-100 text-purple-700",
    USER: "bg-amber-100 text-amber-800",
};

export const REPORT_STATUS_BADGES = {
    PENDING: "bg-orange/10 text-orange",
    REVIEWED: "bg-sunset/10 text-sunset",
    RESOLVED: "bg-emerald-50 text-emerald-600",
    REJECTED: "bg-plum/10 text-plum/50",
};
