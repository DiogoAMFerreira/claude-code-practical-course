import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createNote, updateNote } from "@/app/actions/notes";
import EditNoteForm from "./[id]/edit/EditNoteForm";
import NewNoteForm from "./new/NewNoteForm";

vi.mock("@/app/actions/notes", () => ({ createNote: vi.fn(), updateNote: vi.fn() }));

const DOC = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Existing body" }] }],
};

const titleField = () => screen.getByPlaceholderText("Note title");

describe("NewNoteForm", () => {
  it("submits the title and editor content", async () => {
    const user = userEvent.setup();
    render(<NewNoteForm />);
    await user.type(titleField(), "My note");
    await user.click(screen.getByRole("button", { name: "Heading 1" }));
    await user.click(screen.getByRole("button", { name: "Save Note" }));

    expect(createNote).toHaveBeenCalledExactlyOnceWith("My note", expect.any(String));
    expect(JSON.parse(vi.mocked(createNote).mock.calls[0][1])).toMatchObject({
      type: "doc",
      // TipTap keeps an empty paragraph after a trailing heading.
      content: [{ type: "heading", attrs: { level: 1 } }, { type: "paragraph" }],
    });
  });

  it("allows an empty title", async () => {
    const user = userEvent.setup();
    render(<NewNoteForm />);
    await user.click(screen.getByRole("button", { name: "Save Note" }));
    expect(createNote).toHaveBeenCalledExactlyOnceWith("", expect.any(String));
  });

  it("saves only once on a double click", async () => {
    const response = Promise.withResolvers<void>();
    vi.mocked(createNote).mockReturnValue(response.promise);
    const user = userEvent.setup();
    render(<NewNoteForm />);
    await user.dblClick(screen.getByRole("button", { name: "Save Note" }));

    expect(createNote).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();

    // React groups async transitions globally, so a pending one would leak into the next test.
    await act(async () => response.resolve());
  });

  it("shows an error and allows a retry", async () => {
    const response = Promise.withResolvers<{ error: string }>();
    vi.mocked(createNote).mockReturnValue(response.promise);
    const user = userEvent.setup();
    render(<NewNoteForm />);
    await user.click(screen.getByRole("button", { name: "Save Note" }));
    await act(async () => response.resolve({ error: "Failed to create note" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Failed to create note");
    expect(screen.getByRole("button", { name: "Save Note" })).toBeEnabled();
  });

  it("keeps the input and allows a retry when the request is rejected", async () => {
    vi.mocked(createNote).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const user = userEvent.setup();
    render(<NewNoteForm />);
    await user.type(titleField(), "My note");
    await user.click(screen.getByRole("button", { name: "Heading 1" }));
    await user.click(screen.getByRole("button", { name: "Save Note" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the note");
    expect(titleField()).toHaveValue("My note");

    // The error can appear just before the button is enabled again.
    await user.click(await screen.findByRole("button", { name: "Save Note" }));
    expect(createNote).toHaveBeenCalledTimes(2);
    const [firstCall, secondCall] = vi.mocked(createNote).mock.calls;
    expect(secondCall).toEqual(firstCall);
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });
});

describe("leaving the form", () => {
  const backLink = () => screen.getByRole("link", { name: "All notes" });
  // Returns false when the click was cancelled. jsdom cannot navigate, so always cancel afterwards.
  function clickBack() {
    let allowed = true;
    const stop = (e: Event) => {
      allowed = !e.defaultPrevented;
      e.preventDefault();
    };
    window.addEventListener("click", stop);
    fireEvent.click(backLink());
    window.removeEventListener("click", stop);
    return allowed;
  }

  it("does not ask when nothing changed", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<NewNoteForm />);
    expect(clickBack()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it("asks before discarding changes", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    render(<NewNoteForm />);
    await user.type(titleField(), "Draft");
    expect(clickBack()).toBe(false);
    confirm.mockReturnValue(true);
    expect(clickBack()).toBe(true);
  });
});

describe("keyboard", () => {
  it("saves with Ctrl+S", async () => {
    const user = userEvent.setup();
    render(<NewNoteForm />);
    await user.type(titleField(), "Quick{Control>}s{/Control}");
    expect(createNote).toHaveBeenCalledExactlyOnceWith("Quick", expect.any(String));
  });

  it("does not save on Enter in the title", async () => {
    const user = userEvent.setup();
    render(<NewNoteForm />);
    await user.type(titleField(), "Half{Enter}");
    expect(createNote).not.toHaveBeenCalled();
  });
});

describe("EditNoteForm", () => {
  function renderForm() {
    const user = userEvent.setup();
    render(
      <EditNoteForm noteId="n1" initialTitle="Old title" initialContentJson={JSON.stringify(DOC)} />
    );
    return user;
  }

  it("loads the existing note", async () => {
    renderForm();
    expect(titleField()).toHaveValue("Old title");
    expect(await screen.findByText("Existing body")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/notes/n1");
  });

  it("submits the new title and keeps the content", async () => {
    const user = renderForm();
    await user.clear(titleField());
    await user.type(titleField(), "New title");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(updateNote).toHaveBeenCalledExactlyOnceWith("n1", "New title", expect.any(String));
    expect(JSON.parse(vi.mocked(updateNote).mock.calls[0][2])).toEqual(DOC);
  });

  it("does not submit an empty title", async () => {
    const user = renderForm();
    await user.clear(titleField());
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(updateNote).not.toHaveBeenCalled();
  });

  it("shows an error from the server", async () => {
    vi.mocked(updateNote).mockResolvedValue({ error: "Note not found" });
    const user = renderForm();
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Note not found");
  });

  it("keeps the input and allows a retry when the request is rejected", async () => {
    vi.mocked(updateNote).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const user = renderForm();
    await user.clear(titleField());
    await user.type(titleField(), "New title");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the note");
    expect(titleField()).toHaveValue("New title");
    expect(screen.getByText("Existing body")).toBeInTheDocument();

    // The error can appear just before the button is enabled again.
    await user.click(await screen.findByRole("button", { name: "Save Changes" }));
    expect(updateNote).toHaveBeenCalledTimes(2);
    expect(updateNote).toHaveBeenLastCalledWith("n1", "New title", expect.any(String));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("does not warn when the content is valid", () => {
    renderForm();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it.each([
    ["an empty string", ""],
    ["malformed JSON", "{nope"],
    ["a wrong document shape", JSON.stringify({ type: "doc", content: "text" })],
    ["an unknown node type", JSON.stringify({ type: "doc", content: [{ type: "video" }] })],
  ])("opens an empty editor with a warning for %s", async (_name, contentJson) => {
    const user = userEvent.setup();
    render(<EditNoteForm noteId="n1" initialTitle="Broken" initialContentJson={contentJson} />);

    expect(screen.getByRole("status")).toHaveTextContent("could not be loaded");
    expect(titleField()).toHaveValue("Broken");
    expect(await screen.findByRole("textbox", { name: "Note content" })).toHaveTextContent("");
    expect(updateNote).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(updateNote).toHaveBeenCalledExactlyOnceWith("n1", "Broken", expect.any(String));
    expect(JSON.parse(vi.mocked(updateNote).mock.calls[0][2])).toEqual({
      type: "doc",
      content: [{ type: "paragraph" }],
    });
  });
});
