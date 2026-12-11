import { runFutureLeadReminders } from "./futureLeadReminders";
import type { Env } from "./types";
import { refreshExchangeRate } from "./exchangeRate";
import { runBillingReconciliation } from "./billing";
import { hasDueOperationJobs, runOperationJobs } from "./operationJobs";
import { runSocialStudioScheduler } from "./socialStudioScheduler";
import { cleanupSurveys, processSurveyAiJobs, processSurveyEvents } from "./surveys/tasks";
import { hasDueSurveyAi, shouldQueueSurveyDelivery } from "./surveys/deliverySchedule";
import { runLeadFollowUpScheduler } from "./leadFollowUps";
import { drainSkillRuns } from "./skillRuntime";

export type AsyncJob = {
  id: string;
  kind: "operation_drain" | "social_drain" | "billing_reconcile" | "exchange_rate_refresh" | "survey_delivery" | "survey_ai" | "survey_cleanup" | "skills_drain" | "lead_follow_up_drain" | "future_lead_reminders";
  requestedAt: number;
};

const validJob = (value: unknown): value is AsyncJob => {
  if (!value || typeof value !== "object") return false;
  const job = value as Partial<AsyncJob>;
  return typeof job.id === "string" && job.id.length >= 12 && typeof job.requestedAt === "number"
    && ["operation_drain", "social_drain", "billing_reconcile", "exchange_rate_refresh", "survey_delivery", "survey_ai", "survey_cleanup", "skills_drain", "lead_follow_up_drain", "future_lead_reminders"].includes(String(job.kind));
};

async function execute(job: AsyncJob, env: Env) {
  if (job.kind === "future_lead_reminders") return runFutureLeadReminders(env);
  if (job.kind === "lead_follow_up_drain") return runLeadFollowUpScheduler(env);
  if (job.kind === "skills_drain") return drainSkillRuns(env);
  if (job.kind === "operation_drain") return runOperationJobs(env);
  if (job.kind === "social_drain") return runSocialStudioScheduler(env);
  if (job.kind === "billing_reconcile") return runBillingReconciliation(env);
  if (job.kind === "survey_delivery") return processSurveyEvents(env);
  if (job.kind === "survey_ai") return processSurveyAiJobs(env);
  if (job.kind === "survey_cleanup") return cleanupSurveys(env);
  return refreshExchangeRate(env);
}

export async function consumeAsyncJobs(batch: MessageBatch<unknown>, env: Env) {
  for (const message of batch.messages) {
    if (!validJob(message.body)) {
      console.error(JSON.stringify({ event: "async_job_invalid", messageId: message.id, attempt: message.attempts }));
      message.retry({ delaySeconds: 300 });
      continue;
    }
    try {
      await execute(message.body, env);
      message.ack();
    } catch {
      console.error(JSON.stringify({
        event: "async_job_failed",
        messageId: message.id,
        kind: message.body.kind,
        attempt: message.attempts,
      }));
      const base = 30 * 2 ** Math.min(4, Math.max(0, message.attempts - 1));
      message.retry({ delaySeconds: base + Math.floor(Math.random() * base / 2) });
    }
  }
}

export async function enqueueAsyncJobs(env: Env, kinds: AsyncJob["kind"][]) {
  const requestedAt = Date.now();
  await env.ASYNC_JOBS.sendBatch(kinds.map((kind) => ({
    body: { id: `job_${crypto.randomUUID().replace(/-/g, "")}`, kind, requestedAt } satisfies AsyncJob,
    contentType: "json" as const,
  })));
}

export async function enqueueScheduledDrains(env: Env) {
  const probes = await Promise.allSettled([
    hasDueOperationJobs(env.DB),
    shouldQueueSurveyDelivery(env.DB),
    hasDueSurveyAi(env.DB),
  ]);
  const [operations, delivery, surveyAi] = probes.map(result =>
    result.status === "rejected" || result.value,
  );
  // If a probe fails, keep the existing consumer retry and DLQ path.
  await enqueueAsyncJobs(env, [
    ...(operations ? ["operation_drain" as const] : []),
    "social_drain",
    ...(delivery ? ["survey_delivery" as const] : []),
    ...(surveyAi ? ["survey_ai" as const] : []),
    "lead_follow_up_drain",
    "future_lead_reminders",
  ]);
}
