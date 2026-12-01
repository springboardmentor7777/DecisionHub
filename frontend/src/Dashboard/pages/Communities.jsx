import { useCallback, useEffect, useState } from "react";
import { Globe, Lock, Plus, Users, X } from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import { getCurrentUser } from "../../services/authApi.js";
import {
  createCommunity,
  getCommunity,
  joinCommunity,
  leaveCommunity,
  listCommunities,
  listCommunityMembers,
} from "../../services/decisionApi.js";

const categories = [
  "Career",
  "Education",
  "Technology",
  "Travel",
  "Finance",
  "Lifestyle",
];

function Communities() {
  const { token } = useAuth();
  const [communities, setCommunities] = useState([]);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Education");
  const [visibility, setVisibility] = useState("PUBLIC");
  const [busyCommunity, setBusyCommunity] = useState(null);
  const [membersCommunity, setMembersCommunity] = useState(null);

  const loadCommunities = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [listed, profile] = await Promise.all([
        listCommunities(token),
        getCurrentUser(token),
      ]);
      const details = await Promise.all(
        listed.map((community) => getCommunity(token, community.id)),
      );
      setCurrentUserId(profile.id);
      setCommunities(details);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    Promise.all([listCommunities(token), getCurrentUser(token)])
      .then(([listed, profile]) => Promise.all([
        profile,
        Promise.all(listed.map((community) => getCommunity(token, community.id))),
      ]))
      .then(([profile, details]) => {
        if (active) {
          setCurrentUserId(profile.id);
          setCommunities(details);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  async function handleCreate(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await createCommunity(token, {
        name: name.trim(),
        description: description.trim(),
        category,
        visibility,
      });
      setName("");
      setDescription("");
      setCategory("Education");
      setVisibility("PUBLIC");
      setIsModalOpen(false);
      await loadCommunities();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMembership(community) {
    setBusyCommunity(community.id);
    setError("");
    try {
      const isMember = community.members?.length > 0;
      if (isMember) {
        const currentMembership = community.members.find(
          (member) => member.userId === currentUserId,
        );
        if (currentMembership?.role === "OWNER") {
          setError("The community owner cannot leave their own community.");
          return;
        }
        await leaveCommunity(token, community.id);
        setCommunities((current) => community.visibility === "PRIVATE"
          ? current.filter((item) => item.id !== community.id)
          : current.map((item) => item.id === community.id
            ? { ...item, members: [], memberCount: Math.max(0, item.memberCount - 1) }
            : item));
        if (membersCommunity?.id === community.id) {
          setMembersCommunity(null);
        }
      } else {
        await joinCommunity(token, community.id);
        const updated = await getCommunity(token, community.id);
        setCommunities((current) => current.map((item) => item.id === community.id ? updated : item));
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyCommunity(null);
    }
  }

  async function showMembers(community) {
    setBusyCommunity(community.id);
    setError("");
    try {
      const members = await listCommunityMembers(token, community.id);
      setMembersCommunity({ ...community, members });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyCommunity(null);
    }
  }

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-br from-emerald-700 via-teal-700 to-cyan-700 p-7 text-white shadow-xl sm:p-9">
        <div>
          <p className="text-sm font-medium text-emerald-100">WORKSPACE / COMMUNITIES</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Communities</h1>
          <p className="mt-2 text-sm text-emerald-100">
            Create communities, join groups, and see their members.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError("");
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-emerald-700"
        >
          <Plus size={18} />
          Create community
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Communities" value={communities.length} />
        <StatCard label="Public" value={communities.filter((item) => item.visibility === "PUBLIC").length} />
        <StatCard label="Your memberships" value={communities.filter((item) => item.members?.length > 0).length} />
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading communities...</p>
      ) : communities.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {communities.map((community) => {
            const isMember = community.members?.length > 0;
            const currentMembership = community.members?.find(
              (member) => member.userId === currentUserId,
            );
            const isOwner = currentMembership?.role === "OWNER";
            return (
              <article key={community.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{community.name}</h2>
                    <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
                      {community.visibility === "PRIVATE" ? <Lock size={14} /> : <Globe size={14} />}
                      {community.category} · {community.visibility.toLowerCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-slate-500">
                    <Users size={17} />
                    {community.memberCount}
                  </div>
                </div>
                {community.description && <p className="mt-3 text-sm text-slate-600">{community.description}</p>}
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleMembership(community)}
                    disabled={busyCommunity === community.id || isOwner}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${
                      isMember
                        ? "border border-slate-200 text-slate-700"
                        : "bg-emerald-600 text-white"
                    }`}
                  >
                    {busyCommunity === community.id ? "Please wait..." : isOwner ? "Owner" : isMember ? "Leave" : "Join"}
                  </button>
                  {isMember && (
                    <button
                      type="button"
                      onClick={() => showMembers(community)}
                      disabled={busyCommunity === community.id}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
                    >
                      View members
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <Users size={40} className="mx-auto text-emerald-600" />
          <h2 className="mt-4 text-xl font-bold text-slate-900">No communities yet</h2>
          <p className="mt-2 text-sm text-slate-500">Create the first community or try again later.</p>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleCreate} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Create a community</h2>
                <p className="mt-1 text-sm text-slate-500">You will be added as the owner.</p>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} aria-label="Close">
                <X size={21} />
              </button>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Name
              <input
                required
                maxLength={150}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Description
              <textarea
                maxLength={10000}
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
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
                <option value="PUBLIC">Public</option>
                <option value="PRIVATE">Private</option>
              </select>
            </label>
            <button type="submit" disabled={submitting} className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-50">
              {submitting ? "Creating..." : "Create community"}
            </button>
          </form>
        </div>
      )}

      {membersCommunity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setMembersCommunity(null);
        }}>
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Members</h2>
                <p className="mt-1 text-sm text-slate-500">{membersCommunity.name}</p>
              </div>
              <button type="button" onClick={() => setMembersCommunity(null)} aria-label="Close">
                <X size={21} />
              </button>
            </div>
            <ul className="mt-5 space-y-3">
              {membersCommunity.members.map((member) => (
                <li key={member.userId} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                  <span className="font-medium text-slate-800">{member.name}</span>
                  <span className="text-xs font-semibold uppercase text-emerald-700">{member.role.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <Users size={21} className="text-emerald-600" />
      <p className="mt-4 text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default Communities;
