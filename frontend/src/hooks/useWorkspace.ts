"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/AuthContext";
import { asArray } from "@/lib/as-array";
import { api } from "@/lib/entities";
import { ROLE_META, type AppRole } from "@/lib/nav";
import type { WorkspaceProfile } from "@/lib/workspace-types";
import { subscriptionState } from "@/lib/subscription-rules";
import { FREE_FOR_EVERYONE } from "@/lib/free";

export type WorkspaceSubscription = {
  id: string;
  status: string;
  days_left: number;
  premium?: boolean;
  expired?: boolean;
  plan_key?: string | null;
  trial_start?: string | null;
  trial_ends_at?: string | null;
  current_period_end?: string | null;
  [key: string]: unknown;
};

export type AppSettingsRecord = {
  id?: string;
  key?: string;
  trial_days?: number;
  currency?: string;
  airtel_number?: string | null;
  tnm_number?: string | null;
  bank_name?: string | null;
  bank_account?: string | null;
  support_whatsapp?: string | null;
  support_email?: string | null;
  payment_instructions?: string | null;
  privacy_notice?: string | null;
};

export type PlanRecord = {
  id: string;
  key?: string;
  name?: string;
  audience?: string | null;
  description?: string | null;
  monthly_price?: number | null;
  annual_price?: number | null;
  monthly_months?: number | null;
  annual_months?: number | null;
  currency?: string | null;
  features?: string[];
  premium_features?: string[];
  active?: boolean;
  sort_order?: number | null;
};

export const settingsQuery = {
  queryKey: ["app-settings"] as const,
  queryFn: async (): Promise<AppSettingsRecord | null> => {
    const rows = asArray(
      await api.entities.AppSettings.filter({ key: "global" }),
    ) as AppSettingsRecord[];
    return rows[0] ?? null;
  },
  staleTime: 60_000,
};

export const plansQuery = {
  queryKey: ["plans"] as const,
  queryFn: async (): Promise<PlanRecord[]> =>
    asArray(await api.entities.Plan.list()) as PlanRecord[],
  staleTime: 60_000,
};

type RawSubscription = {
  id: string;
  status?: string | null;
  plan_key?: string | null;
  trial_start?: string | null;
  trial_ends_at?: string | null;
  current_period_end?: string | null;
  [key: string]: unknown;
};

/** Role, profile and subscription state for the signed-in account. */
export function useWorkspace() {
  const { user, isLoadingAuth } = useAuth();
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const rows = asArray(
        await api.entities.UserProfile.filter({ user_id: user!.id }),
      ) as WorkspaceProfile[];
      return rows[0] ?? null;
    },
  });

  const subscriptionQuery = useQuery({
    queryKey: ["subscription", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const rows = asArray(
        await api.entities.Subscription.filter({ user_id: user!.id }),
      ) as RawSubscription[];
      return rows[0] ?? null;
    },
  });

  const settingsQueryResult = useQuery(settingsQuery);

  const profile = profileQuery.data ?? null;
  const raw = subscriptionQuery.data ?? null;
  const isAdmin = user?.role === "admin";
  const role = (profile?.role_selected as AppRole | undefined) ??
    (isAdmin ? "admin" : "professional");

  let subscription: WorkspaceSubscription | null = null;
  if (raw) {
    const state = subscriptionState(raw);
    subscription = {
      ...raw,
      days_left: state.days_left,
      status: state.status,
      premium: state.premium,
      expired: state.expired,
    };
  }

  const isPremium = FREE_FOR_EVERYONE || (!!raw && subscriptionState(raw).premium);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["profile"] }),
      queryClient.invalidateQueries({ queryKey: ["subscription"] }),
      queryClient.invalidateQueries({ queryKey: ["app-settings"] }),
    ]);
  }

  return {
    user,
    isLoading:
      isLoadingAuth || profileQuery.isLoading || subscriptionQuery.isLoading,
    loading: isLoadingAuth || profileQuery.isLoading,
    role,
    isAdmin,
    roleMeta: ROLE_META[role] ?? ROLE_META.professional,
    profile,
    subscription,
    settings: settingsQueryResult.data ?? null,
    isPremium,
    needsOnboarding:
      !!user && profileQuery.isSuccess && !profile?.onboarded,
    refresh,
    refreshProfile: profileQuery.refetch,
  };
}
