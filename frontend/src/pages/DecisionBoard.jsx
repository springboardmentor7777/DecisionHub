
import { useState, useEffect } from 'react'
import { getCommunities } from '../services/communityService'
import { Link } from 'react-router-dom'
import { useDecisionContext } from '../context/DecisionContext'

import {
    getDecisions,
    createDecision,
    updateDecision,
    deleteDecision as deleteDecisionApi,
} from '../services/decisionService'

import {
    getOptions,
    createOption,
    updateOption,
    deleteOption,
} from '../services/optionService'

// Preserve compatibility with Voting and Comparison
const normalizeDecision = (decision) => ({
    ...decision,
    optionDetails: decision.options || [],
    options: (decision.options || []).map((option) =>
        typeof option === 'string'
            ? option
            : option.optionText
    ),
})

const pollLabels = {
    SINGLE_CHOICE: 'Single Choice',
    MULTIPLE_CHOICE: 'Multiple Choice',
    RATING_BASED: 'Rating-Based',
}

function DecisionBoard() {
    const { decisions, setDecisions } = useDecisionContext()

    const [groups, setGroups] = useState([])
    const [group, setGroup] = useState('')
    const [deadline, setDeadline] = useState('')
    const [filter, setFilter] = useState(() => new URLSearchParams(window.location.search).get('community') || '')
    const [groupError, setGroupError] = useState('')
    const [title, setTitle] = useState('')
    const [visibility, setVisibility] = useState('PUBLIC')
    const [pollType, setPollType] = useState('SINGLE_CHOICE')
    const [anonymous, setAnonymous] = useState(false)
    const [optionInput, setOptionInput] = useState('')
    const [options, setOptions] = useState([])
    const [editingId, setEditingId] = useState(null)

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')

    // Load decisions from backend
    useEffect(() => {
        let active = true

        const loadDecisions = async () => {
            try {
                const data = await getDecisions()

                if (active) {
                    setDecisions(data.map(normalizeDecision))
                }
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
        getCommunities().then(data => { if (active) setGroups(data) })
            .catch(() => { if (active) setGroupError('Communities unavailable. Reload to try again.') })

        return () => {
            active = false
        }
    }, [setDecisions])

    // Refresh options after backend changes
    const refreshOptions = async (decisionId) => {
        const details = await getOptions(decisionId)

        const texts = details.map(
            (option) => option.optionText
        )

        setOptions(texts)

        setDecisions((previous) =>
            previous.map((decision) =>
                decision.id === decisionId
                    ? {
                        ...decision,
                        options: texts,
                        optionDetails: details,
                    }
                    : decision
            )
        )
    }

    // Add option
    const addOption = async () => {
        const value = optionInput.trim()

        if (!value || saving) return

        setError('')
        setSuccess('')

        if (value.length > 255) {
            setError('Option must not exceed 255 characters.')
            return
        }

        if (
            options.some(
                (option) =>
                    option.toLowerCase() === value.toLowerCase()
            )
        ) {
            setError('Duplicate options are not allowed.')
            return
        }

        // Adding options for a new decision
        if (editingId === null) {
            setOptions([...options, value])
            setOptionInput('')
            return
        }

        // Adding options to an existing decision
        setSaving(true)

        try {
            await createOption(editingId, value)

            await refreshOptions(editingId)

            setOptionInput('')
            setSuccess('Option added successfully.')
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to add option.'
            )
        } finally {
            setSaving(false)
        }
    }

    // Edit existing option
    const editOption = async (index) => {
        if (editingId === null || saving) return

        const input = window.prompt(
            'Edit option',
            options[index]
        )

        if (input === null) return

        const value = input.trim()

        setError('')
        setSuccess('')

        if (!value || value.length > 255) {
            setError('Enter a valid option.')
            return
        }

        if (value === options[index]) return

        if (
            options.some(
                (option, i) =>
                    i !== index &&
                    option.toLowerCase() === value.toLowerCase()
            )
        ) {
            setError('Duplicate options are not allowed.')
            return
        }

        setSaving(true)

        try {
            const details = await getOptions(editingId)

            const option = details.find(
                (item) =>
                    item.optionText === options[index]
            )

            if (!option) {
                throw new Error('Option not found.')
            }

            await updateOption(option.id, value)

            await refreshOptions(editingId)

            setSuccess('Option updated successfully.')
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to update option.'
            )
        } finally {
            setSaving(false)
        }
    }

    // Remove option
    const removeOption = async (index) => {
        if (saving) return

        // Remove option from new decision
        if (editingId === null) {
            setOptions(
                options.filter((_, i) => i !== index)
            )
            return
        }

        setError('')
        setSuccess('')

        if (options.length <= 2) {
            setError(
                'At least two options are required.'
            )
            return
        }

        const confirmed = window.confirm(
            'Are you sure you want to delete this option?'
        )

        if (!confirmed) return

        setSaving(true)

        try {
            const details = await getOptions(editingId)

            const option = details.find(
                (item) =>
                    item.optionText === options[index]
            )

            if (!option) {
                throw new Error('Option not found.')
            }

            await deleteOption(option.id)

            await refreshOptions(editingId)

            setSuccess('Option removed successfully.')
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to remove option.'
            )
        } finally {
            setSaving(false)
        }
    }

    // Reset form
    const resetForm = () => {
        setTitle('')
        setGroup('')
        setDeadline('')
        setVisibility('PUBLIC')
        setPollType('SINGLE_CHOICE')
        setAnonymous(false)
        setOptions([])
        setOptionInput('')
        setEditingId(null)
    }

    // Create or update decision
    const addDecision = async (event) => {
        event.preventDefault()

        if (saving || loading) return

        setError('')
        setSuccess('')

        if (!title.trim() || options.length < 2) {
            setError(
                'Enter a decision title and at least two options.'
            )
            return
        }

        const decisionData = {
            title: title.trim(),
            visibility,
            options: [...options],
            ...(editingId === null && group ? { communityId: group } : {}),
            ...(editingId === null && deadline ? { closesAt: new Date(deadline).toISOString() } : {}),
            ...(editingId === null
                ? { pollType, anonymous }
                : {}),
        }

        setSaving(true)

        try {
            if (editingId !== null) {
                const response = await updateDecision(
                    editingId,
                    decisionData
                )

                const updated = normalizeDecision(response)

                setDecisions((previous) =>
                    previous.map((decision) =>
                        decision.id === editingId
                            ? updated
                            : decision
                    )
                )

                setSuccess(
                    'Decision updated successfully.'
                )
            } else {
                const response = await createDecision(
                    decisionData
                )

                const created = normalizeDecision(response)

                setDecisions((previous) => [
                    ...previous,
                    created,
                ])

                setSuccess(
                    'Decision created successfully.'
                )
            }

            resetForm()
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to save decision.'
            )
        } finally {
            setSaving(false)
        }
    }

    // Edit decision
    const editDecision = (decision) => {
        if (!decision.canEdit || saving) return

        setError('')
        setSuccess('')
        setEditingId(decision.id)
        setTitle(decision.title)
        setVisibility(decision.visibility)

        setPollType(
            decision.pollType || 'SINGLE_CHOICE'
        )

        setAnonymous(Boolean(decision.anonymous))
        setOptions([...decision.options])
        setOptionInput('')

        window.scrollTo({
            top: 0,
            behavior: 'smooth',
        })
    }

    // Delete decision
    const deleteDecision = async (id) => {
        if (saving) return

        const confirmed = window.confirm(
            'Are you sure you want to delete this decision?'
        )

        if (!confirmed) return

        setError('')
        setSuccess('')
        setSaving(true)

        try {
            await deleteDecisionApi(id)

            setDecisions((previous) =>
                previous.filter(
                    (decision) => decision.id !== id
                )
            )

            if (editingId === id) {
                resetForm()
            }

            setSuccess(
                'Decision deleted successfully.'
            )
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to delete decision.'
            )
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="min-h-screen bg-slate-50 p-6">
            <div className="mx-auto max-w-4xl">

                <h1 className="mb-2 text-3xl font-bold text-slate-900">
                    Decision Board
                </h1>

                <p className="mb-6 text-slate-500">
                    Create, manage, vote and compare decisions.
                </p>

                {/* Navigation */}
                <div className="mb-6 flex flex-wrap gap-3">

                    <Link
                        to="/"
                        className="rounded-lg bg-slate-200 px-5 py-3 font-semibold text-slate-700"
                    >
                        Home
                    </Link>

                    <Link
                        to="/voting"
                        className="rounded-lg bg-green-600 px-5 py-3 font-semibold text-white hover:bg-green-700"
                    >
                        Go to Voting
                    </Link>

                    <Link
                        to="/compare"
                        className="rounded-lg bg-purple-600 px-5 py-3 font-semibold text-white hover:bg-purple-700"
                    >
                        Compare Options
                    </Link>

                </div>

                {/* Error message */}
                {error && (
                    <div
                        role="alert"
                        className="mb-4 rounded-lg bg-red-50 p-4 text-red-700"
                    >
                        {error}
                    </div>
                )}

                {/* Success message */}
                {success && (
                    <div
                        role="status"
                        className="mb-4 rounded-lg bg-green-50 p-4 text-green-700"
                    >
                        {success}
                    </div>
                )}

                {/* Create / Edit Decision */}
                <form
                    onSubmit={addDecision}
                    className="rounded-xl bg-white p-6 shadow-sm"
                >

                    <h2 className="mb-4 text-xl font-semibold">
                        {editingId !== null
                            ? 'Edit Decision'
                            : 'Create Decision'}
                    </h2>

                    <fieldset disabled={saving || loading}>

                        {/* Decision Title */}
                        <input
                            type="text"
                            placeholder="Enter decision title"
                            value={title}
                            maxLength={255}
                            onChange={(event) =>
                                setTitle(event.target.value)
                            }
                            className="mb-4 w-full rounded-lg border border-slate-300 p-3"
                        />

                        {/* Visibility */}
                        <select
                            aria-label="Visibility"
                            value={visibility}
                            onChange={(event) =>
                                setVisibility(event.target.value)
                            }
                            className="mb-4 w-full rounded-lg border border-slate-300 p-3"
                        >
                            <option value="PUBLIC">
                                Public
                            </option>

                            <option value="PRIVATE">
                                Private
                            </option>
                        </select>

                        {editingId === null && <>
                            {groupError && <p className="mb-3 text-sm text-amber-800">{groupError}</p>}
                            <label className="mb-4 block font-medium">Community
                                <select value={group} onChange={e => setGroup(e.target.value)}
                                    className="mt-2 block w-full rounded-lg border border-slate-300 p-3">
                                    <option value="">No community</option>
                                    {groups.filter(g => g.joined).map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                                </select>
                            </label>
                            {visibility === 'PRIVATE' && <p className="mb-4 text-sm text-slate-600">
                                {group ? 'Visible to you and all current members. Anyone can join this community.' : 'Only you can view and vote on this board.'}
                            </p>}
                            <label className="mb-4 block font-medium">Voting deadline (optional, local time)
                                <input type="datetime-local" value={deadline} onChange={e => setDeadline(e.target.value)}
                                    className="mt-2 block w-full min-w-0 rounded-lg border border-slate-300 p-3"/>
                            </label>
                        </>}

                        {/* Voting Type */}
                        <label
                            htmlFor="pollType"
                            className="mb-2 block font-medium"
                        >
                            Voting Type
                        </label>

                        <select
                            id="pollType"
                            value={pollType}
                            disabled={editingId !== null}
                            onChange={(event) =>
                                setPollType(event.target.value)
                            }
                            className="mb-4 w-full rounded-lg border border-slate-300 p-3 disabled:bg-slate-100"
                        >
                            {Object.entries(pollLabels).map(
                                ([value, label]) => (
                                    <option
                                        key={value}
                                        value={value}
                                    >
                                        {label}
                                    </option>
                                )
                            )}
                        </select>

                        {/* Anonymous Voting */}
                        <label className="mb-4 flex items-center gap-2">

                            <input
                                type="checkbox"
                                checked={anonymous}
                                disabled={editingId !== null}
                                onChange={(event) =>
                                    setAnonymous(
                                        event.target.checked
                                    )
                                }
                            />

                            Enable Anonymous Voting

                        </label>

                        {editingId !== null && (
                            <p className="mb-4 text-sm text-slate-500">
                                Voting type and anonymity cannot be
                                changed after creation.
                            </p>
                        )}

                        {/* Decision Options */}
                        <h3 className="mb-3 font-semibold">
                            Decision Options
                        </h3>

                        {editingId !== null && (
                            <p className="mb-4 text-sm text-slate-500">
                                Option changes are saved immediately.
                                Voting and comparison restrictions
                                apply. Cancel does not undo saved
                                option changes.
                            </p>
                        )}

                        {/* Add Option */}
                        <div className="mb-4 flex gap-2">

                            <input
                                type="text"
                                placeholder="Enter a decision option"
                                value={optionInput}
                                maxLength={255}
                                onChange={(event) =>
                                    setOptionInput(
                                        event.target.value
                                    )
                                }
                                className="w-full rounded-lg border border-slate-300 p-3"
                            />

                            <button
                                type="button"
                                onClick={addOption}
                                className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700"
                            >
                                Add
                            </button>

                        </div>

                        {/* Added Options */}
                        <div className="mb-5 space-y-2">

                            {options.map((option, index) => (
                                <div
                                    key={index}
                                    className="flex items-center justify-between rounded-lg bg-slate-100 px-4 py-3"
                                >

                                    <span>{option}</span>

                                    <div className="flex gap-4">

                                        {editingId !== null && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    editOption(index)
                                                }
                                                className="font-medium text-indigo-600 hover:text-indigo-800"
                                            >
                                                Edit
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() =>
                                                removeOption(index)
                                            }
                                            className="font-medium text-red-600 hover:text-red-800"
                                        >
                                            Remove
                                        </button>

                                    </div>

                                </div>
                            ))}

                        </div>

                        {/* Submit Buttons */}
                        <div className="flex flex-wrap gap-3">

                            <button
                                type="submit"
                                className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                                {saving
                                    ? 'Saving...'
                                    : editingId !== null
                                        ? 'Update Decision'
                                        : 'Create Decision'}
                            </button>

                            {editingId !== null && (
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="rounded-lg bg-slate-200 px-5 py-3 font-semibold text-slate-700"
                                >
                                    Cancel
                                </button>
                            )}

                        </div>

                    </fieldset>

                </form>

                {/* Decisions */}
                <h2 className="mb-4 mt-8 text-xl font-semibold">
                    My Decisions
                </h2>
                {(groups.length > 0 || filter) && <select aria-label="Filter by community" className="mb-5 max-w-full rounded-lg border p-2"
                    value={filter} onChange={e => setFilter(e.target.value)}>
                    <option value="">All communities and personal boards</option>
                    {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>}
                {!loading && filter && !decisions.some(d => d.communityId === filter) &&
                    <p className="mb-5">No visible boards in this community.</p>}

                {loading && (
                    <p className="text-slate-500">
                        Loading decisions...
                    </p>
                )}

                <div className="space-y-4">

                    {decisions.filter(d => !filter || d.communityId === filter).map((decision) => (
                        <div
                            key={decision.id}
                            className="rounded-xl bg-white p-5 shadow-sm"
                        >

                            <div className="flex flex-wrap items-start justify-between gap-4">

                                <div>

                                    <h3 className="text-lg font-semibold">
                                        {decision.title}
                                    </h3>

                                    <p className="mt-1 text-sm text-slate-500">

                                        {decision.communityId ? (groups.find(g => g.id === decision.communityId)?.name || 'Community') + ' · ' : ''}
                                        {decision.visibility}
                                        {decision.closesAt && ' · ' + (decision.status === 'CLOSED' ? 'Closed' :
                                            'Closes ' + new Date(decision.closesAt).toLocaleString())}

                                        {' · '}

                                        {pollLabels[
                                        decision.pollType ||
                                        'SINGLE_CHOICE'
                                            ]}

                                        {decision.anonymous
                                            ? ' · Anonymous'
                                            : ''}

                                    </p>

                                </div>

                                {decision.canEdit && (
                                    <div className="flex flex-wrap gap-2">

                                        <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() =>
                                                editDecision(decision)
                                            }
                                            className="rounded-lg bg-indigo-50 px-4 py-2 text-indigo-600"
                                        >
                                            Edit
                                        </button>

                                        <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() =>
                                                deleteDecision(
                                                    decision.id
                                                )
                                            }
                                            className="rounded-lg bg-red-50 px-4 py-2 text-red-600"
                                        >
                                            Delete
                                        </button>

                                    </div>
                                )}

                            </div>

                            {/* Decision Options */}
                            <div className="mt-4">

                                <p className="mb-2 font-medium">
                                    Options:
                                </p>

                                <ul className="list-inside list-disc space-y-1 text-slate-600">

                                    {decision.options.map(
                                        (option, index) => (
                                            <li key={index}>
                                                {option}
                                            </li>
                                        )
                                    )}

                                </ul>

                            </div>

                            {/* Decision Actions */}
                            <div className="mt-5 flex flex-wrap gap-3">
                                <Link to={'/discussion/'+decision.id}
                                    className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">
                                    Discussion &amp; activity
                                </Link>

                                <Link
                                    to={'/voting?board='+decision.id}
                                    className="rounded-lg bg-green-600 px-4 py-2 font-semibold text-white"
                                >
                                    Vote Now
                                </Link>

                                <Link
                                    to={'/compare?board='+decision.id}
                                    className="rounded-lg bg-purple-600 px-4 py-2 font-semibold text-white"
                                >
                                    Compare Options
                                </Link>

                            </div>

                        </div>
                    ))}

                    {!loading &&
                        !error &&
                        decisions.length === 0 && (
                            <p className="text-slate-500">
                                No decisions created yet.
                            </p>
                        )}

                </div>

                <p className="mt-6 text-xs text-slate-400">
                    Decisions are saved through the backend API
                    in PostgreSQL.
                </p>

            </div>
        </div>
    )
}

export default DecisionBoard
