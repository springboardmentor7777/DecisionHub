import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FolderOpen,
  Globe,
  Lock,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import { getCurrentUser } from "../../services/authApi.js";
import {
  createDecisionBoard,
  deleteDecisionBoard,
  getCommunity,
  listDecisionBoards,
  listCommunities,
} from "../../services/decisionApi.js";

const categories = [
  "Career",
  "Education",
  "Technology",
  "Travel",
  "Finance",
  "Lifestyle",
];

function DecisionBoards({ initialSearch = "" }) {
  const { token } = useAuth();
  const [boards, setBoards] = useState([]);
  const [memberCommunities, setMemberCommunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(initialSearch);

useEffect(() => {
  setSearch(initialSearch);
}, [initialSearch]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Career");
  const [visibility, setVisibility] = useState("PRIVATE");
  const [communityId, setCommunityId] = useState("");

  const loadBoards = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [profile, items, listedCommunities] = await Promise.all([
        getCurrentUser(token),
        listDecisionBoards(token),
        listCommunities(token),
      ]);
      const communityDetails = await Promise.all(
        listedCommunities.map((community) => getCommunity(token, community.id)),
      );
      setBoards(items.filter((board) => board.ownerId === profile.id));
      setMemberCommunities(communityDetails.filter((community) =>
        community.members?.some((member) => member.userId === profile.id),
      ));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token]);
  useEffect(() => {
    if(token){
      loadBoards();
    }
  },[token, loadBoards]);

  const filteredBoards = useMemo(() => {
    const query = search.trim().toLowerCase();
    return boards.filter((board) =>
      `${board.title} ${board.description ?? ""} ${board.category ?? ""}`
        .toLowerCase()
        .includes(query),
    );
  }, [boards, search]);

  async function handleCreate(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await createDecisionBoard(token, {
        title: title.trim(),
        description: description.trim(),
        category,
        visibility,
        communityId: communityId || null,
        options: [],
      });
      setTitle("");
      setDescription("");
      setCategory("Career");
      setVisibility("PRIVATE");
      setCommunityId("");
      setIsModalOpen(false);
      await loadBoards();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(board) {
    if (!window.confirm(`Delete "${board.title}" and its related data?`)) {
      return;
    }
    setError("");
    try {
      await deleteDecisionBoard(token, board.id);
      setBoards((current) => current.filter((item) => item.id !== board.id));
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const publicCount = boards.filter((board) => board.visibility === "PUBLIC").length;

  return (
    <section className="min-h-full space-y-8 pb-8">
      <div className="dh-section-banner flex flex-wrap items-center justify-between gap-4 rounded-3xl p-7 text-white shadow-xl sm:p-9">
        <div>
          <p className="text-sm font-medium">WORKSPACE / DECISIONS</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Decision Boards</h1>
          <p className="mt-3 max-w-lg text-sm leading-6">
            Create and manage your decision boards. Boards are saved to your account.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold shadow-lg hover:bg-violet-50"
        >
          <Plus size={19} />
          Create decision
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={FolderOpen} label="Total boards" value={boards.length} />
        <StatCard icon={Globe} label="Public boards" value={publicCount} />
        <StatCard icon={Lock} label="Private boards" value={boards.length - publicCount} />
      </div>

      <div className="relative">
        <Search
          size={19}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search your decision boards..."
          className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading your boards...</p>
      ) : filteredBoards.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredBoards.map((board) => (
            <article key={board.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-bold text-slate-900">{board.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {board.category || "Uncategorized"} · {board.visibility.toLowerCase()}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${board.title}`}
                  onClick={() => handleDelete(board)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={18} />
                </button>
              </div>
              {board.description && <p className="mt-3 text-sm text-slate-600">{board.description}</p>}
              <p className="mt-4 text-sm text-slate-500">
                {board.options?.length ?? 0} options · {board.status.toLowerCase()}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center">
          <FolderOpen size={42} className="mx-auto text-violet-500" />
          <h2 className="mt-4 text-xl font-bold text-slate-900">
            {search ? "No matching boards" : "No decision boards yet"}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {search ? "Try another search." : "Create a board or start a comparison to see it here."}
          </p>
        </div>
      )}

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsModalOpen(false);
          }}
        >
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg space-y-5 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Create a decision</h2>
                <p className="mt-1 text-sm text-slate-500">This board will be saved to your account.</p>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} aria-label="Close">
                <X size={21} />
              </button>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Decision title
              <input
                required
                maxLength={200}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
                placeholder="What are you deciding?"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Description
              <textarea
                maxLength={10000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
                rows={3}
                placeholder="Add some context (optional)"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Category
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                {categories.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Visibility
              <select
                value={visibility}
                onChange={(event) => setVisibility(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <option value="PRIVATE">Private</option>
                <option value="PUBLIC">Public</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Community (optional)
              <select
                value={communityId}
                onChange={(event) => setCommunityId(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <option value="">Personal decision</option>
                {memberCommunities.map((community) => (
                  <option key={community.id} value={community.id}>
                    {community.name}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-slate-500">
                Community members can access this board and vote on its polls.
              </span>
            </label>
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !title.trim()}
                className="rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {submitting ? "Saving..." : "Create board"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <Icon size={22} className="text-violet-600" />
      <p className="mt-4 text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default DecisionBoards;
