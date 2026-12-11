import React, { useCallback, useEffect, useState } from "react";
import { Plus, Settings2, Trash2, Wand2 } from "lucide-react";
import comparisonApi, { CRITERION_TYPES } from "../../api/comparison";
import Card from "../common/Card";
import Button from "../common/Button";
import Alert from "../common/Alert";
import Spinner from "../common/Spinner";

const RATING_VALUES = Array.from({ length: 10 }, (_, index) => index + 1);
const selectClass =
  "rounded-[10px] border border-brand-900/20 bg-white px-2 py-1.5 text-sm";

const BulletList = ({ items = [] }) =>
  items.length === 0 ? (
    <span className="text-ink/45">—</span>
  ) : (
    <ul className="list-disc space-y-0.5 pl-4">
      {items.map((item, index) => (
        <li key={`${item}-${index}`}>{item}</li>
      ))}
    </ul>
  );

/** Original table: used until the board owner defines comparison criteria. */
const BasicTable = ({ options, votesByOption, totalVotes }) => {
  const ranked = [...options].sort(
    (a, b) => (Number(b.score) || 0) - (Number(a.score) || 0),
  );
  return (
    <div className="overflow-x-auto rounded-xl border border-brand-900/10 bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-brand-50 text-xs uppercase tracking-wide text-ink/60">
          <tr>
            <th scope="col" className="px-4 py-3">
              Rank
            </th>
            <th scope="col" className="px-4 py-3">
              Option
            </th>
            <th scope="col" className="px-4 py-3">
              Pros
            </th>
            <th scope="col" className="px-4 py-3">
              Cons
            </th>
            <th
              scope="col"
              className="min-w-[7rem] whitespace-nowrap px-4 py-3"
            >
              Score
            </th>
            <th scope="col" className="px-4 py-3">
              Votes
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-900/10">
          {ranked.map((option, index) => {
            const votes = Number(votesByOption[option.id]) || 0;
            const percentage =
              totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
            return (
              <tr
                key={option.id}
                className={index === 0 ? "bg-marigold-50/60" : ""}
              >
                <td className="px-4 py-4 font-bold">#{index + 1}</td>
                <th scope="row" className="px-4 py-4 font-semibold text-ink">
                  {option.name}
                </th>
                <td className="max-w-56 whitespace-pre-wrap px-4 py-4 text-ink/70">
                  {option.pros || "—"}
                </td>
                <td className="max-w-56 whitespace-pre-wrap px-4 py-4 text-ink/70">
                  {option.cons || "—"}
                </td>
                <td className="min-w-[7rem] whitespace-nowrap px-4 py-4 font-semibold">
                  {Number(option.score) || 0}/100
                </td>
                <td className="px-4 py-4 tabular-nums">
                  {votes} <span className="text-ink/55">({percentage}%)</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

/** Ranked table + per-criterion breakdown built from GET /boards/{id}/comparison. */
const RankedTable = ({ comparison, votesByOption, totalVotes }) => {
  const { options, criteria } = comparison;
  return (
    <div className="space-y-5">
      <div className="overflow-x-auto rounded-xl border border-brand-900/10 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-brand-50 text-xs uppercase tracking-wide text-ink/60">
            <tr>
              <th scope="col" className="px-4 py-3">
                Rank
              </th>
              <th scope="col" className="px-4 py-3">
                Option
              </th>
              <th scope="col" className="min-w-[9rem] px-4 py-3">
                Weighted score
              </th>
              <th scope="col" className="px-4 py-3">
                Pros
              </th>
              <th scope="col" className="px-4 py-3">
                Cons
              </th>
              <th scope="col" className="px-4 py-3">
                Votes
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-900/10">
            {options.map((option) => {
              const votes = Number(votesByOption[option.optionId]) || 0;
              const percentage =
                totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
              const leading = option.rank === 1;
              return (
                <tr
                  key={option.optionId}
                  className={leading ? "bg-marigold-50/60" : ""}
                >
                  <td className="px-4 py-4 font-bold">
                    {option.rank ? `#${option.rank}` : "—"}
                  </td>
                  <th scope="row" className="px-4 py-4 font-semibold text-ink">
                    <span>{option.name}</span>
                    {leading && (
                      <span className="ml-2 inline-flex rounded-full bg-marigold-300 px-2 py-0.5 text-xs font-bold text-ink">
                        Leading
                      </span>
                    )}
                  </th>
                  <td className="px-4 py-4">
                    {option.score === null || option.score === undefined ? (
                      <span className="text-ink/55">Not rated yet</span>
                    ) : (
                      <div>
                        <span className="font-semibold tabular-nums">
                          {option.score}/100
                        </span>
                        <div
                          className="mt-1 h-1.5 w-full rounded-full bg-brand-900/10"
                          aria-hidden="true"
                        >
                          <div
                            className="h-1.5 rounded-full bg-brand-700"
                            style={{ width: `${Math.min(100, option.score)}%` }}
                          />
                        </div>
                        {!option.complete && (
                          <p className="mt-1 text-xs text-ink/55">
                            {option.ratedCriteria}/{criteria.length} factors
                            rated
                          </p>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="max-w-56 px-4 py-4 text-ink/70">
                    <BulletList items={option.pros} />
                  </td>
                  <td className="max-w-56 px-4 py-4 text-ink/70">
                    <BulletList items={option.cons} />
                  </td>
                  <td className="px-4 py-4 tabular-nums">
                    {votes} <span className="text-ink/55">({percentage}%)</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div>
        <h3 className="mb-2 font-display text-base font-bold">
          Score breakdown
        </h3>
        <div className="overflow-x-auto rounded-xl border border-brand-900/10 bg-white">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-brand-50 text-xs uppercase tracking-wide text-ink/60">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Factor
                </th>
                {options.map((option) => (
                  <th key={option.optionId} scope="col" className="px-4 py-3">
                    {option.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-900/10">
              {criteria.map((criterion) => (
                <tr key={criterion.id}>
                  <th scope="row" className="px-4 py-3 font-semibold text-ink">
                    {criterion.name}
                    <span className="block text-xs font-normal text-ink/55">
                      Weight {criterion.weight} ·{" "}
                      {CRITERION_TYPES[criterion.type]}
                    </span>
                  </th>
                  {options.map((option) => {
                    const cell = option.breakdown.find(
                      (item) => item.criterionId === criterion.id,
                    );
                    return (
                      <td
                        key={option.optionId}
                        className="px-4 py-3 tabular-nums"
                      >
                        {cell?.rating == null ? (
                          <span className="text-ink/45">—</span>
                        ) : (
                          <>
                            {cell.rating}
                            <span className="text-ink/55">/10</span>{" "}
                            <span className="text-xs text-ink/55">
                              ({cell.points} pts)
                            </span>
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-ink/55">
          Each option is rated 1–10 per factor. Score is the weighted average of
          its rated factors, where &ldquo;lower is better&rdquo; factors such as
          cost count in reverse.
        </p>
      </div>
    </div>
  );
};

/** Owner-only: define factors and rate every option against them. */
const ManagePanel = ({
  boardId,
  comparison,
  onChange,
  busy,
  setBusy,
  setError,
}) => {
  const { criteria, options } = comparison;
  const [newCriterion, setNewCriterion] = useState({
    name: "",
    weight: "5",
    type: "BENEFIT",
  });
  const [edits, setEdits] = useState({}); // { [optionId]: { [criterionId]: '' | '1'..'10' } }

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusy(false);
    }
  };

  const addCriterion = (event) => {
    event.preventDefault();
    if (!newCriterion.name.trim()) {
      setError("Enter a name for the factor.");
      return;
    }
    run(async () => {
      await comparisonApi.addCriterion(boardId, {
        name: newCriterion.name.trim(),
        weight: Number(newCriterion.weight),
        type: newCriterion.type,
      });
      setNewCriterion({ name: "", weight: "5", type: "BENEFIT" });
      await onChange();
    });
  };

  const currentRating = (option, criterionId) => {
    const edited = edits[option.optionId]?.[criterionId];
    if (edited !== undefined) return edited;
    const stored = option.breakdown.find(
      (item) => item.criterionId === criterionId,
    )?.rating;
    return stored == null ? "" : String(stored);
  };

  const setRating = (optionId, criterionId, value) =>
    setEdits((current) => ({
      ...current,
      [optionId]: { ...current[optionId], [criterionId]: value },
    }));

  const saveRatings = (option) =>
    run(async () => {
      const payload = criteria.map((criterion) => {
        const value = currentRating(option, criterion.id);
        return {
          criterionId: criterion.id,
          value: value === "" ? null : Number(value),
        };
      });
      const updated = await comparisonApi.setRatings(
        boardId,
        option.optionId,
        payload,
      );
      setEdits((current) => ({ ...current, [option.optionId]: undefined }));
      onChange(updated);
    });

  return (
    <div className="space-y-6 rounded-xl border border-brand-900/10 bg-brand-50/40 p-4 sm:p-5">
      <section aria-labelledby="factors-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="factors-heading" className="font-display text-base font-bold">
            Comparison factors
          </h3>
          <Button
            variant="outline"
            size="sm"
            icon={Wand2}
            disabled={busy}
            onClick={() =>
              run(async () => {
                await comparisonApi.addStandardCriteria(boardId);
                await onChange();
              })
            }
          >
            Add standard factors
          </Button>
        </div>
        <p className="text-xs text-ink/60">
          Standard factors are Cost, Benefits, Risk, Time and Convenience. You
          can also add your own.
        </p>

        {criteria.length > 0 && (
          <ul className="divide-y divide-brand-900/10 rounded-xl border border-brand-900/10 bg-white">
            {criteria.map((criterion) => (
              <li
                key={criterion.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm"
              >
                <div>
                  <span className="font-semibold">{criterion.name}</span>
                  <span className="ml-2 text-xs text-ink/55">
                    {CRITERION_TYPES[criterion.type]}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label
                    className="text-xs text-ink/60"
                    htmlFor={`weight-${criterion.id}`}
                  >
                    Weight
                  </label>
                  <select
                    id={`weight-${criterion.id}`}
                    className={selectClass}
                    value={criterion.weight}
                    disabled={busy}
                    onChange={(event) =>
                      run(async () => {
                        await comparisonApi.updateCriterion(
                          boardId,
                          criterion.id,
                          {
                            name: criterion.name,
                            weight: Number(event.target.value),
                            type: criterion.type,
                          },
                        );
                        await onChange();
                      })
                    }
                  >
                    {RATING_VALUES.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label={`Remove ${criterion.name}`}
                    disabled={busy}
                    className="rounded-md p-1.5 text-red-700 hover:bg-red-50 disabled:opacity-50"
                    onClick={() => {
                      if (
                        !window.confirm(
                          `Remove "${criterion.name}"? Ratings for it will be deleted.`,
                        )
                      )
                        return;
                      run(async () => {
                        await comparisonApi.removeCriterion(
                          boardId,
                          criterion.id,
                        );
                        await onChange();
                      });
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={addCriterion}
        >
          <div className="min-w-[10rem] flex-1">
            <label
              htmlFor="criterion-name"
              className="mb-1.5 block text-sm font-semibold text-ink/85"
            >
              Custom factor
            </label>
            <input
              id="criterion-name"
              value={newCriterion.name}
              maxLength={80}
              placeholder="e.g. Career growth"
              onChange={(event) =>
                setNewCriterion({ ...newCriterion, name: event.target.value })
              }
              className="h-10 w-full rounded-[10px] border border-brand-900/20 bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="criterion-type"
              className="mb-1.5 block text-sm font-semibold text-ink/85"
            >
              Type
            </label>
            <select
              id="criterion-type"
              className={`${selectClass} h-10`}
              value={newCriterion.type}
              onChange={(event) =>
                setNewCriterion({ ...newCriterion, type: event.target.value })
              }
            >
              {Object.entries(CRITERION_TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="criterion-weight"
              className="mb-1.5 block text-sm font-semibold text-ink/85"
            >
              Weight
            </label>
            <select
              id="criterion-weight"
              className={`${selectClass} h-10`}
              value={newCriterion.weight}
              onChange={(event) =>
                setNewCriterion({ ...newCriterion, weight: event.target.value })
              }
            >
              {RATING_VALUES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          <Button
            type="submit"
            size="sm"
            icon={Plus}
            disabled={busy}
            className="h-10"
          >
            Add factor
          </Button>
        </form>
      </section>

      {criteria.length > 0 && (
        <section aria-labelledby="rate-heading" className="space-y-3">
          <h3 id="rate-heading" className="font-display text-base font-bold">
            Rate options
          </h3>
          <p className="text-xs text-ink/60">
            Rate each option from 1 to 10 on every factor. Leave a factor blank
            to skip it.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            {options.map((option) => (
              <fieldset
                key={option.optionId}
                className="rounded-xl border border-brand-900/10 bg-white p-4"
              >
                <legend className="px-1 text-sm font-bold">
                  {option.name}
                </legend>
                <div className="space-y-2">
                  {criteria.map((criterion) => (
                    <div
                      key={criterion.id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <label
                        htmlFor={`rating-${option.optionId}-${criterion.id}`}
                      >
                        {criterion.name}
                      </label>
                      <select
                        id={`rating-${option.optionId}-${criterion.id}`}
                        className={selectClass}
                        value={currentRating(option, criterion.id)}
                        disabled={busy}
                        onChange={(event) =>
                          setRating(
                            option.optionId,
                            criterion.id,
                            event.target.value,
                          )
                        }
                      >
                        <option value="">—</option>
                        {RATING_VALUES.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
                <Button
                  size="sm"
                  className="mt-3"
                  disabled={busy}
                  onClick={() => saveRatings(option)}
                >
                  Save ratings
                </Button>
              </fieldset>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

const ComparisonTable = ({
  boardId,
  isOwner = false,
  options = [],
  votesByOption = {},
  totalVotes = 0,
}) => {
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [managing, setManaging] = useState(false);

  // Accepts a ready ComparisonResponse (from a ratings save) or reloads from the server.
  const refresh = useCallback(
    async (loaded) => {
      try {
        setComparison(loaded || (await comparisonApi.get(boardId)));
      } catch (loadError) {
        setError(loadError.message);
      }
    },
    [boardId],
  );

  // Reload when the owner adds an option so the new option shows up for rating.
  useEffect(() => {
    let active = true;
    setLoading(true);
    comparisonApi
      .get(boardId)
      .then((data) => {
        if (active) setComparison(data);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [boardId, options.length]);

  const hasCriteria = (comparison?.criteria?.length || 0) > 0;

  return (
    <Card className="w-full" padding="p-5 sm:p-6">
      <section aria-labelledby="comparison-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="comparison-heading"
            className="font-display text-xl font-bold"
          >
            Compare options
          </h2>
          {isOwner && comparison && (
            <Button
              variant="outline"
              size="sm"
              icon={Settings2}
              onClick={() => setManaging((open) => !open)}
              aria-expanded={managing}
            >
              {managing ? "Hide comparison setup" : "Set up comparison"}
            </Button>
          )}
        </div>

        {error && <Alert type="error">{error}</Alert>}
        {loading && !comparison && (
          <div className="flex justify-center py-6">
            <Spinner className="text-brand-700" />
          </div>
        )}

        {isOwner && managing && comparison && (
          <ManagePanel
            boardId={boardId}
            comparison={comparison}
            onChange={refresh}
            busy={busy}
            setBusy={setBusy}
            setError={setError}
          />
        )}

        {comparison &&
          (hasCriteria ? (
            <RankedTable
              comparison={comparison}
              votesByOption={votesByOption}
              totalVotes={totalVotes}
            />
          ) : (
            <>
              <BasicTable
                options={options}
                votesByOption={votesByOption}
                totalVotes={totalVotes}
              />
              <p className="text-xs text-ink/55">
                {isOwner
                  ? "Add comparison factors such as cost, risk and time to rank these options by weighted score."
                  : "The board owner has not added weighted comparison factors yet."}
              </p>
            </>
          ))}
        {!comparison && !loading && error && (
          <BasicTable
            options={options}
            votesByOption={votesByOption}
            totalVotes={totalVotes}
          />
        )}
        <p className="text-xs text-ink/55">
          Vote percentages are based on {totalVotes} total votes.
        </p>
      </section>
    </Card>
  );
};

export default ComparisonTable;
