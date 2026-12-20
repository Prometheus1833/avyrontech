import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { reviewRoute } from './registry.mjs';

// Operator-only report. Does not read conversation bodies, documents or provider credentials.
export function inventory(catalog) {
  const agents = catalog.prepare('SELECT slug,status FROM ai_agents ORDER BY slug').all();
  const projects = catalog
    .prepare(
      `SELECT product_key,ownership_scope,status,count(*) AS projects
    FROM ai_projects GROUP BY product_key,ownership_scope,status ORDER BY product_key`,
    )
    .all();
  const candidates = catalog
    .prepare(
      `SELECT DISTINCT p.id AS project, p.product_key, pa.agent_slug AS agent, r.task_key AS operation
    FROM ai_projects p JOIN ai_project_agents pa ON pa.project_id=p.id
    JOIN agent_execution_routes r ON r.agent_slug=pa.agent_slug WHERE r.executor='codex_review'
    ORDER BY p.product_key,pa.agent_slug,r.task_key`,
    )
    .all();
  const eligible = [];
  for (const { project, product_key, agent, operation } of candidates) {
    try {
      const route = reviewRoute(catalog, project, agent, operation);
      eligible.push({ product_key, agent, operation, daily: route.daily, approval: !!route.approval });
    } catch (error) {
      if (error.message !== 'route_unavailable') throw error;
    }
  }
  return { source: 'operator-supplied local catalog', agents, projects, eligible };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3)
    throw new Error('Usage: node inventory.mjs <authorized-local-catalog.sqlite>');
  const catalog = new DatabaseSync(process.argv[2], { readOnly: true });
  try {
    console.log(JSON.stringify(inventory(catalog), null, 2));
  } finally {
    catalog.close();
  }
}
