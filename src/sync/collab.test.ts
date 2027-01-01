import { beforeEach, describe, expect, it } from "vitest";
import { repo } from "../lib/repo";
import { useAuthStore } from "../stores/authStore";
import { setActiveSession, getActiveSession } from "./syncEngine";
import { useCollabStore } from "../stores/collabStore";
import { CollabError } from "./collab";
import { getCollabProvider } from "./collabEngine";
import type { Project, ProjectCard } from "../types";

function makeProject(id: string, name: string): Project {
  const now = new Date().toISOString();
  return { id, name, description: "", color: "#dc2626", createdAt: now, updatedAt: now };
}

function makeCard(id: string, projectId: string): ProjectCard {
  const now = new Date().toISOString();
  return {
    id,
    projectId,
    kind: "note",
    title: "Idea",
    content: "Contenido",
    color: "#fbbf24",
    column: "ideas",
    order: 1,
    done: false,
    createdAt: now,
    updatedAt: now,
  };
}

async function loginAs(email: string, username: string): Promise<void> {
  await useAuthStore.getState().signOut();
  setActiveSession(null);
  useAuthStore.setState({ session: null });
  const ok = await useAuthStore.getState().signUp(email, "secret123", username);
  if (!ok) {
    const signed = await useAuthStore.getState().signIn(email, "secret123");
    expect(signed).toBe(true);
  }
  useCollabStore.setState({ docs: [], loaded: false });
}

beforeEach(async () => {
  await repo.init();
  await repo.resetAll();
  setActiveSession(null);
  useAuthStore.setState({ session: null, ready: false, loading: false, error: null });
  useCollabStore.setState({ docs: [], loaded: false, loading: false });
});

describe("colaboración en proyectos", () => {
  it("invita como lector, acepta y bloquea escritura hasta ser colaborador", async () => {
    // Owner
    await loginAs("owner@zyra.app", "Owner");
    const project = makeProject("p1", "Lanzamiento");
    const card = makeCard("c1", "p1");
    const collab = useCollabStore.getState();

    await collab.invite(project, [card], "viewer@zyra.app", "viewer");
    let doc = useCollabStore.getState().docs.find((d) => d.id === "p1");
    expect(doc?.members).toHaveLength(1);
    expect(doc?.members[0].status).toBe("pending");
    expect(doc?.cards.map((c) => c.id)).toEqual(["c1"]);

    // Viewer signs in and sees the pending invite
    await loginAs("viewer@zyra.app", "Viewer");
    await useCollabStore.getState().load();
    doc = useCollabStore.getState().docs.find((d) => d.id === "p1");
    expect(doc).toBeTruthy();
    expect(doc?.members[0].status).toBe("pending");

    await useCollabStore.getState().acceptInvite("p1");
    doc = useCollabStore.getState().docs.find((d) => d.id === "p1");
    expect(doc?.members[0].status).toBe("accepted");

    // Viewer cannot modify shared cards
    await expect(
      useCollabStore.getState().saveCards("p1", [{ ...card, title: "Hackeado" }]),
    ).rejects.toBeInstanceOf(CollabError);

    // Owner upgrades to collaborator (editor)
    await loginAs("owner@zyra.app", "Owner");
    await useCollabStore.getState().load();
    const memberId = useCollabStore.getState().docs[0].members[0].id;
    await useCollabStore.getState().setMemberRole("p1", memberId, "editor");

    // Editor can now update the board
    await loginAs("viewer@zyra.app", "Viewer");
    await useCollabStore.getState().load();
    await useCollabStore.getState().saveCards("p1", [
      { ...card, title: "Actualizado por colaborador", column: "doing" },
    ]);

    // Owner sees the change
    await loginAs("owner@zyra.app", "Owner");
    await useCollabStore.getState().load();
    const updated = useCollabStore.getState().docs.find((d) => d.id === "p1");
    expect(updated?.cards[0].title).toBe("Actualizado por colaborador");
    expect(updated?.cards[0].column).toBe("doing");
  });

  it("permite notas de chat a lectores sin tocar el tablero", async () => {
    await loginAs("chat-owner@zyra.app", "ChatOwner");
    const project = makeProject("pc", "Chat");
    await useCollabStore
      .getState()
      .invite(project, [makeCard("cc", "pc")], "chat-viewer@zyra.app", "viewer");

    await loginAs("chat-viewer@zyra.app", "ChatViewer");
    await useCollabStore.getState().load();
    await useCollabStore.getState().acceptInvite("pc");
    await useCollabStore.getState().sendChatNote("pc", "Añadí una idea nueva", "#fef08a");
    let doc = useCollabStore.getState().docs.find((d) => d.id === "pc");
    expect(doc?.chat).toHaveLength(1);
    expect(doc?.chat?.[0].text).toBe("Añadí una idea nueva");
    expect(doc?.chat?.[0].authorEmail).toBe("chat-viewer@zyra.app");

    await expect(useCollabStore.getState().saveCards("pc", [])).rejects.toBeInstanceOf(CollabError);

    await loginAs("chat-owner@zyra.app", "ChatOwner");
    await useCollabStore.getState().load();
    doc = useCollabStore.getState().docs.find((d) => d.id === "pc");
    expect(doc?.chat?.[0].text).toBe("Añadí una idea nueva");
    const noteId = doc!.chat![0].id;
    await useCollabStore.getState().removeChatNote("pc", noteId);
    doc = useCollabStore.getState().docs.find((d) => d.id === "pc");
    expect(doc?.chat).toHaveLength(0);
  });

  it("adjunta archivos al chat y elimina los caducados al recargar", async () => {
    await loginAs("att-owner@zyra.app", "AttOwner");
    const project = makeProject("pa", "Adjuntos");
    await useCollabStore.getState().invite(project, [], "friend-att@zyra.app", "viewer");
    const past = new Date(Date.now() - 1000).toISOString();
    const future = new Date(Date.now() + 60_000).toISOString();
    await useCollabStore.getState().sendChatNote("pa", "", "#fef08a", [
      {
        name: "old.txt",
        type: "text/plain",
        size: 2,
        dataUrl: "data:text/plain;base64,aGk=",
        expiresAt: past,
      },
      {
        name: "keep.txt",
        type: "text/plain",
        size: 2,
        dataUrl: "data:text/plain;base64,aGk=",
        expiresAt: null,
      },
      {
        name: "later.txt",
        type: "text/plain",
        size: 2,
        dataUrl: "data:text/plain;base64,aGk=",
        expiresAt: future,
      },
    ]);
    let doc = useCollabStore.getState().docs.find((d) => d.id === "pa");
    expect(doc?.chat?.[0].attachments?.map((a) => a.name)).toEqual([
      "old.txt",
      "keep.txt",
      "later.txt",
    ]);

    await useCollabStore.getState().load();
    doc = useCollabStore.getState().docs.find((d) => d.id === "pa");
    expect(doc?.chat?.[0].attachments?.map((a) => a.name)).toEqual([
      "keep.txt",
      "later.txt",
    ]);
  });

  it("registra actividad de invitaciones, tablero y chat", async () => {
    await loginAs("act-owner@zyra.app", "ActOwner");
    const project = makeProject("pact", "Actividad");
    await useCollabStore.getState().invite(project, [], "act-viewer@zyra.app", "viewer");
    let doc = useCollabStore.getState().docs.find((d) => d.id === "pact");
    expect(doc?.activity?.map((a) => a.type)).toEqual(["member_invited"]);

    await useCollabStore.getState().saveCards("pact", [makeCard("ca", "pact")]);
    doc = useCollabStore.getState().docs.find((d) => d.id === "pact");
    expect(doc?.activity?.[doc.activity.length - 1]).toMatchObject({
      type: "card_added",
      target: "Idea",
      actorName: "ActOwner",
    });

    await useCollabStore.getState().sendChatNote("pact", "hola equipo", "#fef08a");
    doc = useCollabStore.getState().docs.find((d) => d.id === "pact");
    expect(doc?.activity?.[doc.activity.length - 1]).toMatchObject({
      type: "chat_note",
      target: "hola equipo",
    });

    await loginAs("act-viewer@zyra.app", "ActViewer");
    await useCollabStore.getState().load();
    await useCollabStore.getState().acceptInvite("pact");
    doc = useCollabStore.getState().docs.find((d) => d.id === "pact");
    expect(doc?.activity?.[doc.activity.length - 1]).toMatchObject({
      type: "member_joined",
      actorName: "ActViewer",
    });
  });

  it("solo el propietario puede invitar, expulsar o borrar el proyecto compartido", async () => {
    await loginAs("owner2@zyra.app", "Owner2");
    const project = makeProject("p2", "Secreto");
    await useCollabStore.getState().invite(project, [], "guest@zyra.app", "editor");
    const memberId = useCollabStore.getState().docs[0].members[0].id;

    await loginAs("guest@zyra.app", "Guest");
    await useCollabStore.getState().load();
    await useCollabStore.getState().acceptInvite("p2");

    await expect(useCollabStore.getState().removeMember("p2", memberId)).rejects.toBeInstanceOf(
      CollabError,
    );
    await expect(useCollabStore.getState().removeSharedDoc("p2")).rejects.toBeInstanceOf(
      CollabError,
    );
    const provider = getCollabProvider();
    const doc = useCollabStore.getState().docs[0];
    await expect(provider.deleteDoc(doc.id)).rejects.toBeInstanceOf(CollabError);

    expect(getActiveSession()?.email).toBe("guest@zyra.app");
  });

  it("valida emails, evita autoinvitaciones y duplicados", async () => {
    await loginAs("owner3@zyra.app", "Owner3");
    const project = makeProject("p3", "Validación");
    const store = useCollabStore.getState();
    await expect(store.invite(project, [], "no-es-email", "viewer")).rejects.toMatchObject({
      code: "invalid_email",
    });
    await expect(store.invite(project, [], "owner3@zyra.app", "viewer")).rejects.toMatchObject({
      code: "invite_self",
    });
    await store.invite(project, [], "friend@zyra.app", "viewer");
    await expect(store.invite(project, [], "FRIEND@zyra.app", "viewer")).rejects.toMatchObject({
      code: "already_member",
    });
  });
});
