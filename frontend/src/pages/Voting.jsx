
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useDecisionContext } from '../context/DecisionContext'
import { getDecisions } from '../services/decisionService'
import {
    castVote,
    getVotingResults,
} from '../services/votingService'

const pollLabels = {
    SINGLE_CHOICE: 'Single Choice',
    MULTIPLE_CHOICE: 'Multiple Choice',
    RATING_BASED: 'Rating-Based',
}

const pollInstructions = {
    SINGLE_CHOICE: 'Select one preferred option.',
    MULTIPLE_CHOICE: 'Select one or more preferred options.',
    RATING_BASED: 'Rate every option from 1 to 5.',
}

function Voting() {
    const { setDecisions } = useDecisionContext()

    const [availableDecisions, setAvailableDecisions] = useState([])
    const [decisionId, setDecisionId] = useState(() => new URLSearchParams(window.location.search).get('board') || '')

    const [selectedOptionId, setSelectedOptionId] = useState('')
    const [selectedOptionIds, setSelectedOptionIds] = useState([])
    const [ratings, setRatings] = useState({})

    const [results, setResults] = useState(null)

    const [loading, setLoading] = useState(true)
    const [resultsLoading, setResultsLoading] = useState(false)
    const [submitting, setSubmitting] = useState(false)

    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')

    const selectedDecision = availableDecisions.find(
        (decision) => decision.id === decisionId
    )

    const pollType =
        selectedDecision?.pollType || 'SINGLE_CHOICE'

    const isMultiple = pollType === 'MULTIPLE_CHOICE'
    const isRating = pollType === 'RATING_BASED'

    // Load decisions from backend
    useEffect(() => {
        let active = true

        const loadDecisions = async () => {
            try {
                setLoading(true)

                const data = await getDecisions()

                if (!active) return

                setAvailableDecisions(data)

                setDecisions(
                    data.map((decision) => ({
                        ...decision,
                        optionDetails: decision.options,
                        options: decision.options.map(
                            (option) => option.optionText
                        ),
                    }))
                )
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.message ||
                        'Unable to load decisions.'
                    )
                }
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }

        loadDecisions()

        return () => {
            active = false
        }
    }, [setDecisions])

    // Synchronize selections with backend response
    const applyResults = (data) => {
        setResults(data)

        setSelectedOptionId(
            data.selectedOptionId || ''
        )

        setSelectedOptionIds(
            data.selectedOptionIds || []
        )

        setRatings(
            data.selectedRatings || {}
        )
    }

    // Load voting results
    useEffect(() => {
        let active = true

        setResults(null)
        setSelectedOptionId('')
        setSelectedOptionIds([])
        setRatings({})
        setSuccess('')
        setError('')

        if (!decisionId) {
            setResultsLoading(false)
            return
        }

        const loadResults = async () => {
            try {
                setResultsLoading(true)

                const data = await getVotingResults(
                    decisionId
                )

                if (!active) return

                applyResults(data)

            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.message ||
                        'Unable to load voting results.'
                    )
                }
            } finally {
                if (active) {
                    setResultsLoading(false)
                }
            }
        }

        loadResults()

        return () => {
            active = false
        }
    }, [decisionId])

    // Multiple choice selection
    const toggleOption = (optionId) => {
        setSelectedOptionIds((previous) =>
            previous.includes(optionId)
                ? previous.filter(
                    (id) => id !== optionId
                )
                : [...previous, optionId]
        )
    }

    // Rating selection
    const updateRating = (optionId, value) => {
        setRatings((previous) => {
            const updated = { ...previous }

            if (value === '') {
                delete updated[optionId]
            } else {
                updated[optionId] = Number(value)
            }

            return updated
        })
    }

    // Validate selection
    const validSelection = isRating
        ? Boolean(
            selectedDecision?.options.length &&
            selectedDecision.options.every(
                (option) =>
                    Number.isInteger(ratings[option.id]) &&
                    ratings[option.id] >= 1 &&
                    ratings[option.id] <= 5
            )
        )
        : isMultiple
            ? selectedOptionIds.length > 0
            : Boolean(selectedOptionId)

    const [now, setNow] = useState(() => Date.now())
    useEffect(() => {
        if (!selectedDecision?.closesAt) return
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
    }, [selectedDecision?.closesAt])
    const closed = selectedDecision?.status === "CLOSED" ||
        (selectedDecision?.closesAt && new Date(selectedDecision.closesAt).getTime() <= now)
    const votingDisabled =
        closed ||
        !results ||
        results.decisionId !== decisionId ||
        results.hasVoted ||
        submitting ||
        resultsLoading

    // Submit vote to backend
    const submitVote = async (event) => {
        event.preventDefault()

        if (
            !decisionId ||
            !validSelection ||
            votingDisabled
        ) {
            return
        }

        setSubmitting(true)
        setError('')
        setSuccess('')

        let payload

        if (isRating) {
            payload = { ratings }
        } else if (isMultiple) {
            payload = {
                optionIds: selectedOptionIds,
            }
        } else {
            payload = {
                optionId: selectedOptionId,
            }
        }

        try {
            const data = await castVote(
                decisionId,
                payload
            )

            applyResults(data)

            setSuccess(
                'Your vote was submitted successfully!'
            )

        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to submit your vote.'
            )

            if (err.response?.status === 409) {
                try {
                    const data = await getVotingResults(
                        decisionId
                    )

                    applyResults(data)

                } catch {
                    setError(
                        'Vote conflict. Please refresh the results.'
                    )
                }
            }
        } finally {
            setSubmitting(false)
        }
    }

    // Refresh results
    const refreshResults = async () => {
        if (
            !decisionId ||
            submitting ||
            resultsLoading
        ) {
            return
        }

        setResultsLoading(true)
        setError('')

        try {
            const data = await getVotingResults(
                decisionId
            )

            if (data.hasVoted) {
                applyResults(data)
            } else {
                setResults(data)
            }

        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to refresh results.'
            )
        } finally {
            setResultsLoading(false)
        }
    }

    // Automatically refresh voting results every 5 seconds
    useEffect(() => {
        if (!decisionId || submitting || resultsLoading) {
            return
        }

        let active = true
        let requestInProgress = false

        const intervalId = setInterval(async () => {
            if (requestInProgress) return

            requestInProgress = true

            try {
                const data = await getVotingResults(decisionId)

                if (!active) return

                if (data.hasVoted) {
                    applyResults(data)
                } else {
                    setResults(data)
                }
            } catch {
                console.warn(
                    'Automatic results refresh failed.'
                )
            } finally {
                requestInProgress = false
            }
        }, 5000)

        return () => {
            active = false
            clearInterval(intervalId)
        }
    }, [decisionId, submitting, resultsLoading])

    // Calculate leading options
    const resultOptions = results?.results || []

    const getScore = (option) =>
        isRating
            ? option.averageRating || 0
            : option.voteCount

    const highestScore = Math.max(
        0,
        ...resultOptions.map(getScore)
    )

    const leadingOptions = resultOptions.filter(
        (option) =>
            highestScore > 0 &&
            getScore(option) === highestScore
    )

    return (
        <div className="min-h-screen bg-slate-50 p-4 md:p-6">
            <div className="mx-auto max-w-5xl">

                {/* Navigation */}
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

                    <Link
                        to="/dashboard"
                        className="text-sm font-semibold text-indigo-600"
                    >
                        Back to Dashboard
                    </Link>

                    <Link
                        to="/decisions"
                        className="text-sm font-semibold text-indigo-600"
                    >
                        Decision Board
                    </Link>

                </div>

                <h1 className="mb-2 text-3xl font-bold text-slate-900">
                    Voting & Polling
                </h1>

                <p className="mb-8 text-slate-500">
                    Participate in decisions and view voting results
                    stored in the database. Results automatically refresh every 5 seconds.
                </p>

                {/* Messages */}
                {error && (
                    <div
                        role="alert"
                        className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700"
                    >
                        {error}
                    </div>
                )}

                {success && (
                    <div
                        role="status"
                        className="mb-5 rounded-lg bg-green-50 p-4 text-sm text-green-700"
                    >
                        {success}
                    </div>
                )}

                {/* Select Decision */}
                <div className="mb-8 rounded-xl bg-white p-6 shadow-sm">

                    <h2 className="mb-5 text-xl font-bold">
                        Select a Decision
                    </h2>

                    {loading ? (
                        <p className="text-slate-500">
                            Loading decisions...
                        </p>
                    ) : availableDecisions.length === 0 ? (
                        <>
                            <p className="mb-4 text-slate-500">
                                No decisions available for voting.
                            </p>

                            <Link
                                to="/decisions"
                                className="inline-block rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white"
                            >
                                Create a Decision
                            </Link>
                        </>
                    ) : (
                        <div className="space-y-5">

                            <div>
                                <label
                                    htmlFor="decision"
                                    className="mb-2 block font-medium"
                                >
                                    Select Decision
                                </label>

                                <select
                                    id="decision"
                                    value={decisionId}
                                    disabled={
                                        submitting || resultsLoading
                                    }
                                    onChange={(event) =>
                                        setDecisionId(
                                            event.target.value
                                        )
                                    }
                                    className="w-full rounded-lg border border-slate-300 p-3"
                                >
                                    <option value="">
                                        Choose a decision
                                    </option>

                                    {availableDecisions.map(
                                        (decision) => (
                                            <option
                                                key={decision.id}
                                                value={decision.id}
                                            >
                                                {decision.title}
                                            </option>
                                        )
                                    )}
                                </select>
                            </div>

                            {selectedDecision && (
                                <div className="grid gap-5 md:grid-cols-3">

                                    <div>
                                        <p className="mb-2 font-medium">
                                            Poll Type
                                        </p>

                                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                            {pollLabels[pollType]}
                                        </div>
                                    </div>

                                    <div>
                                        <p className="mb-2 font-medium">
                                            Visibility
                                        </p>

                                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                            {selectedDecision.visibility}
                                        </div>
                                    </div>

                                    <div>
                                        <p className="mb-2 font-medium">
                                            Voting Mode
                                        </p>

                                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                            {selectedDecision.anonymous
                                                ? 'Anonymous'
                                                : 'Standard'}
                                        </div>
                                    </div>

                                </div>
                            )}

                        </div>
                    )}
                </div>

                {/* Active Voting */}
                {selectedDecision && (
                    <div className="rounded-xl bg-white p-6 shadow-sm">

                        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">

                            <div>
                                <h2 className="text-xl font-bold">
                                    {selectedDecision.title}
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    {pollInstructions[pollType]}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={refreshResults}
                                disabled={
                                    submitting || resultsLoading
                                }
                                className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 disabled:opacity-50"
                            >
                                {resultsLoading
                                    ? 'Loading...'
                                    : 'Refresh Results'}
                            </button>

                        </div>

                        {/* Poll badges */}
                        <div className="mb-5 flex flex-wrap gap-2">

                            <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
                                {pollLabels[pollType]}
                            </span>

                            <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                                {selectedDecision.visibility}
                            </span>

                            {selectedDecision.anonymous && (
                                <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-semibold text-purple-700">
                                    Anonymous
                                </span>
                            )}

                        </div>

                        {selectedDecision.anonymous && (
                            <p className="mb-4 rounded-lg bg-purple-50 p-3 text-sm text-purple-700">
                                This decision uses anonymous voting.
                                Results are displayed in aggregate. Your account is stored to prevent duplicate votes.
                            </p>
                        )}

                        {resultsLoading && (
                            <p className="mb-4 text-sm text-slate-500">
                                Loading voting results...
                            </p>
                        )}

                        {/* Voting Form */}
                        <form onSubmit={submitVote}>

                            <fieldset
                                disabled={votingDisabled}
                                className="space-y-3"
                            >

                                {selectedDecision.options.map(
                                    (option) => {

                                        // Rating-Based Voting
                                        if (isRating) {
                                            return (
                                                <div
                                                    key={option.id}
                                                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4"
                                                >
                                                    <label
                                                        htmlFor={`rating-${option.id}`}
                                                        className="font-medium"
                                                    >
                                                        {option.optionText}
                                                    </label>

                                                    <select
                                                        id={`rating-${option.id}`}
                                                        value={
                                                            ratings[option.id] || ''
                                                        }
                                                        onChange={(event) =>
                                                            updateRating(
                                                                option.id,
                                                                event.target.value
                                                            )
                                                        }
                                                        className="rounded-lg border border-slate-300 p-2"
                                                    >
                                                        <option value="">
                                                            Select Rating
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
                                        }

                                        // Single and Multiple Choice
                                        const checked = isMultiple
                                            ? selectedOptionIds.includes(
                                                option.id
                                            )
                                            : selectedOptionId === option.id

                                        return (
                                            <label
                                                key={option.id}
                                                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 ${
                                                    checked
                                                        ? 'border-indigo-500 bg-indigo-50'
                                                        : 'border-slate-200'
                                                }`}
                                            >
                                                <input
                                                    type={
                                                        isMultiple
                                                            ? 'checkbox'
                                                            : 'radio'
                                                    }
                                                    name={`vote-${decisionId}`}
                                                    value={option.id}
                                                    checked={checked}
                                                    onChange={() =>
                                                        isMultiple
                                                            ? toggleOption(
                                                                option.id
                                                            )
                                                            : setSelectedOptionId(
                                                                option.id
                                                            )
                                                    }
                                                    className="h-5 w-5 accent-indigo-600"
                                                />

                                                <span className="font-medium">
                                                    {option.optionText}
                                                </span>

                                            </label>
                                        )
                                    }
                                )}

                            </fieldset>

                            <button
                                type="submit"
                                disabled={
                                    !validSelection ||
                                    votingDisabled
                                }
                                className="mt-5 rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {closed ? "Voting closed" : submitting
                                    ? 'Submitting...'
                                    : results?.hasVoted
                                        ? 'Vote Submitted'
                                        : 'Submit Vote'}
                            </button>

                        </form>

                        {results?.hasVoted && (
                            <div className="mt-4 rounded-lg bg-green-50 p-4 text-sm font-medium text-green-700">
                                You have already voted on this decision.
                                Duplicate voting is not allowed.
                            </div>
                        )}

                        {/* Voting Results */}
                        {results && (
                            <div className="mt-8 rounded-xl bg-slate-50 p-5">

                                <h3 className="mb-5 text-lg font-bold">
                                    Voting Results
                                </h3>

                                {resultOptions.map((option) => (
                                    <div
                                        key={option.optionId}
                                        className="mb-5"
                                    >

                                        <div className="mb-2 flex flex-wrap justify-between gap-3 text-sm">

                                            <span className="font-medium">
                                                {option.optionText}
                                            </span>

                                            <span className="font-semibold text-indigo-600">

                                                {isRating
                                                    ? option.averageRating == null
                                                        ? 'Not rated yet'
                                                        : `${Number(
                                                            option.averageRating
                                                        ).toFixed(2)} / 5`
                                                    : `${option.voteCount} vote(s)`
                                                }

                                                {' '}
                                                ({option.percentage}%)

                                            </span>

                                        </div>

                                        <div className="h-3 overflow-hidden rounded-full bg-slate-200">

                                            <div
                                                className="h-full rounded-full bg-indigo-600 transition-all"
                                                style={{
                                                    width: `${Math.max(
                                                        0,
                                                        Math.min(
                                                            100,
                                                            option.percentage || 0
                                                        )
                                                    )}%`,
                                                }}
                                            />

                                        </div>

                                        {isRating && (
                                            <p className="mt-1 text-xs text-slate-500">
                                                {option.voteCount} rating(s)
                                            </p>
                                        )}

                                    </div>
                                ))}

                                <p className="font-semibold text-slate-700">
                                    Total Participants: {results.totalVotes}
                                </p>

                                {isMultiple && (
                                    <p className="mt-2 text-xs text-slate-500">
                                        Percentages represent participants
                                        selecting each option and may
                                        total more than 100%.
                                    </p>
                                )}

                                {isRating && (
                                    <p className="mt-2 text-xs text-slate-500">
                                        Percentages represent average
                                        ratings normalized to 100%.
                                    </p>
                                )}

                                {leadingOptions.length > 0 && (
                                    <div className="mt-5 rounded-lg bg-green-100 p-4">

                                        <h4 className="font-bold text-green-900">
                                            {leadingOptions.length > 1
                                                ? 'Joint Leading Options'
                                                : isRating
                                                    ? 'Highest Rated Option'
                                                    : 'Leading Option'}
                                        </h4>

                                        <p className="mt-1 text-green-800">
                                            {leadingOptions
                                                .map(
                                                    (option) =>
                                                        option.optionText
                                                )
                                                .join(', ')}
                                        </p>

                                    </div>
                                )}

                            </div>
                        )}

                    </div>
                )}

                {/* Integration information */}
                <div className="mt-8 rounded-lg border border-slate-200 bg-white p-4">

                    <p className="text-sm text-slate-600">
                        Single-choice, multiple-choice and rating-based
                        voting use Spring Boot APIs and PostgreSQL.
                        Duplicate voting is prevented by the backend.
                    </p>

                </div>

                <p className="mt-6 text-center text-xs text-slate-400">
                    DecisionHub - Voting & Polling Module
                </p>

            </div>
        </div>
    )
}

export default Voting
