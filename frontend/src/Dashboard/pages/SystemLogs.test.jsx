import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SystemLogs from "./SystemLogs.jsx";
import { listAdminAuditLogs } from "../../services/decisionApi.js";

vi.mock("../../auth/useAuth.js", () => ({
  useAuth: () => ({ token: "admin-token" }),
}));

vi.mock("../../services/decisionApi.js", () => ({
  listAdminAuditLogs: vi.fn(),
}));

describe("SystemLogs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listAdminAuditLogs.mockResolvedValue([
      {
        id: 1,
        actorName: "Admin One",
        actorEmail: "admin@example.com",
        action: "USER_ROLE_CHANGED",
        module: "USER_MANAGEMENT",
        description: "Changed account role from USER to COMMUNITY_MODERATOR.",
        severity: "WARN",
        createdAt: new Date().toISOString(),
      },
      {
        id: 2,
        actorName: "Member One",
        actorEmail: "member@example.com",
        action: "DECISION_BOARD_CREATED",
        module: "DECISIONS",
        description: "Created a decision board.",
        severity: "INFO",
        createdAt: new Date().toISOString(),
      },
    ]);
  });

  it("loads real audit events and filters them by severity", async () => {
    render(<SystemLogs />);

    expect(await screen.findByText("User Role Changed")).toBeInTheDocument();
    expect(screen.getByText("Decision Board Created")).toBeInTheDocument();
    expect(listAdminAuditLogs).toHaveBeenCalledWith("admin-token");

    fireEvent.change(screen.getByLabelText("Filter by severity"), {
      target: { value: "WARN" },
    });

    await waitFor(() => {
      expect(screen.getByText("User Role Changed")).toBeInTheDocument();
      expect(screen.queryByText("Decision Board Created")).not.toBeInTheDocument();
    });
  });
});
