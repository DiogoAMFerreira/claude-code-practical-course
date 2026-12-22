import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { deleteNote } from "@/app/actions/notes";
import DeleteNoteButton from "./DeleteNoteButton";

vi.mock("@/app/actions/notes", () => ({ deleteNote: vi.fn() }));

async function openDialog() {
  const user = userEvent.setup();
  render(<DeleteNoteButton noteId="n1" noteTitle="My note" />);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Delete" }));
  return { user, dialog: screen.getByRole("dialog") };
}

describe("DeleteNoteButton", () => {
  it("asks for confirmation before deleting", async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveTextContent("My note");
    expect(deleteNote).not.toHaveBeenCalled();
  });

  it("does nothing when cancelled", async () => {
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(deleteNote).not.toHaveBeenCalled();
  });

  it("deletes once confirmed and blocks further clicks while pending", async () => {
    vi.mocked(deleteNote).mockReturnValue(new Promise(() => {}));
    const { user, dialog } = await openDialog();
    await user.dblClick(within(dialog).getByRole("button", { name: "Delete" }));

    expect(deleteNote).toHaveBeenCalledExactlyOnceWith("n1");
    expect(within(dialog).getByRole("button", { name: "Deleting…" })).toBeDisabled();
  });

  it("shows an error and allows a retry when deleting fails", async () => {
    vi.mocked(deleteNote).mockResolvedValue({ error: "Failed to delete note" });
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(within(dialog).getByRole("alert")).toHaveTextContent("Failed to delete note");
    expect(within(dialog).getByRole("button", { name: "Delete" })).toBeEnabled();
  });

  it("shows an error and allows a retry when the request is rejected", async () => {
    vi.mocked(deleteNote).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(within(dialog).getByRole("alert")).toHaveTextContent("Could not delete the note");
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeEnabled();

    vi.mocked(deleteNote).mockReturnValueOnce(new Promise(() => {}));
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(deleteNote).toHaveBeenCalledTimes(2);
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
  });
});
