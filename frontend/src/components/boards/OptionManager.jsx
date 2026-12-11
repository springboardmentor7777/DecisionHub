import React, { useState } from "react";
import boardsApi from "../../api/boards";
import Button from "../common/Button";
import Card from "../common/Card";
import Input from "../common/Input";
import Alert from "../common/Alert";

const AREA =
  "w-full rounded-[10px] border border-brand-900/20 bg-white px-3 py-2 text-sm";

const OptionManager = ({ boardId, options, votesByOption, onChanged }) => {
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (request) => {
    setBusy(true);
    setError("");
    try {
      onChanged(await request());
      setDraft(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    const score =
      draft.score === "" || draft.score === null ? null : Number(draft.score);
    if (!draft.name.trim() || (score !== null && !Number.isInteger(score))) {
      setError("Enter an option name and a whole-number score.");
      return;
    }
    run(() =>
      boardsApi.updateOption(boardId, draft.id, {
        name: draft.name.trim(),
        description: draft.description,
        pros: draft.pros,
        cons: draft.cons,
        score,
      }),
    );
  };

  const remove = (option) => {
    if (!window.confirm(`Delete the option "${option.name}"?`)) return;
    run(() => boardsApi.deleteOption(boardId, option.id));
  };

  const field = (name) => (event) =>
    setDraft({ ...draft, [name]: event.target.value });

  return (
    <Card>
      <h2 className="font-display text-xl font-bold">Manage options</h2>
      <p className="mt-1 text-sm text-ink/60">
        An option with votes cannot be deleted, and a board needs at least two.
      </p>
      {error && (
        <div className="mt-3">
          <Alert type="error">{error}</Alert>
        </div>
      )}
      <ul className="mt-4 divide-y divide-brand-900/10">
        {options.map((option) => (
          <li key={option.id} className="py-3">
            {draft?.id === option.id ? (
              <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
                <Input
                  id="edit-option-name"
                  label="Option name"
                  value={draft.name}
                  maxLength={160}
                  onChange={field("name")}
                  required
                />
                <Input
                  id="edit-option-score"
                  label="Score (0-100)"
                  type="number"
                  min="0"
                  max="100"
                  value={draft.score ?? ""}
                  onChange={field("score")}
                />
                <label className="text-sm font-semibold">
                  Pros
                  <textarea
                    className={AREA}
                    rows={2}
                    maxLength={3000}
                    value={draft.pros || ""}
                    onChange={field("pros")}
                  />
                </label>
                <label className="text-sm font-semibold">
                  Cons
                  <textarea
                    className={AREA}
                    rows={2}
                    maxLength={3000}
                    value={draft.cons || ""}
                    onChange={field("cons")}
                  />
                </label>
                <div className="flex gap-2 sm:col-span-2">
                  <Button type="submit" size="sm" loading={busy}>
                    Save option
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setDraft(null);
                      setError("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{option.name}</span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setDraft({ ...option });
                      setError("");
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => remove(option)}
                    disabled={
                      busy ||
                      options.length <= 2 ||
                      Number(votesByOption?.[option.id]) > 0
                    }
                  >
                    Delete
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
};

export default OptionManager;
