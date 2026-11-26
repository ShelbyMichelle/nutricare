"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Utensils } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";

type ContentForm = {
  title: string;
  audience: string;
  category: string;
  condition: string;
  summary: string;
  body: string;
  references: string;
  status: string;
};

type ContentRecord = ContentForm & {
  id: string;
  review_date?: string | null;
  created_date?: string | null;
};

const empty: ContentForm = {
  title: "",
  audience: "patient",
  category: "",
  condition: "",
  summary: "",
  body: "",
  references: "",
  status: "draft",
};

export default function AdminContentPage() {
  const queryClient = useQueryClient();
  const { user, isAdmin, loading } = useWorkspace();
  const [active, setActive] = useState<"new" | ContentRecord | null>(null);
  const [form, setForm] = useState<ContentForm>(empty);
  const [busy, setBusy] = useState(false);

  const contentQuery = useQuery({
    queryKey: ["education"],
    enabled: isAdmin,
    queryFn: async () =>
      asArray(
        await api.entities.EducationalContent.list("-created_date"),
      ) as ContentRecord[],
  });

  function openNew() {
    setForm(empty);
    setActive("new");
  }

  function openEdit(c: ContentRecord) {
    setForm({
      title: c.title ?? "",
      audience: c.audience ?? "patient",
      category: c.category ?? "",
      condition: c.condition ?? "",
      summary: c.summary ?? "",
      body: c.body ?? "",
      references: c.references ?? "",
      status: c.status ?? "draft",
    });
    setActive(c);
  }

  async function save() {
    if (!form.title.trim() || !form.body.trim()) {
      toast.error("A title and body are required.");
      return;
    }
    if (!user?.email) return;
    setBusy(true);
    try {
      const payload = {
        ...form,
        reviewed_by: user.email,
        review_date: new Date().toISOString().slice(0, 10),
      };
      if (active === "new") {
        await api.entities.EducationalContent.create(payload);
      } else if (active) {
        await api.entities.EducationalContent.update(active.id, payload);
      }

      await api.entities.AuditLog.create({
        actor_email: user.email,
        actor_role: "admin",
        action: active === "new" ? "content.created" : "content.updated",
        target_type: "EducationalContent",
        target_label: form.title,
        details: `${form.audience} · ${form.status}`,
      });
      await queryClient.invalidateQueries({ queryKey: ["education"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
      toast.success("Article saved");
      setActive(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the article",
      );
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(c: ContentRecord) {
    if (!user?.email) return;
    await api.entities.EducationalContent.update(c.id, {
      status: c.status === "published" ? "draft" : "published",
    });
    await api.entities.AuditLog.create({
      actor_email: user.email,
      actor_role: "admin",
      action:
        c.status === "published" ? "content.unpublished" : "content.published",
      target_type: "EducationalContent",
      target_label: c.title,
      details: "",
    });
    await queryClient.invalidateQueries({ queryKey: ["education"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
    toast.success("Visibility updated");
  }

  const set =
    (key: keyof ContentForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">Loading workspace…</p>
    );
  }

  if (!isAdmin) {
    return (
      <section className="surface p-5">
        <h1 className="text-[16px] font-semibold">Education library</h1>
        <p className="mt-2 text-[12.5px] text-muted-foreground">
          Only platform administrators can manage education articles.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold">Education library</h2>
          <p className="text-[11.5px] text-muted-foreground">
            Articles are authored here and reviewed by a named professional.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/foods">
            <Button variant="outline" className="gap-2 rounded-xl">
              <Utensils className="h-4 w-4" /> Food database
            </Button>
          </Link>
          <Button className="gap-2 rounded-xl" onClick={openNew}>
            <Plus className="h-4 w-4" /> New article
          </Button>
        </div>
      </div>

      <div className="surface overflow-hidden">
        <ul className="divide-y divide-border/70">
          {(contentQuery.data ?? []).map((c) => (
            <li
              key={c.id}
              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold">{c.title}</p>
                <p className="text-[11px] text-muted-foreground">
                  {c.audience} · {c.category || "general"} · {c.status} ·{" "}
                  {fmtDate(c.review_date ?? c.created_date)}
                </p>
              </div>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 gap-1 rounded-lg"
                  onClick={() => openEdit(c)}
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-lg"
                  onClick={() => void togglePublish(c)}
                >
                  {c.status === "published" ? "Unpublish" : "Publish"}
                </Button>
              </div>
            </li>
          ))}
          {(contentQuery.data ?? []).length === 0 && (
            <li className="px-4 py-10 text-center text-[13px] text-muted-foreground">
              No articles yet.
            </li>
          )}
        </ul>
      </div>

      <Dialog open={!!active} onOpenChange={(v) => !v && setActive(null)}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto scrollbar-slim">
          <DialogHeader>
            <DialogTitle>
              {active === "new" ? "New article" : "Edit article"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input
                className="soft-input"
                value={form.title}
                onChange={set("title")}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>Audience</Label>
                <Select
                  value={form.audience}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, audience: v ?? f.audience }))
                  }
                >
                  <SelectTrigger className="soft-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="patient">Patient</SelectItem>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="all">All</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, status: v ?? f.status }))
                  }
                >
                  <SelectTrigger className="soft-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Input
                  className="soft-input"
                  value={form.category}
                  onChange={set("category")}
                  placeholder="e.g. Basics"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Condition</Label>
                <Input
                  className="soft-input"
                  value={form.condition}
                  onChange={set("condition")}
                  placeholder="e.g. diabetes"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Summary</Label>
              <Input
                className="soft-input"
                value={form.summary}
                onChange={set("summary")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Body</Label>
              <Textarea
                className="min-h-[160px]"
                value={form.body}
                onChange={set("body")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>References</Label>
              <Textarea
                className="min-h-[70px]"
                value={form.references}
                onChange={set("references")}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setActive(null)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={busy}>
              {busy ? "Saving…" : "Save article"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
