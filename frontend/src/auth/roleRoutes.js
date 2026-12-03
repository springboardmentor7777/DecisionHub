export function normalizeRole(role) {
  return typeof role === "string" ? role.trim().toUpperCase() : "";
}

export function getRoleHomePath(role) {
  switch (normalizeRole(role)) {
    case "ADMIN":
      return "/Dashboard.html?role=admin";
    case "COMMUNITY_MODERATOR":
      return "/Dashboard.html?role=moderator";
    default:
      return "/Dashboard.html";
  }
}

export function getRoleLabel(role) {
  switch (normalizeRole(role)) {
    case "ADMIN":
      return "Administrator";
    case "COMMUNITY_MODERATOR":
      return "Community Moderator";
    default:
      return "User";
  }
}
