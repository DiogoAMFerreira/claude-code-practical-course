import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import LogoutButton from "./LogoutButton";

const { push, signOut } = vi.hoisted(() => ({ push: vi.fn(), signOut: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut } }));

it("signs out before going to the login page", async () => {
  const user = userEvent.setup();
  render(<LogoutButton />);
  await user.click(screen.getByRole("button", { name: "Logout" }));

  expect(push).toHaveBeenCalledExactlyOnceWith("/authenticate");
  expect(signOut).toHaveBeenCalledBefore(push);
});
