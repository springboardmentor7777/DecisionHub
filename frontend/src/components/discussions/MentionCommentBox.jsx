import { useEffect, useRef, useState } from "react";
import { AtSign, Search } from "lucide-react";
import { userApi } from "../../api/domain";
import {
    MAX_MENTIONS_PER_COMMENT,
    findActiveMentionToken,
    formatMentionSearchError,
} from "../../utils/moderation";
import MentionPicker from "./MentionPicker";

/**
 * Comment/reply textarea with inline `@` mention autocomplete plus chip selector.
 * Typing `@<query>` inside the textarea queries GET /api/users/search?q=&discussionId=
 * and inserts the selected mention while updating `selectedMentions` (`mentionedUserIds`).
 */
export default function MentionCommentBox({
    discussionId,
    value,
    onChange,
    selectedMentions = [],
    onMentionsChange,
    placeholder = "Share your response, suggestion, or advice...",
    rows = 2,
    maxLength = 2000,
    disabled = false,
    textareaClassName = "w-full resize-none rounded-xl border border-plum/12 bg-ivory/40 px-3.5 py-2.5 text-xs text-plum outline-none focus:border-sunset",
    compactPicker = false,
}) {
    const textareaRef = useRef(null);
    const [activeToken, setActiveToken] = useState(null);
    const [inlineResults, setInlineResults] = useState([]);
    const [inlineSearching, setInlineSearching] = useState(false);
    const [inlineError, setInlineError] = useState("");
    const [highlightIndex, setHighlightIndex] = useState(0);

    const limitReached = selectedMentions.length >= MAX_MENTIONS_PER_COMMENT;
    const activeQuery = activeToken?.query?.trim() || "";

    useEffect(() => {
        if (!activeToken || !activeQuery || disabled || limitReached) {
            return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            setInlineSearching(true);
            setInlineError("");
            try {
                const { data } = await userApi.searchForMentions(activeQuery, discussionId);
                if (!cancelled) {
                    const list = Array.isArray(data) ? data : [];
                    const selectedIds = new Set(selectedMentions.map((u) => Number(u.userId)));
                    const filtered = list.filter((u) => !selectedIds.has(Number(u.userId)));
                    setInlineResults(filtered);
                    setHighlightIndex(0);
                }
            } catch (err) {
                if (!cancelled) {
                    setInlineResults([]);
                    setInlineError(formatMentionSearchError(err));
                }
            } finally {
                if (!cancelled) setInlineSearching(false);
            }
        }, 200);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [activeToken, activeQuery, discussionId, disabled, limitReached, selectedMentions]);

    const syncTokenFromInput = (nextText, cursorPos) => {
        const token = findActiveMentionToken(nextText, cursorPos);
        setActiveToken(token);
        if (!token || !token.query.trim()) {
            setInlineResults([]);
            setInlineError("");
            setInlineSearching(false);
        }
    };

    const handleSelectInlineUser = (user) => {
        if (!activeToken || disabled || limitReached) return;

        const alreadySelected = selectedMentions.some(
            (m) => Number(m.userId) === Number(user.userId)
        );
        if (!alreadySelected) {
            onMentionsChange?.([...selectedMentions, user]);
        }

        const displayName = user.fullName || `User${user.userId}`;
        const insertion = `@${displayName} `;
        const nextText =
            value.slice(0, activeToken.start) + insertion + value.slice(activeToken.end);
        const nextCursor = activeToken.start + insertion.length;

        onChange?.(nextText);
        setActiveToken(null);
        setInlineResults([]);
        setInlineError("");

        requestAnimationFrame(() => {
            if (textareaRef.current) {
                textareaRef.current.focus();
                textareaRef.current.setSelectionRange(nextCursor, nextCursor);
            }
        });
    };

    const handleKeyDown = (e) => {
        if (!activeToken || inlineResults.length === 0) {
            if (activeToken && e.key === "Escape") {
                setActiveToken(null);
            }
            return;
        }

        if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlightIndex((i) => (i + 1) % inlineResults.length);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlightIndex((i) => (i - 1 + inlineResults.length) % inlineResults.length);
        } else if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            const chosen = inlineResults[highlightIndex] || inlineResults[0];
            if (chosen) handleSelectInlineUser(chosen);
        } else if (e.key === "Escape") {
            setActiveToken(null);
        }
    };

    return (
        <div className="space-y-2">
            <div className="relative">
                <textarea
                    ref={textareaRef}
                    rows={rows}
                    value={value}
                    disabled={disabled}
                    maxLength={maxLength}
                    placeholder={placeholder}
                    className={textareaClassName}
                    onChange={(e) => {
                        const nextVal = e.target.value;
                        onChange?.(nextVal);
                        syncTokenFromInput(nextVal, e.target.selectionStart);
                    }}
                    onClick={(e) => syncTokenFromInput(value, e.target.selectionStart)}
                    onKeyUp={(e) => {
                        if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
                            syncTokenFromInput(value, e.target.selectionStart);
                        }
                    }}
                    onKeyDown={handleKeyDown}
                />

                {activeToken && !disabled && (
                    <div className="absolute left-0 right-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-plum/15 bg-white shadow-xl">
                        <div className="flex items-center justify-between border-b border-plum/8 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-plum/45">
                            <span className="inline-flex items-center gap-1">
                                <AtSign className="h-3 w-3 text-sunset" />
                                Tag user
                            </span>
                            {inlineSearching && (
                                <Search className="h-3 w-3 animate-pulse text-sunset" />
                            )}
                        </div>

                        {limitReached ? (
                            <p className="px-3 py-2 text-[11px] text-plum/50">
                                Maximum {MAX_MENTIONS_PER_COMMENT} mentions reached.
                            </p>
                        ) : !activeQuery ? (
                            <p className="px-3 py-2 text-[11px] text-plum/50">
                                Type a user&apos;s name after <span className="font-semibold text-sunset">@</span> to search...
                            </p>
                        ) : inlineError ? (
                            <p className="px-3 py-2 text-[11px] text-burgundy">{inlineError}</p>
                        ) : inlineSearching ? (
                            <p className="px-3 py-2 text-[11px] text-plum/50">Searching users...</p>
                        ) : inlineResults.length === 0 ? (
                            <p className="px-3 py-2 text-[11px] text-plum/50">
                                No matching users found for &ldquo;{activeQuery}&rdquo;.
                            </p>
                        ) : (
                            inlineResults.map((u, idx) => (
                                <button
                                    key={u.userId}
                                    type="button"
                                    onMouseDown={(e) => {
                                        e.preventDefault();
                                        handleSelectInlineUser(u);
                                    }}
                                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition ${
                                        idx === highlightIndex
                                            ? "bg-sunset/12 text-plum"
                                            : "hover:bg-sunset/8 text-plum"
                                    }`}
                                >
                                    <span className="font-semibold">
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

            <MentionPicker
                discussionId={discussionId}
                selectedUsers={selectedMentions}
                onChange={onMentionsChange}
                disabled={disabled}
                compact={compactPicker}
            />
        </div>
    );
}
