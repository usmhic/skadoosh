import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { billingSubscriptions, db, portfolioProfiles } from "@skaddosh/db";
import { completeWithOpenRouter, isOpenRouterConfigured } from "@skaddosh/api/ai";

type AiSearchRequest = {
  username?: string;
  question?: string;
  context?: string;
  history?: Array<{
    role: "user" | "assistant";
    content: string;
  }>;
};

function clip(value: string, max = 12000) {
  return value.length <= max ? value : `${value.slice(0, max)}...`;
}

async function isPremiumPortfolio(username: string) {
  const [profile] = await db
    .select({ userId: portfolioProfiles.userId })
    .from(portfolioProfiles)
    .where(eq(portfolioProfiles.username, username))
    .limit(1);

  if (!profile) return false;

  const [billing] = await db
    .select({ status: billingSubscriptions.status })
    .from(billingSubscriptions)
    .where(eq(billingSubscriptions.userId, profile.userId))
    .limit(1);

  return ["active", "trialing", "past_due"].includes(billing?.status ?? "");
}

export async function POST(request: Request) {
  const body = (await request.json()) as AiSearchRequest;
  const username = body.username?.trim().toLowerCase();
  const question = body.question?.trim();

  if (!username) {
    return NextResponse.json({ error: "Missing username." }, { status: 400 });
  }

  if (!question) {
    return NextResponse.json({ error: "Missing question." }, { status: 400 });
  }

  if (!(await isPremiumPortfolio(username))) {
    return NextResponse.json({ error: "AI search is available on Premium portfolios only." }, { status: 403 });
  }

  if (!isOpenRouterConfigured()) {
    return NextResponse.json({ error: "OPENROUTER_API_KEY is not configured." }, { status: 503 });
  }

  const context = clip(body.context?.trim() || "", 14000);
  const history = (body.history ?? []).slice(-6);
  const transcript = history
    .map((entry) => `${entry.role === "user" ? "User" : "Assistant"}: ${entry.content}`)
    .join("\n");

  const input = [
    `Portfolio username: ${username}`,
    context ? `Portfolio context:\n${context}` : "",
    transcript ? `Conversation so far:\n${transcript}` : "",
    `Latest user question: ${question}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const answer = await completeWithOpenRouter({
      system:
        "You are a portfolio assistant embedded in a public portfolio. Answer only using the provided portfolio context. Be concise, helpful, and specific. If the answer is not supported by the provided context, say that clearly and suggest what to ask instead.",
      user: input,
    });
    return NextResponse.json({
      answer: answer || "I could not generate an answer from the portfolio context.",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI request failed." },
      { status: 502 },
    );
  }
}
