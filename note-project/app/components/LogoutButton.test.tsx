import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import LogoutButton from "./LogoutButton";

const { push, signOut } = vi.hoisted(() => ({ push: vi.fn(), signOut: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut } }));

beforeEach(() => {
  push.mockReset();
  signOut.mockReset().mockResolvedValue({ data: { success: true }, error: null });
});

it("signs out before going to the login page", async () => {
  const user = userEvent.setup();
  render(<LogoutButton />);
  await user.click(screen.getByRole("button", { name: "Logout" }));

  expect(push).toHaveBeenCalledExactlyOnceWith("/authenticate");
  expect(signOut).toHaveBeenCalledBefore(push);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("disables the button while signing out", async () => {
  const { promise, resolve } = Promise.withResolvers<{ error: null }>();
  signOut.mockReturnValue(promise);
  const user = userEvent.setup();
  render(<LogoutButton />);
  await user.click(screen.getByRole("button", { name: "Logout" }));

  const button = screen.getByRole("button", { name: "Logging out…" });
  expect(button).toBeDisabled();
  await user.click(button);
  expect(signOut).toHaveBeenCalledOnce();
  expect(push).not.toHaveBeenCalled();

  resolve({ error: null });
  await vi.waitFor(() => expect(push).toHaveBeenCalledOnce());
  expect(button).toBeDisabled();
});

it.each([
  ["the server returns an error", () => Promise.resolve({ data: null, error: { status: 500 } })],
  ["the request fails", () => Promise.reject(new TypeError("Failed to fetch"))],
])("stays on the page and allows a retry when %s", async (_, fail) => {
  signOut.mockImplementationOnce(fail);
  const user = userEvent.setup();
  render(<LogoutButton />);
  await user.click(screen.getByRole("button", { name: "Logout" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Could not log out.");
  expect(push).not.toHaveBeenCalled();

  await user.click(screen.getByRole("button", { name: "Logout" }));
  expect(push).toHaveBeenCalledExactlyOnceWith("/authenticate");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
