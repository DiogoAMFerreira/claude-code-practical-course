// Async Server Components cannot be rendered by React Testing Library directly,
// so each page is awaited as a function and the resulting element is rendered.
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getNoteById } from "@/lib/notes";
import { insertNote, resetDb } from "@/test/db";
import AuthenticatePage from "./authenticate/page";
import DashboardPage from "./dashboard/page";
import EditNotePage from "./notes/[id]/edit/page";
import NotePage from "./notes/[id]/page";
import NewNotePage from "./notes/new/page";
import PublicNotePage from "./p/[slug]/page";
import Home from "./page";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  useRouter: () => ({ push: () => {} }),
}));
// Header is itself an async Server Component, which cannot be nested in a client render.
vi.mock("@/app/components/Header", () => ({ default: () => null }));

const noteProps = (id: string) => ({ params: Promise.resolve({ id }) });
const publicProps = (slug: string) => ({ params: Promise.resolve({ slug }) });
const authProps = (mode?: string) => ({ searchParams: Promise.resolve({ mode }) });

beforeEach(() => {
  resetDb();
  getSession.mockResolvedValue({ user: { id: "alice" } });
});

describe("protected pages", () => {
  it.each([
    ["dashboard", () => DashboardPage()],
    ["new note", () => NewNotePage()],
    ["note", () => NotePage(noteProps("n1"))],
    ["edit note", () => EditNotePage(noteProps("n1"))],
  ])("%s redirects to login when logged out", async (_name, page) => {
    insertNote({ id: "n1" });
    getSession.mockResolvedValue(null);
    await expect(page()).rejects.toThrow("REDIRECT /authenticate");
  });

  it.each([
    ["note", NotePage],
    ["edit note", EditNotePage],
  ])("%s is not found for another user's note or a missing one", async (_name, Page) => {
    insertNote({ id: "bobs", userId: "bob", isPublic: true, slug: "s" });
    await expect(Page(noteProps("bobs"))).rejects.toThrow("NOT_FOUND");
    await expect(Page(noteProps("missing"))).rejects.toThrow("NOT_FOUND");
  });
});

describe("dashboard", () => {
  it("lists the user's notes with links and shared status", async () => {
    insertNote({ id: "n1", title: "Private one" });
    insertNote({ id: "n2", title: "Shared one", isPublic: true, slug: "s" });
    insertNote({ id: "n3", title: "Bob's", userId: "bob" });
    render(await DashboardPage());

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    const privateLink = screen.getByRole("link", { name: /Private one/ });
    expect(privateLink).toHaveAttribute("href", "/notes/n1");
    expect(privateLink).not.toHaveTextContent("Public");
    expect(screen.getByRole("link", { name: /Shared one/ })).toHaveTextContent("Public");
  });

  it("shows an empty state", async () => {
    render(await DashboardPage());
    expect(screen.getByText("No notes yet. Create one!")).toBeInTheDocument();
  });
});

it("note page shows the note with its controls", async () => {
  insertNote({ id: "n1", title: "Mine" });
  render(await NotePage(noteProps("n1")));

  expect(screen.getByRole("heading", { name: "Mine" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/notes/n1/edit");
  expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  expect(screen.getByRole("switch")).not.toBeChecked();
  expect(screen.getByRole("link", { name: "All notes" })).toHaveAttribute("href", "/dashboard");
});

it("note page keeps the title and controls when the content is corrupt", async () => {
  insertNote({ id: "n1", title: "Broken", contentJson: "{nope" });
  render(await NotePage(noteProps("n1")));

  expect(screen.getByText("This note could not be displayed")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Broken" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Edit" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled();
  expect(screen.getByRole("switch")).toBeEnabled();
});

it("edit page warns about corrupt content and leaves it stored", async () => {
  insertNote({ id: "n1", title: "Broken", contentJson: "{nope" });
  render(await EditNotePage(noteProps("n1")));

  expect(screen.getByRole("status")).toHaveTextContent("could not be loaded");
  expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Broken");
  expect(getNoteById("alice", "n1")?.contentJson).toBe("{nope");
});

describe("public note page", () => {
  it("shows a shared note read-only without a session", async () => {
    getSession.mockResolvedValue(null);
    insertNote({ id: "n1", title: "Public", isPublic: true, slug: "abc" });
    render(await PublicNotePage(publicProps("abc")));

    expect(screen.getByRole("heading", { name: "Public" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("is not found when the note is not shared", async () => {
    insertNote({ id: "n1", isPublic: false, slug: "abc" });
    await expect(PublicNotePage(publicProps("abc"))).rejects.toThrow("NOT_FOUND");
  });
});

describe("authenticate page", () => {
  it("redirects to the dashboard when logged in", async () => {
    await expect(AuthenticatePage(authProps())).rejects.toThrow("REDIRECT /dashboard");
  });

  it.each([
    [undefined, "Sign in"],
    ["signup", "Create account"],
  ])("mode %s shows the matching form", async (mode, name) => {
    getSession.mockResolvedValue(null);
    render(await AuthenticatePage(authProps(mode)));
    expect(screen.getByRole("button", { name })).toBeInTheDocument();
  });
});

describe("landing page", () => {
  const linkNames = () => screen.getAllByRole("link").map((link) => link.textContent);

  it("offers sign up and log in when logged out", async () => {
    getSession.mockResolvedValue(null);
    render(await Home());
    expect(linkNames()).toEqual(["Sign up", "Log in"]);
  });

  it("links to the dashboard when logged in", async () => {
    render(await Home());
    expect(linkNames()).toEqual(["Go to dashboard"]);
  });
});
