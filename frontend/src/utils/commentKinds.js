/**
 * The backend stores a comment as plain text (no "type" column). To support suggestions,
 * advice and expert recommendations without a backend change, the kind is stored as a short
 * readable prefix on the comment text, e.g. "[Suggestion] Try the cheaper plan".
 * Moderators still see a readable message, and a backend `type` field can replace this later.
 */
export const COMMENT_KINDS = {
  COMMENT: { label: 'Comment', prefix: '', hint: 'Share a thought or ask a question.' },
  SUGGESTION: { label: 'Suggestion', prefix: '[Suggestion] ', hint: 'Propose an option or an improvement.' },
  ADVICE: { label: 'Advice', prefix: '[Advice] ', hint: 'Share experience that could help the decision.' },
  EXPERT: { label: 'Expert recommendation', prefix: '[Expert] ', hint: 'A recommendation from a moderator or administrator.' },
};

const PREFIX_PATTERN = /^\[(Suggestion|Advice|Expert)\]\s*/i;
const KIND_BY_TAG = { suggestion: 'SUGGESTION', advice: 'ADVICE', expert: 'EXPERT' };

export const encodeComment = (kind, text) => `${COMMENT_KINDS[kind]?.prefix || ''}${text.trim()}`;

export const decodeComment = (content = '') => {
  const match = PREFIX_PATTERN.exec(content);
  if (!match) return { kind: 'COMMENT', text: content };
  return { kind: KIND_BY_TAG[match[1].toLowerCase()], text: content.slice(match[0].length) };
};

/** Counts the comments of each kind across a whole reply tree. */
export const countByKind = (comments) => {
  const counts = { ALL: 0, COMMENT: 0, SUGGESTION: 0, ADVICE: 0, EXPERT: 0 };
  const walk = (list) => list.forEach((comment) => {
    const { kind } = decodeComment(comment.content);
    counts.ALL += 1;
    counts[kind] += 1;
    walk(comment.replies || []);
  });
  walk(comments);
  return counts;
};

/**
 * Keeps top-level comments of the chosen kind (all of them when kind is ALL). A thread stays
 * with its top-level comment, so replies are never separated from what they answer.
 */
export const filterByKind = (comments, kind) =>
  (kind === 'ALL' ? comments : comments.filter((comment) => decodeComment(comment.content).kind === kind));
