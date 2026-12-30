import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  Users,
  UserPlus,
  UserMinus,
  Search,
  X,
  Check,
  Clock,
  MessageCircle,
  Send,
  CheckCheck,
  FolderKanban,
} from "lucide-react";
import type { CollabRole } from "../types";
import { useT } from "../lib/i18n";
import {
  formatTimeAgo,
  formatTimePrefs,
  formatDateTimePrefs,
  toISODate,
  intlLocale,
} from "../lib/date";
import { useSettingsStore } from "../stores/settingsStore";
import { useAuthStore } from "../stores/authStore";
import { useUiStore } from "../stores/uiStore";
import { useFriendsStore, friendCounts } from "../stores/friendsStore";
import {
  friendPeer,
  pairKeyFor,
  FriendsError,
  type FriendMessage,
  type FriendUser,
  type Friendship,
} from "../sync/friends";
import { useProjectStore } from "../stores/projectStore";
import { useProjectCardStore } from "../stores/projectCardStore";
import { useCollabStore } from "../stores/collabStore";
import { CollabError } from "../sync/collab";
import { Button, ConfirmDialog, EmptyState, IconButton, Modal } from "../components/ui";
import { FriendAvatar } from "../components/friends/FriendAvatar";

interface FriendEntry {
  friendship: Friendship;
  peer: FriendUser;
  last: FriendMessage | null;
  unread: number;
}

export function FriendsView() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const session = useAuthStore((s) => s.session);
  const setView = useUiStore((s) => s.setView);
  const toast = useUiStore((s) => s.toast);
  const friendships = useFriendsStore((s) => s.friendships);
  const messages = useFriendsStore((s) => s.messages);
  const acceptRequest = useFriendsStore((s) => s.acceptRequest);
  const declineRequest = useFriendsStore((s) => s.declineRequest);
  const removeFriendship = useFriendsStore((s) => s.removeFriendship);
  const sendMessage = useFriendsStore((s) => s.sendMessage);
  const markRead = useFriendsStore((s) => s.markRead);

  const myId = session?.userId ?? "";
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const [draft, setDraft] = useState("");
  const messagesRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (session) void useFriendsStore.getState().load();
  }, [session?.userId, session]);

  const counts = friendCounts(friendships, messages, session?.userId);

  const friendEntries = useMemo<FriendEntry[]>(() => {
    if (!session) return [];
    const me = session.userId;
    const lastByPair = new Map<string, FriendMessage>();
    const unreadByPair = new Map<string, number>();
    for (const m of messages) {
      const prev = lastByPair.get(m.pairKey);
      if (!prev || m.createdAt > prev.createdAt) lastByPair.set(m.pairKey, m);
      if (m.recipientId === me && m.senderId !== me && !m.readAt) {
        unreadByPair.set(m.pairKey, (unreadByPair.get(m.pairKey) ?? 0) + 1);
      }
    }
    return friendships
      .filter((f) => f.status === "accepted")
      .map((friendship): FriendEntry | null => {
        const peer = friendPeer(friendship, me);
        if (!peer) return null;
        return {
          friendship,
          peer,
          last: lastByPair.get(friendship.pairKey) ?? null,
          unread: unreadByPair.get(friendship.pairKey) ?? 0,
        };
      })
      .filter((x): x is FriendEntry => x !== null)
      .sort((a, b) => {
        const ta = a.last?.createdAt ?? a.friendship.updatedAt;
        const tb = b.last?.createdAt ?? b.friendship.updatedAt;
        return (
          tb.localeCompare(ta) ||
          (a.peer.username || a.peer.email).localeCompare(b.peer.username || b.peer.email)
        );
      });
  }, [friendships, messages, session]);

  const visibleFriends = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return friendEntries;
    return friendEntries.filter((e) =>
      `${e.peer.username} ${e.peer.email}`.toLowerCase().includes(q),
    );
  }, [friendEntries, query]);

  const incoming = useMemo(
    () =>
      friendships.filter((f) => f.status === "pending" && f.addresseeId === myId),
    [friendships, myId],
  );
  const outgoing = useMemo(
    () =>
      friendships.filter((f) => f.status === "pending" && f.requesterId === myId),
    [friendships, myId],
  );

  const selectedEntry = friendEntries.find((e) => e.peer.id === selectedId) ?? null;
  const selectedPeer = selectedEntry?.peer ?? null;

  useEffect(() => {
    if (friendEntries.length === 0) {
      if (selectedId !== null) setSelectedId(null);
      return;
    }
    if (!selectedId || !friendEntries.some((e) => e.peer.id === selectedId)) {
      setSelectedId(friendEntries[0].peer.id);
    }
  }, [friendEntries, selectedId]);

  const activePair = selectedPeer ? pairKeyFor(myId, selectedPeer.id) : null;
  const chatMessages = useMemo(
    () =>
      activePair
        ? messages
            .filter((m) => m.pairKey === activePair)
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        : [],
    [messages, activePair],
  );

  useEffect(() => {
    if (!selectedPeer || !activePair) return;
    if (chatMessages.some((m) => m.recipientId === myId && !m.readAt)) {
      void markRead(selectedPeer.id);
    }
  }, [selectedPeer, activePair, chatMessages, myId, markRead]);

  useEffect(() => {
    const el = messagesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activePair, chatMessages.length]);

  const dayLabel = (iso: string): string => {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const key = toISODate(d);
    if (key === toISODate(today)) return t("friends.today");
    if (key === toISODate(yesterday)) return t("friends.yesterday");
    return new Intl.DateTimeFormat(intlLocale(lang), {
      weekday: "long",
      day: "numeric",
      month: "long",
      ...(d.getFullYear() !== today.getFullYear() ? { year: "numeric" as const } : {}),
    }).format(d);
  };

  const send = async () => {
    if (!selectedPeer) return;
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    if (composerRef.current) composerRef.current.style.height = "auto";
    try {
      await sendMessage(selectedPeer, text);
    } catch {
      setDraft(text);
      toast(t("friends.error"), "error");
    }
  };

  const accept = async (id: string) => {
    try {
      await acceptRequest(id);
      toast(t("friends.accepted"), "success");
    } catch {
      toast(t("friends.error"), "error");
    }
  };

  const decline = async (id: string) => {
    try {
      await declineRequest(id);
    } catch {
      toast(t("friends.error"), "error");
    }
  };

  if (!session) {
    return (
      <div className="animate-fade-in flex h-full min-h-0 flex-col">
        <div className="mb-4 flex items-center gap-4">
          <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-[20px] border border-accent/25 bg-gradient-to-br from-accent/25 via-accent/10 to-transparent text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_20px_44px_-20px_rgb(var(--c-accent)/0.85)] sm:flex">
            <Users size={28} />
          </div>
          <div>
            <h1 className="text-gradient text-4xl font-semibold leading-none tracking-tight sm:text-[42px]">
              {t("friends.title")}
            </h1>
            <p className="mt-2.5 text-xs text-muted">{t("friends.subtitle")}</p>
          </div>
        </div>
        <div className="card flex flex-1 items-center justify-center">
          <EmptyState
            icon={<Users size={22} />}
            title={t("friends.needAccount")}
            hint={t("friends.needAccountHint")}
            action={<Button onClick={() => setView("account")}>{t("nav.account")}</Button>}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in flex h-full min-h-0 flex-col">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-[20px] border border-accent/25 bg-gradient-to-br from-accent/25 via-accent/10 to-transparent text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_20px_44px_-20px_rgb(var(--c-accent)/0.85)] sm:flex">
            <Users size={28} />
          </div>
          <div className="min-w-0">
            <h1 className="text-gradient text-4xl font-semibold leading-none tracking-tight sm:text-[42px]">
              {t("friends.title")}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
                <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_6px_rgb(var(--c-accent))]" />
                {t(counts.accepted === 1 ? "friends.friendsCountOne" : "friends.friendsCount", {
                  count: counts.accepted,
                })}
              </span>
              {counts.pendingIncoming > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium text-amber-300">
                  <UserPlus size={11} />
                  {t("friends.requestsCount", { count: counts.pendingIncoming })}
                </span>
              )}
              {counts.unreadMessages > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                  <MessageCircle size={11} />
                  {t("friends.unreadCount", { count: counts.unreadMessages })}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button icon={<UserPlus size={15} />} onClick={() => setAddOpen(true)}>
            {t("friends.addFriend")}
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-4">
        <div className="card flex w-[320px] shrink-0 flex-col overflow-hidden">
          <div className="border-b border-white/[0.07] p-3">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("friends.searchFriends")}
                  className="input py-2 pl-8 pr-8 text-xs"
                />
                {query && (
                  <button
                    type="button"
                    aria-label={t("common.clear")}
                    onClick={() => setQuery("")}
                    className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-content"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
              <IconButton
                label={t("friends.addFriend")}
                onClick={() => setAddOpen(true)}
                className="h-9 w-9 rounded-[11px] border border-accent/25 bg-accent/10 text-accent hover:bg-accent/20"
              >
                <UserPlus size={16} />
              </IconButton>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {incoming.length > 0 && (
              <div className="mb-3">
                <p className="flex items-center justify-between px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/60">
                  <span>{t("friends.incoming")}</span>
                  <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-amber-400/20 px-1.5 text-[10px] font-semibold tabular-nums text-amber-300">
                    {incoming.length}
                  </span>
                </p>
                <div className="space-y-1.5">
                  {incoming.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-[14px] border border-amber-400/20 bg-amber-400/[0.06] p-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <FriendAvatar name={f.requesterName} email={f.requesterEmail} size={34} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold">
                            {f.requesterName || f.requesterEmail.split("@")[0]}
                          </p>
                          <p className="truncate text-[11px] text-muted">{f.requesterEmail}</p>
                        </div>
                      </div>
                      <div className="mt-2 flex gap-1.5">
                        <Button
                          icon={<Check size={13} />}
                          onClick={() => void accept(f.id)}
                          className="!flex-1 !justify-center !px-2 !py-1.5 text-[11px]"
                        >
                          {t("friends.accept")}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => void decline(f.id)}
                          className="!flex-1 !justify-center !px-2 !py-1.5 text-[11px]"
                        >
                          {t("friends.decline")}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="flex items-center justify-between px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/60">
              <span>{t("friends.title")}</span>
              <span className="tabular-nums">{visibleFriends.length}</span>
            </p>

            {visibleFriends.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-9 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-muted">
                  <Users size={18} />
                </div>
                <p className="text-[13px] font-medium">
                  {query ? t("friends.searchNoResults") : t("friends.noFriends")}
                </p>
                {!query && (
                  <>
                    <p className="mt-1 max-w-[220px] text-[11px] leading-relaxed text-muted">
                      {t("friends.noFriendsHint")}
                    </p>
                    <Button
                      variant="outline"
                      icon={<UserPlus size={13} />}
                      onClick={() => setAddOpen(true)}
                      className="mt-3 !px-3 !py-1.5 text-[11px]"
                    >
                      {t("friends.addFriend")}
                    </Button>
                  </>
                )}
              </div>
            ) : (
              visibleFriends.map((entry) => {
                const active = entry.peer.id === selectedId;
                return (
                  <button
                    key={entry.peer.id}
                    type="button"
                    onClick={() => setSelectedId(entry.peer.id)}
                    className={`group relative mb-1 flex w-full items-center gap-2.5 overflow-hidden rounded-[13px] border p-2.5 text-left transition ${
                      active
                        ? "border-accent/40 bg-gradient-to-r from-accent/[0.16] to-accent/[0.03] shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]"
                        : "border-transparent hover:border-white/[0.08] hover:bg-white/[0.045]"
                    }`}
                  >
                    {active && (
                      <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-accent shadow-[0_0_10px_rgb(var(--c-accent))]" />
                    )}
                    <FriendAvatar name={entry.peer.username} email={entry.peer.email} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold tracking-tight">
                          {entry.peer.username || entry.peer.email.split("@")[0]}
                        </span>
                        {entry.last && (
                          <span className="shrink-0 text-[10px] text-muted/70">
                            {formatTimeAgo(entry.last.createdAt, lang)}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className={`min-w-0 flex-1 truncate text-[11px] ${
                            entry.unread > 0 ? "font-medium text-content/90" : "text-muted"
                          }`}
                        >
                          {entry.last
                            ? `${entry.last.senderId === myId ? `${t("friends.you")}: ` : ""}${entry.last.content}`
                            : t("friends.noMessagesShort")}
                        </span>
                        {entry.unread > 0 && (
                          <span className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold accent-fg shadow-[0_0_12px_-2px_rgb(var(--c-accent)/0.9)]">
                            {entry.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}

            {outgoing.length > 0 && (
              <div className="mt-3">
                <p className="flex items-center justify-between px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/60">
                  <span>{t("friends.outgoing")}</span>
                  <span className="tabular-nums">{outgoing.length}</span>
                </p>
                <div className="space-y-1">
                  {outgoing.map((f) => {
                    const peer = friendPeer(f, myId);
                    if (!peer) return null;
                    return (
                      <div
                        key={f.id}
                        className="flex items-center gap-2.5 rounded-[12px] border border-white/[0.05] bg-white/[0.02] p-2"
                      >
                        <FriendAvatar name={peer.username} email={peer.email} size={32} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-medium">
                            {peer.username || peer.email.split("@")[0]}
                          </p>
                          <p className="truncate text-[10px] text-muted">
                            {t("friends.pending")} · {peer.email}
                          </p>
                        </div>
                        <IconButton
                          label={t("friends.cancel")}
                          onClick={() => {
                            void removeFriendship(f.id).catch(() =>
                              toast(t("friends.error"), "error"),
                            );
                          }}
                          className="h-7 w-7"
                        >
                          <X size={13} />
                        </IconButton>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="card flex min-w-0 flex-1 flex-col overflow-hidden">
          {!selectedPeer || !activePair ? (
            <div className="relative flex flex-1 items-center justify-center overflow-hidden">
              <div
                aria-hidden
                className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-accent/10 blur-3xl"
              />
              <EmptyState
                icon={<MessageCircle size={22} />}
                title={t("friends.selectChat")}
                hint={t("friends.selectChatHint")}
                action={
                  <Button
                    variant="outline"
                    icon={<UserPlus size={14} />}
                    onClick={() => setAddOpen(true)}
                  >
                    {t("friends.addFriend")}
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-white/[0.07] px-5 py-3">
                <FriendAvatar name={selectedPeer.username} email={selectedPeer.email} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold tracking-tight">
                    {selectedPeer.username || selectedPeer.email.split("@")[0]}
                  </p>
                  <p className="truncate text-[11px] text-muted">{selectedPeer.email}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="outline"
                    icon={<FolderKanban size={14} />}
                    className="!px-3 !py-1.5 text-[11px]"
                    onClick={() => setInviteOpen(true)}
                  >
                    {t("friends.inviteToProject")}
                  </Button>
                  <IconButton
                    label={t("friends.remove")}
                    onClick={() =>
                      setRemoving({
                        id: selectedEntry!.friendship.id,
                        name: selectedPeer.username || selectedPeer.email,
                      })
                    }
                  >
                    <UserMinus size={15} />
                  </IconButton>
                </div>
              </div>

              <div
                ref={messagesRef}
                className="relative min-h-0 flex-1 overflow-y-auto bg-black/[0.06] px-5 py-4"
              >
                {chatMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <FriendAvatar
                      name={selectedPeer.username}
                      email={selectedPeer.email}
                      size={58}
                    />
                    <p className="mt-3 text-sm font-medium">
                      {t("friends.noMessages", {
                        name: selectedPeer.username || selectedPeer.email.split("@")[0],
                      })}
                    </p>
                    <p className="mt-1 text-xs text-muted">{t("friends.selectChatHint")}</p>
                  </div>
                ) : (
                  <div>
                    {chatMessages.map((m, idx) => {
                      const prev = chatMessages[idx - 1];
                      const next = chatMessages[idx + 1];
                      const mine = m.senderId === myId;
                      const newDay =
                        !prev ||
                        toISODate(new Date(prev.createdAt)) !==
                          toISODate(new Date(m.createdAt));
                      const grouped =
                        !newDay && prev && prev.senderId === m.senderId;
                      const showAvatar =
                        !mine && (!next || next.senderId !== m.senderId);
                      return (
                        <Fragment key={m.id}>
                          {newDay && (
                            <div className="my-4 flex items-center gap-3 first:mt-0">
                              <span className="h-px flex-1 bg-white/[0.06]" />
                              <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-medium capitalize text-muted">
                                {dayLabel(m.createdAt)}
                              </span>
                              <span className="h-px flex-1 bg-white/[0.06]" />
                            </div>
                          )}
                          <div
                            className={`flex items-end gap-2 ${
                              mine ? "justify-end" : "justify-start"
                            } ${grouped ? "mt-1" : "mt-2.5"}`}
                          >
                            {!mine &&
                              (showAvatar ? (
                                <FriendAvatar
                                  name={m.senderName}
                                  email={m.senderEmail}
                                  size={26}
                                />
                              ) : (
                                <span className="w-[26px] shrink-0" />
                              ))}
                            <div
                              className={`max-w-[72%] rounded-[16px] px-3.5 py-2 text-[13px] leading-relaxed shadow-[0_8px_20px_-16px_rgb(0_0_0/0.8)] ${
                                mine
                                  ? "rounded-br-[5px] border border-accent/30 bg-accent/[0.2] text-content"
                                  : "rounded-bl-[5px] border border-white/[0.07] bg-white/[0.06] text-content"
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{m.content}</p>
                              <p
                                title={formatDateTimePrefs(m.createdAt)}
                                className={`mt-1 flex items-center justify-end gap-1 text-[9px] tabular-nums ${
                                  mine ? "text-content/50" : "text-muted/70"
                                }`}
                              >
                                {formatTimePrefs(m.createdAt)}
                                {mine && (
                                  <CheckCheck
                                    size={11}
                                    className={m.readAt ? "text-sky-400" : "text-muted/50"}
                                  />
                                )}
                              </p>
                            </div>
                          </div>
                        </Fragment>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="border-t border-white/[0.07] bg-black/[0.05] p-3.5">
                <div className="flex items-end gap-2">
                  <textarea
                    ref={composerRef}
                    value={draft}
                    rows={1}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                    onInput={(e) => {
                      const el = e.currentTarget;
                      el.style.height = "auto";
                      el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
                    }}
                    placeholder={t("friends.messagePlaceholder")}
                    className="input max-h-[132px] min-h-[42px] flex-1 resize-none py-2.5 text-sm leading-relaxed"
                  />
                  <Button
                    icon={<Send size={15} />}
                    onClick={() => void send()}
                    disabled={!draft.trim()}
                    className="h-[42px] shrink-0 !px-4"
                  >
                    {t("friends.send")}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <AddFriendModal open={addOpen} onClose={() => setAddOpen(false)} />
      <InviteProjectModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        friend={selectedPeer}
      />
      <ConfirmDialog
        open={removing !== null}
        title={t("friends.remove")}
        text={t("friends.removeConfirm", { name: removing?.name ?? "" })}
        confirmLabel={t("friends.remove")}
        cancelLabel={t("common.cancel")}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          const id = removing.id;
          void removeFriendship(id)
            .then(() => {
              if (selectedEntry?.friendship.id === id) setSelectedId(null);
            })
            .catch(() => toast(t("friends.error"), "error"));
        }}
      />
    </div>
  );
}

function AddFriendModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const session = useAuthStore((s) => s.session);
  const friendships = useFriendsStore((s) => s.friendships);
  const sendRequest = useFriendsStore((s) => s.sendRequest);
  const acceptRequest = useFriendsStore((s) => s.acceptRequest);
  const declineRequest = useFriendsStore((s) => s.declineRequest);
  const toast = useUiStore((s) => s.toast);

  const [q, setQ] = useState("");
  const [results, setResults] = useState<FriendUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setQ("");
      setResults([]);
      setSearching(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const query = q.trim();
    if (query.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      const res = await useFriendsStore.getState().searchUsers(query);
      if (cancelled) return;
      setResults(res);
      setSearching(false);
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [q, open]);

  const myId = session?.userId ?? "";
  const statusFor = (userId: string) =>
    friendships.find(
      (f) =>
        (f.requesterId === myId && f.addresseeId === userId) ||
        (f.addresseeId === myId && f.requesterId === userId),
    ) ?? null;

  const send = async (user: FriendUser) => {
    setBusy(user.id);
    try {
      await sendRequest(user);
      toast(t("friends.requestSent"), "success");
    } catch (err) {
      if (err instanceof FriendsError && err.code === "already") {
        toast(t("friends.alreadySent"), "info");
      } else {
        toast(t("friends.requestError"), "error");
      }
    } finally {
      setBusy(null);
    }
  };

  const accept = async (id: string) => {
    setBusy(id);
    try {
      await acceptRequest(id);
      toast(t("friends.accepted"), "success");
    } catch {
      toast(t("friends.error"), "error");
    } finally {
      setBusy(null);
    }
  };

  const decline = async (id: string) => {
    setBusy(id);
    try {
      await declineRequest(id);
    } catch {
      toast(t("friends.error"), "error");
    } finally {
      setBusy(null);
    }
  };

  const query = q.trim();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("friends.addFriend")}
      widthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="relative">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("friends.searchPeople")}
            className="input py-2.5 pl-9 pr-9 text-sm"
          />
          {q && (
            <button
              type="button"
              aria-label={t("common.clear")}
              onClick={() => setQ("")}
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-content"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {query.length < 2 ? (
          <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-white/[0.09] py-10 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-accent">
              <UserPlus size={18} />
            </div>
            <p className="text-[13px] font-medium">{t("friends.findPeople")}</p>
            <p className="mt-1 max-w-[280px] text-xs leading-relaxed text-muted">
              {t("friends.searchHint")}
            </p>
          </div>
        ) : searching && results.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted">{t("common.loading")}</p>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-white/[0.09] py-10 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-muted">
              <Users size={18} />
            </div>
            <p className="text-[13px] font-medium">{t("friends.searchNoResults")}</p>
            <p className="mt-1 text-xs text-muted">{t("friends.searchHint")}</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {results.map((user) => {
              const fr = statusFor(user.id);
              const incomingReq =
                fr && fr.status === "pending" && fr.addresseeId === myId;
              return (
                <div
                  key={user.id}
                  className="flex items-center gap-3 rounded-[14px] border border-white/[0.07] bg-white/[0.03] p-3"
                >
                  <FriendAvatar name={user.username} email={user.email} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">
                      {user.username || user.email.split("@")[0]}
                    </p>
                    <p className="truncate text-[11px] text-muted">{user.email}</p>
                  </div>
                  {!fr ? (
                    <Button
                      icon={<UserPlus size={14} />}
                      onClick={() => void send(user)}
                      disabled={busy === user.id}
                      className="!px-3 !py-1.5 text-[11px]"
                    >
                      {t("friends.sendRequest")}
                    </Button>
                  ) : fr.status === "accepted" ? (
                    <span className="chip shrink-0 border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                      <Check size={11} /> {t("friends.alreadyFriends")}
                    </span>
                  ) : incomingReq ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        onClick={() => void accept(fr.id)}
                        disabled={busy === fr.id}
                        className="!px-2.5 !py-1.5 text-[11px]"
                      >
                        {t("friends.accept")}
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => void decline(fr.id)}
                        disabled={busy === fr.id}
                        className="!px-2 !py-1.5 text-[11px]"
                      >
                        {t("friends.decline")}
                      </Button>
                    </div>
                  ) : (
                    <span className="chip shrink-0">
                      <Clock size={11} /> {t("friends.sent")}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}

function InviteProjectModal({
  open,
  onClose,
  friend,
}: {
  open: boolean;
  onClose: () => void;
  friend: FriendUser | null;
}) {
  const t = useT();
  const projects = useProjectStore((s) => s.items);
  const allCards = useProjectCardStore((s) => s.items);
  const toast = useUiStore((s) => s.toast);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [role, setRole] = useState<CollabRole>("viewer");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (open) {
      setProjectId(useProjectStore.getState().items[0]?.id ?? null);
      setRole("viewer");
      setSending(false);
    }
  }, [open]);

  const send = async () => {
    if (!friend) return;
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;
    setSending(true);
    try {
      await useCollabStore.getState().invite(project, allCards, friend.email, role);
      toast(
        t("friends.inviteSent", { name: friend.username || friend.email.split("@")[0] }),
        "success",
      );
      try {
        await useFriendsStore
          .getState()
          .sendMessage(friend, t("friends.inviteChatMessage", { project: project.name }));
      } catch {
        /* the project invite is already sent */
      }
      onClose();
    } catch (err) {
      if (err instanceof CollabError && err.code === "already_member") {
        toast(t("projects.inviteDuplicate"), "info");
      } else {
        toast(t("projects.inviteError"), "error");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        friend
          ? t("friends.inviteTitle", { name: friend.username || friend.email.split("@")[0] })
          : t("friends.inviteToProject")
      }
      widthClass="max-w-lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            icon={<FolderKanban size={15} />}
            onClick={() => void send()}
            disabled={!projectId || sending}
          >
            {t("friends.inviteBtn")}
          </Button>
        </>
      }
    >
      {projects.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-white/[0.09] py-10 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-muted">
            <FolderKanban size={18} />
          </div>
          <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted">
            {t("friends.inviteNoProjects")}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="max-h-[280px] space-y-1.5 overflow-y-auto pr-1">
            {projects.map((p) => {
              const active = p.id === projectId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProjectId(p.id)}
                  className={`flex w-full items-center gap-3 rounded-[13px] border p-3 text-left transition ${
                    active
                      ? "border-accent/50 bg-accent/[0.1]"
                      : "border-white/[0.07] bg-white/[0.03] hover:border-white/[0.15] hover:bg-white/[0.055]"
                  }`}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
                    style={{ backgroundColor: `${p.color}22`, color: p.color }}
                  >
                    <FolderKanban size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{p.name}</span>
                    {p.description && (
                      <span className="mt-0.5 block truncate text-[11px] text-muted">
                        {p.description}
                      </span>
                    )}
                  </span>
                  {active && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent accent-fg">
                      <Check size={12} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div>
            <label className="label">{t("friends.inviteRole")}</label>
            <div className="segmented">
              {(["viewer", "editor"] as CollabRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`segmented-item ${role === r ? "active active-accent" : ""}`}
                >
                  {t(r === "viewer" ? "projects.roleViewer" : "projects.roleEditor")}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
