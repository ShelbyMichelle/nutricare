"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  GraduationCap,
  Target,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type StudentCase = {
  id: string;
  title?: string;
  difficulty?: string | null;
  condition?: string | null;
  age_years?: number | null;
  sex?: string | null;
  district?: string | null;
  history?: string | null;
  anthropometry?: string | null;
  labs?: string | null;
  dietary?: string | null;
  tasks?: string[];
  model_pes?: string | null;
  discussion?: string | null;
};

type QuizQuestion = {
  id: string;
  question?: string;
  options?: string[];
  correct_index?: number;
  explanation?: string | null;
};

type QuizAttempt = {
  id: string;
  total?: number;
  score?: number;
  created_date?: string | null;
};

type PracticeSubmission = {
  id: string;
  status?: string;
};

export default function LearningPage() {
  const { user } = useWorkspace();
  const queryClient = useQueryClient();
  const [caseOpen, setCaseOpen] = useState<StudentCase | null>(null);
  const [pesDraft, setPesDraft] = useState("");
  const [showModel, setShowModel] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<{
    score: number;
    total: number;
  } | null>(null);

  const casesQuery = useQuery({
    queryKey: ["student-cases"],
    queryFn: async () =>
      asArray(
        await api.entities.StudentCase.list("-created_date"),
      ) as StudentCase[],
  });
  const questionsQuery = useQuery({
    queryKey: ["quiz-questions"],
    queryFn: async () =>
      asArray(await api.entities.QuizQuestion.list()) as QuizQuestion[],
  });
  const attemptsQuery = useQuery({
    queryKey: ["quiz-attempts", user?.email],
    enabled: !!user?.email,
    queryFn: async () =>
      asArray(
        await api.entities.QuizAttempt.filter({ user_email: user!.email }),
      ) as QuizAttempt[],
  });
  const submissionsQuery = useQuery({
    queryKey: ["practice", user?.email],
    enabled: !!user?.email,
    queryFn: async () =>
      asArray(
        await api.entities.PracticeSubmission.filter({
          user_email: user!.email,
        }),
      ) as PracticeSubmission[],
  });

  const questions = useMemo(
    () => (questionsQuery.data ?? []).slice(0, 5),
    [questionsQuery.data],
  );
  const attempts = attemptsQuery.data ?? [];
  const submissions = submissionsQuery.data ?? [];
  const totalAnswered = attempts.reduce((s, a) => s + (a.total ?? 0), 0);
  const totalCorrect = attempts.reduce((s, a) => s + (a.score ?? 0), 0);
  const accuracy = totalAnswered
    ? Math.round((totalCorrect / totalAnswered) * 100)
    : 0;

  async function submitPes() {
    if (!pesDraft.trim()) {
      toast.error("Write your PES statement first.");
      return;
    }
    if (!user?.email || !caseOpen) return;
    await api.entities.PracticeSubmission.create({
      user_email: user.email,
      case_id: caseOpen.id,
      case_title: caseOpen.title,
      section: "pes",
      content: pesDraft,
      status: "submitted",
    });
    await queryClient.invalidateQueries({ queryKey: ["practice", user.email] });
    toast.success("Saved for supervisor review");
    setPesDraft("");
    setShowModel(true);
  }

  async function submitQuiz() {
    if (!user?.email) return;
    const answersList = questions.map((q, i) => ({
      question: q.question,
      chosen: answers[i] ?? null,
      correct: q.correct_index,
    }));
    const score = answersList.filter((a) => a.chosen === a.correct).length;
    await api.entities.QuizAttempt.create({
      user_email: user.email,
      score,
      total: questions.length,
      category: "mixed",
      answers: answersList,
    });
    await queryClient.invalidateQueries({
      queryKey: ["quiz-attempts", user.email],
    });
    setQuizResult({ score, total: questions.length });
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="label-xs">Student workspace</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
          Learning & practice
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Work through simulated cases, build PES statements and check your
          formula knowledge. All cases are clearly labelled simulations: real
          patient records are not available to student accounts.
        </p>
      </header>

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-[12px] leading-relaxed text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong className="font-semibold">Simulated teaching material.</strong>{" "}
          Practice answers are saved for a supervisor&apos;s review and are not
          auto-graded on clinical reasoning. Access to a real patient record
          requires a supervising professional to authorise it.
        </p>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="surface p-4">
          <p className="label-xs">Quiz accuracy</p>
          <p className="mt-2 font-display text-[24px] font-semibold">
            {accuracy}%
          </p>
          <Progress value={accuracy} className="mt-2 h-1.5" />
          <p className="mt-1 text-[11px] text-muted-foreground">
            {totalCorrect} of {totalAnswered} answers correct
          </p>
        </div>
        <div className="surface p-4">
          <p className="label-xs">Quizzes taken</p>
          <p className="mt-2 font-display text-[24px] font-semibold">
            {attempts.length}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Most recent{" "}
            {attempts[0] ? fmtDate(attempts[0].created_date) : "—"}
          </p>
        </div>
        <div className="surface p-4">
          <p className="label-xs">Practice submitted</p>
          <p className="mt-2 font-display text-[24px] font-semibold">
            {submissions.length}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {
              submissions.filter((s) => s.status === "submitted").length
            }{" "}
            awaiting review
          </p>
        </div>
      </section>

      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold">
            <GraduationCap className="h-4 w-4 text-primary" /> Simulated patient
            cases
          </h2>
          <span className="text-[11px] text-muted-foreground">
            {casesQuery.data?.length ?? 0} cases
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(casesQuery.data ?? []).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCaseOpen(c);
                setPesDraft("");
                setShowModel(false);
              }}
              className="surface flex flex-col p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/25"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                  Simulated
                </span>
                <span className="text-[10.5px] capitalize text-muted-foreground">
                  {c.difficulty}
                </span>
              </div>
              <h3 className="mt-2 text-[14px] font-semibold leading-snug">
                {c.title}
              </h3>
              <p className="mt-1 line-clamp-2 text-[11.5px] text-muted-foreground">
                {c.condition} · {c.age_years}y · {c.sex}
              </p>
              <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-primary">
                <Target className="h-3 w-3" /> {(c.tasks ?? []).length} tasks
              </p>
            </button>
          ))}
          {casesQuery.isLoading && (
            <div className="surface h-32 animate-pulse" />
          )}
          {!casesQuery.isLoading && (casesQuery.data ?? []).length === 0 && (
            <p className="surface col-span-full p-6 text-center text-[13px] text-muted-foreground">
              No simulated cases published yet.
            </p>
          )}
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold">
          <Calculator className="h-4 w-4 text-primary" /> Practice quiz
        </h2>
        {questions.length === 0 ? (
          <p className="mt-2 text-[12.5px] text-muted-foreground">
            {questionsQuery.isLoading
              ? "Loading questions…"
              : "No questions have been published yet."}
          </p>
        ) : (
          <>
            <ol className="mt-3 space-y-4">
              {questions.map((q, i) => (
                <li key={q.id}>
                  <p className="text-[13px] font-semibold">
                    {i + 1}. {q.question}
                  </p>
                  <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                    {(q.options ?? []).map((opt, idx) => {
                      const chosen = answers[i] === idx;
                      const revealed = quizResult != null;
                      const isCorrect = idx === q.correct_index;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={revealed}
                          onClick={() =>
                            setAnswers((a) => ({ ...a, [i]: idx }))
                          }
                          className={cn(
                            "rounded-xl border px-3 py-2 text-left text-[12px] transition",
                            chosen && !revealed
                              ? "border-primary bg-accent"
                              : "border-border hover:bg-muted/60",
                            revealed &&
                              isCorrect &&
                              "border-emerald-300 bg-emerald-50",
                            revealed &&
                              chosen &&
                              !isCorrect &&
                              "border-rose-300 bg-rose-50",
                          )}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizResult != null && q.explanation && (
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                      {q.explanation}
                    </p>
                  )}
                </li>
              ))}
            </ol>
            {quizResult ? (
              <div className="mt-4 flex items-center justify-between rounded-xl bg-accent/60 px-4 py-3">
                <p className="flex items-center gap-2 text-[13px] font-semibold text-primary">
                  <Trophy className="h-4 w-4" /> {quizResult.score} /{" "}
                  {quizResult.total} correct
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-lg"
                  onClick={() => {
                    setAnswers({});
                    setQuizResult(null);
                  }}
                >
                  Try again
                </Button>
              </div>
            ) : (
              <Button
                className="mt-4 w-full rounded-xl"
                onClick={() => void submitQuiz()}
              >
                Submit answers
              </Button>
            )}
          </>
        )}
      </section>

      <section className="surface p-5">
        <h2 className="text-[17px] font-semibold">Formula tutorials</h2>
        <p className="mt-1 text-[12px] text-muted-foreground">
          Each entry in the formula library includes the equation, a worked
          example, applicability, limitations and the original reference.
        </p>
        <Accordion type="single" collapsible className="mt-3">
          <AccordionItem value="a">
            <AccordionTrigger className="text-[13px]">
              How to choose an energy equation
            </AccordionTrigger>
            <AccordionContent className="space-y-1.5 text-[12px] leading-relaxed text-muted-foreground">
              <p>
                Predictive equations estimate resting or basal expenditure; they
                are a fallback when measured energy expenditure is unavailable.
              </p>
              <p>
                Record which equation, which body weight and which activity
                assumption you used, so a colleague can follow your reasoning.
              </p>
              <p>
                The result is a starting estimate. Response in weight, intake and
                clinical status is the real test, reviewed at follow-up.
              </p>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="b">
            <AccordionTrigger className="text-[13px]">
              Reading a PES statement
            </AccordionTrigger>
            <AccordionContent className="space-y-1.5 text-[12px] leading-relaxed text-muted-foreground">
              <p>
                <strong>Problem</strong> is the nutrition diagnosis term.{" "}
                <strong>Aetiology</strong> is the cause you can act on.{" "}
                <strong>Signs/symptoms</strong> is the evidence from your
                assessment.
              </p>
              <p>
                If the aetiology is unknown or not modifiable, the statement is
                weak: gather more assessment data first.
              </p>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="c">
            <AccordionTrigger className="text-[13px]">
              Why some formulas are marked planned
            </AccordionTrigger>
            <AccordionContent className="text-[12px] leading-relaxed text-muted-foreground">
              Growth Z-scores and MUAC classification need official WHO
              reference tables. Entering coefficients from memory would be
              unsafe, so NutriCare leaves them uncalculated until the tables are
              added and checked.
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <Link
          href="/formulas"
          className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-primary underline-offset-2 hover:underline"
        >
          Open the formula library
        </Link>
      </section>

      <Dialog open={!!caseOpen} onOpenChange={(v) => !v && setCaseOpen(null)}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto scrollbar-slim">
          {caseOpen && (
            <>
              <DialogHeader>
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-amber-700">
                  Simulated case — not a real patient
                </span>
                <DialogTitle className="text-left">
                  {caseOpen.title}
                </DialogTitle>
                <DialogDescription className="text-left">
                  {caseOpen.condition} · {caseOpen.age_years}y · {caseOpen.sex}{" "}
                  · {caseOpen.district}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-[12.5px] leading-relaxed">
                <Section title="History">{caseOpen.history}</Section>
                {caseOpen.anthropometry && (
                  <Section title="Anthropometry">
                    {caseOpen.anthropometry}
                  </Section>
                )}
                {caseOpen.labs && (
                  <Section title="Laboratory values">{caseOpen.labs}</Section>
                )}
                {caseOpen.dietary && (
                  <Section title="Dietary history">{caseOpen.dietary}</Section>
                )}
                {(caseOpen.tasks ?? []).length > 0 && (
                  <div>
                    <p className="label-xs">Your tasks</p>
                    <ol className="mt-1 list-decimal space-y-1 pl-4 text-[12.5px]">
                      {caseOpen.tasks!.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ol>
                  </div>
                )}
                <div>
                  <p className="label-xs">Write your PES statement</p>
                  <Textarea
                    className="mt-1.5 min-h-[80px]"
                    value={pesDraft}
                    onChange={(e) => setPesDraft(e.target.value)}
                    placeholder="Problem related to aetiology as evidenced by signs/symptoms…"
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      className="rounded-lg"
                      onClick={() => void submitPes()}
                    >
                      Save for review
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg"
                      onClick={() => setShowModel(true)}
                    >
                      Compare with model answer
                    </Button>
                  </div>
                </div>
                {showModel && (
                  <div className="space-y-2.5 rounded-xl bg-accent/50 p-3.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-primary">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Model PES
                    </p>
                    <p className="text-[12.5px]">
                      {caseOpen.model_pes || "No model answer recorded."}
                    </p>
                    {caseOpen.discussion && (
                      <p className="text-[12px] leading-relaxed text-muted-foreground">
                        {caseOpen.discussion}
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                      A model answer is one reasonable statement, not the only
                      correct one. Your supervisor reviews your reasoning.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="label-xs">{title}</p>
      <p className="mt-1 whitespace-pre-line">{children}</p>
    </div>
  );
}
