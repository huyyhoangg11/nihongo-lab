"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/practice/user";

export type GoalState = { error?: string };

export async function setDailyGoal(_: GoalState, form: FormData): Promise<GoalState> {
  const { client } = await requireUser();
  const goal = Number(form.get("goal"));
  if (!Number.isInteger(goal) || goal < 1 || goal > 200) return { error: "Mục tiêu phải từ 1 đến 200 mục mỗi ngày." };
  const { error } = await client.rpc("set_daily_goal", { p_goal: goal });
  if (error) return { error: "Chưa lưu được mục tiêu. Hãy thử lại." };
  redirect("/today");
}
