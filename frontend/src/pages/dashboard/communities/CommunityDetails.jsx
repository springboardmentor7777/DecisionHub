
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Users, Check } from "lucide-react";

import { communityApi } from "../../../api/domain";
import { useAuth } from "../../../context/AuthContext";
import {
    CommunityAnalyticsPanel,
    DiscussionAnalyticsWidget,
} from "../../../components/dashboard/AnalyticsWidgets.jsx";

export default function CommunityDetails() {
    const { id } = useParams();
    const { user } = useAuth();

    const [community, setCommunity] = useState(null);
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [joining, setJoining] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        const fetchCommunity = async () => {
            setLoading(true);
            setError("");

            try {
                const [communityResponse, membersResponse] = await Promise.all([
                    communityApi.getById(id),
                    communityApi.getMembers(id),
                ]);

                if (cancelled) return;

                const data = communityResponse.data;

                setCommunity({
                    id: data.communityId,
                    name: data.communityName,
                    category: data.category || "General",
                    description: data.description || "",
                    createdByEmail: data.createdByEmail || "",
                    requiresApproval: Boolean(data.requiresApproval),
                });

                setMembers(
                    Array.isArray(membersResponse.data)
                        ? membersResponse.data
                        : []
                );
            } catch (err) {
                if (cancelled) return;

                setError(
                    err.response?.data?.message ||
                    "Unable to load community details. Please try again."
                );
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchCommunity();

        return () => {
            cancelled = true;
        };
    }, [id]);

    const isJoined = members.some((member) => {
        const sameId =
            user?.id != null &&
            String(member.userId) === String(user.id);

        const sameEmail =
            user?.email &&
            member.email?.toLowerCase() === user.email.toLowerCase();

        return sameId || sameEmail;
    });

    const userEmail = String(user?.email || "").toLowerCase();
    const isAdmin = String(user?.role || "").toLowerCase() === "admin";
    const isCreator = Boolean(
        userEmail && community?.createdByEmail && community.createdByEmail.toLowerCase() === userEmail
    );
    const isApprovedModerator = members.some(
        (member) =>
            userEmail
            && member.email?.toLowerCase() === userEmail
            && member.role === "MODERATOR"
            && member.status === "APPROVED"
    );
    const canViewModeratorAnalytics = isAdmin || isCreator || isApprovedModerator;
    const canViewDiscussionAnalytics = canViewModeratorAnalytics || !community?.requiresApproval || isJoined;

    const toggleJoin = async () => {
        if (joining || !community) return;

        setJoining(true);
        setError("");

        try {
            if (isJoined) {
                await communityApi.leave(id);
            } else {
                await communityApi.join(id);
            }

            const response = await communityApi.getMembers(id);

            setMembers(
                Array.isArray(response.data) ? response.data : []
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                `Unable to ${isJoined ? "leave" : "join"} this community. Please try again.`
            );
        } finally {
            setJoining(false);
        }
    };

    if (loading) {
        return (
            <div className="rounded-2xl bg-white p-8 text-center text-plum/60">
                Loading community details...
            </div>
        );
    }

    if (error && !community) {
        return (
            <div className="rounded-2xl bg-white p-8 text-center">
                <h2 className="text-xl font-bold text-plum">
                    Unable to load community
                </h2>

                <p className="mt-3 text-sm text-red-600">{error}</p>

                <Link
                    to="/dashboard/communities"
                    className="mt-4 inline-block text-sm font-semibold text-plum underline"
                >
                    Back to Communities
                </Link>
            </div>
        );
    }

    if (!community) {
        return (
            <div className="rounded-2xl bg-white p-8 text-center">
                <h2 className="text-xl font-bold text-plum">
                    Community not found
                </h2>

                <Link
                    to="/dashboard/communities"
                    className="mt-4 inline-block text-sm font-semibold text-plum underline"
                >
                    Back to Communities
                </Link>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <Link
                to="/dashboard/communities"
                className="inline-flex items-center gap-2 text-sm font-medium text-plum/60 hover:text-plum"
            >
                <ArrowLeft size={17} />
                Back to Communities
            </Link>

            <div className="rounded-2xl border border-plum/10 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sunset/15 text-plum">
                    <Users size={30} />
                </div>

                <span className="mt-5 inline-block rounded-full bg-plum/5 px-3 py-1 text-xs font-semibold text-plum">
                    {community.category}
                </span>

                <h1 className="mt-3 text-2xl font-bold text-plum sm:text-3xl">
                    {community.name}
                </h1>

                <p className="mt-3 leading-7 text-plum/60">
                    {community.description}
                </p>

                <div className="mt-6 flex items-center gap-2 text-sm text-plum/60">
                    <Users size={19} />
                    {members.length.toLocaleString()} members
                </div>

                {error && (
                    <p className="mt-4 text-sm text-red-600">
                        {error}
                    </p>
                )}

                <button
                    onClick={toggleJoin}
                    disabled={joining}
                    className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition sm:w-auto disabled:cursor-not-allowed disabled:opacity-60 ${isJoined
                            ? "border border-plum/20 bg-white text-plum hover:bg-red-50 hover:text-red-600"
                            : "bg-plum text-white hover:bg-plum/90"
                        }`}
                >
                    {joining
                        ? "Please wait..."
                        : isJoined
                            ? (
                                <>
                                    <Check size={17} />
                                    Joined
                                </>
                            )
                            : "Join Community"}
                </button>
            </div>

            {canViewModeratorAnalytics && (
                <div className="space-y-3">
                    <h2 className="text-lg font-bold text-plum">Moderator Community Analytics</h2>
                    <CommunityAnalyticsPanel communityId={community.id} />
                </div>
            )}

            {!canViewModeratorAnalytics && canViewDiscussionAnalytics && (
                <div className="space-y-3">
                    <h2 className="text-lg font-bold text-plum">Community Discussion Insights</h2>
                    <DiscussionAnalyticsWidget
                        communityId={community.id}
                        title={`${community.name} Discussion Insights`}
                    />
                </div>
            )}
        </div>
    );
}
