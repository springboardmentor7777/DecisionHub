
import { Link } from 'react-router-dom'
import { useDecisionContext } from '../context/DecisionContext'

function Notifications() {

    const {
        decisions,
        polls,
        ballots,
        communities,
    } = useDecisionContext()

    const notifications = [

        ...decisions.map((decision) => ({
            id: `decision-${decision.id}`,
            title: 'New Decision Created',
            message: `You created a decision: ${decision.title}`,
            category: 'Decision',
            icon: '▤',
            color: 'bg-indigo-100 text-indigo-700',
            path: '/decisions',
        })),

        ...polls.map((poll) => ({
            id: `poll-${poll.id}`,
            title: 'New Poll Created',
            message: `You created a poll: ${poll.title}`,
            category: 'Polling',
            icon: '▥',
            color: 'bg-blue-100 text-blue-700',
            path: '/voting',
        })),

        ...polls
            .filter((poll) =>
                Object.prototype.hasOwnProperty.call(
                    ballots,
                    poll.id
                )
            )
            .map((poll) => ({
                id: `vote-${poll.id}`,
                title: 'Vote Submitted Successfully',
                message: `Your vote was submitted for: ${poll.title}`,
                category: 'Voting',
                icon: '✓',
                color: 'bg-purple-100 text-purple-700',
                path: '/voting',
            })),

        ...communities.map((community) => ({
            id: `community-${community.id}`,
            title: 'Community Created',
            message: `You created the community: ${community.name}`,
            category: 'Community',
            icon: '◎',
            color: 'bg-emerald-100 text-emerald-700',
            path: '/communities',
        })),

        ...communities
            .filter((community) => community.joined)
            .map((community) => ({
                id: `joined-${community.id}`,
                title: 'Community Joined',
                message: `You joined ${community.name}`,
                category: 'Membership',
                icon: '✓',
                color: 'bg-green-100 text-green-700',
                path: '/communities',
            })),
    ]

    return (
        <div className="min-h-screen bg-slate-50">

            <header className="border-b border-slate-200 bg-white">

                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">

                    <Link
                        to="/dashboard"
                        className="font-semibold text-indigo-600 hover:text-indigo-800"
                    >
                        ← Back to Dashboard
                    </Link>

                    <Link
                        to="/"
                        className="text-sm font-medium text-slate-600 hover:text-indigo-600"
                    >
                        Home
                    </Link>

                </div>

            </header>

            <main className="mx-auto max-w-6xl px-6 py-8">

                <div className="mb-8">

                    <h1 className="text-3xl font-bold text-slate-900">
                        Notifications
                    </h1>

                    <p className="mt-2 text-slate-500">
                        Stay updated with your decisions, votes
                        and community activities.
                    </p>

                </div>

                {/* Statistics */}

                <div className="mb-8 grid gap-4 sm:grid-cols-3">

                    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                        <p className="text-sm font-medium text-slate-500">
                            Total Updates
                        </p>

                        <h2 className="mt-3 text-3xl font-bold text-indigo-600">
                            {notifications.length}
                        </h2>

                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                        <p className="text-sm font-medium text-slate-500">
                            Decision Updates
                        </p>

                        <h2 className="mt-3 text-3xl font-bold text-purple-600">
                            {
                                notifications.filter(
                                    (item) =>
                                        item.category === 'Decision' ||
                                        item.category === 'Polling' ||
                                        item.category === 'Voting'
                                ).length
                            }
                        </h2>

                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                        <p className="text-sm font-medium text-slate-500">
                            Community Updates
                        </p>

                        <h2 className="mt-3 text-3xl font-bold text-emerald-600">
                            {
                                notifications.filter(
                                    (item) =>
                                        item.category === 'Community' ||
                                        item.category === 'Membership'
                                ).length
                            }
                        </h2>

                    </div>

                </div>

                {/* Notification List */}

                <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                    <div className="mb-6 flex items-center justify-between">

                        <h2 className="text-xl font-bold text-slate-900">
                            All Notifications
                        </h2>

                        <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-semibold text-indigo-700">
                            {notifications.length} updates
                        </span>

                    </div>

                    {notifications.length === 0 ? (

                        <div className="rounded-xl bg-slate-50 px-6 py-12 text-center">

                            <div className="mb-4 text-4xl">
                                🔔
                            </div>

                            <h3 className="text-lg font-semibold text-slate-700">
                                No notifications yet
                            </h3>

                            <p className="mt-2 text-sm text-slate-500">
                                Create decisions, participate in polls
                                or join communities to receive updates.
                            </p>

                            <Link
                                to="/dashboard"
                                className="mt-5 inline-block rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
                            >
                                Explore Dashboard
                            </Link>

                        </div>

                    ) : (

                        <div className="space-y-4">

                            {notifications.map((notification) => (

                                <Link
                                    key={notification.id}
                                    to={notification.path}
                                    className="flex items-start gap-4 rounded-xl border border-slate-200 p-5 transition hover:border-indigo-200 hover:bg-slate-50"
                                >

                                    <div
                                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl font-bold ${notification.color}`}
                                    >
                                        {notification.icon}
                                    </div>

                                    <div className="min-w-0 flex-1">

                                        <div className="flex flex-wrap items-center justify-between gap-2">

                                            <h3 className="font-semibold text-slate-900">
                                                {notification.title}
                                            </h3>

                                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                                                {notification.category}
                                            </span>

                                        </div>

                                        <p className="mt-2 break-words text-sm text-slate-600">
                                            {notification.message}
                                        </p>

                                        <p className="mt-3 text-xs font-semibold text-indigo-600">
                                            View Details →
                                        </p>

                                    </div>

                                </Link>

                            ))}

                        </div>

                    )}

                </section>

                <p className="mt-6 text-xs leading-6 text-slate-400">
                    Demo mode — notifications are generated from
                    current React Context data. Real-time notifications,
                    read/unread tracking and permanent storage require
                    further implementation and backend integration.
                </p>

                <footer className="mt-8 text-center text-xs text-slate-400">
                    DecisionHub — Notifications Module
                </footer>

            </main>

        </div>
    )
}

export default Notifications
