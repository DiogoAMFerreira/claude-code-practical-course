import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import ErrorPage from "./error";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const error = Object.assign(new Error("SQLITE_ERROR: no such table: notes"), { digest: "12345" });

it("shows a short message without internal details", () => {
  const { container } = render(<ErrorPage error={error} reset={() => {}} />);

  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Something went wrong");
  expect(container).not.toHaveTextContent(/SQLITE|notes|12345/);
});

it("loads the page from the server again on retry", async () => {
  const reset = vi.fn();
  const user = userEvent.setup();
  render(<ErrorPage error={error} reset={reset} />);
  expect(refresh).not.toHaveBeenCalled();

  await user.click(screen.getByRole("button", { name: "Try again" }));

  expect(refresh).toHaveBeenCalledOnce();
  expect(reset).toHaveBeenCalledOnce();
});
