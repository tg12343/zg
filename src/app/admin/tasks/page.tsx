"use client";

import { AdminPage, StatusBadge, formatUsdt, formatWhen } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { useAppStore } from "@/lib/store";
import { Trash2 } from "lucide-react";
import { useState } from "react";

export default function TasksPage() {
  const tasks = useAppStore((s) => s.tasks);
  const addTask = useAppStore((s) => s.addTask);
  const deleteTask = useAppStore((s) => s.deleteTask);
  const [title, setTitle] = useState("");
  const [reward, setReward] = useState("");
  const [error, setError] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = title.trim();
    const rewardUsdt = Number(reward);
    if (!name) {
      setError("Add a task title.");
      return;
    }
    if (!Number.isFinite(rewardUsdt) || rewardUsdt < 0) {
      setError("Reward must be 0 or more USDT.");
      return;
    }
    addTask(name, rewardUsdt);
    setTitle("");
    setReward("");
    setError("");
  }

  return (
    <AdminPage
      eyebrow="Rewards"
      title="Tasks"
      subtitle="Tasks members can complete for a USDT reward."
    >
      <Card>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_180px_auto] sm:items-end">
          <Field label="Title" error={error}>
            <Input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError("");
              }}
              placeholder="Complete KYC selfie"
            />
          </Field>
          <Field label="Reward USDT">
            <Input
              inputMode="decimal"
              value={reward}
              onChange={(e) => {
                setReward(e.target.value);
                setError("");
              }}
              placeholder="1"
            />
          </Field>
          <Button type="submit" variant="secondary">
            Add task
          </Button>
        </form>
      </Card>

      {tasks.length === 0 ? (
        <div className="glass-card rounded-[22px] px-5 py-12 text-center text-[13px] text-ink-soft">
          No tasks yet.
        </div>
      ) : (
        <ul className="glass-card divide-y divide-black/[0.06] rounded-[22px] px-4 sm:px-5">
          {tasks.map((task) => (
            <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
              <div className="min-w-0">
                <p className="font-semibold text-ink">{task.title}</p>
                <p className="mt-1 text-[12px] text-ink-soft">
                  {formatUsdt(task.rewardUsdt)} · {formatWhen(task.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={task.status} />
                <Button variant="danger" onClick={() => deleteTask(task.id)}>
                  <Trash2 size={14} />
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}
