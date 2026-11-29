
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDecisionContext } from '../context/DecisionContext'

const defaultCriteria = [
    'Cost',
    'Benefits',
    'Risk',
    'Time',
    'Convenience',
    'Performance',
    'Ease of Use',
    'Scalability',
]

function OptionComparison() {
    const {
        decisions,
        criteria,
        setCriteria,
        evaluations,
        setEvaluations,
    } = useDecisionContext()

    const [decisionId, setDecisionId] = useState('')
    const [selectedOptions, setSelectedOptions] = useState([])
    const [customCriterion, setCustomCriterion] = useState('')
    const [error, setError] = useState('')

    const selectedDecision = decisions.find(
        (decision) => String(decision.id) === decisionId
    )

    const options = selectedDecision?.options || []

    const changeDecision = (event) => {
        setDecisionId(event.target.value)
        setSelectedOptions([])
        setError('')
    }

    const toggleOption = (option) => {
        setSelectedOptions((previous) =>
            previous.includes(option)
                ? previous.filter((item) => item !== option)
                : [...previous, option]
        )
    }

    const addCriterion = () => {
        const name = customCriterion.trim()

        if (!name) {
            setError('Please enter a criterion name.')
            return
        }

        if (
            criteria.some(
                (item) => item.toLowerCase() === name.toLowerCase()
            )
        ) {
            setError('This criterion already exists.')
            return
        }

        setCriteria((previous) => [...previous, name])
        setCustomCriterion('')
        setError('')
    }

    const removeCriterion = (criterion) => {
        setCriteria((previous) =>
            previous.filter((item) => item !== criterion)
        )

        setEvaluations((previous) => {
            const updated = {}

            Object.entries(previous).forEach(([key, value]) => {
                const ratings = { ...value.ratings }
                delete ratings[criterion]

                updated[key] = {
                    ...value,
                    ratings,
                }
            })

            return updated
        })
    }

    const getEvaluation = (option) => {
        const key = JSON.stringify([decisionId, option])

        return evaluations[key] || {
            ratings: {},
            pros: '',
            cons: '',
        }
    }

    const updateRating = (option, criterion, value) => {
        const key = JSON.stringify([decisionId, option])

        setEvaluations((previous) => {
            const current = previous[key] || {
                ratings: {},
                pros: '',
                cons: '',
            }

            return {
                ...previous,
                [key]: {
                    ...current,
                    ratings: {
                        ...current.ratings,
                        [criterion]: value === '' ? '' : Number(value),
                    },
                },
            }
        })
    }

    const updateNotes = (option, field, value) => {
        const key = JSON.stringify([decisionId, option])

        setEvaluations((previous) => ({
            ...previous,
            [key]: {
                ratings: {},
                pros: '',
                cons: '',
                ...previous[key],
                [field]: value,
            },
        }))
    }

    const getScore = (option) => {
        const evaluation = getEvaluation(option)

        return criteria.reduce(
            (total, criterion) =>
                total + Number(evaluation.ratings[criterion] || 0),
            0
        )
    }

    const maxScore = criteria.length * 5

    const getPercentage = (option) => {
        return maxScore
            ? Math.round((getScore(option) * 100) / maxScore)
            : 0
    }

    const canCompare = selectedOptions.length >= 2

    const allRatingsEntered =
        canCompare &&
        criteria.length > 0 &&
        selectedOptions.every((option) =>
            criteria.every((criterion) => {
                const rating = getEvaluation(option).ratings[criterion]

                return Number.isInteger(rating) &&
                    rating >= 1 &&
                    rating <= 5
            })
        )

    const rankings = selectedOptions
        .map((option) => ({
            option,
            score: getScore(option),
            percentage: getPercentage(option),
        }))
        .sort((a, b) => b.score - a.score)

    const getRank = (score) => {
        return rankings.findIndex(
            (item) => item.score === score
        ) + 1
    }

    const renderOption = (option, index) => {
        const evaluation = getEvaluation(option)

        return (
            <div
                key={option}
                className="rounded-xl border border-indigo-200 bg-indigo-50 p-6"
            >
                <p className="mb-2 text-sm font-medium text-indigo-600">
                    Option {index + 1}
                </p>

                <h3 className="mb-5 break-words text-2xl font-bold text-slate-900">
                    {option}
                </h3>

                <h4 className="mb-4 font-semibold">
                    Evaluation Criteria
                </h4>

                {criteria.map((criterion) => (
                    <div key={criterion} className="mb-4">
                        <label className="mb-2 block text-sm font-medium">
                            {criterion}
                        </label>

                        <select
                            aria-label={`${option} ${criterion} rating`}
                            value={evaluation.ratings[criterion] ?? ''}
                            onChange={(event) =>
                                updateRating(
                                    option,
                                    criterion,
                                    event.target.value
                                )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white p-3"
                        >
                            <option value="">
                                Select Rating
                            </option>

                            {[1, 2, 3, 4, 5].map((rating) => (
                                <option key={rating} value={rating}>
                                    {rating} / 5
                                </option>
                            ))}
                        </select>
                    </div>
                ))}

                <h4 className="mb-2 font-semibold text-green-700">
                    Pros (Advantages)
                </h4>

                <textarea
                    value={evaluation.pros}
                    onChange={(event) =>
                        updateNotes(option, 'pros', event.target.value)
                    }
                    placeholder="Enter advantages"
                    rows={3}
                    className="mb-4 w-full rounded-lg border border-slate-300 bg-white p-3"
                />

                <h4 className="mb-2 font-semibold text-red-700">
                    Cons (Disadvantages)
                </h4>

                <textarea
                    value={evaluation.cons}
                    onChange={(event) =>
                        updateNotes(option, 'cons', event.target.value)
                    }
                    placeholder="Enter disadvantages"
                    rows={3}
                    className="mb-4 w-full rounded-lg border border-slate-300 bg-white p-3"
                />

                <div className="rounded-lg bg-white p-4">
                    <p className="text-sm text-slate-500">
                        Total Score
                    </p>

                    <p className="text-2xl font-bold text-indigo-600">
                        {getScore(option)} / {maxScore}
                    </p>

                    <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-200">
                        <div
                            className="h-full rounded-full bg-indigo-600 transition-all"
                            style={{
                                width: `${getPercentage(option)}%`,
                            }}
                        />
                    </div>

                    <p className="mt-2 text-right text-sm font-semibold text-indigo-600">
                        {getPercentage(option)}%
                    </p>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-slate-50 p-4 md:p-6">
            <div className="mx-auto max-w-6xl">

                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <Link
                        to="/dashboard"
                        className="text-sm font-semibold text-indigo-600"
                    >
                        ← Back to Dashboard
                    </Link>

                    <Link
                        to="/decisions"
                        className="text-sm font-semibold text-indigo-600"
                    >
                        Decision Board
                    </Link>
                </div>

                <h1 className="mb-2 text-3xl font-bold text-slate-900">
                    Option Comparison
                </h1>

                <p className="mb-8 text-slate-500">
                    Evaluate options using multiple criteria,
                    pros and cons, scores and rankings.
                </p>

                {decisions.length === 0 ? (
                    <div className="rounded-xl bg-white p-6 shadow-sm">
                        <p className="mb-5 text-slate-500">
                            No decisions available for comparison.
                        </p>

                        <Link
                            to="/decisions"
                            className="inline-block rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white"
                        >
                            Create a Decision
                        </Link>
                    </div>
                ) : (
                    <div className="rounded-xl bg-white p-6 shadow-sm">

                        <h2 className="mb-4 text-xl font-semibold">
                            Select Decision
                        </h2>

                        <select
                            value={decisionId}
                            onChange={changeDecision}
                            className="mb-6 w-full rounded-lg border border-slate-300 p-3"
                        >
                            <option value="">
                                Choose a decision
                            </option>

                            {decisions.map((decision) => (
                                <option
                                    key={decision.id}
                                    value={decision.id}
                                >
                                    {decision.title}
                                </option>
                            ))}
                        </select>

                        {selectedDecision && (
                            <>
                                <h3 className="mb-2 text-lg font-semibold">
                                    Select Options
                                </h3>

                                <p className="mb-4 text-sm text-slate-500">
                                    Select at least two options to compare.
                                </p>

                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                    {options.map((option) => (
                                        <label
                                            key={option}
                                            className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 ${
                                                selectedOptions.includes(option)
                                                    ? 'border-indigo-600 bg-indigo-50'
                                                    : 'border-slate-200'
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selectedOptions.includes(option)}
                                                onChange={() => toggleOption(option)}
                                                className="h-5 w-5 accent-indigo-600"
                                            />

                                            <span className="font-medium">
                                                {option}
                                            </span>
                                        </label>
                                    ))}
                                </div>

                                {options.length < 2 && (
                                    <p className="mt-4 text-sm text-red-600">
                                        Add at least two options to the decision board.
                                    </p>
                                )}

                                {canCompare && (
                                    <div className="mt-8">

                                        <div className="mb-8 rounded-xl border border-slate-200 bg-slate-50 p-5">

                                            <h3 className="mb-4 text-xl font-semibold">
                                                Comparison Criteria
                                            </h3>

                                            <div className="mb-5 flex flex-wrap gap-2">
                                                {criteria.map((criterion) => (
                                                    <div
                                                        key={criterion}
                                                        className="flex items-center gap-2 rounded-full bg-indigo-100 px-4 py-2 text-sm font-medium text-indigo-700"
                                                    >
                                                        {criterion}

                                                        {!defaultCriteria.includes(criterion) && (
                                                            <button
                                                                type="button"
                                                                aria-label={`Remove ${criterion}`}
                                                                onClick={() => removeCriterion(criterion)}
                                                                className="font-bold text-red-600"
                                                            >
                                                                ×
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>

                                            <div className="flex flex-col gap-3 sm:flex-row">
                                                <input
                                                    type="text"
                                                    value={customCriterion}
                                                    onChange={(event) => {
                                                        setCustomCriterion(event.target.value)
                                                        setError('')
                                                    }}
                                                    onKeyDown={(event) => {
                                                        if (event.key === 'Enter') {
                                                            addCriterion()
                                                        }
                                                    }}
                                                    placeholder="Enter custom criterion"
                                                    className="flex-1 rounded-lg border border-slate-300 bg-white p-3"
                                                />

                                                <button
                                                    type="button"
                                                    onClick={addCriterion}
                                                    className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700"
                                                >
                                                    Add Criterion
                                                </button>
                                            </div>

                                            {error && (
                                                <p className="mt-3 text-sm text-red-600">
                                                    {error}
                                                </p>
                                            )}
                                        </div>

                                        <h3 className="mb-3 text-xl font-semibold">
                                            Evaluate Options
                                        </h3>

                                        <p className="mb-5 text-sm text-slate-500">
                                            Rate every criterion from 1 to 5.
                                            Higher ratings are always better.
                                            For Cost, Risk and Time, give higher
                                            ratings to lower cost, lower risk
                                            and shorter completion time.
                                        </p>

                                        <div className="grid gap-5 md:grid-cols-2">
                                            {selectedOptions.map((option, index) =>
                                                renderOption(option, index)
                                            )}
                                        </div>

                                        {!allRatingsEntered && (
                                            <div className="mt-6 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
                                                Complete all ratings to view
                                                the final option rankings.
                                            </div>
                                        )}

                                        {allRatingsEntered && (
                                            <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5">

                                                <h3 className="mb-5 text-xl font-bold">
                                                    Option Rankings
                                                </h3>

                                                <div className="overflow-x-auto">
                                                    <table className="w-full min-w-[450px] text-left text-sm">
                                                        <thead className="bg-indigo-100 text-indigo-900">
                                                        <tr>
                                                            <th className="p-3">Rank</th>
                                                            <th className="p-3">Option</th>
                                                            <th className="p-3">Score</th>
                                                            <th className="p-3">Percentage</th>
                                                        </tr>
                                                        </thead>

                                                        <tbody>
                                                        {rankings.map((item) => (
                                                            <tr
                                                                key={item.option}
                                                                className="border-b border-slate-200 bg-white"
                                                            >
                                                                <td className="p-3 font-bold">
                                                                    #{getRank(item.score)}
                                                                </td>

                                                                <td className="p-3 font-medium">
                                                                    {item.option}
                                                                </td>

                                                                <td className="p-3">
                                                                    {item.score} / {maxScore}
                                                                </td>

                                                                <td className="p-3 font-semibold text-indigo-600">
                                                                    {item.percentage}%
                                                                </td>
                                                            </tr>
                                                        ))}
                                                        </tbody>
                                                    </table>
                                                </div>

                                                <div className="mt-6 rounded-xl bg-green-100 p-5">

                                                    <h4 className="mb-2 text-lg font-bold text-green-900">
                                                        Comparison Summary
                                                    </h4>

                                                    {rankings.filter(
                                                        (item) => item.score === rankings[0].score
                                                    ).length > 1 ? (
                                                        <p className="text-green-800">
                                                            The following options share
                                                            the highest score:{' '}
                                                            <strong>
                                                                {rankings
                                                                    .filter(
                                                                        (item) =>
                                                                            item.score === rankings[0].score
                                                                    )
                                                                    .map((item) => item.option)
                                                                    .join(', ')}
                                                            </strong>
                                                        </p>
                                                    ) : (
                                                        <p className="text-green-800">
                                                            <strong>
                                                                {rankings[0].option}
                                                            </strong>
                                                            {' '}is the highest-ranked option
                                                            based on your evaluation.
                                                        </p>
                                                    )}

                                                    <p className="mt-2 font-semibold text-green-900">
                                                        Highest Score: {rankings[0].score} / {maxScore}
                                                    </p>

                                                    <p className="mt-3 text-sm text-slate-600">
                                                        All criteria have equal weight.
                                                        Rankings are calculated from
                                                        user-entered ratings.
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}

                <p className="mt-6 text-center text-xs text-slate-500">
                    DecisionHub — Option Comparison Module
                </p>
            </div>
        </div>
    )
}

export default OptionComparison