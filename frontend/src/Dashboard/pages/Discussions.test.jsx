
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Discussions from "./Discussions";

import { useAuth } from "../../auth/useAuth.js";
import { getCurrentUser } from "../../services/authApi.js";
import {
  createDiscussionComment,
  deleteDiscussionComment,
  listDecisionBoards,
  listDiscussionComments,
  reportDiscussionComment,
} from "../../services/decisionApi.js";

vi.mock("../../auth/useAuth.js", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../../services/authApi.js", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("../../services/decisionApi.js", () => ({
  createDiscussionComment: vi.fn(),
  deleteDiscussionComment: vi.fn(),
  listDecisionBoards: vi.fn(),
  listDiscussionComments: vi.fn(),
  reportDiscussionComment: vi.fn(),
}));

const board = { id: 10, title: "Laptop Selection", ownerId: 1 };

const comment = {
  id: 101,
  userId: 2,
  authorName: "Alex",
  text: "I recommend comparing battery life.",
  parentCommentId: null,
  createdAt: "2026-12-14T08:00:00Z",
};

describe("Discussions component", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    useAuth.mockReturnValue({ token: "test-token" });
    listDecisionBoards.mockResolvedValue([board]);
    getCurrentUser.mockResolvedValue({ id: 1 });
    listDiscussionComments.mockResolvedValue([]);
    createDiscussionComment.mockResolvedValue({
      id: 102,
      userId: 1,
      authorName: "Current User",
      text: "New discussion comment",
      parentCommentId: null,
      createdAt: "2026-12-14T09:00:00Z",
    });
    deleteDiscussionComment.mockResolvedValue({});
    reportDiscussionComment.mockResolvedValue({});
  });

  it("loads decision boards and displays the discussion", async () => {
    render(<Discussions />);

    expect(
      await screen.findByRole("heading", { name: "Discussions" })
    ).toBeInTheDocument();

    expect(await screen.findByText("Laptop Selection discussion"))
      .toBeInTheDocument();

    expect(listDecisionBoards).toHaveBeenCalledWith("test-token");
    expect(listDiscussionComments).toHaveBeenCalledWith("test-token", "10");
  });

  it("displays an empty state when there are no comments", async () => {
    render(<Discussions />);

    expect(
      await screen.findByText("No comments yet. Start the discussion.")
    ).toBeInTheDocument();
  });

  it("allows a user to post a comment", async () => {
    const user = userEvent.setup();

    render(<Discussions />);

    const textarea = await screen.findByLabelText("Add to the discussion");

    await user.type(textarea, "New discussion comment");

    await user.click(
      screen.getByRole("button", { name: "Post comment" })
    );

    await waitFor(() => {
      expect(createDiscussionComment).toHaveBeenCalledWith(
        "test-token",
        "10",
        {
          text: "New discussion comment",
          parentCommentId: null,
        }
      );
    });

    expect(
      await screen.findByText("New discussion comment")
    ).toBeInTheDocument();
  });

  it("allows a user to reply to an existing comment", async () => {
    const user = userEvent.setup();

    listDiscussionComments.mockResolvedValue([comment]);

    render(<Discussions />);

    await screen.findByText(comment.text);

    await user.click(screen.getByRole("button", { name: "Reply" }));

    expect(screen.getByText("Replying to Alex")).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("Add to the discussion"),
      "I agree with Alex."
    );

    await user.click(screen.getByRole("button", { name: "Post reply" }));

    await waitFor(() => {
      expect(createDiscussionComment).toHaveBeenCalledWith(
        "test-token",
        "10",
        {
          text: "I agree with Alex.",
          parentCommentId: 101,
        }
      );
    });
  });

  it("allows a user to report another user's comment", async () => {
    const user = userEvent.setup();

    listDiscussionComments.mockResolvedValue([comment]);

    render(<Discussions />);

    await screen.findByText(comment.text);

    await user.click(
      screen.getByRole("button", {
        name: "Report comment by Alex",
      })
    );

    expect(
      screen.getByRole("heading", { name: "Report comment" })
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("Additional details (optional)"),
      "This comment needs moderation."
    );

    await user.click(
      screen.getByRole("button", { name: "Submit report" })
    );

    await waitFor(() => {
      expect(reportDiscussionComment).toHaveBeenCalledWith(
        "test-token",
        101,
        {
          reason: "SPAM",
          details: "This comment needs moderation.",
        }
      );
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Your report has been sent to the moderation team."
    );
  });
});
