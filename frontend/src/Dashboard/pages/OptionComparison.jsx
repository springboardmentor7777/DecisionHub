import { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  GitCompareArrows,
  Plus,
  Trash2,
} from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import {
  createDecisionBoard,
  getDecisionComparison,
  replaceDecisionFactors,
  saveOptionScores,
} from "../../services/decisionApi.js";

const categories = [
  "Career",
  "Education",
  "Technology",
  "Travel",
  "Finance",
  "Lifestyle",
];

const defaultFactors = [
  { name: "Cost", weight: 20 },
  { name: "Benefits", weight: 25 },
  { name: "Risk", weight: 20 },
  { name: "Time", weight: 15 },
  { name: "Convenience", weight: 20 },
];

function OptionComparison() {
  const { token } = useAuth();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Technology");
  const [optionNames, setOptionNames] = useState(["", ""]);
  const [comparison, setComparison] = useState(null);
  const [factors, setFactors] = useState([]);
  const [scores, setScores] = useState({});
  const [results, setResults] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function updateOption(index, value) {
    setOptionNames((current) =>
      current.map((name, optionIndex) => optionIndex === index ? value : name),
    );
    setMessage("");
  }

  async function handleContinue(event) {
    event.preventDefault();
    const validOptions = optionNames.map((name) => name.trim());
    if (!title.trim()) {
      setMessage("Enter a comparison title.");
      return;
    }
    if (validOptions.length < 2 || validOptions.some((name) => !name)) {
      setMessage("Enter a name for at least two options.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      let board = comparison;
      if (!board) {
        board = await createDecisionBoard(token, {
          title: title.trim(),
          description: "",
          category,
          visibility: "PRIVATE",
          options: validOptions.map((optionTitle) => ({
            title: optionTitle,
            description: "",
            pros: "",
            cons: "",
            estimatedCost: null,
            benefits: "",
            risks: "",
          })),
        });
        setComparison(board);
      }

      const savedFactors = await replaceDecisionFactors(
        token,
        board.id,
        defaultFactors.map((factor) => ({ ...factor })),
      );
      setFactors(savedFactors);
      setScores({});
      setResults(null);
    } catch (error) {
      setMessage(
        comparison
          ? error.message
          : `Could not save the comparison. ${error.message}`,
      );
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  async function handleSaveScores() {
    const scoreRequests = [];
    for (const option of comparison.options) {
      const optionScores = [];
      for (const factor of factors) {
        const value = scores[`${option.id}-${factor.id}`];
        if (value === undefined || value === "") {
          setMessage("Enter a score from 0 to 100 for every option and factor.");
          return;
        }
        const score = Number(value);
        if (!Number.isFinite(score) || score < 0 || score > 100) {
          setMessage("Scores must be between 0 and 100.");
          return;
        }
        optionScores.push({ factorId: factor.id, score });
      }
      scoreRequests.push({ optionId: option.id, scores: optionScores });
    }

    setBusy(true);
    setMessage("");
    try {
      await Promise.all(scoreRequests.map(({ optionId, scores: optionScoreList }) =>
        saveOptionScores(token, comparison.id, optionId, optionScoreList),
      ));
      setResults(await getDecisionComparison(token, comparison.id));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  function startNewComparison() {
    setTitle("");
    setCategory("Technology");
    setOptionNames(["", ""]);
    setComparison(null);
    setFactors([]);
    setScores({});
    setResults(null);
    setMessage("");
  }

  if (comparison && factors.length > 0) {
    return (
      <section className="min-h-full space-y-7 pb-8">
        <div className="rounded-3xl bg-gradient-to-br from-indigo-700 via-violet-700 to-purple-600 p-7 text-white shadow-xl sm:p-9">
          <div className="flex items-center gap-2 text-sm text-violet-100">
            <GitCompareArrows size={17} />
            SAVED COMPARISON
          </div>
          <h1 className="mt-3 text-3xl font-bold">{comparison.title}</h1>
          <p className="mt-2 text-sm text-violet-100">
            Score each option from 0 to 100. Your weighted ranking is saved and calculated by the backend.
          </p>
        </div>

        <div className="space-y-4">
          {comparison.options.map((option) => (
            <article key={option.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">{option.title}</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {factors.map((factor) => {
                  const key = `${option.id}-${factor.id}`;
                  return (
                    <label key={factor.id} className="text-sm font-medium text-slate-700">
                      {factor.name} <span className="text-slate-400">({factor.weight} weight)</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={scores[key] ?? ""}
                        onChange={(event) => {
                          setScores((current) => ({ ...current, [key]: event.target.value }));
                          setMessage("");
                        }}
                        className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
                        placeholder="0–100"
                      />
                    </label>
                  );
                })}
              </div>
            </article>
          ))}
        </div>

        {message && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {message}
          </p>
        )}

        <button
          type="button"
          onClick={handleSaveScores}
          disabled={busy}
          className="rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Saving scores..." : "Save scores and compare"}
        </button>

        {results && (
          <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="text-emerald-600" size={24} />
              <div>
                <h2 className="text-xl font-bold text-slate-900">Comparison ranking</h2>
                <p className="text-sm text-slate-500">Highest weighted score ranks first.</p>
              </div>
            </div>
            <ol className="mt-5 space-y-3">
              {results.ranking.map((item, index) => (
                <li key={item.optionId} className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4">
                  <span className="font-semibold text-slate-800">
                    {index + 1}. {item.title}
                  </span>
                  <span className="font-bold text-violet-700">
                    {Number(item.weightedScore).toFixed(2)}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <button
          type="button"
          onClick={startNewComparison}
          className="rounded-xl border border-slate-200 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Start another comparison
        </button>
      </section>
    );
  }

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-5 rounded-3xl bg-gradient-to-br from-indigo-700 via-violet-700 to-purple-600 p-7 text-white shadow-xl sm:p-9">
        <div>
          <div className="flex items-center gap-2 text-sm text-violet-100">
            <GitCompareArrows size={17} />
            WORKSPACE / COMPARISON
          </div>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Compare Options</h1>
          <p className="mt-2 max-w-lg text-sm leading-6 text-violet-100">
            Create a comparison, score each alternative, and see the weighted ranking.
          </p>
        </div>
      </div>

      <form onSubmit={handleContinue} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block text-sm font-semibold text-slate-700">
          Comparison title
          <input
            required
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
            placeholder="e.g. Choosing my next laptop"
          />
        </label>

        <label className="block text-sm font-semibold text-slate-700">
          Category
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
          >
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>

        <div className="space-y-4">
          <div>
            <h2 className="font-bold text-slate-900">Options to compare</h2>
            <p className="mt-1 text-sm text-slate-500">Add at least two alternatives.</p>
          </div>
          {optionNames.map((name, index) => (
            <div key={index} className="flex gap-3">
              <label className="flex-1 text-sm font-medium text-slate-700">
                Option {index + 1}
                <input
                  required
                  maxLength={200}
                  value={name}
                  onChange={(event) => updateOption(index, event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
                  placeholder={`Enter option ${index + 1}`}
                />
              </label>
              {optionNames.length > 2 && (
                <button
                  type="button"
                  aria-label={`Remove option ${index + 1}`}
                  onClick={() => setOptionNames((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                  className="mt-7 rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={18} />
                </button>
              )}
            </div>
          ))}
          {optionNames.length < 30 && (
            <button
              type="button"
              onClick={() => setOptionNames((current) => [...current, ""])}
              className="inline-flex items-center gap-2 rounded-xl border border-dashed border-violet-300 px-4 py-3 text-sm font-semibold text-violet-700 hover:bg-violet-50"
            >
              <Plus size={17} />
              Add another option
            </button>
          )}
        </div>

        <div className="rounded-2xl bg-violet-50 p-4 text-sm text-violet-800">
          Default factors: Cost (20), Benefits (25), Risk (20), Time (15), and Convenience (20).
        </div>

        {message && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Saving comparison..." : "Create and score options"}
          {!busy && <ArrowUpRight size={17} />}
        </button>
      </form>
    </section>
  );
}

export default OptionComparison;
