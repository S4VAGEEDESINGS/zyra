import { useState } from "react";
import {
  UserPlus,
  Mail,
  Trash2,
  ShieldCheck,
  Crown,
  Clock,
  Users,
  Info,
} from "lucide-react";
import type { CollabRole, Project } from "../../types";
import { useT, type TKey } from "../../lib/i18n";
import { useCollabStore } from "../../stores/collabStore";
import { useProjectCardStore } from "../../stores/projectCardStore";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import { useFriendsStore } from "../../stores/friendsStore";
import { CollabError } from "../../sync/collab";
import { friendPeer, type FriendUser } from "../../sync/friends";
import { FriendAvatar } from "../friends/FriendAvatar";
import { Button, IconButton, Modal } from "../ui";

function errorToKey(err: unknown): TKey {
  if (err instanceof CollabError) {
    switch (err.code) {
      case "invalid_email":
        return "projects.inviteEmailInvalid";
      case "invite_self":
        return "projects.inviteSelf";
      case "already_member":
        return "projects.inviteDuplicate";
      case "no_session":
        return "projects.inviteNoSession";
      default:
        return "projects.inviteError";
    }
  }
  return "projects.inviteError";
}

export function ShareModal({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: Project | null;
}) {
  const t = useT();
  const session = useAuthStore((s) => s.session);
  const cloudConfigured = useAuthStore((s) => s.cloudConfigured);
  const docs = useCollabStore((s) => s.docs);
  const toast = useUiStore((s) => s.toast);
  const allCards = useProjectCardStore((s) => s.items);
  const friendships = useFriendsStore((s) => s.friendships);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CollabRole>("viewer");
  const [error, setError] = useState<TKey | null>(null);
  const [sending, setSending] = useState(false);

  if (!project) return null;
  const doc = docs.find((d) => d.id === project.id);
  const members = doc?.members ?? [];
  const myId = session?.userId ?? "";
  const memberEmails = new Set(members.map((m) => m.email.toLowerCase()));
  const availableFriends = friendships
    .filter((f) => f.status === "accepted")
    .map((f) => friendPeer(f, myId))
    .filter((p): p is FriendUser => p !== null)
    .filter((p) => !memberEmails.has(p.email.toLowerCase()));

  const invite = async () => {
    setError(null);
    setSending(true);
    try {
      await useCollabStore.getState().invite(project, allCards, email, role);
      toast(t("projects.inviteSent", { email: email.trim().toLowerCase() }), "success");
      setEmail("");
    } catch (err) {
      setError(errorToKey(err));
    } finally {
      setSending(false);
    }
  };

  const removeMember = async (memberId: string) => {
    try {
      await useCollabStore.getState().removeMember(project.id, memberId);
      toast(t("projects.memberRemoved"), "info");
    } catch {
      toast(t("projects.inviteError"), "error");
    }
  };

  const changeRole = async (memberId: string, next: CollabRole) => {
    try {
      await useCollabStore.getState().setMemberRole(project.id, memberId, next);
      toast(t("projects.roleUpdated"), "success");
    } catch {
      toast(t("projects.inviteError"), "error");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("projects.shareTitle")}
      widthClass="max-w-lg"
      footer={
        <Button variant="ghost" onClick={onClose}>
          {t("common.close")}
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.04] p-3.5">
          <Users size={17} className="mt-0.5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-medium">{project.name}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{t("projects.shareHint")}</p>
          </div>
        </div>

        <div>
          <label className="label">{t("projects.inviteEmail")}</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Mail
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void invite();
                }}
                placeholder={t("projects.inviteEmailPlaceholder")}
                className="input pl-9"
              />
            </div>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as CollabRole)}
              className="input w-36"
              aria-label={t("projects.role")}
            >
              <option value="viewer">{t("projects.roleViewer")}</option>
              <option value="editor">{t("projects.roleEditor")}</option>
            </select>
            <Button
              icon={<UserPlus size={15} />}
              onClick={() => void invite()}
              disabled={sending || !email.trim()}
            >
              {t("projects.inviteButton")}
            </Button>
          </div>
          {error && <p className="mt-2 text-xs text-red-400">{t(error)}</p>}
          {!cloudConfigured && (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/[0.07] px-3 py-2.5 text-[11px] leading-relaxed text-amber-300/90">
              <Info size={13} className="mt-0.5 shrink-0" />
              {t("projects.inviteDemoHint")}
            </p>
          )}
        </div>

        {availableFriends.length > 0 && (
          <div>
            <label className="label">{t("friends.inviteFriendsLabel")}</label>
            <div className="flex flex-wrap gap-1.5">
              {availableFriends.map((friend) => {
                const selected = email.trim().toLowerCase() === friend.email.toLowerCase();
                return (
                  <button
                    key={friend.id}
                    type="button"
                    title={friend.email}
                    onClick={() => {
                      setEmail(friend.email);
                      if (error) setError(null);
                    }}
                    className={`flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] transition ${
                      selected
                        ? "border-accent/50 bg-accent/15 text-content"
                        : "border-white/[0.1] bg-white/[0.04] text-muted hover:border-white/[0.2] hover:text-content"
                    }`}
                  >
                    <FriendAvatar name={friend.username} email={friend.email} size={18} />
                    <span className="max-w-[140px] truncate">
                      {friend.username || friend.email}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <p className="label">
            {t("projects.members")} · {members.length + 1}
          </p>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.035] px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold text-accent">
                {(session?.username || session?.email || "O").slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {session?.username || "—"}
                  <span className="ml-2 text-xs font-normal text-muted">{session?.email}</span>
                </p>
                <p className="flex items-center gap-1 text-[10px] text-accent">
                  <Crown size={10} /> {t("projects.owner")}
                </p>
              </div>
              <ShieldCheck size={15} className="text-muted/60" />
            </div>

            {members.length === 0 && (
              <p className="py-3 text-center text-xs text-muted">{t("projects.noMembers")}</p>
            )}

            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.035] px-3 py-2.5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.07] bg-white/[0.055] text-muted">
                  <Mail size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{member.email}</p>
                  <p
                    className={`flex items-center gap-1 text-[10px] ${
                      member.status === "accepted" ? "text-emerald-400" : "text-amber-400"
                    }`}
                  >
                    <Clock size={10} />
                    {t(
                      member.status === "accepted"
                        ? "projects.statusAccepted"
                        : "projects.statusPending",
                    )}
                  </p>
                </div>
                <div className="segmented">
                  {(["viewer", "editor"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => void changeRole(member.id, r)}
                      className={`segmented-item px-2 py-1 text-[11px] ${
                        member.role === r ? "active active-accent" : ""
                      }`}
                    >
                      {t(r === "viewer" ? "projects.roleViewer" : "projects.roleEditor")}
                    </button>
                  ))}
                </div>
                <IconButton
                  label={t("projects.removeMember")}
                  onClick={() => void removeMember(member.id)}
                >
                  <Trash2 size={14} />
                </IconButton>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

