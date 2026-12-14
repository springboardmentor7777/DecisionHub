
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Notifications from "./Notifications";

import { useAuth } from "../../auth/useAuth.js";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/decisionApi.js";

vi.mock("../../auth/useAuth.js", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../../services/decisionApi.js", () => ({
  listNotifications: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
}));

const notifications = [
  {
    id: 1,
    title: "New comment",
    message: "Someone commented on your decision board.",
    read: false,
    createdAt: "2026-12-14T08:00:00Z",
  },
  {
    id: 2,
    title: "Poll update",
    message: "A new vote was submitted.",
    read: true,
    createdAt: "2026-12-14T09:00:00Z",
  },
];

describe("Notifications component", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    useAuth.mockReturnValue({ token: "test-token" });

    listNotifications.mockResolvedValue({
      notifications,
      unreadCount: 1,
    });

    markNotificationRead.mockResolvedValue({
      ...notifications[0],
      read: true,
    });

    markAllNotificationsRead.mockResolvedValue({
      notifications: notifications.map((item) => ({
        ...item,
        read: true,
      })),
      unreadCount: 0,
    });
  });

  it("loads and displays notifications", async () => {
    render(<Notifications />);

    expect(
      await screen.findByRole("heading", { name: "Notifications" })
    ).toBeInTheDocument();

    expect(await screen.findByText("New comment")).toBeInTheDocument();
    expect(screen.getByText("Poll update")).toBeInTheDocument();

    expect(screen.getByText("1 unread notification")).toBeInTheDocument();

    expect(listNotifications).toHaveBeenCalledWith("test-token");
  });

  it("marks an individual notification as read", async () => {
    const user = userEvent.setup();

    render(<Notifications />);

    await screen.findByText("New comment");

    await user.click(screen.getByRole("button", { name: "Mark read" }));

    await waitFor(() => {
      expect(markNotificationRead).toHaveBeenCalledWith("test-token", 1);
    });

    expect(
      await screen.findByText("0 unread notifications")
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "Mark read" })
    ).not.toBeInTheDocument();
  });

  it("marks all notifications as read", async () => {
    const user = userEvent.setup();

    render(<Notifications />);

    await screen.findByText("New comment");

    await user.click(
      screen.getByRole("button", { name: "Mark all read" })
    );

    await waitFor(() => {
      expect(markAllNotificationsRead).toHaveBeenCalledWith("test-token");
    });

    expect(
      await screen.findByText("0 unread notifications")
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "Mark read" })
    ).not.toBeInTheDocument();
  });

  it("displays an empty state when no notifications exist", async () => {
    listNotifications.mockResolvedValue({
      notifications: [],
      unreadCount: 0,
    });

    render(<Notifications />);

   expect(
  await screen.findByText(/all caught up/i)
).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Mark all read" })
    ).toBeDisabled();
  });

  it("displays an error when notifications cannot be loaded", async () => {
    listNotifications.mockRejectedValue(
      new Error("Unable to load notifications.")
    );

    render(<Notifications />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load notifications."
    );
  });
});
