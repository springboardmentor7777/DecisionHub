import { useEffect, useState } from "react";
import { Save, UserRound } from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import { getCurrentUser } from "../../services/authApi.js";

function MyProfile() {
  const { token, updateProfile } = useAuth();
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    getCurrentUser(token)
      .then((user) => {
        if (active) {
          setProfile(user);
          setName(user.name ?? "");
          setBio(user.bio ?? "");
          setInterests(user.interests ?? "");
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const updated = await updateProfile({
        name: name.trim(),
        bio: bio.trim(),
        interests: interests.trim(),
      });
      setProfile(updated);
      setName(updated.name ?? "");
      setBio(updated.bio ?? "");
      setInterests(updated.interests ?? "");
      setSuccess("Profile saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="rounded-3xl bg-gradient-to-br from-slate-800 via-slate-700 to-indigo-800 p-7 text-white shadow-xl sm:p-9">
        <p className="text-sm font-medium text-slate-200">ACCOUNT / PROFILE</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">My Profile</h1>
        <p className="mt-2 text-sm text-slate-200">Manage the details shown to your community.</p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {success}
        </p>
      )}

      {loading ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading your profile...</p>
      ) : profile ? (
        <form onSubmit={handleSubmit} className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-indigo-800">
              <UserRound size={26} />
            </div>
            <div>
              <p className="font-semibold text-slate-900">{profile.email}</p>
              <p className="text-sm text-slate-500">{profile.role} account</p>
            </div>
          </div>

          <label className="block text-sm font-medium text-slate-700">
            Full name
            <input
              required
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Email address
            <input
              value={profile.email}
              disabled
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-500"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Bio
            <textarea
              maxLength={500}
              rows={4}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="A short introduction..."
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Interests
            <input
              maxLength={255}
              value={interests}
              onChange={(event) => setInterests(event.target.value)}
              placeholder="e.g. technology, travel, education"
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
            />
          </label>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-5 py-3 font-semibold text-white disabled:opacity-50"
          >
            <Save size={17} />
            {saving ? "Saving..." : "Save profile"}
          </button>
        </form>
      ) : null}
    </section>
  );
}

export default MyProfile;
