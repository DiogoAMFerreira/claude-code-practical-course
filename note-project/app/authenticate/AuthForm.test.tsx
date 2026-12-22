import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import AuthForm from "./AuthForm";

const { push, signIn, signUp } = vi.hoisted(() => ({
  push: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth-client", () => ({
  authClient: { signIn: { email: signIn }, signUp: { email: signUp } },
}));

const credentials = { email: "a@example.com", password: "Password123!" };

async function submit(isSignUp: boolean, password = credentials.password) {
  const user = userEvent.setup();
  render(<AuthForm isSignUp={isSignUp} />);
  if (isSignUp) await user.type(screen.getByLabelText("Name"), "Alice");
  await user.type(screen.getByLabelText("Email"), credentials.email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: isSignUp ? "Create account" : "Sign in" }));
}

describe("AuthForm", () => {
  it("signs in and goes to the dashboard", async () => {
    signIn.mockResolvedValue({ error: null });
    await submit(false);

    expect(signIn).toHaveBeenCalledExactlyOnceWith(credentials);
    expect(signUp).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledExactlyOnceWith("/dashboard");
  });

  it("signs up with a name and goes to the dashboard", async () => {
    signUp.mockResolvedValue({ error: null });
    await submit(true);

    expect(signUp).toHaveBeenCalledExactlyOnceWith({ ...credentials, name: "Alice" });
    expect(push).toHaveBeenCalledExactlyOnceWith("/dashboard");
  });

  it("shows the server error and allows a retry", async () => {
    signIn.mockResolvedValue({ error: { message: "Invalid email or password" } });
    await submit(false);

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });

  it("shows a generic message when the error has none", async () => {
    signIn.mockResolvedValue({ error: {} });
    await submit(false);
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong.");
  });

  it.each([
    { isSignUp: false, request: signIn, button: "Sign in", message: "Could not sign in." },
    {
      isSignUp: true,
      request: signUp,
      button: "Create account",
      message: "Could not create the account.",
    },
  ])("recovers from a failed request: $button", async ({ isSignUp, request, button, message }) => {
    request.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await submit(isSignUp);

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Email")).toBeEnabled();
    expect(screen.getByLabelText("Email")).toHaveValue(credentials.email);
    expect(screen.getByLabelText("Password")).toHaveValue(credentials.password);

    request.mockResolvedValueOnce({ error: null });
    await userEvent.click(screen.getByRole("button", { name: button }));

    expect(push).toHaveBeenCalledExactlyOnceWith("/dashboard");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not submit without a password", async () => {
    await submit(false, "");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("requires 8 password characters only when signing up", () => {
    const { rerender } = render(<AuthForm isSignUp />);
    expect(screen.getByLabelText("Password")).toHaveAttribute("minlength", "8");
    rerender(<AuthForm isSignUp={false} />);
    expect(screen.getByLabelText("Password")).not.toHaveAttribute("minlength");
  });

  it("links to the other mode", () => {
    const { rerender } = render(<AuthForm isSignUp />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "?mode=signin");
    rerender(<AuthForm isSignUp={false} />);
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "?mode=signup");
  });

  it("clears the error but keeps the email when switching modes", async () => {
    signIn.mockResolvedValue({ error: { message: "Invalid email or password" } });
    await submit(false);
    expect(screen.getByRole("alert")).toBeInTheDocument();

    const link = screen.getByRole("link", { name: "Sign up" });
    link.addEventListener("click", (event) => event.preventDefault()); // jsdom cannot navigate
    await userEvent.click(link);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue(credentials.email);
  });
});
