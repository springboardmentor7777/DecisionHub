
import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Plus, Clock, Trophy, Trash2, RefreshCw } from "lucide-react";
import { comparisonApi } from "../../api/domain";

function getErrorMessage(err) {
    return (
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Something went wrong."
    );
}

/** Star rating input (0–5) */
function StarRating({ value, onChange, disabled }) {
    const [hovered, setHovered] = useState(0);
    return (
        <div className="flex justify-center gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
                <button
                    key={star}
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange(value === star ? 0 : star)}
                    onMouseEnter={() => setHovered(star)}
                    onMouseLeave={() => setHovered(0)}
                    className="text-base leading-none transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label={`Rate ${star} out of 5`}
                >
                    <span className={(hovered || value) >= star ? "text-orange" : "text-plum/15"}>★</span>
                </button>
            ))}
        </div>
    );
}

/** Horizontal bar showing relative score */
function ScoreBar({ score, maxScore }) {
    const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    return (
        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-plum/8">
            <div
                className="h-full rounded-full bg-gradient-to-r from-orange to-coral transition-all"
                style={{ width: `${pct}%` }}
            />
        </div>
    );
}

function CompareCard({ session, onScoreChange, onDelete, saving }) {
    const { sessionId, title, description, items = [], criteria = [], scores = [], createdAt } = session;

    // Build score lookup: itemId → criterionId → score
    const scoreLookup = {};
    for (const s of scores) {
        if (!scoreLookup[s.itemId]) scoreLookup[s.itemId] = {};
        scoreLookup[s.itemId][s.criterionId] = s.score;
    }

    // Totals (match backend calculation)
    const totals = items.map((item) =>
        criteria.reduce((sum, c) => {
            const rating = Number(scoreLookup[item.itemId]?.[c.criterionId] ?? 0);
            return sum + rating * c.weight;
        }, 0)
    );

    const maxTotal = Math.max(...totals, 1);

    // Rankings (sorted by total descending, same rank for ties)
    const ranked = [...items]
        .map((item, i) => ({ ...item, total: totals[i] }))
        .sort((a, b) => b.total - a.total);

    const hasScores = totals.some((t) => t > 0);

    return (
        <div className="rounded-2xl border border-plum/8 bg-white p-5 shadow-sm transition-all hover:shadow-md">
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
                <div>
                    <p className="font-semibold text-plum">{title}</p>
                    {description && (
                        <p className="mt-1 text-xs text-plum/50">{description}</p>
                    )}
                </div>
                <button
                    type="button"
                    onClick={() => onDelete(sessionId)}
                    className="shrink-0 rounded-lg p-1.5 text-plum/30 transition hover:bg-coral/10 hover:text-coral"
                    title="Delete comparison"
                >
                    <Trash2 className="h-4 w-4" />
                </button>
            </div>

            {/* Pros and Cons */}
            {items.length > 0 && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {items.map((item) => (
                        <div key={item.itemId} className="rounded-xl border border-plum/10 p-3">
                            <h3 className="text-sm font-bold text-plum">{item.itemName}</h3>
                            <div className="mt-2">
                                <p className="text-xs font-semibold text-green-700">✅ Pros</p>
                                <p className="mt-1 whitespace-pre-wrap text-xs text-plum/60">
                                    {item.pros || <span className="italic text-plum/30">No pros added.</span>}
                                </p>
                            </div>
                            <div className="mt-3">
                                <p className="text-xs font-semibold text-coral">❌ Cons</p>
                                <p className="mt-1 whitespace-pre-wrap text-xs text-plum/60">
                                    {item.cons || <span className="italic text-plum/30">No cons added.</span>}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Score table */}
            {criteria.length > 0 && items.length > 0 && (
                <div className="mt-5 overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead>
                            <tr>
                                <th className="pb-3 pr-3 text-left font-bold text-plum/40">
                                    Criteria / Weight
                                </th>
                                {items.map((item) => (
                                    <th key={item.itemId} className="px-2 pb-3 text-center font-semibold text-plum">
                                        {item.itemName}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {criteria.map((c) => (
                                <tr key={c.criterionId} className="border-t border-plum/5">
                                    <td className="py-3 pr-3 font-medium text-plum/70">
                                        {c.criterionName}
                                        {c.isPredefined && (
                                            <span className="ml-1 text-[9px] font-bold uppercase text-sunset/60">
                                                predefined
                                            </span>
                                        )}
                                        <span className="ml-1 text-orange">(×{c.weight})</span>
                                    </td>
                                    {items.map((item) => (
                                        <td key={item.itemId} className="px-2 py-3">
                                            <StarRating
                                                value={scoreLookup[item.itemId]?.[c.criterionId] ?? 0}
                                                disabled={saving}
                                                onChange={(val) =>
                                                    onScoreChange(sessionId, item.itemId, c.criterionId, val)
                                                }
                                            />
                                        </td>
                                    ))}
                                </tr>
                            ))}

                            {/* Weighted totals */}
                            <tr className="border-t-2 border-plum/10">
                                <td className="py-3 pr-3 font-bold text-plum">Weighted Total</td>
                                {totals.map((total, i) => (
                                    <td key={i} className="px-2 py-3 text-center font-extrabold text-plum">
                                        {total}
                                    </td>
                                ))}
                            </tr>
                        </tbody>
                    </table>
                </div>
            )}

            {/* Score bars */}
            {hasScores && (
                <div className="mt-4 space-y-2">
                    {ranked.map((item, idx) => (
                        <div key={item.itemId}>
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-plum">
                                    {idx + 1}. {item.itemName}
                                    {idx === 0 && item.total > 0 ? " 🏆" : ""}
                                </span>
                                <span className="font-bold text-orange">{item.total} pts</span>
                            </div>
                            <ScoreBar score={item.total} maxScore={maxTotal} />
                        </div>
                    ))}
                </div>
            )}

            {/* Final ranking */}
            <div className="mt-5 rounded-xl bg-plum/[0.03] p-4">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-plum">
                    <Trophy className="h-4 w-4 text-orange" />
                    Final Ranking
                </h3>
                {!hasScores ? (
                    <p className="text-xs text-plum/50">
                        Rate the options above to calculate their ranking.
                    </p>
                ) : (
                    <div className="space-y-2">
                        {ranked.map((item, idx) => (
                            <div
                                key={item.itemId}
                                className="flex items-center justify-between rounded-lg bg-white px-3 py-2"
                            >
                                <span className="text-xs font-semibold text-plum">
                                    {item.rank ?? idx + 1}. {item.itemName}
                                    {idx === 0 && item.total > 0 ? " 🏆" : ""}
                                </span>
                                <span className="text-xs font-bold text-orange">
                                    {item.total} points
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-plum/40">
                <span>{items.length} options</span>
                <span>·</span>
                <span>{criteria.length} criteria</span>
                <span>·</span>
                <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {createdAt ? new Date(createdAt).toLocaleDateString() : "Date unavailable"}
                </span>
                {saving && <span className="text-sunset">Saving…</span>}
            </div>
        </div>
    );
}

export default function Compare() {
    const [sessions, setSessions]   = useState([]);
    const [loading, setLoading]     = useState(true);
    const [error, setError]         = useState("");
    const [savingIds, setSavingIds] = useState(new Set());

    const loadSessions = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const res = await comparisonApi.getAll();
            setSessions(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, []);

    // eslint-disable-next-line react-hooks/set-state-in-effect
    useEffect(() => { loadSessions(); }, [loadSessions]);

    const handleScoreChange = async (sessionId, itemId, criterionId, score) => {
        // Optimistic update
        setSessions((prev) =>
            prev.map((s) => {
                if (s.sessionId !== sessionId) return s;
                const existingIdx = s.scores.findIndex(
                    (sc) => sc.itemId === itemId && sc.criterionId === criterionId
                );
                const updated = [...s.scores];
                if (existingIdx >= 0) {
                    updated[existingIdx] = { ...updated[existingIdx], score };
                } else {
                    updated.push({ itemId, criterionId, score });
                }
                return { ...s, scores: updated };
            })
        );

        setSavingIds((prev) => new Set(prev).add(sessionId));
        try {
            const res = await comparisonApi.updateScore(sessionId, itemId, criterionId, score);
            // Replace with server response (has correct ranks/totals)
            setSessions((prev) =>
                prev.map((s) => (s.sessionId === sessionId ? res.data : s))
            );
        } catch (err) {
            setError("Score save failed: " + getErrorMessage(err));
            await loadSessions(); // revert on error
        } finally {
            setSavingIds((prev) => {
                const next = new Set(prev);
                next.delete(sessionId);
                return next;
            });
        }
    };

    const handleDelete = async (sessionId) => {
        if (!window.confirm("Delete this comparison? This cannot be undone.")) return;
        try {
            await comparisonApi.delete(sessionId);
            setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
        } catch (err) {
            setError("Delete failed: " + getErrorMessage(err));
        }
    };

    return (
        <div className="space-y-8 pb-10">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-extrabold text-plum">Comparisons</h1>
                    <p className="mt-1 text-sm text-plum/50">
                        {sessions.length} comparison{sessions.length !== 1 ? "s" : ""} saved
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={loadSessions}
                        disabled={loading}
                        title="Refresh"
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-plum/10 bg-white text-plum/60 hover:text-orange disabled:opacity-50"
                    >
                        <RefreshCw className="h-4 w-4" />
                    </button>

                    <Link
                        to="/dashboard/compare/new"
                        className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange to-coral px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-orange/25 transition hover:brightness-105"
                    >
                        <Plus className="h-4 w-4" />
                        New Comparison
                    </Link>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-coral/30 bg-coral/5 p-4 text-sm text-coral">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="py-16 text-center text-sm text-plum/50">
                    Loading comparisons…
                </div>
            ) : sessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-plum/15 bg-white py-20 text-center">
                    <p className="text-4xl">⚖️</p>
                    <p className="mt-3 text-base font-semibold text-plum/50">No comparisons yet</p>
                    <p className="mt-1 text-sm text-plum/30">Compare options side by side</p>
                    <Link
                        to="/dashboard/compare/new"
                        className="mt-5 rounded-xl bg-gradient-to-r from-orange to-coral px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-105"
                    >
                        Create Comparison
                    </Link>
                </div>
            ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                    {sessions.map((session) => (
                        <CompareCard
                            key={session.sessionId}
                            session={session}
                            onScoreChange={handleScoreChange}
                            onDelete={handleDelete}
                            saving={savingIds.has(session.sessionId)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
