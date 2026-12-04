import type { User } from "@/lib/schema";

export function toPublicUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.fullName,
    avatar_url: user.avatarUrl,
    role: user.role ?? "user",
    has_password: Boolean(user.hashedPassword),
    created_date: user.createdAt.toISOString(),
    created_at: user.createdAt.toISOString(),
  };
}
