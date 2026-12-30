import { beforeEach, describe, expect, it } from "vitest";
import { repo } from "../lib/repo";
import { useAuthStore } from "../stores/authStore";
import { setActiveSession } from "./syncEngine";
import { useFriendsStore, friendCounts } from "../stores/friendsStore";
import { friendPeer, FriendsError, pairKeyFor } from "./friends";
import type { FriendUser } from "./friends";

async function loginAs(email: string, username: string): Promise<void> {
  useFriendsStore.getState().stop();
  await useAuthStore.getState().signOut();
  setActiveSession(null);
  useAuthStore.setState({ session: null });
  const ok = await useAuthStore.getState().signUp(email, "secret123", username);
  if (!ok) {
    const signed = await useAuthStore.getState().signIn(email, "secret123");
    expect(signed).toBe(true);
  }
  useFriendsStore.setState({ friendships: [], messages: [], loaded: false, loading: false });
}

beforeEach(async () => {
  useFriendsStore.getState().stop();
  await repo.init();
  await repo.resetAll();
  setActiveSession(null);
  useAuthStore.setState({ session: null, ready: false, loading: false, error: null });
  useFriendsStore.setState({ friendships: [], messages: [], loaded: false, loading: false });
});

describe("amigos y chat", () => {
  it("busca usuarios, envía y acepta solicitud, y permite chatear", async () => {
    await loginAs("bob@zyra.app", "Bob");
    await loginAs("alice@zyra.app", "Alice");
    const aliceId = useAuthStore.getState().session!.userId;

    // Alice finds Bob and sends a request
    const results = await useFriendsStore.getState().searchUsers("bob");
    expect(results).toHaveLength(1);
    const bob: FriendUser = results[0];
    expect(bob.email).toBe("bob@zyra.app");
    expect(bob.username).toBe("Bob");

    await useFriendsStore.getState().sendRequest(bob);
    let friendships = useFriendsStore.getState().friendships;
    expect(friendships).toHaveLength(1);
    expect(friendships[0].status).toBe("pending");
    expect(friendships[0].requesterId).toBe(aliceId);
    expect(friendships[0].addresseeId).toBe(bob.id);

    // Duplicate requests are rejected
    await expect(useFriendsStore.getState().sendRequest(bob)).rejects.toBeInstanceOf(FriendsError);

    // Bob signs in and accepts
    await loginAs("bob@zyra.app", "Bob");
    await useFriendsStore.getState().load();
    const incoming = useFriendsStore
      .getState()
      .friendships.filter((f) => f.status === "pending");
    expect(incoming).toHaveLength(1);
    await useFriendsStore.getState().acceptRequest(incoming[0].id);
    friendships = useFriendsStore.getState().friendships;
    expect(friendships[0].status).toBe("accepted");
    const bobId = useAuthStore.getState().session!.userId;
    const alicePeer = friendPeer(friendships[0], bobId);
    expect(alicePeer?.email).toBe("alice@zyra.app");

    // Bob sends a message
    const sent = await useFriendsStore.getState().sendMessage(alicePeer!, "Hola Alice");
    expect(sent.content).toBe("Hola Alice");
    expect(sent.pairKey).toBe(pairKeyFor(aliceId, bobId));

    // Alice sees the message as unread, then marks it read
    await loginAs("alice@zyra.app", "Alice");
    await useFriendsStore.getState().load();
    const aliceSession = useAuthStore.getState().session!;
    let counts = friendCounts(
      useFriendsStore.getState().friendships,
      useFriendsStore.getState().messages,
      aliceSession.userId,
    );
    expect(counts.unreadMessages).toBe(1);
    expect(useFriendsStore.getState().messages[0].content).toBe("Hola Alice");

    await useFriendsStore.getState().markRead(bobId);
    counts = friendCounts(
      useFriendsStore.getState().friendships,
      useFriendsStore.getState().messages,
      aliceSession.userId,
    );
    expect(counts.unreadMessages).toBe(0);
    expect(useFriendsStore.getState().messages[0].readAt).not.toBeNull();
  });

  it("rechaza mensajes entre desconocidos y permite eliminar la amistad", async () => {
    await loginAs("bob@zyra.app", "Bob");
    const bobId = useAuthStore.getState().session!.userId;
    await loginAs("alice@zyra.app", "Alice");
    const aliceId = useAuthStore.getState().session!.userId;

    const bob: FriendUser = { id: bobId, email: "bob@zyra.app", username: "Bob" };
    await expect(useFriendsStore.getState().sendMessage(bob, "Hola")).rejects.toBeInstanceOf(
      FriendsError,
    );

    await useFriendsStore.getState().sendRequest(bob);
    await loginAs("bob@zyra.app", "Bob");
    await useFriendsStore.getState().load();
    const pending = useFriendsStore.getState().friendships[0];
    await useFriendsStore.getState().acceptRequest(pending.id);

    const alicePeer = friendPeer(useFriendsStore.getState().friendships[0], bobId);
    await useFriendsStore.getState().sendMessage(alicePeer!, "Hola");
    expect(useFriendsStore.getState().messages).toHaveLength(1);
    expect(pairKeyFor(aliceId, bobId)).toBe(pending.pairKey);

    await useFriendsStore.getState().removeFriendship(pending.id);
    expect(useFriendsStore.getState().friendships).toHaveLength(0);
    await loginAs("bob@zyra.app", "Bob");
    await useFriendsStore.getState().load();
    const left = useFriendsStore.getState().friendships;
    expect(left.every((f) => f.id !== pending.id)).toBe(true);
  });
});
