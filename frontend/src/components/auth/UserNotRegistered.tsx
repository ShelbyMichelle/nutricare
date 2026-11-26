"use client";

import { UserX } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useAuth } from "@/components/auth/AuthContext";
import { Button } from "@/components/ui/button";

/**
 * Signed in, but not a user of this app (invite-only).
 * Port of the original `UserNotRegistered.jsx`.
 */
export function UserNotRegistered({
  message,
}: {
  message?: string;
}) {
  const { logout } = useAuth();

  return (
    <AuthShell
      icon={<UserX className="h-7 w-7 text-primary-foreground" />}
      title="Access not granted"
      subtitle={
        message || "Your account is not registered for this app."
      }
    >
      <p className="mb-6 text-center text-sm text-foreground">
        Ask the app owner for an invitation, or sign in with a different
        account.
      </p>
      <Button
        variant="outline"
        className="h-12 w-full font-medium"
        onClick={() => void logout()}
      >
        Sign out
      </Button>
    </AuthShell>
  );
}

export default UserNotRegistered;
