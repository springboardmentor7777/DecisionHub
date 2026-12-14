
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import Login from "./Login";

import { useAuth } from "./auth/useAuth.js";
import {
  requestPasswordReset,
  resetPassword,
} from "./services/authApi.js";

vi.mock("./auth/useAuth.js", () => ({
  useAuth: vi.fn(),
}));

vi.mock("./services/authApi.js", () => ({
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
}));

function LocationDisplay() {
  const location = useLocation();

  return (
    <output data-testid="location">
      {location.pathname}
      {location.search}
    </output>
  );
}

function renderLogin(mode = "login", expectedRole = "USER") {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <Login mode={mode} expectedRole={expectedRole} />
              <LocationDisplay />
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe("Login component", () => {
  const signIn = vi.fn();
  const signUp = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    useAuth.mockReturnValue({
      authError: "",
      signIn,
      signUp,
    });
  });

  it("displays the login form", () => {
    renderLogin();

    expect(
      screen.getByRole("heading", { name: "Sign in to your account" })
    ).toBeInTheDocument();

    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /Log in/ })
    ).toBeInTheDocument();
  });

  it("allows the user to show and hide the password", async () => {
    const user = userEvent.setup();

    renderLogin();

    const passwordInput = screen.getByLabelText("Password");

    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));

    expect(passwordInput).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Hide password" }));

    expect(passwordInput).toHaveAttribute("type", "password");
  });

  it("logs in successfully and navigates to the dashboard", async () => {
    const user = userEvent.setup();

    signIn.mockResolvedValue({
      role: "USER",
      token: "test-token",
    });

    renderLogin();

    await user.type(
      screen.getByLabelText("Email address"),
      "user@example.com"
    );

    await user.type(screen.getByLabelText("Password"), "Password123");

    await user.click(screen.getByRole("button", { name: /Log in/ }));

    expect(signIn).toHaveBeenCalledWith(
      {
        email: "user@example.com",
        password: "Password123",
      },
      "USER"
    );

    expect(await screen.findByTestId("location")).toHaveTextContent(
      "/Dashboard.html"
    );
  });

  it("displays an error when login fails", async () => {
    const user = userEvent.setup();

    signIn.mockRejectedValue(new Error("Invalid email or password."));

    renderLogin();

    await user.type(
      screen.getByLabelText("Email address"),
      "user@example.com"
    );

    await user.type(screen.getByLabelText("Password"), "WrongPassword");

    await user.click(screen.getByRole("button", { name: /Log in/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password."
    );
  });

  it("provides a forgot password link", () => {
    renderLogin();

    expect(
      screen.getByRole("link", { name: "Forgot password?" })
    ).toHaveAttribute("href", "/forgot-password");
  });

  it("rejects registration when passwords do not match", async () => {
    const user = userEvent.setup();

    renderLogin("register");

    await user.type(screen.getByLabelText("Full name"), "Test User");

    await user.type(
      screen.getByLabelText("Email address"),
      "user@example.com"
    );

    await user.type(
      screen.getByLabelText("Password"),
      "Password123"
    );

    await user.type(
      screen.getByLabelText("Confirm password"),
      "Different123"
    );

    await user.click(
      screen.getByRole("button", { name: /Create account/ })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Passwords do not match."
    );

    expect(signUp).not.toHaveBeenCalled();
  });
});
