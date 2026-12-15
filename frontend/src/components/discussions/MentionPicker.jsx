import { useEffect, useState } from "react";
import { AtSign, Search, X } from "lucide-react";
import { userApi } from "../../api/domain";
import {
    MAX_MENTIONS_PER_COMMENT,
    formatMentionSearchError,
} from "../../utils/moderation";

/**
 * Reusable @mention selector for discussion comments & replies.
 * Searches eligible users via GET /api/users/search?q=&discussionId=
 * and emits selected user objects ({ userId, fullName, role }).
 */
export default function MentionPicker({
    discussionId,
    selectedUsers = [],
    onChange,
    disabled = false,
    compact = false,
}) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const [searchError, setSearchError] = useState("");
    const [open, setOpen] = useState(false);

    useEffect(() => {
        const trimmed = query.trim();
        if (!trimmed || disabled) {
            return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            setSearching(true);
            setSearchError("");
            try {
                const { data } = await userApi.searchForMentions(trimmed, discussionId);
                if (!cancelled) {
                    const list = Array.isArray(data) ? data : [];
                    const selectedIds = new Set(selectedUsers.map((u) => Number(u.userId)));
                    setResults(list.filter((u) => !selectedIds.has(Number(u.userId))));
                    setOpen(true);
                }
            } catch (err) {
                if (!cancelled) {
                    setResults([]);
                    setSearchError(formatMentionSearchError(err));
                }
            } finally {
                if (!cancelled) setSearching(false);
            }
        }, 250);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [query, discussionId, disabled, selectedUsers]);

    const limitReached = selectedUsers.length >= MAX_MENTIONS_PER_COMMENT;

    const handleAdd = (user) => {
        if (disabled || limitReached) return;
        const alreadySelected = selectedUsers.some((u) => Number(u.userId) === Number(user.userId));
        if (alreadySelected) return;
        onChange([...selectedUsers, user]);
        setQuery("");
        setResults([]);
        setOpen(false);
    };

    const handleRemove = (userId) => {
        if (disabled) return;
        onChange(selectedUsers.filter((u) => Number(u.userId) !== Number(userId)));
    };

    return (
        <div className="space-y-1.5">
            {selectedUsers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                    {selectedUsers.map((u) => (
                        <span
                            key={u.userId}
                            className="inline-flex items-center gap-1 rounded-full border border-sunset/30 bg-sunset/10 px-2.5 py-0.5 text-[11px] font-semibold text-sunset"
                        >
                            @{u.fullName || `User #${u.userId}`}
                            {u.role && (
                                <span className="text-[10px] font-medium uppercase text-plum/50">
                                    ({u.role})
                                </span>
                            )}
                            {!disabled && (
                                <button
                                    type="button"
                                    onClick={() => handleRemove(u.userId)}
                                    className="ml-0.5 rounded-full p-0.5 hover:bg-sunset/20 hover:text-burgundy"
                                    aria-label={`Remove mention ${u.fullName || u.userId}`}
                                >
                                    <X className="h-2.5 w-2.5" />
                                </button>
                            )}
                        </span>
                    ))}
                </div>
            )}

            <div className="relative">
                <div className="relative flex items-center">
                    <AtSign className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-plum/40" />
                    <input
                        type="text"
                        value={query}
                        disabled={disabled || limitReached}
                        onChange={(e) => {
                            const val = e.target.value;
                            setQuery(val);
                            if (!val.trim()) {
                                setResults([]);
                                setSearchError("");
                                setSearching(false);
                                setOpen(false);
                            } else {
                                setOpen(true);
                            }
                        }}
                        onFocus={() => {
                            if (results.length > 0) setOpen(true);
                        }}
                        placeholder={
                            limitReached
                                ? `Maximum ${MAX_MENTIONS_PER_COMMENT} mentions reached`
                                : "Tag users or experts by name..."
                        }
                        className={`w-full rounded-lg border border-plum/12 bg-white pl-8 pr-8 text-xs text-plum placeholder:text-plum/35 outline-none focus:border-sunset disabled:opacity-50 ${
                            compact ? "py-1.5" : "py-2"
                        }`}
                    />
                    {searching && (
                        <Search className="absolute right-2.5 h-3.5 w-3.5 animate-pulse text-sunset" />
                    )}
                </div>

                {searchError && (
                    <p className="mt-1 text-[11px] text-burgundy">{searchError}</p>
                )}

                {open && query.trim() && !searching && (
                    <div className="absolute left-0 right-0 z-20 mt-1 max-h-44 overflow-y-auto rounded-xl border border-plum/15 bg-white shadow-lg">
                        {results.length === 0 ? (
                            <p className="px-3 py-2 text-[11px] text-plum/50">
                                {searchError ? "Search failed." : "No matching users found."}
                            </p>
                        ) : (
                            results.map((u) => (
                                <button
                                    key={u.userId}
                                    type="button"
                                    onClick={() => handleAdd(u)}
                                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-sunset/8"
                                >
                                    <span className="font-semibold text-plum">
                                        @{u.fullName || `User #${u.userId}`}
                                    </span>
                                    <span className="rounded-full bg-plum/6 px-2 py-0.5 text-[10px] font-bold uppercase text-plum/60">
                                        {u.role || "USER"}
                                    </span>
                                </button>
                            ))
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
