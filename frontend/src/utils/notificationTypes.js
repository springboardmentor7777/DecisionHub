/**
 * Notification categories shown in the notification center.
 * The backend stores only { message, link, read, createdAt }, so the category is worked out
 * from the message text and link (see classifyNotification).
 */
export const NOTIFICATION_TYPES = {
  VOTE: { label: 'Voting', description: 'Voting reminders and poll updates' },
  COMMENT: { label: 'Comments', description: 'New comments on your decisions' },
  COMMUNITY: { label: 'Communities', description: 'Community invitations and membership' },
  SYSTEM: { label: 'System', description: 'Role changes, moderation and reports' },
};

export const classifyNotification = (notification) => {
  const text = `${notification?.message || ''} ${notification?.link || ''}`.toLowerCase();
  if (/\b(vote|voted|voting|poll|ballot)\b/.test(text)) return 'VOTE';
  if (/\b(comment|commented|reply|replied)\b/.test(text) || text.includes('#comments')) return 'COMMENT';
  if (/\b(communit(y|ies)|invit(e|ed|ation)|member|joined)\b/.test(text)) return 'COMMUNITY';
  return 'SYSTEM';
};

