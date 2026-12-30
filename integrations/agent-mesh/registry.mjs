import { evaluateCostGuard } from '../../cloudflare/workers/api/src/financePolicy.ts';
import { evaluateAgentAction } from '../../cloudflare/workers/api/src/agentRuntimePolicy.ts';

// Read-only projection. Both the D1-compatible schema and agent slugs belong to AVYRON OS.
export function reviewRoute(catalog, project, agent, operation) {
  const route = catalog
    .prepare(
      `
    SELECT p.organization_id AS client, p.ownership_scope AS ownership, r.max_daily_runs AS daily,
           r.requires_approval AS approval, r.action_class AS action, r.task_key AS operation
    FROM ai_projects p
    LEFT JOIN organizations org ON org.id=p.organization_id
    JOIN ai_project_agents pa ON pa.project_id=p.id AND pa.status='ready'
    JOIN ai_agents a ON a.slug=pa.agent_slug AND a.status='active'
    JOIN ai_agent_versions v ON v.agent_slug=a.slug AND v.version=a.current_version AND v.status='approved'
    JOIN agent_execution_routes r ON r.agent_slug=a.slug AND r.status='active'
    WHERE p.id=? AND p.status='active' AND a.slug=? AND r.task_key=?
      AND (p.organization_id IS NULL OR org.status='active')
      AND r.executor='codex_review' AND r.action_class='review' AND r.limit_mode='daily'
      AND NOT EXISTS (SELECT 1 FROM ai_kill_switches k WHERE k.enabled=1 AND
        ((k.scope_type='global' AND k.scope_id='*') OR (k.scope_type='agent' AND k.scope_id=a.slug)
        OR (k.scope_type='organization' AND k.scope_id=p.organization_id)
        OR (k.scope_type='tool' AND k.scope_id=r.task_key))) LIMIT 1
  `,
    )
    .get(project, agent, operation);
  if (!route || (route.ownership === 'client_managed' && !route.client)) {
    throw new Error('route_unavailable');
  }
  return route;
}

export function checkReviewPolicy(route, approved, used) {
  // A local review consumes one route slot, with no paid provider or inference.
  const quota = evaluateCostGuard({
    quotaTotal: route.daily,
    quotaUsed: used,
    requestedUnits: 1,
    estimatedCostMinor: 0,
    budgetRemainingMinor: 0,
    hardStopBeforePaid: true,
    maxRequestCostMinor: 0,
    providerStatus: 'active',
    permission: true,
  });
  const decision = evaluateAgentAction({
    actionClass: 'read',
    capability: route.operation,
    toolStatus: 'active',
    toolMode: route.approval ? 'approval' : 'read',
    approvalStatus: approved ? 'approved' : 'pending',
    killSwitchEnabled: false,
    budgetExhausted: quota.decision !== 'allowed',
  });
  if (!decision.allowed) throw new Error(decision.reason);
}
