export type Question = { id: string; prompt: string; options: { id: string; content: string }[]; correct_option_id?: string; explanation?: string };
export type Attempt = { id: string; title: string; status: "in_progress" | "submitted"; questions: Question[]; answers: Record<string, string | null> | null; correct_count: number | null; total_count: number | null };
