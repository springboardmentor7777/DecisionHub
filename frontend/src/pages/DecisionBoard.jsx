
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDecisionContext } from '../context/DecisionContext'

function DecisionBoard() {
    const { decisions, setDecisions } = useDecisionContext()

    const [title, setTitle] = useState('')
    const [visibility, setVisibility] = useState('PUBLIC')
    const [optionInput, setOptionInput] = useState('')
    const [options, setOptions] = useState([])
    const [editingId, setEditingId] = useState(null)

    // Add decision option
    const addOption = () => {
        const value = optionInput.trim()

        if (!value) return

        if (
            options.some(
                (option) =>
                    option.toLowerCase() === value.toLowerCase()
            )
        ) {
            return
        }

        setOptions([...options, value])
        setOptionInput('')
    }

    // Remove decision option
    const removeOption = (index) => {
        setOptions(options.filter((_, i) => i !== index))
    }

    // Reset form
    const resetForm = () => {
        setTitle('')
        setVisibility('PUBLIC')
        setOptions([])
        setOptionInput('')
        setEditingId(null)
    }

    // Create or update decision
    const addDecision = (event) => {
        event.preventDefault()

        if (!title.trim() || options.length < 2) {
            alert('Enter a decision title and at least two options.')
            return
        }

        if (editingId !== null) {
            setDecisions(
                decisions.map((decision) =>
                    decision.id === editingId
                        ? {
                            ...decision,
                            title: title.trim(),
                            visibility,
                            options: [...options],
                        }
                        : decision
                )
            )
        } else {
            const newDecision = {
                id: crypto.randomUUID(),
                title: title.trim(),
                visibility,
                options: [...options],
            }

            setDecisions([...decisions, newDecision])
        }

        resetForm()
    }

    // Edit decision
    const editDecision = (decision) => {
        setEditingId(decision.id)
        setTitle(decision.title)
        setVisibility(decision.visibility)
        setOptions([...decision.options])
        setOptionInput('')

        window.scrollTo({
            top: 0,
            behavior: 'smooth',
        })
    }

    // Delete decision
    const deleteDecision = (id) => {
        setDecisions(
            decisions.filter((decision) => decision.id !== id)
        )

        if (editingId === id) {
            resetForm()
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

                    {/* Decision Title */}
                    <input
                        type="text"
                        placeholder="Enter decision title"
                        value={title}
                        onChange={(event) =>
                            setTitle(event.target.value)
                        }
                        className="mb-4 w-full rounded-lg border border-slate-300 p-3"
                    />

                    {/* Visibility */}
                    <select
                        value={visibility}
                        onChange={(event) =>
                            setVisibility(event.target.value)
                        }
                        className="mb-4 w-full rounded-lg border border-slate-300 p-3"
                    >
                        <option value="PUBLIC">Public</option>
                        <option value="PRIVATE">Private</option>
                    </select>

                    {/* Decision Options */}
                    <h3 className="mb-3 font-semibold">
                        Decision Options
                    </h3>

                    <div className="mb-4 flex gap-2">
                        <input
                            type="text"
                            placeholder="Enter a decision option"
                            value={optionInput}
                            onChange={(event) =>
                                setOptionInput(event.target.value)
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

                                <button
                                    type="button"
                                    onClick={() => removeOption(index)}
                                    className="font-medium text-red-600"
                                >
                                    Remove
                                </button>
                            </div>
                        ))}
                    </div>

                    {/* Submit Buttons */}
                    <div className="flex flex-wrap gap-3">
                        <button
                            type="submit"
                            className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700"
                        >
                            {editingId !== null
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
                </form>

                {/* My Decisions */}
                <h2 className="mb-4 mt-8 text-xl font-semibold">
                    My Decisions
                </h2>

                <div className="space-y-4">
                    {decisions.map((decision) => (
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
                                        {decision.visibility}
                                    </p>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            editDecision(decision)
                                        }
                                        className="rounded-lg bg-indigo-50 px-4 py-2 text-indigo-600"
                                    >
                                        Edit
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            deleteDecision(decision.id)
                                        }
                                        className="rounded-lg bg-red-50 px-4 py-2 text-red-600"
                                    >
                                        Delete
                                    </button>
                                </div>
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
                                <Link
                                    to="/voting"
                                    className="rounded-lg bg-green-600 px-4 py-2 font-semibold text-white"
                                >
                                    Vote Now
                                </Link>

                                <Link
                                    to="/compare"
                                    className="rounded-lg bg-purple-600 px-4 py-2 font-semibold text-white"
                                >
                                    Compare Options
                                </Link>
                            </div>
                        </div>
                    ))}

                    {decisions.length === 0 && (
                        <p className="text-slate-500">
                            No decisions created yet.
                        </p>
                    )}
                </div>

                <p className="mt-6 text-xs text-slate-400">
                    Demo mode — decisions are stored temporarily
                    in browser memory.
                </p>
            </div>
        </div>
    )
}

export default DecisionBoard
