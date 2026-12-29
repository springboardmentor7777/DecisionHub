import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useDecisionContext } from '../context/DecisionContext'
import { getDecisions } from '../services/decisionService'
import {
    getComparison,
    saveComparison,
} from '../services/comparisonService'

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
    const { setDecisions } = useDecisionContext()

    const [availableDecisions, setAvailableDecisions] = useState([])
    const [decisionId, setDecisionId] = useState(() => new URLSearchParams(window.location.search).get('board') || '')
    const [comparison, setComparison] = useState(null)
    const [criteria, setCriteria] = useState([])
    const [weights, setWeights] = useState({})
    const [evaluations, setEvaluations] = useState({})
    const [selectedOptions, setSelectedOptions] = useState([])
    const [customCriterion, setCustomCriterion] = useState('')
    const [rankings, setRankings] = useState([])

    const [loading, setLoading] = useState(true)
    const [comparisonLoading, setComparisonLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const [dirty, setDirty] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')

    const canEdit = comparison?.canEdit === true
    const options = comparison?.evaluations || []

    const getError = (err, fallback) =>
        err.response?.data?.message || fallback

    useEffect(() => {
        let active = true

        async function loadDecisions() {
            try {
                const data = await getDecisions()

                if (!active) return

                setAvailableDecisions(data)

                setDecisions(
                    data.map((decision) => ({
                        ...decision,
                        optionDetails: decision.options || [],
                        options: (decision.options || []).map(
                            (option) => option.optionText
                        ),
                    }))
                )
            } catch (err) {
                if (active) {
                    setError(
                        getError(err, 'Unable to load decisions.')
                    )
                }
            } finally {
                if (active) setLoading(false)
            }
        }

        loadDecisions()

        return () => {
            active = false
        }
    }, [setDecisions])

    function applyComparison(data) {
        setComparison(data)
        setCriteria(data.criteria || [])
        setWeights(data.weights || {})
        setRankings(data.rankings || [])

        const mappedEvaluations = {}

        for (const option of data.evaluations || []) {
            mappedEvaluations[option.optionId] = {
                ratings: option.ratings || {},
                pros: option.pros || '',
                cons: option.cons || '',
            }
        }

        setEvaluations(mappedEvaluations)

        setSelectedOptions(
            (data.evaluations || [])
                .filter(
                    (option) =>
                        Object.keys(option.ratings || {}).length > 0 ||
                        option.pros ||
                        option.cons
                )
                .map((option) => option.optionId)
        )

        setDirty(false)
    }

    useEffect(() => {
        let active = true

        setComparison(null)
        setCriteria([])
        setWeights({})
        setEvaluations({})
        setSelectedOptions([])
        setRankings([])
        setCustomCriterion('')
        setDirty(false)
        setSuccess('')
        setError('')

        if (!decisionId) {
            setComparisonLoading(false)
            return
        }

        setComparisonLoading(true)

        async function loadComparison() {
            try {
                const data = await getComparison(decisionId)

                if (active) {
                    applyComparison(data)
                }
            } catch (err) {
                if (active) {
                    setError(
                        getError(err, 'Unable to load comparison.')
                    )
                }
            } finally {
                if (active) setComparisonLoading(false)
            }
        }

        loadComparison()

        return () => {
            active = false
        }
    }, [decisionId])

    function markChanged() {
        setDirty(true)
        setSuccess('')
        setError('')
    }

    function changeDecision(value) {
        if (
            dirty &&
            !window.confirm('Discard unsaved comparison changes?')
        ) {
            return
        }

        setDecisionId(value)
    }

    function toggleOption(optionId) {
        if (!canEdit) return

        setSelectedOptions((previous) =>
            previous.includes(optionId)
                ? previous.filter((id) => id !== optionId)
                : [...previous, optionId]
        )

        markChanged()
    }

    function addCriterion() {
        if (!canEdit) return

        const name = customCriterion.trim()

        if (!name) {
            setError('Enter a criterion name.')
            return
        }

        if (name.length > 100) {
            setError('Criterion must not exceed 100 characters.')
            return
        }

        if (
            criteria.some(
                (criterion) =>
                    criterion.toLowerCase() === name.toLowerCase()
            )
        ) {
            setError('This criterion already exists.')
            return
        }

        setCriteria((previous) => [...previous, name])
        setCustomCriterion('')
        markChanged()
    }

    function removeCriterion(name) {
        if (!canEdit || criteria.length <= 1) return

        setCriteria((previous) =>
            previous.filter((criterion) => criterion !== name)
        )

        setEvaluations((previous) => {
            const updated = {}

            for (const [id, evaluation] of Object.entries(previous)) {
                const ratings = { ...evaluation.ratings }
                delete ratings[name]

                updated[id] = {
                    ...evaluation,
                    ratings,
                }
            }

            return updated
        })

        markChanged()
    }

    function getEvaluation(optionId) {
        return evaluations[optionId] || {
            ratings: {},
            pros: '',
            cons: '',
        }
    }

    function updateRating(optionId, criterion, value) {
        if (!canEdit) return

        setEvaluations((previous) => {
            const current = previous[optionId] || {
                ratings: {},
                pros: '',
                cons: '',
            }

            return {
                ...previous,
                [optionId]: {
                    ...current,
                    ratings: {
                        ...current.ratings,
                        [criterion]: value === '' ? '' : Number(value),
                    },
                },
            }
        })

        markChanged()
    }

    function updateNotes(optionId, field, value) {
        if (!canEdit) return

        setEvaluations((previous) => ({
            ...previous,
            [optionId]: {
                ...(previous[optionId] || {
                    ratings: {},
                    pros: '',
                    cons: '',
                }),
                [field]: value,
            },
        }))

        markChanged()
    }

    function getWeight(criterion) {
        return Object.prototype.hasOwnProperty.call(weights, criterion) ? weights[criterion] : 1
    }

    function getScore(optionId) {
        const evaluation = getEvaluation(optionId)

        return criteria.reduce(
            (total, criterion) =>
                total + (Number(evaluation.ratings[criterion]) || 0) * getWeight(criterion),
            0
        )
    }

    const maxScore = criteria.reduce((total, criterion) => total + 5 * getWeight(criterion), 0)

    const allRatingsEntered =
        selectedOptions.length >= 2 &&
        criteria.length > 0 &&
        selectedOptions.every((optionId) =>
            criteria.every((criterion) => {
                const rating = getEvaluation(optionId).ratings[criterion]

                return (
                    Number.isInteger(rating) &&
                    rating >= 1 &&
                    rating <= 5
                )
            })
        )

    async function handleSave() {
        if (!canEdit || saving) return

        if (!allRatingsEntered) {
            setError(
                'Select at least two options and complete all ratings.'
            )
            return
        }

        const payload = {
            weights: Object.fromEntries(criteria.map((criterion) => [criterion, getWeight(criterion)])),
            criteria,
            evaluations: selectedOptions.map((optionId) => {
                const evaluation = getEvaluation(optionId)

                return {
                    optionId,
                    ratings: Object.fromEntries(
                        criteria.map((criterion) => [
                            criterion,
                            Number(evaluation.ratings[criterion]),
                        ])
                    ),
                    pros: evaluation.pros.trim(),
                    cons: evaluation.cons.trim(),
                }
            }),
        }

        setSaving(true)
        setError('')
        setSuccess('')

        try {
            const data = await saveComparison(decisionId, payload)

            applyComparison(data)

            setSuccess('Comparison saved successfully!')
        } catch (err) {
            setError(
                getError(err, 'Unable to save comparison.')
            )
        } finally {
            setSaving(false)
        }
    }

    const leaders = rankings.filter((item) => item.rank === 1)

    const inputClass =
        'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 disabled:bg-slate-100'

    const cardClass =
        'rounded-xl border border-slate-200 bg-white p-5 shadow-sm'

    return (
        <main className="min-h-screen bg-slate-50 text-slate-800">
            <header className="border-b bg-white shadow-sm">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
                    <div>
                        <h1 className="text-2xl font-bold text-blue-700">
                            DecisionHub
                        </h1>
                        <p className="text-sm text-slate-500">
                            Option Comparison
                        </p>
                    </div>

                    <nav className="flex flex-wrap gap-3">
                        <Link
                            to="/dashboard"
                            className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-slate-100"
                        >
                            Dashboard
                        </Link>

                        <Link
                            to="/decisions"
                            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                        >
                            Decision Board
                        </Link>
                    </nav>
                </div>
            </header>

            <div className="mx-auto max-w-7xl space-y-6 px-6 py-8">
                <div>
                    <h2 className="text-3xl font-bold">
                        Compare Options
                    </h2>

                    <p className="mt-2 text-slate-600">
                        Evaluate alternatives using comparison criteria,
                        ratings, advantages and disadvantages.
                    </p>
                </div>

                {error && (
                    <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700"
                    >
                        {error}
                    </div>
                )}

                {success && (
                    <div
                        role="status"
                        className="rounded-lg border border-green-200 bg-green-50 p-4 text-green-700"
                    >
                        {success}
                    </div>
                )}

                <section className={cardClass}>
                    <h3 className="mb-4 text-lg font-semibold">
                        1. Select Decision
                    </h3>

                    <label
                        htmlFor="comparison-decision"
                        className="mb-2 block text-sm font-medium"
                    >
                        Choose a decision
                    </label>

                    <select
                        id="comparison-decision"
                        value={decisionId}
                        onChange={(event) =>
                            changeDecision(event.target.value)
                        }
                        disabled={loading || saving}
                        className={inputClass}
                    >
                        <option value="">
                            {loading
                                ? 'Loading decisions...'
                                : 'Select a decision'}
                        </option>

                        {availableDecisions.map((decision) => (
                            <option
                                key={decision.id}
                                value={decision.id}
                            >
                                {decision.title}
                            </option>
                        ))}
                    </select>

                    {!loading && availableDecisions.length === 0 && (
                        <p className="mt-3 text-sm text-slate-500">
                            No decisions available. Create a decision first.
                        </p>
                    )}
                </section>

                {comparisonLoading && (
                    <div className={cardClass}>
                        Loading saved comparison...
                    </div>
                )}

                {comparison && !comparisonLoading && (
                    <>
                        {!canEdit && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
                                Read-only comparison. Only the decision
                                owner can edit and save evaluations.
                            </div>
                        )}

                        <section className={cardClass}>
                            <h3 className="mb-4 text-lg font-semibold">
                                2. Select Options
                            </h3>

                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {options.map((option) => (
                                    <label
                                        key={option.optionId}
                                        className="flex items-center gap-3 rounded-lg border p-4"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={selectedOptions.includes(
                                                option.optionId
                                            )}
                                            disabled={!canEdit || saving}
                                            onChange={() =>
                                                toggleOption(option.optionId)
                                            }
                                            className="h-4 w-4 accent-blue-600"
                                        />

                                        <span className="font-medium">
                                            {option.optionText}
                                        </span>
                                    </label>
                                ))}
                            </div>

                            <p className="mt-3 text-sm text-slate-500">
                                {selectedOptions.length} options selected.
                                Select at least two options.
                            </p>
                        </section>

                        <section className={cardClass}>
                            <h3 className="mb-4 text-lg font-semibold">
                                3. Comparison Criteria
                            </h3>

                            <div className="flex flex-wrap gap-2">
                                {criteria.map((criterion) => (
                                    <div
                                        key={criterion}
                                        className="flex items-center gap-2 rounded-full bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700"
                                    >
                                        {criterion}

                                        {canEdit && criteria.length > 1 && (
                                            <button
                                                type="button"
                                                disabled={saving}
                                                aria-label={`Remove ${criterion}`}
                                                onClick={() =>
                                                    removeCriterion(criterion)
                                                }
                                                className="text-red-500 hover:text-red-700"
                                            >
                                                ×
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {canEdit && (
                                <div className="mt-5 space-y-3">
                                    <div className="flex flex-wrap gap-3">
                                        <input
                                            value={customCriterion}
                                            onChange={(event) =>
                                                setCustomCriterion(
                                                    event.target.value
                                                )
                                            }
                                            placeholder="Enter custom criterion"
                                            aria-label="Custom criterion"
                                            maxLength={100}
                                            disabled={saving}
                                            className={`${inputClass} max-w-md`}
                                            onKeyDown={(event) => {
                                                if (event.key === 'Enter') {
                                                    event.preventDefault()
                                                    addCriterion()
                                                }
                                            }}
                                        />

                                        <button
                                            type="button"
                                            onClick={addCriterion}
                                            disabled={saving}
                                            className="rounded-lg bg-blue-600 px-5 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                                        >
                                            Add Criterion
                                        </button>
                                    </div>

                                    <div className="flex flex-wrap gap-2">
                                        {defaultCriteria
                                            .filter(
                                                (name) =>
                                                    !criteria.some(
                                                        (criterion) =>
                                                            criterion.toLowerCase() ===
                                                            name.toLowerCase()
                                                    )
                                            )
                                            .map((name) => (
                                                <button
                                                    key={name}
                                                    type="button"
                                                    disabled={saving}
                                                    onClick={() => {
                                                        setCriteria(
                                                            (previous) => [
                                                                ...previous,
                                                                name,
                                                            ]
                                                        )
                                                        markChanged()
                                                    }}
                                                    className="rounded-lg border px-3 py-1 text-sm hover:bg-slate-100"
                                                >
                                                    + {name}
                                                </button>
                                            ))}
                                    </div>
                                </div>
                            )}

                            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {criteria.map((criterion) => (
                                    <label
                                        key={criterion}
                                        className="rounded-lg border p-3"
                                    >
                                        <span className="mb-2 block text-sm font-medium">
                                            {criterion} - Importance
                                        </span>

                                        <select
                                            aria-label={`${criterion} weight`}
                                            value={getWeight(criterion)}
                                            disabled={!canEdit || saving}
                                            className={inputClass}
                                            onChange={(event) => {
                                                setWeights((previous) => ({
                                                    ...previous,
                                                    [criterion]: Number(event.target.value),
                                                }))
                                                markChanged()
                                            }}
                                        >
                                            <option value="1">1 - Low</option>
                                            <option value="2">2 - Moderate</option>
                                            <option value="3">3 - Important</option>
                                            <option value="4">4 - Very Important</option>
                                            <option value="5">5 - Critical</option>
                                        </select>
                                    </label>
                                ))}
                            </div>

                            <p className="mt-3 text-sm text-slate-500">
                                Weighted score = Rating x Importance.
                            </p>

                            <p className="mt-4 text-sm text-slate-500">
                                Rate each criterion from 1 to 5.
                                Higher ratings always indicate a better
                                outcome. For cost, risk and time,
                                a higher rating means lower cost,
                                lower risk or less time required.
                            </p>
                        </section>

                        <section className="space-y-4">
                            <h3 className="text-xl font-semibold">
                                4. Evaluate Selected Options
                            </h3>

                            {selectedOptions.length === 0 && (
                                <div className={cardClass}>
                                    Select options to begin comparison.
                                </div>
                            )}

                            <div className="grid gap-5 lg:grid-cols-2">
                                {options
                                    .filter((option) =>
                                        selectedOptions.includes(
                                            option.optionId
                                        )
                                    )
                                    .map((option) => {
                                        const evaluation = getEvaluation(
                                            option.optionId
                                        )

                                        const score = getScore(
                                            option.optionId
                                        )

                                        const percentage = maxScore
                                            ? Math.round(
                                                (score / maxScore) * 100
                                            )
                                            : 0

                                        return (
                                            <article
                                                key={option.optionId}
                                                className={cardClass}
                                            >
                                                <h4 className="mb-4 text-xl font-bold text-blue-700">
                                                    {option.optionText}
                                                </h4>

                                                <div className="space-y-3">
                                                    {criteria.map(
                                                        (criterion, index) => (
                                                            <div
                                                                key={criterion}
                                                                className="flex items-center justify-between gap-4"
                                                            >
                                                                <label
                                                                    htmlFor={`${option.optionId}-${index}`}
                                                                    className="text-sm font-medium"
                                                                >
                                                                    {criterion}
                                                                </label>

                                                                <select
                                                                    id={`${option.optionId}-${index}`}
                                                                    aria-label={`${option.optionText} ${criterion}`}
                                                                    value={
                                                                        evaluation
                                                                            .ratings[
                                                                            criterion
                                                                            ] ?? ''
                                                                    }
                                                                    disabled={
                                                                        !canEdit ||
                                                                        saving
                                                                    }
                                                                    onChange={(
                                                                        event
                                                                    ) =>
                                                                        updateRating(
                                                                            option.optionId,
                                                                            criterion,
                                                                            event.target.value
                                                                        )
                                                                    }
                                                                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                                                >
                                                                    <option value="">
                                                                        Select
                                                                    </option>
                                                                    <option value="1">
                                                                        1 - Poor
                                                                    </option>
                                                                    <option value="2">
                                                                        2 - Fair
                                                                    </option>
                                                                    <option value="3">
                                                                        3 - Good
                                                                    </option>
                                                                    <option value="4">
                                                                        4 - Very Good
                                                                    </option>
                                                                    <option value="5">
                                                                        5 - Excellent
                                                                    </option>
                                                                </select>
                                                            </div>
                                                        )
                                                    )}
                                                </div>

                                                <div className="mt-5">
                                                    <label className="mb-2 block text-sm font-semibold text-green-700">
                                                        Pros
                                                    </label>

                                                    <textarea
                                                        aria-label={`${option.optionText} Pros`}
                                                        value={evaluation.pros}
                                                        onChange={(event) =>
                                                            updateNotes(
                                                                option.optionId,
                                                                'pros',
                                                                event.target.value
                                                            )
                                                        }
                                                        disabled={
                                                            !canEdit || saving
                                                        }
                                                        maxLength={5000}
                                                        placeholder="Enter advantages"
                                                        rows={3}
                                                        className={inputClass}
                                                    />
                                                </div>

                                                <div className="mt-4">
                                                    <label className="mb-2 block text-sm font-semibold text-red-700">
                                                        Cons
                                                    </label>

                                                    <textarea
                                                        aria-label={`${option.optionText} Cons`}
                                                        value={evaluation.cons}
                                                        onChange={(event) =>
                                                            updateNotes(
                                                                option.optionId,
                                                                'cons',
                                                                event.target.value
                                                            )
                                                        }
                                                        disabled={
                                                            !canEdit || saving
                                                        }
                                                        maxLength={5000}
                                                        placeholder="Enter disadvantages"
                                                        rows={3}
                                                        className={inputClass}
                                                    />
                                                </div>

                                                <div className="mt-5">
                                                    <div className="mb-2 flex justify-between text-sm font-semibold">
                                                        <span>
                                                            Total Score
                                                        </span>
                                                        <span>
                                                            {score}/{maxScore}
                                                        </span>
                                                    </div>

                                                    <div className="h-3 overflow-hidden rounded-full bg-slate-200">
                                                        <div
                                                            className="h-full rounded-full bg-blue-600"
                                                            style={{
                                                                width: `${percentage}%`,
                                                            }}
                                                        />
                                                    </div>

                                                    <p className="mt-2 text-right text-sm text-slate-600">
                                                        {percentage}%
                                                    </p>
                                                </div>
                                            </article>
                                        )
                                    })}
                            </div>
                        </section>

                        {canEdit && (
                            <section className={cardClass}>
                                {dirty && (
                                    <p className="mb-3 text-sm text-amber-700">
                                        You have unsaved changes.
                                    </p>
                                )}

                                <button
                                    type="button"
                                    onClick={handleSave}
                                    disabled={
                                        saving || !allRatingsEntered
                                    }
                                    className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {saving
                                        ? 'Saving Comparison...'
                                        : 'Save Comparison'}
                                </button>

                                {!allRatingsEntered && (
                                    <p className="mt-3 text-sm text-slate-500">
                                        Select at least two options and
                                        complete every rating to save.
                                    </p>
                                )}
                            </section>
                        )}

                        <section className={cardClass}>
                            <h3 className="mb-4 text-xl font-semibold">
                                5. Comparison Rankings
                            </h3>

                            {dirty && (
                                <p className="mb-4 text-sm text-amber-700">
                                    Rankings below represent the last
                                    saved comparison. Save your changes
                                    to update the rankings.
                                </p>
                            )}

                            {rankings.length === 0 ? (
                                <p className="text-slate-500">
                                    No saved rankings available.
                                    Complete and save a comparison.
                                </p>
                            ) : (
                                <>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-slate-100">
                                            <tr>
                                                <th className="p-3">
                                                    Rank
                                                </th>
                                                <th className="p-3">
                                                    Option
                                                </th>
                                                <th className="p-3">
                                                    Total Score
                                                </th>
                                                <th className="p-3">
                                                    Percentage
                                                </th>
                                            </tr>
                                            </thead>

                                            <tbody>
                                            {rankings.map((item) => (
                                                <tr
                                                    key={item.optionId}
                                                    className={
                                                        item.rank === 1
                                                            ? 'border-b bg-green-50'
                                                            : 'border-b'
                                                    }
                                                >
                                                    <td className="p-3 font-bold">
                                                        #{item.rank}
                                                    </td>

                                                    <td className="p-3 font-medium">
                                                        {item.optionText}
                                                    </td>

                                                    <td className="p-3">
                                                        {item.totalScore}/
                                                        {item.maxScore}
                                                    </td>

                                                    <td className="p-3">
                                                        {item.percentage}%
                                                    </td>
                                                </tr>
                                            ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {leaders.length > 0 && (
                                        <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4">
                                            <p className="font-semibold text-green-800">
                                                {leaders.length > 1
                                                    ? 'Joint Leading Options'
                                                    : 'Recommended Option'}
                                            </p>

                                            <p className="mt-1 text-green-700">
                                                {leaders
                                                    .map(
                                                        (item) =>
                                                            item.optionText
                                                    )
                                                    .join(', ')}
                                            </p>

                                            <p className="mt-1 text-sm text-green-700">
                                                Based on the saved
                                                comparison scores.
                                            </p>
                                        </div>
                                    )}
                                </>
                            )}
                        </section>
                    </>
                )}

                <footer className="border-t py-5 text-center text-sm text-slate-500">
                    DecisionHub — Collaborative Decision Making
                </footer>
            </div>
        </main>
    )
}

export default OptionComparison