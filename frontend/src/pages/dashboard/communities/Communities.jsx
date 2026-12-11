
import { useEffect, useState } from "react";
import { Search, Users, Check, Plus } from "lucide-react";
import { Link } from "react-router-dom";

import { communityApi } from "../../../api/domain";
import { useAuth } from "../../../context/AuthContext";

const categories = [
    "All",
    "Career",
    "Education",
    "Technology",
    "Travel",
    "Finance",
    "Lifestyle",
];

export default function Communities() {
    const { user } = useAuth();

    const [communities, setCommunities] = useState([]);
    const [membersByCommunity, setMembersByCommunity] = useState({});
    const [membershipByCommunity, setMembershipByCommunity] = useState({});
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [search, setSearch] = useState("");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [joiningIds, setJoiningIds] = useState([]);

    // Fetch communities from backend
    useEffect(() => {
        let cancelled = false;

        const fetchCommunities = async () => {
            setLoading(true);
            setError("");

            try {
                const response = await communityApi.getAll(selectedCategory);

                const data = Array.isArray(response.data)
                    ? response.data
                    : [];

                const formattedCommunities = data.map((community) => ({
                    id: community.communityId,
                    name: community.communityName,
                    category: community.category || "General",
                    description: community.description || "",
                    requiresApproval: Boolean(community.requiresApproval),
                }));

                if (cancelled) return;

                setCommunities(formattedCommunities);
                const memberResults = await Promise.all(
                    formattedCommunities.map(async (community) => {
                        try {
                            const [memberResponse, statusResponse] = await Promise.all([
                                communityApi.getMembers(community.id),
                                communityApi.getMyMembershipStatus(community.id),
                            ]);

                            return {
                                id: community.id,
                                members: Array.isArray(memberResponse.data)
                                    ? memberResponse.data
                                    : [],
                                membership: statusResponse.data || { status: "NOT_MEMBER" },
                            };
                        } catch {
                            return {
                                id: community.id,
                                members: [],
                                membership: { status: "NOT_MEMBER" },
                            };
                        }
                    })
                );

                if (cancelled) return;

                const memberMap = {};
                const membershipMap = {};

                memberResults.forEach(({ id, members, membership }) => {
                    memberMap[id] = members;
                    membershipMap[id] = membership;
                });

                setMembersByCommunity(memberMap);
                setMembershipByCommunity(membershipMap);
            } catch (err) {
                if (cancelled) return;

                setError(
                    err.response?.data?.message ||
                    "Unable to load communities. Please try again."
                );
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchCommunities();

        return () => {
            cancelled = true;
        };
    }, [selectedCategory]);
    const isUserJoined = (members = [], membership = null) => {
        if (["APPROVED", "PENDING"].includes(membership?.status)) return true;
        return members.some((member) => {
            const sameId =
                user?.id != null &&
                String(member.userId) === String(user.id);

            const sameEmail =
                user?.email &&
                member.email?.toLowerCase() === user.email.toLowerCase();

            return sameId || sameEmail;
        });
    };

    const toggleJoin = async (id) => {
        if (joiningIds.includes(id)) return;

        const members = membersByCommunity[id] || [];
        const isJoined = isUserJoined(members, membershipByCommunity[id]);

        setJoiningIds((previous) => [...previous, id]);
        setError("");

        try {
            if (isJoined) {
                await communityApi.leave(id);
                setMembershipByCommunity((previous) => ({
                    ...previous,
                    [id]: { status: "NOT_MEMBER", role: null },
                }));
            } else {
                const joinedResponse = await communityApi.join(id);
                setMembershipByCommunity((previous) => ({
                    ...previous,
                    [id]: {
                        status: joinedResponse.data?.status || "APPROVED",
                        role: joinedResponse.data?.role || "MEMBER",
                    },
                }));
            }

            const response = await communityApi.getMembers(id);

            setMembersByCommunity((previous) => ({
                ...previous,
                [id]: Array.isArray(response.data) ? response.data : [],
            }));
        } catch (err) {
            setError(
                err.response?.data?.message ||
                `Unable to ${isJoined ? "leave" : "join"} this community. Please try again.`
            );
        } finally {
            setJoiningIds((previous) =>
                previous.filter((communityId) => communityId !== id)
            );
        }
    };

    const filteredCommunities = communities.filter((community) => {
        const searchText = search.toLowerCase();

        return (
            community.name.toLowerCase().includes(searchText) ||
            community.description.toLowerCase().includes(searchText)
        );
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-plum sm:text-3xl">
                        Communities
                    </h1>

                    <p className="mt-1 text-sm text-plum/60">
                        Discover communities, connect with people and share ideas.
                    </p>
                </div>

                <Link
                    to="/dashboard/communities/new"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-plum px-4 py-3 text-sm font-semibold text-white transition hover:bg-plum/90"
                >
                    <Plus size={18} />
                    Create Community
                </Link>
            </div>

            <div className="relative">
                <Search
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-plum/40"
                />

                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search communities..."
                    className="w-full rounded-xl border border-plum/10 bg-white py-3 pl-11 pr-4 text-sm text-plum outline-none transition focus:border-plum"
                />
            </div>

            <div>
                <h2 className="mb-3 text-sm font-semibold text-plum">
                    Explore Categories
                </h2>

                <div className="flex flex-wrap gap-2">
                    {categories.map((category) => (
                        <button
                            key={category}
                            onClick={() => setSelectedCategory(category)}
                            disabled={loading && selectedCategory === category}
                            className={`rounded-full px-4 py-2 text-sm font-medium transition ${selectedCategory === category
                                    ? "bg-plum text-white"
                                    : "border border-plum/10 bg-white text-plum/70 hover:bg-plum/5"
                                }`}
                        >
                            {category}
                        </button>
                    ))}
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-plum">
                    Discover Communities
                </h2>

                <span className="text-sm text-plum/50">
                    {loading ? "Loading..." : `${filteredCommunities.length} communities`}
                </span>
            </div>

            {loading ? (
                <div className="rounded-2xl border border-plum/10 bg-white p-10 text-center">
                    <p className="text-sm text-plum/60">
                        Loading communities...
                    </p>
                </div>
            ) : filteredCommunities.length > 0 ? (
                /* Community Cards */
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredCommunities.map((community) => {
                        const members = membersByCommunity[community.id] || [];
                        const membership = membershipByCommunity[community.id];
                        const isJoined = isUserJoined(members, membership);
                        const isPending = membership?.status === "PENDING";
                        const isJoining = joiningIds.includes(community.id);

                        return (
                            <div
                                key={community.id}
                                className="flex flex-col rounded-2xl border border-plum/10 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                            >
                                <div className="mb-4 flex items-center justify-between">
                                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sunset/15 text-plum">
                                        <Users size={23} />
                                    </div>

                                    <span className="rounded-full bg-plum/5 px-3 py-1 text-xs font-medium text-plum">
                                        {community.category}
                                    </span>
                                    {community.requiresApproval && (
                                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
                                            Approval required
                                        </span>
                                    )}
                                </div>

                                <h3 className="text-lg font-bold text-plum">
                                    {community.name}
                                </h3>

                                <p className="mt-2 min-h-12 text-sm leading-6 text-plum/60">
                                    {community.description}
                                </p>

                                <Link
                                    to={`/dashboard/communities/${community.id}`}
                                    className="mt-3 inline-block text-sm font-semibold text-plum hover:underline"
                                >
                                    View Details →
                                </Link>

                                <div className="mt-4 flex items-center gap-2 text-sm text-plum/60">
                                    <Users size={16} />
                                    {members.length.toLocaleString()} members
                                </div>

                                <button
                                    onClick={() => toggleJoin(community.id)}
                                    disabled={isJoining}
                                    className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${isJoined
                                            ? "border border-plum/20 bg-white text-plum hover:bg-red-50 hover:text-red-600"
                                            : "bg-plum text-white hover:bg-plum/90"
                                        }`}
                                >
                                    {isJoining ? (
                                        "Please wait..."
                                    ) : isPending ? (
                                        "Request pending · Cancel"
                                    ) : isJoined ? (
                                        <>
                                            <Check size={17} />
                                            Joined
                                        </>
                                    ) : (
                                        "Join Community"
                                    )}
                                </button>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="rounded-2xl border border-dashed border-plum/20 bg-white p-10 text-center">
                    <Users
                        className="mx-auto mb-3 text-plum/30"
                        size={35}
                    />

                    <h3 className="font-semibold text-plum">
                        No communities found
                    </h3>

                    <p className="mt-1 text-sm text-plum/60">
                        Try another search or select a different category.
                    </p>
                </div>
            )}
        </div>
    );
}
