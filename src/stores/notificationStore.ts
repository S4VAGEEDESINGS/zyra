import { createCollectionStore } from "./collectionStore";
import type { AppNotification } from "../types";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";

export const useNotificationStore = createCollectionStore<AppNotification>("notifications");

export async function pushNotification(
  input: Omit<AppNotification, "id" | "read" | "createdAt"> &
    Partial<Pick<AppNotification, "read" | "createdAt">>,
): Promise<AppNotification> {
  const item: AppNotification = {
    id: newId("notif"),
    read: false,
    createdAt: nowISO(),
    ...input,
  };
  await useNotificationStore.getState().add(item);
  return item;
}

export async function markNotificationRead(id: string): Promise<void> {
  const current = useNotificationStore.getState().items.find((n) => n.id === id);
  if (!current || current.read) return;
  await useNotificationStore.getState().update(id, { read: true });
}

export async function markAllNotificationsRead(): Promise<void> {
  const unread = useNotificationStore.getState().items.filter((n) => !n.read);
  for (const n of unread) await useNotificationStore.getState().update(n.id, { read: true });
}

export async function clearNotifications(): Promise<void> {
  const all = useNotificationStore.getState().items;
  for (const n of all) await useNotificationStore.getState().remove(n.id);
}
