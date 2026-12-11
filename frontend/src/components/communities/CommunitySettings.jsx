import React, { useState } from "react";
import communitiesApi, { COMMUNITY_CATEGORIES } from "../../api/communities";
import Button from "../common/Button";
import Card from "../common/Card";
import Input from "../common/Input";
import Alert from "../common/Alert";

const FIELD =
  "w-full rounded-[10px] border border-brand-900/20 bg-white px-3 py-2 text-sm";

const CommunitySettings = ({ community, onSaved, onDeleted }) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const edit = () => {
    setForm({
      name: community.name,
      description: community.description || "",
      category: community.category,
    });
    setError("");
    setOpen(true);
  };

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("A community name is required.");
      return;
    }
    run(async () => {
      onSaved(
        await communitiesApi.update(community.id, {
          ...form,
          name: form.name.trim(),
        }),
      );
      setOpen(false);
    });
  };

  const remove = () => {
    if (
      !window.confirm(
        `Delete "${community.name}"? Its boards stay with their owners but stop being shared.`,
      )
    )
      return;
    run(async () => {
      await communitiesApi.remove(community.id);
      onDeleted();
    });
  };

  return (
    <div className="space-y-3">
      {error && <Alert type="error">{error}</Alert>}
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={edit}>
          Edit community
        </Button>
        <Button
          size="sm"
          variant="danger"
          loading={busy && !open}
          onClick={remove}
        >
          Delete community
        </Button>
      </div>
      {open && (
        <Card>
          <form onSubmit={save} className="space-y-4">
            <Input
              id="edit-community-name"
              label="Name"
              value={form.name}
              maxLength={100}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              required
            />
            <label className="block text-sm font-semibold">
              Description
              <textarea
                className={FIELD}
                rows={3}
                maxLength={2000}
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
              />
            </label>
            <label className="block text-sm font-semibold">
              Category
              <select
                className={FIELD}
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.target.value })
                }
              >
                {COMMUNITY_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item.charAt(0) + item.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2">
              <Button type="submit" loading={busy}>
                Save changes
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
};

export default CommunitySettings;
