const AVATAR_GRADIENTS: [string, string][] = [
  ["#f472b6", "#be185d"],
  ["#60a5fa", "#1d4ed8"],
  ["#34d399", "#047857"],
  ["#fbbf24", "#b45309"],
  ["#a78bfa", "#6d28d9"],
  ["#fb923c", "#c2410c"],
  ["#2dd4bf", "#0f766e"],
  ["#f87171", "#b91c1c"],
];

function hashSeed(value: string): number {
  let h = 0;
  for (const ch of value) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function avatarGradient(seed: string): [string, string] {
  return AVATAR_GRADIENTS[hashSeed(seed.toLowerCase()) % AVATAR_GRADIENTS.length];
}

export function initialsFor(name: string, email: string): string {
  const base = (name || email.split("@")[0] || "?").trim();
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

export function FriendAvatar({
  name,
  email,
  size = 36,
  className = "",
}: {
  name?: string;
  email: string;
  size?: number;
  className?: string;
}) {
  const [from, to] = avatarGradient(email || name || "zyra");
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_8px_18px_-10px_rgb(0_0_0/0.75)] ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.36)),
        backgroundImage: `linear-gradient(135deg, ${from}, ${to})`,
      }}
    >
      {initialsFor(name ?? "", email)}
    </span>
  );
}
