
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDecisionContext } from '../context/DecisionContext'

const pollTypes = [
    { value: 'SINGLE', label: 'Single Choice' },
    { value: 'MULTIPLE', label: 'Multiple Choice' },
    { value: 'RATING', label: 'Rating-Based' },
]

const votingModes = ['PUBLIC', 'PRIVATE', 'ANONYMOUS']

function Voting() {
    const {
        decisions,
        polls,
        setPolls,
        selections,
        setSelections,
        ballots,
        setBallots,
    } = useDecisionContext()

    const [decisionId, setDecisionId] = useState('')
    const [pollTitle, setPollTitle] = useState('')
    const [pollType, setPollType] = useState('SINGLE')
    const [votingMode, setVotingMode] = useState('PUBLIC')
    const [error, setError] = useState('')

    const selectedDecision = decisions.find(
        (decision) => String(decision.id) === decisionId
    )

    // Create a new poll
    const createPoll = (event) => {
        event.preventDefault()

        if (!selectedDecision) {
            setError('Please select a decision.')
            return
        }

        if (!pollTitle.trim()) {
            setError('Please enter a poll title.')
            return
        }

        if (selectedDecision.options.length < 2) {
            setError('At least two options are required.')
            return
        }

        if (
            selectedDecision.visibility === 'PRIVATE' &&
            votingMode === 'PUBLIC'
        ) {
            setError('A private decision cannot have a public poll.')
            return
        }

        const newPoll = {
            id: crypto.randomUUID(),
            decisionId: selectedDecision.id,
            decisionTitle: selectedDecision.title,
            decisionVisibility: selectedDecision.visibility,
            title: pollTitle.trim(),
            type: pollType,
            mode: votingMode,
            options: [...selectedDecision.options],
        }

        setPolls((previous) => [...previous, newPoll])

        setPollTitle('')
        setDecisionId('')
        setPollType('SINGLE')
        setVotingMode('PUBLIC')
        setError('')
    }

    // Single Choice selection
    const selectSingle = (pollId, option) => {
        if (ballots[pollId]) return

        setSelections((previous) => ({
            ...previous,
            [pollId]: [option],
        }))
    }

    // Multiple Choice selection
    const selectMultiple = (pollId, option) => {
        if (ballots[pollId]) return

        setSelections((previous) => {
            const current = previous[pollId] || []

            return {
                ...previous,
                [pollId]: current.includes(option)
                    ? current.filter((item) => item !== option)
                    : [...current, option],
            }
        })
    }

    // Rating-Based selection
    const selectRating = (pollId, option, value) => {
        if (ballots[pollId]) return

        setSelections((previous) => ({
            ...previous,
            [pollId]: {
                ...previous[pollId],
                [option]: value === '' ? '' : Number(value),
            },
        }))
    }

    // Validate voting selection
    const canSubmit = (poll) => {
        if (ballots[poll.id]) return false

        const selection = selections[poll.id]

        if (poll.type === 'RATING') {
            return poll.options.every((option) => {
                const rating = selection?.[option]

                return Number.isInteger(rating) &&
                    rating >= 1 &&
                    rating <= 5
            })
        }

        return Array.isArray(selection) &&
            selection.length > 0
    }

    // Submit vote
    const submitVote = (event, poll) => {
        event.preventDefault()

        if (!canSubmit(poll)) return

        const selection = selections[poll.id]

        setBallots((previous) => {
            if (previous[poll.id]) return previous

            return {
                ...previous,
                [poll.id]: {
                    selection:
                        poll.type === 'RATING'
                            ? { ...selection }
                            : [...selection],
                },
            }
        })
    }

    // Delete a demo poll
    const deletePoll = (pollId) => {
        if (!window.confirm('Delete this poll?')) return

        setPolls((previous) =>
            previous.filter((poll) => poll.id !== pollId)
        )

        setSelections((previous) => {
            const updated = { ...previous }
            delete updated[pollId]
            return updated
        })

        setBallots((previous) => {
            const updated = { ...previous }
            delete updated[pollId]
            return updated
        })
    }

    const renderResults = (poll) => {
        const ballot = ballots[poll.id]
        const totalVoters = ballot ? 1 : 0

        const results = poll.options.map((option) => {
            if (poll.type === 'RATING') {
                const average = ballot
                    ? Number(ballot.selection[option] || 0)
                    : 0

                return {
                    option,
                    value: average,
                    percentage: (average / 5) * 100,
                    label: `${average.toFixed(1)} / 5`,
                }
            }

            const count = ballot?.selection.includes(option)
                ? 1
                : 0

            const percentage = totalVoters
                ? (count / totalVoters) * 100
                : 0

            return {
                option,
                value: count,
                percentage,
                label: `${count} vote(s) (${percentage.toFixed(0)}%)`,
            }
        })

        const highestValue = Math.max(
            0,
            ...results.map((item) => item.value)
        )

        const leaders = results.filter(
            (item) => item.value === highestValue
        )

        return (
            <div className="mt-8 rounded-xl bg-slate-50 p-5">

                <h3 className="mb-5 text-lg font-bold">
                    Voting Results
                </h3>

                {results.map((item) => (
                    <div key={item.option} className="mb-5">

                        <div className="mb-2 flex justify-between gap-3 text-sm">
                            <span className="font-medium">
                                {item.option}
                            </span>

                            <span className="font-semibold text-indigo-600">
                                {item.label}
                            </span>
                        </div>

                        <div className="h-3 overflow-hidden rounded-full bg-slate-200">
                            <div
                                className="h-full rounded-full bg-indigo-600 transition-all"
                                style={{
                                    width: `${item.percentage}%`,
                                }}
                            />
                        </div>
                    </div>
                ))}

                <p className="font-semibold text-slate-700">
                    Total Participants: {totalVoters}
                </p>

                {poll.type === 'MULTIPLE' && (
                    <>
                        <p className="mt-2 text-sm text-slate-600">
                            Total Selections:{' '}
                            {results.reduce(
                                (total, item) => total + item.value,
                                0
                            )}
                        </p>

                        <p className="mt-2 text-xs text-slate-500">
                            Percentages represent participants selecting
                            each option. Their sum may exceed 100%.
                        </p>
                    </>
                )}

                {poll.type === 'RATING' && (
                    <p className="mt-2 text-sm text-slate-600">
                        Results show the average rating for each option.
                    </p>
                )}

                {ballot && highestValue > 0 && (
                    <div className="mt-5 rounded-lg bg-green-100 p-4">

                        <h4 className="font-bold text-green-900">
                            {leaders.length > 1
                                ? 'Joint Leading Options'
                                : 'Leading Option'}
                        </h4>

                        <p className="mt-1 text-green-800">
                            {leaders
                                .map((item) => item.option)
                                .join(', ')}
                        </p>
                    </div>
                )}
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-slate-50 p-4 md:p-6">
            <div className="mx-auto max-w-5xl">

                {/* Navigation */}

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
                    Voting & Polling
                </h1>

                <p className="mb-8 text-slate-500">
                    Create polls, participate in decisions and
                    view voting results.
                </p>

                {/* Create Poll */}

                <div className="mb-8 rounded-xl bg-white p-6 shadow-sm">

                    <h2 className="mb-5 text-xl font-bold">
                        Create a Poll
                    </h2>

                    {decisions.length === 0 ? (
                        <>
                            <p className="mb-4 text-slate-500">
                                Create a decision before creating a poll.
                            </p>

                            <Link
                                to="/decisions"
                                className="inline-block rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white"
                            >
                                Create a Decision
                            </Link>
                        </>
                    ) : (
                        <form
                            onSubmit={createPoll}
                            className="space-y-5"
                        >

                            <div>
                                <label className="mb-2 block font-medium">
                                    Select Decision
                                </label>

                                <select
                                    value={decisionId}
                                    onChange={(event) => {
                                        const id = event.target.value

                                        const decision = decisions.find(
                                            (item) => String(item.id) === id
                                        )

                                        setDecisionId(id)

                                        setVotingMode(
                                            decision?.visibility === 'PRIVATE'
                                                ? 'PRIVATE'
                                                : 'PUBLIC'
                                        )

                                        setError('')
                                    }}
                                    className="w-full rounded-lg border border-slate-300 p-3"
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
                            </div>

                            <div>
                                <label className="mb-2 block font-medium">
                                    Poll Title
                                </label>

                                <input
                                    type="text"
                                    value={pollTitle}
                                    onChange={(event) => {
                                        setPollTitle(event.target.value)
                                        setError('')
                                    }}
                                    placeholder="Enter poll title"
                                    className="w-full rounded-lg border border-slate-300 p-3"
                                />
                            </div>

                            <div className="grid gap-5 md:grid-cols-2">

                                <div>
                                    <label className="mb-2 block font-medium">
                                        Poll Type
                                    </label>

                                    <select
                                        value={pollType}
                                        onChange={(event) =>
                                            setPollType(event.target.value)
                                        }
                                        className="w-full rounded-lg border border-slate-300 p-3"
                                    >
                                        {pollTypes.map((type) => (
                                            <option
                                                key={type.value}
                                                value={type.value}
                                            >
                                                {type.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-2 block font-medium">
                                        Voting Mode
                                    </label>

                                    <select
                                        value={votingMode}
                                        onChange={(event) =>
                                            setVotingMode(event.target.value)
                                        }
                                        className="w-full rounded-lg border border-slate-300 p-3"
                                    >
                                        {votingModes.map((mode) => (
                                            <option
                                                key={mode}
                                                value={mode}
                                                disabled={
                                                    mode === 'PUBLIC' &&
                                                    selectedDecision?.visibility === 'PRIVATE'
                                                }
                                            >
                                                {mode}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {selectedDecision && (
                                <div className="rounded-lg bg-indigo-50 p-4">

                                    <h3 className="mb-3 font-semibold">
                                        Available Options
                                    </h3>

                                    <div className="flex flex-wrap gap-2">
                                        {selectedDecision.options.map(
                                            (option) => (
                                                <span
                                                    key={option}
                                                    className="rounded-full bg-white px-4 py-2 text-sm text-indigo-700"
                                                >
                                                    {option}
                                                </span>
                                            )
                                        )}
                                    </div>
                                </div>
                            )}

                            {error && (
                                <p className="text-sm text-red-600">
                                    {error}
                                </p>
                            )}

                            <button
                                type="submit"
                                className="rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
                            >
                                Create Poll
                            </button>
                        </form>
                    )}
                </div>

                {/* Active Polls */}

                <h2 className="mb-5 text-2xl font-bold">
                    Active Polls ({polls.length})
                </h2>

                {polls.length === 0 && (
                    <div className="rounded-xl bg-white p-6 text-slate-500 shadow-sm">
                        No polls created yet.
                    </div>
                )}

                <div className="space-y-6">

                    {polls.map((poll) => {
                        const hasVoted = Boolean(ballots[poll.id])
                        const selection = selections[poll.id]

                        return (
                            <div
                                key={poll.id}
                                className="rounded-xl bg-white p-6 shadow-sm"
                            >

                                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">

                                    <div>
                                        <h2 className="text-xl font-bold">
                                            {poll.title}
                                        </h2>

                                        <p className="mt-1 text-sm text-slate-500">
                                            Decision: {poll.decisionTitle}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => deletePoll(poll.id)}
                                        className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600"
                                    >
                                        Delete Poll
                                    </button>
                                </div>

                                {/* Poll Badges */}

                                <div className="mb-5 flex flex-wrap gap-2">

                                    <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
                                        {pollTypes.find(
                                            (type) => type.value === poll.type
                                        )?.label}
                                    </span>

                                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                        poll.mode === 'PUBLIC'
                                            ? 'bg-green-100 text-green-700'
                                            : poll.mode === 'PRIVATE'
                                                ? 'bg-amber-100 text-amber-700'
                                                : 'bg-purple-100 text-purple-700'
                                    }`}>
                                        {poll.mode}
                                    </span>

                                    {poll.decisionVisibility === 'PRIVATE' && (
                                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                                            Private Decision
                                        </span>
                                    )}
                                </div>

                                {poll.mode === 'PRIVATE' && (
                                    <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                                        Private poll preview.
                                        Authorized access requires backend integration.
                                    </p>
                                )}

                                {poll.mode === 'ANONYMOUS' && (
                                    <p className="mb-4 rounded-lg bg-purple-50 p-3 text-sm text-purple-700">
                                        Anonymous poll preview.
                                        Voter identities are not displayed.
                                    </p>
                                )}

                                <p className="mb-4 text-sm text-slate-600">
                                    {poll.type === 'SINGLE'
                                        ? 'Select one preferred option.'
                                        : poll.type === 'MULTIPLE'
                                            ? 'Select one or more options.'
                                            : 'Rate every option from 1 to 5.'}
                                </p>

                                {/* Voting Form */}

                                <form
                                    onSubmit={(event) =>
                                        submitVote(event, poll)
                                    }
                                >

                                    <div className="space-y-3">

                                        {poll.options.map((option) => (
                                            <div
                                                key={option}
                                                className="rounded-lg border border-slate-200 p-4"
                                            >

                                                {poll.type === 'RATING' ? (
                                                    <div className="flex flex-wrap items-center justify-between gap-3">

                                                        <span className="font-medium">
                                                            {option}
                                                        </span>

                                                        <select
                                                            aria-label={`Rate ${option}`}
                                                            value={selection?.[option] ?? ''}
                                                            disabled={hasVoted}
                                                            onChange={(event) =>
                                                                selectRating(
                                                                    poll.id,
                                                                    option,
                                                                    event.target.value
                                                                )
                                                            }
                                                            className="rounded-lg border border-slate-300 bg-white p-2"
                                                        >
                                                            <option value="">
                                                                Select Rating
                                                            </option>

                                                            {[1, 2, 3, 4, 5].map(
                                                                (rating) => (
                                                                    <option
                                                                        key={rating}
                                                                        value={rating}
                                                                    >
                                                                        {rating} / 5
                                                                    </option>
                                                                )
                                                            )}
                                                        </select>
                                                    </div>
                                                ) : (
                                                    <label className="flex cursor-pointer items-center gap-3">

                                                        <input
                                                            type={
                                                                poll.type === 'SINGLE'
                                                                    ? 'radio'
                                                                    : 'checkbox'
                                                            }
                                                            name={`vote-${poll.id}`}
                                                            checked={
                                                                Array.isArray(selection) &&
                                                                selection.includes(option)
                                                            }
                                                            disabled={hasVoted}
                                                            onChange={() =>
                                                                poll.type === 'SINGLE'
                                                                    ? selectSingle(
                                                                        poll.id,
                                                                        option
                                                                    )
                                                                    : selectMultiple(
                                                                        poll.id,
                                                                        option
                                                                    )
                                                            }
                                                            className="h-5 w-5 accent-indigo-600"
                                                        />

                                                        <span className="font-medium">
                                                            {option}
                                                        </span>
                                                    </label>
                                                )}
                                            </div>
                                        ))}
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={!canSubmit(poll)}
                                        className="mt-5 rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {hasVoted
                                            ? 'Vote Submitted'
                                            : 'Submit Vote'}
                                    </button>
                                </form>

                                {hasVoted && (
                                    <div className="mt-4 rounded-lg bg-green-50 p-4 text-sm font-medium text-green-700">
                                        Your vote was submitted successfully!
                                        You cannot vote again in this demo poll.
                                    </div>
                                )}

                                {renderResults(poll)}
                            </div>
                        )
                    })}
                </div>

                <div className="mt-8 rounded-lg border border-slate-200 bg-white p-4">

                    <p className="text-sm text-slate-500">
                        Demo mode — polls and votes are stored temporarily
                        in React memory. Authentication, privacy enforcement,
                        multi-user voting and permanent storage require
                        backend integration.
                    </p>
                </div>

                <p className="mt-6 text-center text-xs text-slate-400">
                    DecisionHub — Voting & Polling Module
                </p>
            </div>
        </div>
    )
}

export default Voting