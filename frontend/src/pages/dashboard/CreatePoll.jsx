
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trash2, ChevronLeft, CheckCircle2 } from "lucide-react";
import { communityApi, decisionApi, optionApi } from "../../api/domain";

const POLL_TYPES = [
    { label: "Single Choice", value: "SINGLE_CHOICE" },
    { label: "Multiple Choice", value: "MULTIPLE_CHOICE" },
    { label: "Rating-Based", value: "RATING" },
];

const DURATIONS = [
    "1 day",
    "3 days",
    "1 week",
    "2 weeks",
    "1 month",
];

const getEndsAt = (duration) => {
    const date = new Date();
    const days = {
        "1 day": 1,
        "3 days": 3,
        "1 week": 7,
        "2 weeks": 14,
        "1 month": 30,
    };

    date.setDate(date.getDate() + days[duration]);

    const pad = (value) => String(value).padStart(2, "0");

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

export default function CreatePoll() {
    const navigate = useNavigate();

    const [submitted, setSubmitted] = useState(false);
    const [savedPoll, setSavedPoll] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [apiError, setApiError] = useState("");
    const [communities, setCommunities] = useState([]);
    const [communitiesLoading, setCommunitiesLoading] = useState(true);
    const [showNewCommunity, setShowNewCommunity] = useState(false);
    const [newCommunityName, setNewCommunityName] = useState("");
    const [creatingCommunity, setCreatingCommunity] = useState(false);

    const initialForm = {
        question: "",
        type: "SINGLE_CHOICE",
        visibility: "PUBLIC",
        duration: "",
        communityId: "",
        options: ["", ""],
    };

    const [form, setForm] = useState(initialForm);
    const [errors, setErrors] = useState({});

    useEffect(() => {
        communityApi.getAll()
            .then(({ data }) => setCommunities(Array.isArray(data) ? data : []))
            .catch(() => {})
            .finally(() => setCommunitiesLoading(false));
    }, []);

    const handleCreateCommunity = async () => {
        if (!newCommunityName.trim() || creatingCommunity) return;
        setCreatingCommunity(true);
        setApiError("");
        try {
            const { data } = await communityApi.create(newCommunityName.trim(), "");
            setCommunities((prev) => [data, ...prev]);
            set("communityId", String(data.communityId));
            setNewCommunityName("");
            setShowNewCommunity(false);
        } catch (err) {
            setApiError(err.response?.data?.message || "Could not create community.");
        } finally {
            setCreatingCommunity(false);
        }
    };

    const set = (key, value) => {
        setForm((previous) => ({ ...previous, [key]: value }));
    };

    const setOption = (index, value) => {
        setForm((previous) => {
            const options = [...previous.options];
            options[index] = value;
            return { ...previous, options };
        });
    };

    const addOption = () => {
        if (form.options.length < 6) {
            setForm((previous) => ({
                ...previous,
                options: [...previous.options, ""],
            }));
        }
    };

    const removeOption = (index) => {
        if (form.options.length > 2) {
            setForm((previous) => ({
                ...previous,
                options: previous.options.filter((_, i) => i !== index),
            }));
        }
    };

    const isRating = form.type === "RATING";

    const validate = () => {
        const validationErrors = {};

        if (!form.question.trim()) {
            validationErrors.question = "Question is required";
        } else if (form.question.trim().length > 200) {
            validationErrors.question = "Question cannot exceed 200 characters";
        }

        if (!form.duration) {
            validationErrors.duration = "Pick a duration";
        }

        if (!["PUBLIC", "PRIVATE", "ANONYMOUS"].includes(form.visibility)) {
            validationErrors.visibility = "Select a valid visibility";
        }

        if (!isRating) {
            const validOptions = form.options
                .map((option) => option.trim())
                .filter(Boolean);

            if (validOptions.length < 2) {
                validationErrors.options = "At least 2 options are required";
            }

            if (new Set(validOptions.map((option) => option.toLowerCase())).size !== validOptions.length) {
                validationErrors.options = "Duplicate options are not allowed";
            }
        }

        setErrors(validationErrors);
        return Object.keys(validationErrors).length === 0;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (submitting || !validate()) return;

        setSubmitting(true);
        setApiError("");

        try {
            const payload = {
                title: form.question.trim(),
                description: "",
                communityId: form.communityId ? Number(form.communityId) : null,
                pollType: form.type,
                visibility: form.visibility,
                endsAt: getEndsAt(form.duration),
            };

            // Step 1: Create the decision/poll in the backend.
            const decisionResponse = await decisionApi.create(payload);
            const createdPoll = decisionResponse.data;

            const decisionId = createdPoll.decisionId;

            if (!decisionId) {
                throw new Error("The backend did not return a poll ID.");
            }

            // Step 2: Save answer options for choice-based polls.
            if (!isRating) {
                const options = form.options
                    .map((option) => option.trim())
                    .filter(Boolean);

                await Promise.all(
                    options.map((option) =>
                        optionApi.add(decisionId, option)
                    )
                );
            }

            setSavedPoll({
                id: decisionId,
                question: createdPoll.title || form.question,
            });

            setSubmitted(true);
        } catch (error) {
            console.error("Poll creation failed:", error);

            const message =
                error.response?.data?.message ||
                error.response?.data?.error ||
                error.message;

            setApiError(
                message ||
                "Unable to create the poll. Please check your backend connection and try again."
            );
        } finally {
            setSubmitting(false);
        }
    };

    const resetForm = () => {
        setForm(initialForm);
        setErrors({});
        setApiError("");
        setSavedPoll(null);
        setSubmitted(false);
    };

    if (submitted) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-center">
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-coral to-sunset shadow-lg shadow-sunset/30">
                    <CheckCircle2 className="h-10 w-10 text-white" />
                </span>

                <h2 className="mt-6 text-2xl font-extrabold text-plum">
                    Poll Created! 🎉
                </h2>

                <p className="mt-2 text-sm text-plum/60">
                    <span className="font-semibold text-plum">
                        "{savedPoll?.question}"
                    </span>{" "}
                    has been saved successfully.
                </p>

                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <button
                        onClick={resetForm}
                        className="rounded-xl border border-plum/12 bg-white px-5 py-2.5 text-sm font-semibold text-plum transition hover:border-plum/25"
                    >
                        Create Another
                    </button>

                    <button
                        onClick={() => navigate("/dashboard")}
                        className="rounded-xl bg-gradient-to-r from-coral to-sunset px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-sunset/25 transition hover:brightness-105"
                    >
                        Go to Dashboard →
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-2xl pb-12">
            <div className="mb-6 flex items-center gap-3">
                <button
                    onClick={() => navigate("/dashboard")}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-plum/10 bg-white text-plum/50 transition hover:border-plum/20 hover:text-plum"
                >
                    <ChevronLeft className="h-5 w-5" />
                </button>

                <div>
                    <h1 className="text-xl font-extrabold text-plum">
                        Start a Poll
                    </h1>
                    <p className="text-xs text-plum/50">
                        Ask your community a question and collect votes
                    </p>
                </div>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-6">
                {/* Poll Question */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-plum/40">
                        Poll Question
                    </h2>

                    <div className="mb-4">
                        <label className="mb-1.5 block text-sm font-medium text-plum/80">
                            Question <span className="text-coral">*</span>
                        </label>

                        <input
                            type="text"
                            value={form.question}
                            onChange={(event) => set("question", event.target.value)}
                            placeholder="e.g. Which framework should we use for the new project?"
                            maxLength={200}
                            className="w-full rounded-xl border border-plum/10 bg-white px-4 py-3 text-sm text-plum placeholder:text-plum/30 outline-none transition focus:border-sunset focus:ring-2 focus:ring-sunset/20"
                        />

                        <div className="mt-1 flex justify-between">
                            {errors.question ? (
                                <p className="text-xs text-coral">{errors.question}</p>
                            ) : (
                                <span />
                            )}
                            <p className="text-xs text-plum/30">
                                {form.question.length}/200
                            </p>
                        </div>
                    </div>

                    {/* Poll Type */}
                    <div>
                        <label className="mb-1.5 block text-sm font-medium text-plum/80">
                            Poll Type
                        </label>

                        <div className="flex flex-wrap gap-2">
                            {POLL_TYPES.map((type) => (
                                <button
                                    key={type.value}
                                    type="button"
                                    onClick={() => set("type", type.value)}
                                    className={`rounded-lg border px-4 py-2 text-xs font-semibold transition ${
                                        form.type === type.value
                                            ? "border-sunset bg-sunset/10 text-sunset"
                                            : "border-plum/10 bg-white text-plum/60 hover:border-sunset/40 hover:text-sunset"
                                    }`}
                                >
                                    {type.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Answer Options */}
                {!isRating && (
                    <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                        <h2 className="mb-1 text-sm font-bold uppercase tracking-widest text-plum/40">
                            Answer Options
                        </h2>

                        <p className="mb-4 text-xs text-plum/40">
                            Add 2–6 choices for people to pick from
                        </p>

                        <div className="space-y-3">
                            {form.options.map((option, index) => (
                                <div key={index} className="flex items-center gap-2">
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-coral/20 to-sunset/20 text-xs font-bold text-coral">
                                        {String.fromCharCode(65 + index)}
                                    </span>

                                    <input
                                        type="text"
                                        value={option}
                                        onChange={(event) => setOption(index, event.target.value)}
                                        placeholder={`Choice ${String.fromCharCode(65 + index)}`}
                                        className="flex-1 rounded-xl border border-plum/10 bg-white px-4 py-2.5 text-sm text-plum placeholder:text-plum/30 outline-none transition focus:border-sunset focus:ring-2 focus:ring-sunset/20"
                                    />

                                    <button
                                        type="button"
                                        onClick={() => removeOption(index)}
                                        disabled={form.options.length <= 2}
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-plum/30 transition hover:bg-coral/10 hover:text-coral disabled:cursor-not-allowed disabled:opacity-20"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        {errors.options && (
                            <p className="mt-2 text-xs text-coral">
                                {errors.options}
                            </p>
                        )}

                        {form.options.length < 6 && (
                            <button
                                type="button"
                                onClick={addOption}
                                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-plum/20 px-4 py-2.5 text-sm font-medium text-plum/50 transition hover:border-sunset/40 hover:text-sunset"
                            >
                                <Plus className="h-4 w-4" />
                                Add Choice
                            </button>
                        )}
                    </div>
                )}

                {isRating && (
                    <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                        <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-plum/40">
                            Rating Poll
                        </h2>
                        <p className="text-sm text-plum/60">
                            Participants will provide a rating from 1 to 5.
                        </p>
                    </div>
                )}

                {/* Community (optional) */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-sm font-bold uppercase tracking-widest text-plum/40">
                            Community <span className="text-xs font-normal lowercase text-plum/30">(optional)</span>
                        </h2>
                        <button
                            type="button"
                            onClick={() => setShowNewCommunity((s) => !s)}
                            className="text-xs font-semibold text-sunset hover:underline"
                        >
                            {showNewCommunity ? "Cancel" : "+ New Community"}
                        </button>
                    </div>

                    {showNewCommunity ? (
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={newCommunityName}
                                onChange={(e) => setNewCommunityName(e.target.value)}
                                placeholder="Community name"
                                maxLength={150}
                                className="flex-1 rounded-xl border border-plum/10 bg-white px-4 py-2.5 text-sm text-plum placeholder:text-plum/30 outline-none focus:border-sunset focus:ring-2 focus:ring-sunset/20"
                            />
                            <button
                                type="button"
                                disabled={!newCommunityName.trim() || creatingCommunity}
                                onClick={handleCreateCommunity}
                                className="rounded-xl bg-plum px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
                            >
                                {creatingCommunity ? "Saving…" : "Create"}
                            </button>
                        </div>
                    ) : (
                        <select
                            aria-label="Community"
                            value={form.communityId}
                            onChange={(e) => set("communityId", e.target.value)}
                            disabled={communitiesLoading}
                            className="w-full rounded-xl border border-plum/10 bg-white px-4 py-2.5 text-sm text-plum outline-none focus:border-sunset focus:ring-2 focus:ring-sunset/20 disabled:opacity-60"
                        >
                            <option value="">No specific community</option>
                            {communities.map((c) => (
                                <option key={c.communityId} value={c.communityId}>
                                    {c.communityName}
                                </option>
                            ))}
                        </select>
                    )}
                </div>

                {/* Visibility */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-plum/40">
                        Poll Visibility
                    </h2>

                    <div className="flex flex-wrap gap-2">
                        {["PUBLIC", "PRIVATE", "ANONYMOUS"].map((visibility) => (
                            <button
                                key={visibility}
                                type="button"
                                onClick={() => set("visibility", visibility)}
                                className={`rounded-lg border px-4 py-2 text-xs font-semibold transition ${
                                    form.visibility === visibility
                                        ? "border-sunset bg-sunset/10 text-sunset"
                                        : "border-plum/10 bg-white text-plum/60 hover:border-sunset/40"
                                }`}
                            >
                                {visibility === "PUBLIC" ? "🌐 Public" : visibility === "PRIVATE" ? "🔒 Private" : "🕵️ Anonymous"}
                            </button>
                        ))}
                    </div>

                    <p className="mt-2 text-xs text-plum/40">
                        <strong>Public:</strong> visible to all. <strong>Private:</strong> visible only to you. <strong>Anonymous:</strong> results shown without voter identity.
                    </p>
                </div>

                {/* Duration */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-plum/40">
                        Duration
                    </h2>

                    <div className="flex flex-wrap gap-2">
                        {DURATIONS.map((duration) => (
                            <button
                                key={duration}
                                type="button"
                                onClick={() => set("duration", duration)}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                    form.duration === duration
                                        ? "border-orange bg-orange/10 text-orange"
                                        : "border-plum/10 bg-white text-plum/60 hover:border-orange/40 hover:text-orange"
                                }`}
                            >
                                {duration}
                            </button>
                        ))}
                    </div>

                    {errors.duration && (
                        <p className="mt-1.5 text-xs text-coral">
                            {errors.duration}
                        </p>
                    )}
                </div>

                {/* API Error */}
                {apiError && (
                    <div className="rounded-xl border border-coral/30 bg-coral/5 p-4 text-sm text-coral">
                        {apiError}
                    </div>
                )}

                {/* Actions */}
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={() => navigate("/dashboard")}
                        disabled={submitting}
                        className="rounded-xl border border-plum/12 bg-white px-6 py-3 text-sm font-semibold text-plum transition hover:border-plum/25 disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-xl bg-gradient-to-r from-coral to-sunset px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-sunset/25 transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {submitting ? "Creating Poll..." : "Launch Poll 🎉"}
                    </button>
                </div>
            </form>
        </div>
    );
}

