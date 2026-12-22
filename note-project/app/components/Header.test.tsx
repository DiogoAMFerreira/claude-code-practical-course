import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import Header from "./Header";

const { getCurrentUser } = vi.hoisted(() => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUser }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut: vi.fn() } }));

it("shows login and sign up links when logged out", async () => {
  getCurrentUser.mockResolvedValue(null);
  render(await Header());

  expect(screen.getByRole("link", { name: "NextNotes" })).toHaveAttribute("href", "/");
  expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/authenticate");
  expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute(
    "href",
    "/authenticate?mode=signup"
  );
  expect(screen.queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();
});

it("shows only the dashboard link and the logout button when logged in", async () => {
  getCurrentUser.mockResolvedValue({ id: "alice", name: "Alice" });
  render(await Header());

  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByRole("link", { name: "NextNotes" })).toHaveAttribute("href", "/dashboard");
  expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
});
