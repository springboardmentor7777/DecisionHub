import React, { useCallback, useEffect, useState } from 'react';
import { UserMinus } from 'lucide-react';
import communitiesApi from '../../api/communities';
import { roleLabel } from '../../api/admin';
import useAuth from '../../hooks/useAuth';
import Alert from '../common/Alert';
import Button from '../common/Button';
import Modal from '../common/Modal';
import Spinner from '../common/Spinner';

const MANAGER_ROLES = ['communityModerator', 'administrator'];

/** Whether the signed-in user may remove members of this community (owner, moderator or administrator). */
export const canManageMembers = (community, user, role) =>
  Boolean(user) && (String(community?.ownerId) === String(user.id) || MANAGER_ROLES.includes(role));

/**
 * Member list for a community. Owners, moderators and administrators can remove members;
 * the owner can never be removed, and the removed member is notified by the backend.
 */
const CommunityMembersModal = ({ community, open, onClose, onMemberRemoved }) => {
  const { user, role } = useAuth();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const manage = canManageMembers(community, user, role);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setMembers(await communitiesApi.members(community.id));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [community?.id]);

  useEffect(() => {
    if (open && community) {
      setNotice('');
      setConfirmId(null);
      load();
    }
  }, [open, community, load]);

  const remove = async (member) => {
    setBusyId(member.userId);
    setError('');
    setNotice('');
    try {
      await communitiesApi.removeMember(community.id, member.userId);
      setMembers((current) => current.filter((item) => item.userId !== member.userId));
      setNotice(`${member.displayName} was removed from the community and has been notified.`);
      onMemberRemoved?.(community.id);
    } catch (removeError) {
      setError(removeError.message);
    } finally {
      setBusyId(null);
      setConfirmId(null);
    }
  };

  if (!community) return null;

  return (
    <Modal open={open} onClose={onClose} size="lg" title={`${community.name} members`}
      description={`${members.length} ${members.length === 1 ? 'member' : 'members'}${manage ? '. You can remove members from this community.' : ''}`}>
      {error && <div className="mb-3"><Alert type="error">{error}</Alert></div>}
      {notice && <div className="mb-3"><Alert type="success">{notice}</Alert></div>}
      {loading ? <div className="flex justify-center py-8"><Spinner size="lg" className="text-brand-700" /></div>
        : members.length ? (
          <ul className="divide-y divide-slate-100">
            {members.map((member) => {
              const isOwner = String(member.userId) === String(community.ownerId);
              const isSelf = String(member.userId) === String(user?.id);
              const removable = manage && !isOwner && !isSelf;
              return (
                <li key={member.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {member.displayName}
                      {isSelf && <span className="ml-2 text-xs font-medium text-ink/50">You</span>}
                    </p>
                    <p className="text-xs text-ink/55">
                      {isOwner ? 'Community owner' : roleLabel(member.role)} · Joined {new Date(member.joinedAt).toLocaleDateString()}
                    </p>
                  </div>
                  {removable && (confirmId === member.userId ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-ink/60">Remove this member?</span>
                      <Button size="sm" variant="outline" onClick={() => setConfirmId(null)} disabled={busyId === member.userId}>Keep</Button>
                      <Button size="sm" variant="danger" loading={busyId === member.userId} onClick={() => remove(member)}>Remove</Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" icon={UserMinus} onClick={() => setConfirmId(member.userId)}
                      aria-label={`Remove ${member.displayName}`}>Remove</Button>
                  ))}
                </li>
              );
            })}
          </ul>
        ) : <p className="py-6 text-center text-sm text-ink/55">This community has no members yet.</p>}
    </Modal>
  );
};

export default CommunityMembersModal;
