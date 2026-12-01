
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trash2, ChevronLeft, CheckCircle2 } from "lucide-react";
import { comparisonApi } from "../../api/domain";

const PREDEFINED_CRITERIA = [
    { name: "Cost",        isPredefined: true },
    { name: "Benefits",    isPredefined: true },
    { name: "Risk",        isPredefined: true },
    { name: "Time",        isPredefined: true },
    { name: "Convenience", isPredefined: true },
    { name: "Quality",     isPredefined: false },
    { name: "Performance", isPredefined: false },
    { name: "Support",     isPredefined: false },
];

const createOption   = () => ({ itemName: "", pros: "", cons: "" });
const createCriterion = (name = "", isPredefined = false) => ({ criterionName: name, weight: 3, isPredefined });

function getErrorMessage(err) {
    return (
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Something went wrong. Please try again."
    );
}

export default function CompareOptions() {
    const navigate = useNavigate();

    const [submitted,  setSubmitted]  = useState(false);
    const [savedItem,  setSavedItem]  = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [apiError,   setApiError]   = useState("");

    const [form, setForm] = useState({
        title:       "",
        description: "",
        items:    [createOption(), createOption()],
        criteria: [createCriterion()],
    });

    const [errors, setErrors] = useState({});

    const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

    const setItem = (index, field, value) =>
        setForm((prev) => {
            const items = [...prev.items];
            items[index] = { ...items[index], [field]: value };
            return { ...prev, items };
        });

    const setCriterion = (index, field, value) =>
        setForm((prev) => {
            const criteria = [...prev.criteria];
            criteria[index] = { ...criteria[index], [field]: value };
            return { ...prev, criteria };
        });

    const addItem = () => {
        if (form.items.length < 5)
            setForm((prev) => ({ ...prev, items: [...prev.items, createOption()] }));
    };

    const removeItem = (index) => {
        if (form.items.length > 2)
            setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }));
    };

    const addCriteria = () => {
        if (form.criteria.length < 8)
            setForm((prev) => ({ ...prev, criteria: [...prev.criteria, createCriterion()] }));
    };

    const removeCriteria = (index) => {
        if (form.criteria.length > 1)
            setForm((prev) => ({ ...prev, criteria: prev.criteria.filter((_, i) => i !== index) }));
    };

    const addSuggestion = ({ name, isPredefined }) => {
        const exists = form.criteria.some(
            (c) => c.criterionName.trim().toLowerCase() === name.toLowerCase()
        );
        if (!exists && form.criteria.length < 8) {
            setForm((prev) => ({
                ...prev,
                criteria: [
                    ...prev.criteria.filter((c) => c.criterionName.trim()),
                    createCriterion(name, isPredefined),
                ],
            }));
        }
    };

    const validate = () => {
        const next = {};
        if (!form.title.trim()) next.title = "Title is required";

        const validItems = form.items.filter((i) => i.itemName.trim());
        if (validItems.length < 2) next.items = "Enter at least 2 option names";

        const validCriteria = form.criteria.filter((c) => c.criterionName.trim());
        if (validCriteria.length < 1) next.criteria = "Enter at least 1 criterion";

        const names = validCriteria.map((c) => c.criterionName.trim().toLowerCase());
        if (new Set(names).size !== names.length)
            next.criteria = "Please remove duplicate criteria";

        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitting || !validate()) return;

        setSubmitting(true);
        setApiError("");

        try {
            const payload = {
                title:       form.title.trim(),
                description: form.description.trim() || null,
                items: form.items
                    .filter((i) => i.itemName.trim())
                    .map((i, idx) => ({
                        itemName:  i.itemName.trim(),
                        pros:      i.pros.trim()  || null,
                        cons:      i.cons.trim()  || null,
                        sortOrder: idx,
                    })),
                criteria: form.criteria
                    .filter((c) => c.criterionName.trim())
                    .map((c, idx) => ({
                        criterionName: c.criterionName.trim(),
                        weight:        Number(c.weight) || 1,
                        isPredefined:  Boolean(c.isPredefined),
                        sortOrder:     idx,
                    })),
            };

            const response = await comparisonApi.create(payload);
            setSavedItem(response.data);
            setSubmitted(true);
        } catch (err) {
            console.error("Comparison creation failed:", err);
            setApiError(getErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const resetForm = () => {
        setSubmitted(false);
        setSavedItem(null);
        setApiError("");
        setForm({
            title: "", description: "",
            items:    [createOption(), createOption()],
            criteria: [createCriterion()],
        });
        setErrors({});
    };

    if (submitted && savedItem) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-center">
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-orange to-coral shadow-lg shadow-orange/30">
                    <CheckCircle2 className="h-10 w-10 text-white" />
                </span>

                <h2 className="mt-6 text-2xl font-extrabold text-plum">
                    Comparison Created! ⚖️
                </h2>

                <p className="mt-2 text-sm text-plum/60">
                    <span className="font-semibold text-plum">"{savedItem.title}"</span>{" "}
                    is ready for comparison.
                </p>

                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <button
                        onClick={resetForm}
                        className="rounded-xl border border-plum/12 bg-white px-5 py-2.5 text-sm font-semibold text-plum transition hover:border-plum/25"
                    >
                        Create Another
                    </button>

                    <button
                        onClick={() => navigate("/dashboard/compare")}
                        className="rounded-xl bg-gradient-to-r from-orange to-coral px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-orange/25 transition hover:brightness-105"
                    >
                        View Comparisons →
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
                    <h1 className="text-xl font-extrabold text-plum">Compare Options</h1>
                    <p className="text-xs text-plum/50">Set up a weighted side-by-side comparison</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-6">
                {/* Basic information */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-plum/40">
                        What are you comparing?
                    </h2>

                    <label className="mb-1.5 block text-sm font-medium text-plum/80">
                        Title <span className="text-coral">*</span>
                    </label>
                    <input
                        type="text"
                        value={form.title}
                        onChange={(e) => set("title", e.target.value)}
                        placeholder="e.g. Best Cloud Provider for Startups"
                        maxLength={200}
                        className="w-full rounded-xl border border-plum/10 bg-white px-4 py-3 text-sm text-plum outline-none focus:border-sunset focus:ring-2 focus:ring-sunset/20"
                    />
                    <div className="mt-1 flex justify-between">
                        {errors.title ? <p className="text-xs text-coral">{errors.title}</p> : <span />}
                        <p className="text-xs text-plum/30">{form.title.length}/200</p>
                    </div>

                    <label className="mb-1.5 mt-4 block text-sm font-medium text-plum/80">
                        Description <span className="text-xs font-normal text-plum/30">(optional)</span>
                    </label>
                    <textarea
                        value={form.description}
                        onChange={(e) => set("description", e.target.value)}
                        placeholder="Add context to help people compare..."
                        rows={2}
                        maxLength={300}
                        className="w-full resize-none rounded-xl border border-plum/10 bg-white px-4 py-3 text-sm text-plum outline-none focus:border-sunset focus:ring-2 focus:ring-sunset/20"
                    />
                </div>

                {/* Options and pros/cons */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <h2 className="mb-1 text-sm font-bold uppercase tracking-widest text-plum/40">
                        Options to Compare
                    </h2>
                    <p className="mb-4 text-xs text-plum/40">
                        Add 2–5 options with their advantages and disadvantages
                    </p>

                    <div className="space-y-5">
                        {form.items.map((item, index) => (
                            <div key={index} className="rounded-xl border border-plum/10 bg-plum/[0.02] p-4">
                                <div className="mb-3 flex items-center gap-2">
                                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange/15 text-xs font-bold text-orange">
                                        {index + 1}
                                    </span>
                                    <span className="text-sm font-semibold text-plum">Option {index + 1}</span>
                                    <button
                                        type="button"
                                        onClick={() => removeItem(index)}
                                        disabled={form.items.length <= 2}
                                        className="ml-auto text-plum/30 hover:text-coral disabled:opacity-20"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>

                                <input
                                    type="text"
                                    value={item.itemName}
                                    onChange={(e) => setItem(index, "itemName", e.target.value)}
                                    placeholder={`Option ${index + 1} — e.g. AWS`}
                                    maxLength={255}
                                    className="w-full rounded-xl border border-plum/10 bg-white px-4 py-2.5 text-sm text-plum outline-none focus:border-sunset"
                                />

                                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-green-700">
                                            ✅ Pros (Advantages)
                                        </label>
                                        <textarea
                                            value={item.pros}
                                            onChange={(e) => setItem(index, "pros", e.target.value)}
                                            placeholder="What are the advantages?"
                                            rows={3}
                                            className="w-full resize-y rounded-xl border border-plum/10 bg-white px-3 py-2 text-sm text-plum outline-none focus:border-sunset"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-coral">
                                            ❌ Cons (Disadvantages)
                                        </label>
                                        <textarea
                                            value={item.cons}
                                            onChange={(e) => setItem(index, "cons", e.target.value)}
                                            placeholder="What are the disadvantages?"
                                            rows={3}
                                            className="w-full resize-y rounded-xl border border-plum/10 bg-white px-3 py-2 text-sm text-plum outline-none focus:border-sunset"
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {errors.items && <p className="mt-2 text-xs text-coral">{errors.items}</p>}

                    {form.items.length < 5 && (
                        <button
                            type="button"
                            onClick={addItem}
                            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-plum/20 px-4 py-2.5 text-sm font-medium text-plum/50 hover:border-orange/40 hover:text-orange"
                        >
                            <Plus className="h-4 w-4" /> Add Option
                        </button>
                    )}
                </div>

                {/* Criteria */}
                <div className="rounded-2xl border border-plum/8 bg-white p-6 shadow-sm">
                    <h2 className="mb-1 text-sm font-bold uppercase tracking-widest text-plum/40">
                        Comparison Criteria
                    </h2>
                    <p className="mb-3 text-xs text-plum/40">
                        Choose factors and assign importance from 1 (low) to 5 (high).
                        The 5 predefined factors are Cost, Benefits, Risk, Time, and Convenience.
                    </p>

                    {/* Quick-add suggestions */}
                    <div className="mb-4 flex flex-wrap gap-2">
                        {PREDEFINED_CRITERIA.map((s) => {
                            const selected = form.criteria.some(
                                (c) => c.criterionName.trim().toLowerCase() === s.name.toLowerCase()
                            );
                            return (
                                <button
                                    key={s.name}
                                    type="button"
                                    onClick={() => addSuggestion(s)}
                                    disabled={selected || form.criteria.length >= 8}
                                    className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
                                        selected
                                            ? "border-orange/30 bg-orange/10 text-orange"
                                            : s.isPredefined
                                            ? "border-sunset/30 bg-sunset/5 text-sunset/80 hover:border-orange/40 hover:text-orange disabled:opacity-30"
                                            : "border-plum/10 text-plum/50 hover:border-orange/40 hover:text-orange disabled:opacity-30"
                                    }`}
                                >
                                    {s.isPredefined ? "★" : "+"} {s.name}
                                </button>
                            );
                        })}
                    </div>

                    <div className="space-y-3">
                        {form.criteria.map((criterion, index) => (
                            <div
                                key={index}
                                className="flex flex-wrap items-center gap-2 rounded-xl border border-plum/10 p-3"
                            >
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-plum/10 text-xs font-bold text-plum/60">
                                    {index + 1}
                                </span>

                                <input
                                    type="text"
                                    value={criterion.criterionName}
                                    onChange={(e) => setCriterion(index, "criterionName", e.target.value)}
                                    placeholder="Custom criterion"
                                    maxLength={100}
                                    className="min-w-0 flex-1 rounded-lg border border-plum/10 px-3 py-2 text-sm text-plum outline-none focus:border-sunset"
                                />

                                <label className="text-xs font-medium text-plum/60">Weight</label>

                                <select
                                    value={criterion.weight}
                                    onChange={(e) => setCriterion(index, "weight", Number(e.target.value))}
                                    className="rounded-lg border border-plum/10 bg-white px-2 py-2 text-sm text-plum outline-none focus:border-sunset"
                                >
                                    {[1, 2, 3, 4, 5].map((w) => (
                                        <option key={w} value={w}>{w}</option>
                                    ))}
                                </select>

                                <button
                                    type="button"
                                    onClick={() => removeCriteria(index)}
                                    disabled={form.criteria.length <= 1}
                                    className="text-plum/30 hover:text-coral disabled:opacity-20"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                    </div>

                    {errors.criteria && <p className="mt-2 text-xs text-coral">{errors.criteria}</p>}

                    {form.criteria.length < 8 && (
                        <button
                            type="button"
                            onClick={addCriteria}
                            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-plum/20 px-4 py-2.5 text-sm font-medium text-plum/50 hover:border-orange/40 hover:text-orange"
                        >
                            <Plus className="h-4 w-4" /> Add Custom Criterion
                        </button>
                    )}
                </div>

                {apiError && (
                    <div className="rounded-xl border border-coral/30 bg-coral/5 p-4 text-sm text-coral">
                        {apiError}
                    </div>
                )}

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={() => navigate("/dashboard")}
                        disabled={submitting}
                        className="rounded-xl border border-plum/12 bg-white px-6 py-3 text-sm font-semibold text-plum disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-xl bg-gradient-to-r from-orange to-coral px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-orange/25 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {submitting ? "Saving…" : "Create Comparison ⚖️"}
                    </button>
                </div>
            </form>
        </div>
    );
}
