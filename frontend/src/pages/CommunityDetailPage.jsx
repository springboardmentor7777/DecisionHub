import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Plus } from "lucide-react";
import communitiesApi from "../api/communities";
import boardsApi, { pollLabel } from "../api/boards";
import useAuth from "../hooks/useAuth";
import BoardForm from "../components/boards/BoardForm";
import Button from "../components/common/Button";
import Card from "../components/common/Card";
import Alert from "../components/common/Alert";
import Spinner from "../components/common/Spinner";
import CommunitySettings from "../components/communities/CommunitySettings";

const CommunityDetailPage = () => {
  const { id } = useParams();
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [community, setCommunity] = useState(null);
  const [boards, setBoards] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [details, shared] = await Promise.all([
        communitiesApi.get(id),
        communitiesApi.boards(id),
      ]);
      setCommunity(details);
      setBoards(shared);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleMembership = async () => {
    setBusy(true);
    setError("");
    try {
      await (community.member
        ? communitiesApi.leave(id)
        : communitiesApi.join(id));
      setFormOpen(false);
      await load(); // private boards appear or disappear with membership
    } catch (membershipError) {
      setError(membershipError.message);
    } finally {
      setBusy(false);
    }
  };

  const createBoard = async (payload) => {
    const board = await boardsApi.create(payload);
    navigate(`/boards/${board.id}`);
  };

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" className="text-brand-700" />
      </div>
    );

  const isOwner = String(community?.ownerId) === String(user?.id);

  return (
    <div className="space-y-6">
      <Link to="/communities" className="text-sm font-semibold text-brand-800">
        Back to communities
      </Link>
      {error && <Alert type="error">{error}</Alert>}
      {community && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <h1 className="font-display text-3xl font-extrabold tracking-tight">
                {community.name}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">
                {community.description ||
                  "A place to discuss shared interests and decisions."}
              </p>
              <p className="mt-2 text-xs text-ink/55">
                {community.memberCount} members, hosted by{" "}
                {community.ownerName || "a member"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!isOwner && (
                <Button
                  variant={community.member ? "outline" : "primary"}
                  loading={busy}
                  onClick={toggleMembership}
                >
                  {community.member ? "Leave community" : "Join community"}
                </Button>
              )}
              {community.member && (
                <Button
                  icon={Plus}
                  onClick={() => setFormOpen((open) => !open)}
                >
                  New decision
                </Button>
              )}
            </div>
          </div>

          {(isOwner || role === "administrator") && (
            <CommunitySettings
              key={community.id}
              community={community}
              onSaved={setCommunity}
              onDeleted={() => navigate("/communities", { replace: true })}
            />
          )}

          {formOpen && (
            <Card>
              <h2 className="mb-5 font-display text-xl font-bold">
                Create a decision board
              </h2>
              <BoardForm
                initialValues={{
                  communityId: community.id,
                  communityName: community.name,
                }}
                onSubmit={createBoard}
              />
            </Card>
          )}

          {boards.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {boards.map((board) => (
                <Link
                  key={board.id}
                  to={`/boards/${board.id}`}
                  className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  <Card hover className="h-full">
                    <h2 className="font-display text-lg font-bold leading-snug">
                      {board.title}
                    </h2>
                    <p className="mt-2 line-clamp-3 text-sm text-ink/65">
                      {board.description || "No description provided."}
                    </p>
                    <p className="mt-4 text-xs text-ink/55">
                      {pollLabel(board.pollType)}, by {board.ownerName}
                      {board.visibility === "PRIVATE" ? " (members only)" : ""}
                    </p>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-brand-900/20 p-8 text-center text-sm text-ink/60">
              No decisions shared here yet.{" "}
              {community.member
                ? "Start one with “New decision”."
                : "Join to start one."}
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default CommunityDetailPage;
