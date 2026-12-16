"use client";
import { useActionState } from "react";
import { setDailyGoal } from "./actions";

const CHOICES = [5, 10, 20, 30, 50];

export function GoalForm({ goal }: { goal: number }) {
  const [state, action, pending] = useActionState(setDailyGoal, {});
  const options = CHOICES.includes(goal) ? CHOICES : [...CHOICES, goal].sort((a, b) => a - b);
  return <form action={action} aria-busy={pending} className="flex flex-wrap items-end gap-3">
    <label className="text-detail font-semibold" htmlFor="goal">Mục tiêu mỗi ngày
      <select id="goal" name="goal" defaultValue={goal} className="field mt-2 min-h-11 w-40">
        {options.map((n) => <option key={n} value={n}>{n} mục</option>)}
      </select>
    </label>
    <button className="button quiz-cancel" disabled={pending}>{pending ? "Đang lưu…" : "Lưu mục tiêu"}</button>
    {state.error && <p role="alert" className="w-full text-detail">{state.error}</p>}
  </form>;
}
