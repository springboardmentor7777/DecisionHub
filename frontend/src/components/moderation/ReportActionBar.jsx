import { useState } from "react";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { discussionApi, reportApi } from "../../api/domain";

const HIDEABLE_TARGET_TYPES = new Set([
    "DECISION",
    "COMMENT",
    "DISCUSSION",
    "DISCUSSION_COMMENT",
]);

/**
 * Shared report moderation controls for ModeratorFlagged and Admin ReportsPage.
 */
export default function ReportActionBar({
    report,
    mode = "moderator",
    busy = false,
    onBusyChange,
    onReportUpdated,
    onReportRemovedTarget,
    onActionFeedback,
    onError,
}) {
    const [note, setNote] = useState(report.resolutionNote || "");
    const normalizedType = String(report.targetType || "").toUpperCase();
    const canHide = HIDEABLE_TARGET_TYPES.has(normalizedType);
    const canDeleteDiscussion = normalizedType === "DISCUSSION";

    const runReview = async (status, hideTarget = false) => {
        onBusyChange?.(report.reportId);
        onError?.("");
        onActionFeedback?.("");
        try {
            const payload = { resolutionNote: note, hideTarget };
            const { data } =
                mode === "admin"
                    ? await reportApi.updateStatus(report.reportId, status, payload)
                    : await reportApi.reviewAsModerator(report.reportId, status, payload);
            onReportUpdated?.(data);
            onActionFeedback?.(
                hideTarget
                    ? `Report #${report.reportId} marked ${status} and target content hidden.`
                    : `Report #${report.reportId} marked ${status}.`
            );
        } catch (err) {
            onError?.(err.response?.data?.message || "Could not update report.");
        } finally {
            onBusyChange?.(null);
        }
    };

    const runVisibilityToggle = async (hide) => {
        onBusyChange?.(report.reportId);
        onError?.("");
        onActionFeedback?.("");
        try {
            if (hide) {
                await reportApi.hideContent(normalizedType, report.targetId);
            } else {
                await reportApi.restoreContent(normalizedType, report.targetId);
            }
            onActionFeedback?.(
                `${normalizedType} #${report.targetId} ${hide ? "hidden" : "restored"}.`
            );
        } catch (err) {
            onError?.(
                err.response?.data?.message ||
                    `Could not ${hide ? "hide" : "restore"} target content.`
            );
        } finally {
            onBusyChange?.(null);
        }
    };

    const runDeleteDiscussion = async () => {
        if (
            !window.confirm(
                `Permanently delete flagged Discussion #${report.targetId}? This removes the thread and its comments.`
            )
        ) {
            return;
        }
        onBusyChange?.(report.reportId);
        onError?.("");
        onActionFeedback?.("");
        try {
            await discussionApi.delete(report.targetId);
            onReportRemovedTarget?.(report);
            onActionFeedback?.(`Discussion #${report.targetId} deleted.`);
        } catch (err) {
            onError?.(err.response?.data?.message || "Could not delete discussion.");
        } finally {
            onBusyChange?.(null);
        }
    };

    return (
        <div className="space-y-2 min-w-[230px]">
            <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Resolution note (optional)"
                maxLength={250}
                disabled={busy}
                className="w-full rounded-lg border border-plum/12 bg-white px-2.5 py-1 text-[11px] text-plum placeholder:text-plum/35 outline-none focus:border-sunset disabled:opacity-50"
            />
            <div className="flex flex-wrap gap-1.5">
                {mode === "admin" && (
                    <button
                        type="button"
                        disabled={busy || report.status === "REVIEWED"}
                        onClick={() => runReview("REVIEWED", false)}
                        className="rounded-lg border border-plum/12 bg-white px-2 py-1 text-[10px] font-bold text-plum/70 hover:border-sunset hover:text-sunset disabled:opacity-40"
                    >
                        Reviewed
                    </button>
                )}

                <button
                    type="button"
                    disabled={busy}
                    onClick={() => runReview("RESOLVED", false)}
                    className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
                >
                    Resolve
                </button>

                {canHide && (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => runReview("RESOLVED", true)}
                        className="rounded-lg bg-burgundy/10 px-2.5 py-1 text-[10px] font-bold text-burgundy hover:bg-burgundy/20 disabled:opacity-40"
                    >
                        Resolve & Hide
                    </button>
                )}

                <button
                    type="button"
                    disabled={busy}
                    onClick={() => runReview("REJECTED", false)}
                    className="rounded-lg bg-plum/8 px-2.5 py-1 text-[10px] font-bold text-plum/60 hover:bg-plum/15 disabled:opacity-40"
                >
                    Reject
                </button>

                {canHide && (
                    <>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => runVisibilityToggle(true)}
                            title="Hide reported content"
                            className="inline-flex items-center gap-1 rounded-lg border border-plum/12 bg-white px-2 py-1 text-[10px] font-semibold text-plum/70 hover:border-burgundy/40 hover:text-burgundy disabled:opacity-40"
                        >
                            <EyeOff className="h-3 w-3" /> Hide
                        </button>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => runVisibilityToggle(false)}
                            title="Restore hidden content"
                            className="inline-flex items-center gap-1 rounded-lg border border-plum/12 bg-white px-2 py-1 text-[10px] font-semibold text-plum/70 hover:border-emerald-500 hover:text-emerald-700 disabled:opacity-40"
                        >
                            <Eye className="h-3 w-3" /> Restore
                        </button>
                    </>
                )}

                {canDeleteDiscussion && (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={runDeleteDiscussion}
                        title="Delete flagged discussion"
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2 py-1 text-[10px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40"
                    >
                        <Trash2 className="h-3 w-3" /> Remove
                    </button>
                )}
            </div>
        </div>
    );
}
