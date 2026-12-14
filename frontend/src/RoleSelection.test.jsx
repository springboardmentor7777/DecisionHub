
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import RoleSelection from "./RoleSelection";

function renderRoleSelection() {
  return render(
    <MemoryRouter>
      <RoleSelection />
    </MemoryRouter>
  );
}

describe("RoleSelection component", () => {
  it("displays the DecisionHub welcome heading", () => {
    renderRoleSelection();

    expect(
      screen.getByRole("heading", { name: "Welcome to DecisionHub" })
    ).toBeInTheDocument();
  });

  it("displays all three role options", () => {
    renderRoleSelection();

    expect(screen.getByText("User", { selector: "strong" })).toBeInTheDocument();
    expect(screen.getByText("Admin", { selector: "strong" })).toBeInTheDocument();
    expect(
      screen.getByText("Community Moderator", { selector: "strong" })
    ).toBeInTheDocument();
  });

  it("navigates users to the correct login pages", () => {
    renderRoleSelection();

    expect(
      screen.getByRole("link", { name: /Create decision boards/ })
    ).toHaveAttribute("href", "/user/login");

    expect(
      screen.getByRole("link", { name: /Manage platform accounts/ })
    ).toHaveAttribute("href", "/admin/login");

    expect(
      screen.getByRole("link", { name: /Continue to the community/ })
    ).toHaveAttribute("href", "/moderator/login");
  });

  it("provides a link to create a user account", () => {
    renderRoleSelection();

    expect(
      screen.getByRole("link", { name: "Create a user account" })
    ).toHaveAttribute("href", "/user/register");
  });

  it("provides a link back to the home page", () => {
    renderRoleSelection();

    expect(
      screen.getByRole("link", { name: "DecisionHub home" })
    ).toHaveAttribute("href", "/");
  });
});
