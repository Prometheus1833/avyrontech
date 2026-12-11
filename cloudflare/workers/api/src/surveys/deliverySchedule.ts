import type { Env } from "../types";

// Include expired processing leases, even at the retry limit: the consumer
// also finalizes exhausted deliveries. New arrivals are eligible next tick.
export const dueSurveyDelivery = `event_type='survey.completed' AND
  ((status='pending' AND available_at<=?) OR (status='processing' AND locked_at<?))`;
export const surveyDeliveryLeaseMs = 5 * 60_000;

export async function shouldQueueSurveyDelivery(db: Env["DB"], at = Date.now()) {
  try {
    const due = await db.prepare(`SELECT 1 FROM outbox_events WHERE ${dueSurveyDelivery} LIMIT 1`)
      .bind(at, at - surveyDeliveryLeaseMs).first();
    return due !== null;
  } catch {
    // Preserve the queue's existing retry path if D1 cannot answer the probe.
    return true;
  }
}

export const surveyAiEnabled = "id='global' AND ai_enabled<>0";
export const dueSurveyAi = `event_type='survey.ai_requested' AND attempts<3 AND
  ((status='pending' AND available_at<=?) OR (status='processing' AND locked_at<=?))`;
export const surveyAiLeaseMs = 15 * 60_000;

export async function hasDueSurveyAi(db: Env["DB"], at = Date.now()) {
  const due = await db.prepare(`SELECT 1 WHERE
    EXISTS (SELECT 1 FROM survey_settings WHERE ${surveyAiEnabled}) AND
    EXISTS (SELECT 1 FROM outbox_events WHERE ${dueSurveyAi})`)
    .bind(at, at - surveyAiLeaseMs).first();
  return due !== null;
}
