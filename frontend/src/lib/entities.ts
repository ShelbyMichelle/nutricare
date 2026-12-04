async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const data = (await response.json()) as { detail?: string };
      if (data.detail) detail = data.detail;
    } catch {
      // ignore
    }
    const error = new Error(detail) as Error & { status: number };
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

type ListResponse<T> = { items: T[] };

function entityApi<T extends { id: string }>(basePath: string) {
  return {
    filter: async (
      where: Record<string, string | number | undefined> = {},
      options?: { sort?: string; limit?: number },
    ) => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(where)) {
        if (value !== undefined && value !== null && value !== "") {
          params.set(key, String(value));
        }
      }
      if (options?.sort) params.set("sort", options.sort);
      if (options?.limit) params.set("limit", String(options.limit));
      const query = params.toString();
      const data = await request<ListResponse<T>>(
        `${basePath}${query ? `?${query}` : ""}`,
      );
      return data.items;
    },
    list: async (
      sort?: string,
      options?: number | { limit?: number },
    ) => {
      const params = new URLSearchParams();
      if (sort) params.set("sort", sort);
      const limit =
        typeof options === "number" ? options : options?.limit;
      if (limit) params.set("limit", String(limit));
      const query = params.toString();
      const data = await request<ListResponse<T>>(
        `${basePath}${query ? `?${query}` : ""}`,
      );
      return data.items;
    },
    get: (id: string) => request<T>(`${basePath}/${id}`),
    create: (payload: Omit<T, "id"> | Record<string, unknown>) =>
      request<T>(basePath, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: Partial<T> | Record<string, unknown>) =>
      request<T>(`${basePath}/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    delete: (id: string) =>
      request<void>(`${basePath}/${id}`, {
        method: "DELETE",
      }),
    bulkCreate: (payload: Array<Record<string, unknown>>) =>
      request<ListResponse<T>>(`${basePath}/bulk`, {
        method: "POST",
        body: JSON.stringify(payload),
      }).then((data) => data.items),
  };
}

export const api = {
  entities: {
    FoodItem: entityApi<Record<string, unknown> & { id: string }>("/api/foods"),
    FoodPortion: entityApi<Record<string, unknown> & { id: string }>(
      "/api/food-portions",
    ),
    FoodRevision: entityApi<Record<string, unknown> & { id: string }>(
      "/api/food-revisions",
    ),
    AuditLog: entityApi<Record<string, unknown> & { id: string }>(
      "/api/audit-logs",
    ),
    DataRequest: entityApi<Record<string, unknown> & { id: string }>(
      "/api/data-requests",
    ),
    EducationalContent: entityApi<Record<string, unknown> & { id: string }>(
      "/api/education",
    ),
    DietaryAssessment: entityApi<Record<string, unknown> & { id: string }>(
      "/api/dietary-assessments",
    ),
    ReferenceStandard: entityApi<Record<string, unknown> & { id: string }>(
      "/api/reference-standards",
    ),
    Assessment: entityApi<Record<string, unknown> & { id: string }>(
      "/api/assessments",
    ),
    NutritionDiagnosis: entityApi<Record<string, unknown> & { id: string }>(
      "/api/nutrition-diagnoses",
    ),
    Intervention: entityApi<Record<string, unknown> & { id: string }>(
      "/api/interventions",
    ),
    MonitoringRecord: entityApi<Record<string, unknown> & { id: string }>(
      "/api/monitoring-records",
    ),
    Evaluation: entityApi<Record<string, unknown> & { id: string }>(
      "/api/evaluations",
    ),
    Patient: entityApi<Record<string, unknown> & { id: string }>(
      "/api/patients",
    ),
    CarePlan: entityApi<Record<string, unknown> & { id: string }>(
      "/api/care-plans",
    ),
    Appointment: entityApi<Record<string, unknown> & { id: string }>(
      "/api/appointments",
    ),
    MealPlan: entityApi<Record<string, unknown> & { id: string }>(
      "/api/meal-plans",
    ),
    ConditionPathway: entityApi<Record<string, unknown> & { id: string }>(
      "/api/condition-pathways",
    ),
    ShoppingList: entityApi<Record<string, unknown> & { id: string }>(
      "/api/shopping-lists",
    ),
    Recipe: entityApi<Record<string, unknown> & { id: string }>(
      "/api/recipes",
    ),
    YieldFactor: entityApi<Record<string, unknown> & { id: string }>(
      "/api/yield-factors",
    ),
    RetentionFactor: entityApi<Record<string, unknown> & { id: string }>(
      "/api/retention-factors",
    ),
    FoodLog: entityApi<Record<string, unknown> & { id: string }>(
      "/api/food-logs",
    ),
    HydrationLog: entityApi<Record<string, unknown> & { id: string }>(
      "/api/hydration-logs",
    ),
    WeightLog: entityApi<Record<string, unknown> & { id: string }>(
      "/api/weight-logs",
    ),
    User: entityApi<Record<string, unknown> & { id: string }>(
      "/api/users",
    ),
    UserProfile: entityApi<Record<string, unknown> & { id: string }>(
      "/api/profiles",
    ),
    Clinic: entityApi<Record<string, unknown> & { id: string }>("/api/clinics"),
    ClinicMembership: entityApi<Record<string, unknown> & { id: string }>(
      "/api/clinic-memberships",
    ),
    PaymentSubmission: entityApi<Record<string, unknown> & { id: string }>(
      "/api/payments",
    ),
    Subscription: entityApi<Record<string, unknown> & { id: string }>(
      "/api/subscriptions",
    ),
    Plan: entityApi<Record<string, unknown> & { id: string }>("/api/plans"),
    AppSettings: entityApi<Record<string, unknown> & { id: string }>(
      "/api/app-settings",
    ),
    StudentCase: entityApi<Record<string, unknown> & { id: string }>(
      "/api/student-cases",
    ),
    PracticeSubmission: entityApi<Record<string, unknown> & { id: string }>(
      "/api/practice-submissions",
    ),
  },
  subscriptions: {
    startTrial: () =>
      request<{
        subscription: Record<string, unknown>;
        created: boolean;
        days?: number;
      }>("/api/subscriptions/trial", { method: "POST" }),
  },
  payments: {
    submit: (payload: Record<string, unknown>) =>
      request<{ ok: true; id: string; amount: number; currency: string }>(
        "/api/payments/submit",
        { method: "POST", body: JSON.stringify(payload) },
      ),
    approve: (payload: { payment_id: string; note?: string }) =>
      request<Record<string, unknown>>("/api/payments/approve", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    reject: (payload: { payment_id: string; note: string }) =>
      request<{ ok: true }>("/api/payments/reject", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },
  account: {
    exportMyData: () =>
      request<Record<string, unknown>>("/api/account/export", {
        method: "POST",
      }),
  },
  users: {
    inviteUser: (email: string, role: string) =>
      request<Record<string, unknown>>("/api/users/invite", {
        method: "POST",
        body: JSON.stringify({ email, role }),
      }),
  },
};
