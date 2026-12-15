import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Clock, Flag, RefreshCw } from "lucide-react";
import { reportApi } from "../../api/domain";
import {
    REPORT_STATUS_BADGES,
    REPORT_TYPE_BADGES,
} from "../../utils/moderation";

/**
 * Displays all reports submitted by the currently authenticated user,
 * including current status (PENDING / REVIEWED / RESOLVED / REJECTED)
 * and moderator/admin resolution details when available.
 */
export default function MySubmittedReports({ refreshKey = 0 }) {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchReports = useCallback(async () => {
        try {
            const { data } = await reportApi.getMyDetails();
            return {
                list: Array.isArray(data) ? data : [],
                error: "",
            };
        } catch (err) {
            return {
                list: null,
                error:
                    err.response?.data?.message ||
                    "Could not load your submitted reports.",
            };
        }
    }, []);

    const handleRefresh = async () => {
        setLoading(true);
        setError("");
        const res = await fetchReports();
        if (res.list !== null) {
            setReports(res.list);
        } else if (res.error) {
            setError(res.error);
        }
        setLoading(false);
    };

    useEffect(() => {
        let cancelled = false;
        fetchReports().then((res) => {
            if (cancelled) return;
            if (res.list !== null) {
                setReports(res.list);
                setError("");
            } else if (res.error) {
                setError(res.error);
            }
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [fetchReports, refreshKey]);

    return (
        <section className="rounded-2xl border border-plum/8 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-burgundy/10 text-burgundy">
                        <Flag className="h-4 w-4" />
                    </span>
                    <div>
                        <h2 className="text-base font-bold text-plum">
                            My Submitted Reports {!loading && !error && `(${reports.length})`}
                        </h2>
                        <p className="text-xs text-plum/50">
                            Track moderation status and review notes for content you flagged.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-plum/12 bg-white px-3 py-1.5 text-xs font-semibold text-plum/70 transition hover:border-sunset/40 hover:text-sunset disabled:opacity-50"
                >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                    Refresh
                </button>
            </div>

            {loading ? (
                <div className="py-8 text-center text-xs text-plum/45">
                    Loading your submitted reports…
                </div>
            ) : error ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-burgundy/20 bg-burgundy/5 px-4 py-3 text-xs text-burgundy">
                    <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                    </span>
                    <button
                        type="button"
                        onClick={handleRefresh}
                        className="rounded-lg bg-burgundy px-3 py-1 font-semibold text-white hover:brightness-110"
                    >
                        Retry
                    </button>
                </div>
            ) : reports.length === 0 ? (
                <div className="rounded-xl border border-dashed border-plum/12 py-8 text-center text-xs text-plum/45">
                    You have not submitted any reports yet.
                </div>
            ) : (
                <div className="space-y-2.5">
                    {reports.map((r) => {
                        const typeKey = String(r.targetType || "").toUpperCase();
                        const statusKey = String(r.status || "PENDING").toUpperCase();
                        return (
                            <div
                                key={r.reportId}
                                className="rounded-xl border border-plum/8 bg-ivory/40 p-3.5 text-xs"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-bold text-plum">
                                            Report #{r.reportId}
                                        </span>
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                                REPORT_TYPE_BADGES[typeKey] ??
                                                "bg-plum/10 text-plum"
                                            }`}
                                        >
                                            {r.targetType} #{r.targetId}
                                        </span>
                                        <span className="text-[11px] text-plum/45">
                                            {r.communityId != null
                                                ? `Community #${r.communityId}`
                                                : "Global (Admin Queue)"}
                                        </span>
                                    </div>

                                    <span
                                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                            REPORT_STATUS_BADGES[statusKey] ??
                                            "bg-plum/10 text-plum"
                                        }`}
                                    >
                                        {statusKey}
                                    </span>
                                </div>

                                <p className="mt-2 text-plum/80">
                                    <span className="font-semibold text-plum/60">Reason:</span>{" "}
                                    {r.reason}
                                </p>

                                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-plum/45">
                                    <span className="inline-flex items-center gap-1">
                                        <Clock className="h-3 w-3" />
                                        Submitted:{" "}
                                        {r.createdAt
                                            ? new Date(r.createdAt).toLocaleString()
                                            : "—"}
                                    </span>
                                    {r.reviewedAt && (
                                        <span>
                                            Reviewed:{" "}
                                            {new Date(r.reviewedAt).toLocaleString()}
                                        </span>
                                    )}
                                    {r.reviewedByEmail && (
                                        <span>By: {r.reviewedByEmail}</span>
                                    )}
                                </div>

                                {r.resolutionNote && (
                                    <div className="mt-2 rounded-lg border border-plum/10 bg-white px-3 py-1.5 text-[11px] text-plum/75">
                                        <span className="font-semibold text-plum">
                                            Resolution note:
                                        </span>{" "}
                                        {r.resolutionNote}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
