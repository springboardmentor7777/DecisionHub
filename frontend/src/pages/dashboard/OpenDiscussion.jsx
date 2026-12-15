import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, CheckCircle2, Tag, X, Sparkles, MessageSquare, Lightbulb, Users } from "lucide-react";
import { communityApi, discussionApi } from "../../api/domain";

const CATEGORIES = ["Tech", "Social", "Work", "Lifestyle", "Education", "Finance", "Health", "Other"];
const TAG_SUGGESTIONS = ["advice", "opinion", "help", "career", "tools", "team", "productivity", "learning"];

const DISCUSSION_TYPES = [
    { value: "DISCUSSION", label: "Discussion", desc: "Open topic for community debate", icon: MessageSquare },
    { value: "ADVICE", label: "Advice", desc: "Seeking or sharing practical guidance", icon: Sparkles },
    { value: "SUGGESTION", label: "Suggestion", desc: "Propose an idea or improvement", icon: Lightbulb },
];

export default function OpenDiscussion() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const initialCommunityId = searchParams.get("communityId") || "";
    const [submitted, setSubmitted] = useState(false);
    const [savedItem, setSavedItem] = useState(null);
    const [tagInput, setTagInput] = useState("");
    const [communities, setCommunities] = useState([]);
    const [form, setForm] = useState({
        title: "",
        body: "",
        category: "",
        communityId: initialCommunityId,
        discussionType: "DISCUSSION",
        expertAdvice: false,
        tags: [],
    });
    const [errors, setErrors] = useState({});

    useEffect(() => {
        let cancelled = false;
        communityApi.getAll()
            .then(({ data }) => {
                if (!cancelled && Array.isArray(data)) {
                    setCommunities(data);
                }
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, []);

    const set = (key, val) => setForm((p) => ({ ...p, [key]: val }));

    const addTag = (tag) => {
        const t = tag.trim().toLowerCase();
        if (t && !form.tags.includes(t) && form.tags.length < 5)
            setForm((p) => ({ ...p, tags: [...p.tags, t] }));
        setTagInput("");
    };

    const removeTag = (t) => setForm((p) => ({ ...p, tags: p.tags.filter((x) => x !== t) }));

    const handleTagKey = (e) => {
        if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            addTag(tagInput);
        }
    };

    const validate = () => {
        const e = {};
        if (!form.title.trim()) e.title = "Title is required";
        if (!form.body.trim()) e.body = "Discussion body is required";
        if (!form.category) e.category = "Pick a category";
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const [submitting, setSubmitting] = useState(false);
    const [apiError, setApiError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validate() || submitting) return;
        setSubmitting(true);
        setApiError("");
        try {
            const { data } = await discussionApi.create({
                title: form.title.trim(),
                body: form.body.trim(),
                category: form.category,
                communityId: form.communityId ? Number(form.communityId) : null,
                discussionType: form.discussionType,
                expertAdvice: form.expertAdvice,
                tags: form.tags,
            });
            setSavedItem(data);
            setSubmitted(true);
        } catch (err) {
            setApiError(err.response?.data?.message || err.message || "Something went wrong.");
        } finally {
            setSubmitting(false);
        }
    };

    if (submitted) return (
        <div className="flex flex-col items-center justify-center py-20 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-burgundy to-plum shadow-lg shadow-plum/30">
                <CheckCircle2 className="h-10 w-10 text-white" />
            </span>
            <h2 className="mt-6 text-2xl font-extrabold text-plum">Discussion Started! 💬</h2>
            <p className="mt-2 text-sm text-plum/60">
                <span className="font-semibold text-plum">"{savedItem.title}"</span> is open for replies.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
                <button
                    onClick={() => {
                        setSubmitted(false);
                        setForm({
                            title: "",
                            body: "",
                            category: "",
                            communityId: initialCommunityId,
                            discussionType: "DISCUSSION",
                            expertAdvice: false,
                            tags: [],
                        });
                        setErrors({});
                        setTagInput("");
                        setApiError("");
                    }}
                    className="rounded-xl border border-plum/12 bg-white px-5 py-2.5 text-sm font-semibold text-plum transition hover:border-plum/25"
                >
                    Start Another
                </button>
                {savedItem?.communityId && (
                    <button
                        onClick={() => navigate(`/dashboard/communities/${savedItem.communityId}`)}
                        className="rounded-xl border border-sunset/30 bg-sunset/10 px-5 py-2.5 text-sm font-semibold text-sunset transition hover:bg-sunset/20"
                    >
                        Back to Community
                    </button>
                )}
                <button
                    onClick={() => navigate("/dashboard/discuss")}
                    className="rounded-xl bg-gradient-to-r from-burgundy to-plum px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-plum/25 transition hover:brightness-110"
                >
                    View Discussions →
                </button>
            </div>
        </div>
    );

    return (
        <div className="mx-auto max-w-2xl pb-12">
            <div className="mb-6 flex items-center gap-3">
                <button
                    onClick={() => navigate("/dashboard/discuss")}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-plum/10 bg-white text-plum/50 transition hover:border-plum/20 hover:text-plum"
                >
                    <ChevronLeft className="h-5 w-5" />
                </button>
                <div>
                    <h1 className="text-xl font-extrabold text-plum">Open a Discussion</h1>
                    <p className="text-xs text-plum/50">Share a topic, ask for advice, or propose a suggestion</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-6">
                {/* Discussion Type */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-plum/40">Post Type</h2>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                        {DISCUSSION_TYPES.map((item) => {
                            const Icon = item.icon;
                            const active = form.discussionType === item.value;
                            return (
                                <button
                                    key={item.value}
                                    type="button"
                                    onClick={() => set("discussionType", item.value)}
                                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                                        active
                                            ? "border-sunset bg-sunset/8 text-plum shadow-xs"
                                            : "border-plum/10 bg-white text-plum/70 hover:border-sunset/40"
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <Icon className={`h-4 w-4 ${active ? "text-sunset" : "text-plum/40"}`} />
                                        <span className="text-xs font-bold">{item.label}</span>
                                    </div>
                                    <span className="mt-1 text-[11px] text-plum/50">{item.desc}</span>
                                </button>
                            );
                        })}
                    </div>

                    <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-xl border border-plum/10 bg-ivory/60 px-3.5 py-2.5">
                        <input
                            type="checkbox"
                            checked={form.expertAdvice}
                            onChange={(e) => set("expertAdvice", e.target.checked)}
                            className="h-4 w-4 rounded accent-sunset"
                        />
                        <span className="text-xs font-medium text-plum">
                            Tag this post as <span className="font-bold text-sunset">Expert Advice</span>
                        </span>
                    </label>
                </div>

                {/* Community Scope */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <div className="mb-2 flex items-center gap-2">
                        <Users className="h-4 w-4 text-sunset" />
                        <h2 className="text-sm font-bold uppercase tracking-widest text-plum/40">Community (Optional)</h2>
                    </div>
                    <p className="mb-3 text-xs text-plum/50">
                        Post globally for all users or scope this discussion inside a specific community.
                    </p>
                    <select
                        aria-label="Select community"
                        value={form.communityId}
                        onChange={(e) => set("communityId", e.target.value)}
                        className="w-full rounded-xl border border-plum/12 bg-white px-3.5 py-2.5 text-sm text-plum outline-none transition focus:border-sunset focus:ring-2 focus:ring-sunset/20"
                    >
                        <option value="">Global (All Platform Users)</option>
                        {communities.map((c) => (
                            <option key={c.communityId} value={String(c.communityId)}>
                                {c.communityName} ({c.category || "General"})
                                {c.requiresApproval ? " — Approval Required" : ""}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Title + Body */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-plum/40">Discussion</h2>

                    <div className="mb-4">
                        <label className="mb-1.5 block text-sm font-medium text-plum/80">Title <span className="text-coral">*</span></label>
                        <input
                            type="text"
                            value={form.title}
                            onChange={(e) => set("title", e.target.value)}
                            placeholder="e.g. Is React still the best choice in 2025?"
                            maxLength={120}
                            className="w-full rounded-xl border border-plum/10 bg-white px-4 py-3 text-sm text-plum placeholder:text-plum/30 outline-none transition focus:border-sunset focus:ring-2 focus:ring-sunset/20"
                        />
                        <div className="mt-1 flex justify-between">
                            {errors.title ? <p className="text-xs text-coral">{errors.title}</p> : <span />}
                            <p className="text-xs text-plum/30">{form.title.length}/120</p>
                        </div>
                    </div>

                    <div>
                        <label className="mb-1.5 block text-sm font-medium text-plum/80">What's on your mind? <span className="text-coral">*</span></label>
                        <textarea
                            value={form.body}
                            onChange={(e) => set("body", e.target.value)}
                            placeholder="Share your thoughts, context, or question in detail…"
                            rows={5}
                            maxLength={1000}
                            className="w-full resize-none rounded-xl border border-plum/10 bg-white px-4 py-3 text-sm text-plum placeholder:text-plum/30 outline-none transition focus:border-sunset focus:ring-2 focus:ring-sunset/20"
                        />
                        <div className="mt-1 flex justify-between">
                            {errors.body ? <p className="text-xs text-coral">{errors.body}</p> : <span />}
                            <p className="text-xs text-plum/30">{form.body.length}/1000</p>
                        </div>
                    </div>
                </div>

                {/* Category */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-plum/40">Category <span className="text-coral">*</span></h2>
                    <div className="flex flex-wrap gap-2">
                        {CATEGORIES.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => set("category", cat)}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                    form.category === cat
                                        ? "border-sunset bg-sunset/10 text-sunset"
                                        : "border-plum/10 bg-white text-plum/60 hover:border-sunset/40 hover:text-sunset"
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                    {errors.category && <p className="mt-1.5 text-xs text-coral">{errors.category}</p>}
                </div>

                {/* Tags */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <h2 className="mb-1 text-sm font-bold uppercase tracking-widest text-plum/40">Tags</h2>
                    <p className="mb-3 text-xs text-plum/40">Add up to 5 tags to help people find your discussion</p>

                    <div className="mb-3 flex flex-wrap gap-2">
                        {TAG_SUGGESTIONS.map((s) => (
                            <button
                                key={s}
                                type="button"
                                onClick={() => addTag(s)}
                                disabled={form.tags.includes(s) || form.tags.length >= 5}
                                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                                    form.tags.includes(s)
                                        ? "border-plum/20 bg-plum/8 text-plum/40 cursor-default"
                                        : "border-plum/10 text-plum/50 hover:border-sunset/40 hover:text-sunset disabled:opacity-30"
                                }`}
                            >
                                #{s}
                            </button>
                        ))}
                    </div>

                    {form.tags.length > 0 && (
                        <div className="mb-3 flex flex-wrap gap-2">
                            {form.tags.map((t) => (
                                <span key={t} className="flex items-center gap-1 rounded-full bg-sunset/10 px-3 py-1 text-xs font-semibold text-sunset">
                                    #{t}
                                    <button type="button" onClick={() => removeTag(t)} className="ml-0.5 hover:text-coral">
                                        <X className="h-3 w-3" />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="relative">
                        <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-plum/30" />
                        <input
                            type="text"
                            value={tagInput}
                            onChange={(e) => setTagInput(e.target.value)}
                            onKeyDown={handleTagKey}
                            placeholder="Type a tag and press Enter…"
                            disabled={form.tags.length >= 5}
                            className="w-full rounded-xl border border-plum/10 bg-white py-2.5 pl-9 pr-4 text-sm text-plum placeholder:text-plum/30 outline-none transition focus:border-sunset focus:ring-2 focus:ring-sunset/20 disabled:opacity-40"
                        />
                    </div>
                </div>

                {apiError && (
                    <div className="rounded-xl border border-coral/20 bg-coral/5 p-4 text-sm text-coral">{apiError}</div>
                )}

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={() => navigate("/dashboard/discuss")}
                        disabled={submitting}
                        className="rounded-xl border border-plum/12 bg-white px-6 py-3 text-sm font-semibold text-plum transition hover:border-plum/25 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-xl bg-gradient-to-r from-burgundy to-plum px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-plum/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {submitting ? "Posting..." : "Post Discussion 💬"}
                    </button>
                </div>
            </form>
        </div>
    );
}