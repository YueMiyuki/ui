"use client";

import { useEffect, useState } from "react";
import { type AgentTask, AgentTasks } from "@/components/miyuki-ui/agent-tasks";
import { Button } from "@/components/miyuki-ui/button";

type Phase = "build" | "ask" | "preview" | "check" | "failed" | "fix" | "summary" | "end";

interface Run {
  phase: Phase;
  preview: "approved" | "denied" | null;
  check: "fixed" | "skipped" | null;
}

const start: Run = { phase: "build", preview: null, check: null };

const order: Phase[] = ["build", "ask", "preview", "check", "failed", "fix", "summary", "end"];
const after = (run: Run, phase: Phase) => order.indexOf(run.phase) > order.indexOf(phase);

function tasksOf(run: Run): AgentTask[] {
  const { phase } = run;
  const preview: AgentTask =
    phase === "build"
      ? { id: "preview", title: "Open a preview of the timetable page", status: "pending" }
      : phase === "ask"
        ? {
            id: "preview",
            title: "Open a preview of the timetable page",
            status: "approval",
            detail: "This starts a local server on port 4173. Allow it?",
          }
        : phase === "preview"
          ? {
              id: "preview",
              title: "Open a preview of the timetable page",
              status: "running",
              detail: "Starting the preview server",
            }
          : run.preview === "approved"
            ? {
                id: "preview",
                title: "Open a preview of the timetable page",
                status: "done",
                detail: "Running at localhost:4173",
              }
            : {
                id: "preview",
                title: "Open a preview of the timetable page",
                status: "skipped",
                detail: "Not allowed. The checks use a static build instead.",
              };
  const check: AgentTask = !after(run, "preview")
    ? { id: "check", title: "Check the layout at every breakpoint", status: "pending" }
    : phase === "check"
      ? {
          id: "check",
          title: "Check the layout at every breakpoint",
          status: "running",
          detail: "Checking 360, 768 and 1280 pixels wide",
        }
      : phase === "failed"
        ? {
            id: "check",
            title: "Check the layout at every breakpoint",
            status: "failed",
            detail: "At 360 pixels the platform column runs off the screen.",
          }
        : phase === "fix"
          ? {
              id: "check",
              title: "Check the layout at every breakpoint",
              status: "running",
              detail: "Stacking the platform column under the times",
            }
          : run.check === "skipped"
            ? { id: "check", title: "Check the layout at every breakpoint", status: "skipped" }
            : {
                id: "check",
                title: "Check the layout at every breakpoint",
                status: "done",
                detail: "Fits at 360, 768 and 1280 pixels",
              };
  return [
    phase === "build"
      ? {
          id: "build",
          title: "Build the timetable page from winter-2026.csv",
          status: "running",
          detail: "Laying out 412 departures across 9 stations",
        }
      : {
          id: "build",
          title: "Build the timetable page from winter-2026.csv",
          status: "done",
          detail: "9 station columns, 412 departures",
        },
    preview,
    check,
    phase === "summary"
      ? { id: "summary", title: "Write a summary of the changes", status: "running", detail: "Reading the diff" }
      : phase === "end"
        ? { id: "summary", title: "Write a summary of the changes", status: "done", detail: "3 files changed" }
        : { id: "summary", title: "Write a summary of the changes", status: "pending" },
  ];
}

const waits: Partial<Record<Phase, [number, (run: Run) => Run]>> = {
  build: [2400, (run) => ({ ...run, phase: "ask" })],
  ask: [8000, (run) => ({ ...run, phase: "check", preview: "denied" })],
  preview: [1600, (run) => ({ ...run, phase: "check" })],
  check: [2200, (run) => ({ ...run, phase: "failed" })],
  failed: [6000, (run) => ({ ...run, phase: "fix" })],
  fix: [1900, (run) => ({ ...run, phase: "summary", check: "fixed" })],
  summary: [1700, (run) => ({ ...run, phase: "end" })],
};

export default function AgentTasksDemo() {
  const [run, setRun] = useState<Run>(start);

  useEffect(() => {
    const next = waits[run.phase];
    if (!next) return;
    const id = window.setTimeout(() => setRun(next[1]), next[0]);
    return () => window.clearTimeout(id);
  }, [run]);

  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3">
      <p className="ms-auto max-w-[85%] rounded-[18px] rounded-ee-md bg-brand px-3.5 py-2 text-sm leading-5 text-brand-foreground">
        Build the winter timetable page and check it at every breakpoint.
      </p>
      <AgentTasks
        tasks={tasksOf(run)}
        onApprove={() => setRun((r) => (r.phase === "ask" ? { ...r, phase: "preview", preview: "approved" } : r))}
        onDeny={() => setRun((r) => (r.phase === "ask" ? { ...r, phase: "check", preview: "denied" } : r))}
        onRetry={() => setRun((r) => (r.phase === "failed" ? { ...r, phase: "fix" } : r))}
        onSkip={() => setRun((r) => (r.phase === "failed" ? { ...r, phase: "summary", check: "skipped" } : r))}
      />
      <Button variant="ghost" size="sm" className="self-start" onPress={() => setRun({ ...start })}>
        Run again
      </Button>
    </div>
  );
}
