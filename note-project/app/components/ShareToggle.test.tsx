import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { toggleNoteSharing } from "@/app/actions/notes";
import ShareToggle from "./ShareToggle";

vi.mock("@/app/actions/notes", () => ({ toggleNoteSharing: vi.fn() }));

const toggle = () => screen.getByRole("switch", { name: "Public sharing" });
const url = () => screen.queryByRole("textbox", { name: "Public URL" });

describe("ShareToggle", () => {
  it("shows the public URL after sharing is turned on", async () => {
    const user = userEvent.setup();
    vi.mocked(toggleNoteSharing).mockResolvedValue({ isPublic: true, publicSlug: "abc" });
    render(<ShareToggle noteId="n1" initialIsPublic={false} initialSlug={null} />);
    expect(toggle()).not.toBeChecked();
    expect(url()).not.toBeInTheDocument();

    await user.click(toggle());

    expect(toggleNoteSharing).toHaveBeenCalledExactlyOnceWith("n1", true);
    expect(toggle()).toBeChecked();
    expect(url()).toHaveValue(`${window.location.origin}/p/abc`);
  });

  it("hides the public URL after sharing is turned off", async () => {
    const user = userEvent.setup();
    vi.mocked(toggleNoteSharing).mockResolvedValue({ isPublic: false, publicSlug: null });
    render(<ShareToggle noteId="n1" initialIsPublic initialSlug="abc" />);

    await user.click(toggle());

    expect(toggleNoteSharing).toHaveBeenCalledExactlyOnceWith("n1", false);
    expect(toggle()).not.toBeChecked();
    expect(url()).not.toBeInTheDocument();
  });

  it("shows an error and keeps its state when the action fails", async () => {
    const user = userEvent.setup();
    vi.mocked(toggleNoteSharing).mockResolvedValue({ error: "Note not found" });
    render(<ShareToggle noteId="n1" initialIsPublic={false} initialSlug={null} />);

    await user.click(toggle());

    expect(screen.getByText("Note not found")).toBeInTheDocument();
    expect(toggle()).not.toBeChecked();
    expect(toggle()).toBeEnabled();
  });

  it("shows an error and can be retried when the request fails", async () => {
    const user = userEvent.setup();
    vi.mocked(toggleNoteSharing)
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ isPublic: true, publicSlug: "abc" });
    render(<ShareToggle noteId="n1" initialIsPublic={false} initialSlug={null} />);

    await user.click(toggle());

    expect(screen.getByRole("alert")).toHaveTextContent("Could not update sharing");
    expect(toggle()).not.toBeChecked();
    expect(toggle()).toBeEnabled();

    await user.click(toggle());

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(toggle()).toBeChecked();
  });

  it("copies the public URL", async () => {
    const user = userEvent.setup();
    render(<ShareToggle noteId="n1" initialIsPublic initialSlug="abc" />);

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/p/abc`);
    expect(screen.getByRole("button", { name: "Copied!" })).toBeInTheDocument();
  });

  it("asks to copy the URL manually when copying fails, and can be retried", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(
      new DOMException("Write permission denied.", "NotAllowedError"),
    );
    render(<ShareToggle noteId="n1" initialIsPublic initialSlug="abc" />);

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Please copy the URL manually");
    expect(url()).toHaveValue(`${window.location.origin}/p/abc`);

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copied!" })).toBeInTheDocument();
  });

  it("asks to copy the URL manually when the clipboard is unavailable", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator, "clipboard", "get").mockReturnValue(undefined as unknown as Clipboard);
    render(<ShareToggle noteId="n1" initialIsPublic initialSlug="abc" />);

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Please copy the URL manually");
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
  });
});
