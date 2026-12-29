
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useDecisionContext } from '../context/DecisionContext'

import {
    getCommunities,
    inviteMember,
    createCommunity as createCommunityApi,
    joinCommunity,
    leaveCommunity,
    deleteCommunity as deleteCommunityApi,
} from '../services/communityService'

const categories = [
    'Career',
    'Education',
    'Technology',
    'Travel',
    'Finance',
    'Lifestyle',
]

function Invitation({ id }) {
    const [status, setStatus] = useState('')
    async function invite(event) {
        event.preventDefault()
        const form = event.currentTarget
        try {
            await inviteMember(id, new FormData(form).get('email').trim())
            setStatus('Eligible members will receive an in-app invitation.')
            form.reset()
        } catch {
            setStatus('Could not send the invitation. Please try again.')
        }
    }
    return <details className="mb-4">
        <summary className="cursor-pointer text-sm font-semibold text-indigo-700">Invite someone</summary>
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={invite}>
            <input name="email" type="email" required aria-label="Member email" placeholder="Account email"
                className="min-w-0 rounded-lg border p-2"/>
            <button className="font-semibold text-indigo-700">Send invitation</button>
        </form>
        {status && <p role="status" className="mt-2 text-sm">{status}</p>}
    </details>
}

function Communities() {
    const { communities, setCommunities } = useDecisionContext()

    const [name, setName] = useState('')
    const [description, setDescription] = useState('')
    const [category, setCategory] = useState('')
    const [selectedCategory, setSelectedCategory] = useState('All')
    const [search, setSearch] = useState('')
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [showJoinedOnly, setShowJoinedOnly] = useState(false)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        let active = true

        const loadCommunities = async () => {
            try {
                const data = await getCommunities()

                if (active) {
                    setCommunities(data)
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.message ||
                        'Unable to load communities.'
                    )
                }
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }

        loadCommunities()

        return () => {
            active = false
        }
    }, [setCommunities])

    const createCommunity = async (event) => {
        event.preventDefault()

        if (saving || loading) return

        setError('')
        setSuccess('')

        if (!name.trim()) {
            setError('Please enter a community name.')
            return
        }

        if (!category) {
            setError('Please select a community category.')
            return
        }

        if (!description.trim()) {
            setError('Please enter a community description.')
            return
        }

        const duplicate = communities.some(
            (community) =>
                community.name.toLowerCase() ===
                name.trim().toLowerCase()
        )

        if (duplicate) {
            setError('A community with this name already exists.')
            return
        }

        setSaving(true)

        try {
            const newCommunity = await createCommunityApi({
                name: name.trim(),
                description: description.trim(),
                category,
            })

            setCommunities((previous) => [
                ...previous,
                newCommunity,
            ])

            setName('')
            setDescription('')
            setCategory('')
            setSelectedCategory('All')
            setSearch('')
            setShowJoinedOnly(false)

            setSuccess('Community created successfully!')
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to create community.'
            )
        } finally {
            setSaving(false)
        }
    }

    const toggleMembership = async (id) => {
        if (saving || loading) return

        const community = communities.find(
            (item) => item.id === id
        )

        if (!community) return

        setError('')
        setSuccess('')
        setSaving(true)

        try {
            const updatedCommunity = community.joined
                ? await leaveCommunity(id)
                : await joinCommunity(id)

            setCommunities((previous) =>
                previous.map((item) =>
                    item.id === id ? updatedCommunity : item
                )
            )

            setSuccess(
                updatedCommunity.joined
                    ? 'Community joined successfully!'
                    : 'Community left successfully!'
            )
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to update community membership.'
            )
        } finally {
            setSaving(false)
        }
    }

    const deleteCommunity = async (id) => {
        if (saving || loading) return

        const community = communities.find(
            (item) => item.id === id
        )

        if (!community?.canDelete) return

        const confirmed = window.confirm(
            'Are you sure you want to delete this community?'
        )

        if (!confirmed) return

        setError('')
        setSuccess('')
        setSaving(true)

        try {
            await deleteCommunityApi(id)

            setCommunities((previous) =>
                previous.filter(
                    (community) => community.id !== id
                )
            )

            setSuccess('Community deleted successfully!')
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to delete community.'
            )
        } finally {
            setSaving(false)
        }
    }

    const filteredCommunities = communities.filter(
        (community) => {
            const matchesCategory =
                selectedCategory === 'All' ||
                community.category === selectedCategory

            const searchTerm = search.trim().toLowerCase()

            const matchesSearch =
                community.name.toLowerCase().includes(searchTerm) ||
                (community.description || '').toLowerCase().includes(searchTerm) ||
                (community.category || '').toLowerCase().includes(searchTerm)

            const matchesMembership =
                !showJoinedOnly || community.joined

            return (
                matchesCategory &&
                matchesSearch &&
                matchesMembership
            )
        }
    )

    const joinedCount = communities.filter(
        (community) => community.joined
    ).length

    const totalMembers = communities.reduce(
        (total, community) => total + (community.members || 0),
        0
    )

    return (
        <div className="min-h-screen bg-slate-50 p-6">
            <div className="mx-auto max-w-6xl">

                {/* Navigation */}

                <div className="mb-6 flex flex-wrap gap-3">
                    <Link
                        to="/dashboard"
                        className="rounded-lg bg-slate-200 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-300"
                    >
                        Back to Dashboard
                    </Link>

                    <Link
                        to="/"
                        className="rounded-lg bg-white px-5 py-3 font-semibold text-slate-700 shadow-sm"
                    >
                        Home
                    </Link>
                </div>

                {/* Page Heading */}

                <h1 className="mb-2 text-3xl font-bold text-slate-900">
                    Community Management
                </h1>

                <p className="mb-6 text-slate-500">
                    Discover, create and join communities based
                    on your interests.
                </p>

                {/* Status Messages */}

                {error && (
                    <p
                        role="alert"
                        className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600"
                    >
                        {error}
                    </p>
                )}

                {success && (
                    <p
                        role="status"
                        className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700"
                    >
                        {success}
                    </p>
                )}

                {/* Community Statistics */}

                <div className="mb-8 grid gap-4 sm:grid-cols-3">

                    <div className="rounded-xl bg-white p-5 shadow-sm">
                        <p className="text-sm text-slate-500">
                            Total Communities
                        </p>

                        <h2 className="mt-2 text-3xl font-bold text-indigo-600">
                            {communities.length}
                        </h2>
                    </div>

                    <div className="rounded-xl bg-white p-5 shadow-sm">
                        <p className="text-sm text-slate-500">
                            Joined Communities
                        </p>

                        <h2 className="mt-2 text-3xl font-bold text-green-600">
                            {joinedCount}
                        </h2>
                    </div>

                    <div className="rounded-xl bg-white p-5 shadow-sm">
                        <p className="text-sm text-slate-500">
                            Total Memberships
                        </p>

                        <h2 className="mt-2 text-3xl font-bold text-purple-600">
                            {totalMembers}
                        </h2>
                    </div>

                </div>

                {/* Create Community */}

                <form
                    onSubmit={createCommunity}
                    className="mb-8 rounded-xl bg-white p-6 shadow-sm"
                >
                    <h2 className="mb-5 text-xl font-semibold text-slate-900">
                        Create Community
                    </h2>

                    <fieldset disabled={saving || loading}>

                        <label
                            htmlFor="community-name"
                            className="mb-2 block font-medium text-slate-700"
                        >
                            Community Name
                        </label>

                        <input
                            id="community-name"
                            type="text"
                            placeholder="Enter community name"
                            value={name}
                            maxLength={100}
                            onChange={(event) =>
                                setName(event.target.value)
                            }
                            className="mb-4 w-full rounded-lg border border-slate-300 p-3"
                        />

                        <label
                            htmlFor="community-category"
                            className="mb-2 block font-medium text-slate-700"
                        >
                            Community Category
                        </label>

                        <select
                            id="community-category"
                            value={category}
                            onChange={(event) =>
                                setCategory(event.target.value)
                            }
                            className="mb-4 w-full rounded-lg border border-slate-300 bg-white p-3"
                        >
                            <option value="">
                                Select Category
                            </option>

                            {categories.map((item) => (
                                <option key={item} value={item}>
                                    {item}
                                </option>
                            ))}
                        </select>

                        <label
                            htmlFor="community-description"
                            className="mb-2 block font-medium text-slate-700"
                        >
                            Community Description
                        </label>

                        <textarea
                            id="community-description"
                            placeholder="Describe your community"
                            value={description}
                            maxLength={500}
                            onChange={(event) =>
                                setDescription(event.target.value)
                            }
                            rows={3}
                            className="mb-4 w-full rounded-lg border border-slate-300 p-3"
                        />

                        <button
                            type="submit"
                            className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                            {saving ? 'Please wait...' : 'Create Community'}
                        </button>

                    </fieldset>
                </form>

                {/* Search and Category Filters */}

                <div className="mb-6 rounded-xl bg-white p-6 shadow-sm">

                    <h2 className="mb-4 text-xl font-semibold text-slate-900">
                        Explore Communities
                    </h2>

                    <input
                        type="text"
                        placeholder="Search communities..."
                        value={search}
                        onChange={(event) =>
                            setSearch(event.target.value)
                        }
                        className="mb-5 w-full rounded-lg border border-slate-300 p-3"
                    />

                    <div className="mb-5 flex flex-wrap gap-2">

                        {['All', ...categories].map((item) => (
                            <button
                                key={item}
                                type="button"
                                onClick={() =>
                                    setSelectedCategory(item)
                                }
                                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                                    selectedCategory === item
                                        ? 'bg-indigo-600 text-white'
                                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                            >
                                {item}
                            </button>
                        ))}

                    </div>

                    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">

                        <input
                            type="checkbox"
                            checked={showJoinedOnly}
                            onChange={(event) =>
                                setShowJoinedOnly(event.target.checked)
                            }
                            className="h-4 w-4 accent-indigo-600"
                        />

                        Show only my joined communities

                    </label>

                </div>

                {/* Community List */}

                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">

                    <h2 className="text-xl font-semibold text-slate-900">
                        Available Communities
                    </h2>

                    <span className="text-sm text-slate-500">
                        {filteredCommunities.length} communities found
                    </span>

                </div>

                {loading ? (

                    <div className="rounded-xl bg-white p-8 text-center text-slate-500 shadow-sm">
                        Loading communities...
                    </div>

                ) : filteredCommunities.length === 0 ? (

                    <div className="rounded-xl bg-white p-8 text-center text-slate-500 shadow-sm">

                        {communities.length === 0
                            ? 'No communities created yet.'
                            : 'No communities match your search or filters.'}

                    </div>

                ) : (

                    <div className="grid gap-4 md:grid-cols-2">

                        {filteredCommunities.map((community) => (

                            <div
                                key={community.id}
                                className="rounded-xl border border-slate-100 bg-white p-6 shadow-sm"
                            >

                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">

                                    <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-semibold text-indigo-600">
                                        {community.category}
                                    </span>

                                    {community.joined && (
                                        <span className="rounded-full bg-green-50 px-3 py-1 text-sm font-semibold text-green-700">
                                            Joined
                                        </span>
                                    )}

                                </div>

                                <h3 className="mb-2 wrap-anywhere text-xl font-bold text-slate-900">
                                    {community.name}
                                </h3>

                                <p className="mb-4 wrap-anywhere text-slate-500">
                                    {community.description}
                                </p>

                                <p className="mb-4 text-sm font-medium text-slate-600">
                                    Members: {community.members}
                                </p>
                                {community.canDelete && <Invitation id={community.id}/>}

                                <div className="flex flex-wrap gap-3">

                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() =>
                                            toggleMembership(community.id)
                                        }
                                        className={`rounded-lg px-4 py-2 font-semibold text-white disabled:opacity-50 ${
                                            community.joined
                                                ? 'bg-orange-500 hover:bg-orange-600'
                                                : 'bg-green-600 hover:bg-green-700'
                                        }`}
                                    >
                                        {community.joined
                                            ? 'Leave Community'
                                            : 'Join Community'}
                                    </button>

                                    <Link className="rounded-lg bg-indigo-50 px-4 py-2 font-semibold text-indigo-700"
                                        to={'/decisions?community='+community.id}>View boards</Link>
                                    {community.canDelete && (
                                        <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() =>
                                                deleteCommunity(community.id)
                                            }
                                            className="rounded-lg bg-red-50 px-4 py-2 font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50"
                                        >
                                            Delete
                                        </button>
                                    )}

                                </div>

                            </div>

                        ))}

                    </div>

                )}

                {/* Database Information */}

                <p className="mt-8 rounded-lg bg-slate-100 p-4 text-sm text-slate-700">
                    Communities and memberships are managed through
                    backend APIs and stored in PostgreSQL.
                    Only community owners can delete their communities.
                </p>

                <footer className="mt-8 text-center text-sm text-slate-400">
                    DecisionHub — Community Management Module
                </footer>

            </div>
        </div>
    )
}

export default Communities
