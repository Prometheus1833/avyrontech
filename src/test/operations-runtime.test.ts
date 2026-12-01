// @vitest-environment node
import {createRequire} from 'node:module';
import {readdirSync,readFileSync} from 'node:fs';
import type {DatabaseSync as SqliteDatabase,SQLInputValue} from 'node:sqlite';
import {Hono} from 'hono';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
vi.mock('../../cloudflare/workers/api/src/agents/resolveAgentRuntime',()=>({resolveAgentRuntime:async()=>({beginRun:async()=>{},completeRun:async()=>{}})}));
import {aiOsRouter} from '../../cloudflare/workers/api/src/aiOs';
import {operationsRouter} from '../../cloudflare/workers/api/src/operations';
import {runOperationJobs} from '../../cloudflare/workers/api/src/operationJobs';
import {retrieveKnowledge,retrievePublicSources,boundedKnowledgeContext} from '../../cloudflare/workers/api/src/knowledgeRetrieval';
import {reserveAiCost} from '../../cloudflare/workers/api/src/aiCostGuard';
import {runAiCore} from '../../cloudflare/workers/api/src/aiCore';
import {sealCredential,openCredential,boundedProviderJson,readIntegration,googleOAuthAuthorization,completeGoogleOAuth} from '../../cloudflare/workers/api/src/integrationAdapters';
import type {Env} from '../../cloudflare/workers/api/src/types';
const {DatabaseSync}=createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
class Statement {
 values:SQLInputValue[]=[];
 constructor(readonly db:SqliteDatabase,readonly sql:string){}
 bind(...values:SQLInputValue[]){this.values=values;return this;}
 async first(){return this.db.prepare(this.sql).get(...this.values)??null;}
 async all(){return {results:this.db.prepare(this.sql).all(...this.values)};}
 async run(){return {meta:this.db.prepare(this.sql).run(...this.values)};}
}
describe('Operations: real handlers, migrated D1 and simulated bindings',()=>{
 let db:SqliteDatabase,env:Env,app:Hono,actor:string,kv:Map<string,string>,pending:Promise<unknown>[];
 const master='fixture-master-key-with-at-least-32-characters';
 beforeEach(()=>{
  db=new DatabaseSync(':memory:');for(const f of readdirSync('cloudflare/d1/migrations').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync(`cloudflare/d1/migrations/${f}`,'utf8'));
  for(const [id,email] of [['owner','prometheus@avyron.ro'],['admin','avyrontech@gmail.com'],['delegated','delegated@example.test'],['staff','staff@example.test'],['client','client@example.test']]){
   db.prepare('INSERT INTO users(id,email,password_hash,email_verified,created_at,updated_at) VALUES (?,?,?,1,1,1)').run(id,email,'fixture');db.prepare('INSERT INTO user_roles VALUES (?,?)').run(id,['owner','admin','delegated'].includes(id)?'admin':id==='staff'?'staff':'user');
  }
  db.exec("INSERT INTO platform_principals(email,role,status,created_at,updated_at) VALUES ('delegated@example.test','superadmin','active',1,1)");
  db.exec("INSERT INTO clients(id,company_name,email,created_at) VALUES ('a','Client A','a@example.test',1),('b','Client B','b@example.test',1); INSERT INTO projects(id,client_id,name,slug,created_at) VALUES ('pa','a','Project A','project-a',1)");
  kv=new Map();pending=[];actor='owner';
  env={DB:{prepare:(sql:string)=>new Statement(db,sql),batch:async(statements:Statement[])=>{
   db.exec('BEGIN');try{const result=statements.map(s=>({meta:db.prepare(s.sql).run(...s.values)}));db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}
  }},KV:{get:async(key:string)=>kv.get(key)||null,put:async(key:string,value:string)=>{kv.set(key,value);},delete:async(key:string)=>{kv.delete(key);}},FILES:{list:async()=>({objects:[]})},MEDIA:{list:async()=>({objects:[]})},ADMIN_MFA_POLICY:'optional_until_enrollment',MFA_ENCRYPTION_KEY:master,SUPABASE_DATA_OPERATIONS_ENABLED:'false',GOOGLE_DRIVE_DATA_OPERATIONS_ENABLED:'false',BACKUP_JOBS_ENABLED:'false'} as unknown as Env;
  app=new Hono();app.use('*',async(c,next)=>{Object.assign(c.env,env);c.set('userId',actor);c.set('roles',actor==='client'?['user']:actor==='staff'?['staff']:['admin']);c.set('mfaVerified',false);await next();});app.route('/',operationsRouter);app.route('/',aiOsRouter);app.onError(()=>new Response('safe failure',{status:500}));
 });
 afterEach(async()=>{await Promise.allSettled(pending);db.close();vi.restoreAllMocks();});
 const req=(path:string,body?:unknown,method='POST',key=crypto.randomUUID())=>app.request(`/api/operations/${path}`,body===undefined?{}:{method,headers:{'content-type':'application/json','idempotency-key':key},body:JSON.stringify(body)},env,{waitUntil:(p:Promise<unknown>)=>pending.push(p),passThroughOnException:()=>{}} as ExecutionContext);
 const record={kind:'contract',title:'Delivery contract',description:'Internal draft',project_id:'pa',client_id:'a',assignee_id:'owner',status:'pending',starts_at:null,due_at:null,amount_minor:15000,currency:'RON'};
 it('isolates platform operations from staff and clients',async()=>{
  for(const id of ['client','staff']){actor=id;for(const path of ['records','integrations','agents','notifications'])expect((await req(path)).status).toBe(403);expect((await req('records',record)).status).toBe(403);}
  actor='delegated';expect((await req('records')).status).toBe(200);expect((await req('integrations',{provider:'stripe',label:'Billing',environment:'test'})).status).toBe(403);
 });
 it('atomically audits and deduplicates record creation',async()=>{
  const key='same-creation-idempotency';const first=await req('records',record,'POST',key);expect(first.status).toBe(200);expect(await (await req('records',record,'POST',key)).json()).toEqual(await first.json());
  expect(db.prepare('SELECT COUNT(*) n FROM operation_records').get()!.n).toBe(1);expect((await req('records',{...record,title:'Changed'},'POST',key)).status).toBe(409);
  db.exec("CREATE TRIGGER reject_audit BEFORE INSERT ON security_events BEGIN SELECT RAISE(ABORT,'injected failure'); END");expect((await req('records',record)).status).toBe(500);expect(db.prepare('SELECT COUNT(*) n FROM operation_records').get()!.n).toBe(1);
 });
 it('requires exact owner approval and invalidates it after content edits',async()=>{
  expect((await req('records',{...record,status:'active'})).status).toBe(409);const {id}=await (await req('records',record)).json();
  actor='delegated';expect((await req(`records/${id}/approve`,{revision:1})).status).toBe(403);actor='owner';
  expect((await req(`records/${id}/approve`,{revision:1})).status).toBe(200);
  expect((await req(`records/${id}`,{...record,revision:2,status:'active'},'PATCH')).status).toBe(200);
  expect((await req(`records/${id}`,{...record,revision:3,status:'active',amount_minor:20000},'PATCH')).status).toBe(409);
  expect((await req(`records/${id}`,{...record,revision:3,status:'pending',amount_minor:20000},'PATCH')).status).toBe(200);
  expect(db.prepare('SELECT approved_revision FROM operation_records').get()!.approved_revision).toBeNull();
  expect((await req(`records/${id}/approve`,{revision:3})).status).toBe(409);
 });
 it('checks client/project references and rejects stale, missing or invalid records',async()=>{
  expect((await req('records',{...record,client_id:'b'})).status).toBe(400);expect((await req('records',{...record,due_at:3,starts_at:4})).status).toBe(400);
  const {id}=await (await req('records',record)).json();expect((await req(`records/${id}`,{revision:9},'DELETE')).status).toBe(409);expect((await req('records/missing',{revision:1},'DELETE')).status).toBe(404);
  expect((await req('records?offset=-1')).status).toBe(400);expect((await req('records?search=%25')).status).toBe(200);
 });
 it('prevents appointment overlaps atomically but permits adjacent slots',async()=>{
  const appointment={...record,kind:'appointment',status:'active',starts_at:1000,due_at:2000};
  const results=await Promise.all([req('records',appointment),req('records',appointment)]);expect(results.map(r=>r.status).sort()).toEqual([200,409]);
  expect((await req('records',{...appointment,starts_at:2000,due_at:3000})).status).toBe(200);
  expect((await req('records',{...appointment,assignee_id:null})).status).toBe(400);
 });
 it('runs each scheduled job once across concurrent drains and notifies each principal once',async()=>{
  expect((await req('automations',{name:'Briefing',action:'briefing',interval_minutes:15,enabled:true})).status).toBe(200);
  await Promise.all([runOperationJobs(env),runOperationJobs(env)]);
  expect(db.prepare('SELECT status,attempts FROM operation_jobs').get()).toMatchObject({status:'succeeded',attempts:1});expect(db.prepare('SELECT COUNT(*) n FROM operation_jobs').get()!.n).toBe(1);expect(db.prepare('SELECT COUNT(*) n FROM operation_notifications WHERE deduplication_key LIKE \'job:%\'').get()!.n).toBe(3);
  const own=await (await req('notifications')).json();actor='admin';const other=await (await req('notifications')).json();expect(own.data[0].id).not.toBe(other.data[0].id);await req(`notifications/${own.data[0].id}/read`,{});expect(db.prepare('SELECT read_at FROM operation_notifications WHERE id=?').get(own.data[0].id)!.read_at).toBeNull();
 });
 it('measures due work separately from future jobs and expired leases', async () => {
  const insert = db.prepare("INSERT INTO operation_jobs(id,action,deduplication_key,status,available_at,locked_until,created_at) VALUES (?,'health',?,?,?,?,1)");
  insert.run('due','due','queued',1,null);
  insert.run('later','later','queued',Date.now()+86400000,null);
  insert.run('stale','stale','running',1,2);
  const response = await req('preview',{action:'health'});
  expect(response.status).toBe(200);
  expect((await response.json()).capacity).toEqual({due:1,running:1,expired_leases:1,oldest_due_at:1});
 });
 it('cancels queued jobs when the automation is paused and rejects stale changes',async()=>{
  const rule={name:'Health',action:'health',interval_minutes:15,enabled:true};const {id}=await (await req('automations',rule)).json();
  db.prepare("INSERT INTO operation_jobs(id,automation_id,action,deduplication_key,available_at,created_at) VALUES ('j',?,'health','cancelled-fixture',0,0)").run(id);
  expect((await req(`automations/${id}`,{...rule,enabled:false,revision:1},'PATCH')).status).toBe(200);await runOperationJobs(env);expect(db.prepare('SELECT status FROM operation_jobs').get()!.status).toBe('cancelled');expect((await req(`automations/${id}`,{...rule,revision:1},'PATCH')).status).toBe(409);
 });
 it('retries transient read failures, then exhausts attempts and allows manual retry',async()=>{
  db.exec("INSERT INTO operation_jobs(id,action,deduplication_key,available_at,created_at) VALUES ('j','briefing','retry-fixture',0,0); DROP TABLE project_work_items");
  for(let i=0;i<3;i++){await runOperationJobs(env);db.exec("UPDATE operation_jobs SET available_at=0 WHERE id='j'");}
  expect(db.prepare('SELECT status,attempts FROM operation_jobs').get()).toMatchObject({status:'failed',attempts:3});expect((await req('jobs/j/retry',{})).status).toBe(200);expect(db.prepare('SELECT status,attempts FROM operation_jobs').get()).toMatchObject({status:'queued',attempts:0});
 });
 it('does not publish results after a running job is cancelled',async()=>{
  db.exec("INSERT INTO operation_jobs(id,action,deduplication_key,available_at,created_at) VALUES ('j','health','lease-fixture',0,0)");
  env.FILES.list=async()=>{db.exec("UPDATE operation_jobs SET status='cancelled' WHERE id='j'");return {objects:[]} as R2Objects;};await runOperationJobs(env);
  expect(db.prepare('SELECT status,result_json FROM operation_jobs').get()).toMatchObject({status:'cancelled',result_json:null});expect(db.prepare('SELECT COUNT(*) n FROM operation_notifications WHERE deduplication_key LIKE \'job:%\'').get()!.n).toBe(0);
 });
 it('blocks new and legacy bank API access while preserving a way to disconnect its old reference',async()=>{
  expect((await req('integrations',{provider:'revolut',label:'Bank',environment:'live'})).status).toBe(409);
  db.prepare("INSERT INTO integration_accounts(id,provider,label,environment,config_json,owner_user_id,created_by,created_at,updated_at) VALUES ('legacy-bank','revolut','Old bank reference','live','{}','owner','owner',1,1)").run();
  const listing=await (await req('integrations')).json() as {data:Array<{id:string;data_operations_enabled:boolean}>};
  expect(listing.data.find(row=>row.id==='legacy-bank')?.data_operations_enabled).toBe(false);
  expect((await req('integrations/legacy-bank/credential',{token:'legacy-fixture-token',revision:1},'PUT')).status).toBe(409);
  expect((await req('integrations/legacy-bank/verify',{})).status).toBe(409);
  expect((await req('integrations/legacy-bank/sync',{})).status).toBe(409);
  expect((await req('integrations/legacy-bank/disconnect',{})).status).toBe(200);
 });
 it('stores only sealed versioned credentials and clears old data on rotation',async()=>{
  const {id}=await (await req('integrations',{provider:'stripe',label:'Billing',environment:'test'})).json();const token='sk_test_fixture_not_real_secret';
  expect((await req(`integrations/${id}/credential`,{token,revision:1},'PUT')).status).toBe(200);
  const account=db.prepare('SELECT * FROM integration_accounts WHERE id=?').get(id)!;expect(JSON.stringify(account)).not.toContain(token);expect([...kv.values()].join()).not.toContain(token);
  expect(await openCredential(kv.get(String(account.secret_reference))!,master,String(account.secret_reference))).toBe(token);
  const listing=await (await req('integrations')).text();expect(listing).not.toContain(token);expect(listing).not.toContain('secret_reference');
  db.prepare("INSERT INTO integration_documents VALUES (?,'in_1','invoice','{}',1)").run(id);
  expect((await req(`integrations/${id}/credential`,{token:'sk_test_replacement_fixture',revision:2},'PUT')).status).toBe(200);await Promise.all(pending);expect(kv.size).toBe(1);expect(db.prepare('SELECT COUNT(*) n FROM integration_documents').get()!.n).toBe(0);
 });
 it('registers optional Supabase and Drive accounts without activating data use',async()=>{
  const supabase=await req('integrations',{provider:'supabase',label:'Arhivă proiect',environment:'live',projectUrl:'https://projectref123.supabase.co'});expect(supabase.status).toBe(200);
  const drive=await req('integrations',{provider:'google_drive',label:'Drive documente',environment:'live'});expect(drive.status).toBe(200);
  const rows=db.prepare("SELECT provider,status,config_json,secret_reference,owner_user_id FROM integration_accounts WHERE provider IN ('supabase','google_drive') ORDER BY provider").all();
  expect(rows).toHaveLength(2);expect(rows.every(row=>row.status==='configured'&&row.secret_reference===null)).toBe(true);
  expect(rows.every(row=>row.owner_user_id==='owner')).toBe(true);
  expect(JSON.parse(String(rows.find(row=>row.provider==='supabase')?.config_json))).toEqual({projectUrl:'https://projectref123.supabase.co'});
  const listing=await (await req('integrations')).json() as {data:Record<string,unknown>[]};
  const optional=listing.data.filter(row=>['supabase','google_drive'].includes(String(row.provider)));
  expect(optional.every(row=>row.owner_user_id==='owner'&&row.owner_email==='prometheus@avyron.ro')).toBe(true);
  expect(JSON.stringify(optional)).not.toContain('secret_reference');
  expect(optional.every(row=>row.data_operations_enabled===false)).toBe(true);
  expect((await req('integrations',{provider:'supabase',label:'Invalid',environment:'test',projectUrl:'https://projectref123.supabase.co'})).status).toBe(400);
  expect((await req('integrations',{provider:'supabase',label:'Invalid',environment:'live',projectUrl:'https://evil.test'})).status).toBe(400);
  const supabaseId=String((await supabase.json()).id),driveId=String((await drive.json()).id);
  await req(`integrations/${supabaseId}/credential`,{token:'sb_publishable_fixture_key_with_enough_length',revision:1},'PUT');
  expect((await req(`integrations/${supabaseId}/sync`,{})).status).toBe(409);
  expect((await req(`integrations/${driveId}/credential`,{token:'fixture-google-access-token',revision:1},'PUT')).status).toBe(409);
  expect((await req(`integrations/${driveId}/google-oauth/start`,{revision:1})).status).toBe(503);
 });
 it('fails closed without a vault key or with an unenrolled unauthorized actor',async()=>{
  const {id}=await (await req('integrations',{provider:'stripe',label:'Billing',environment:'test'})).json();env.MFA_ENCRYPTION_KEY='';expect((await req(`integrations/${id}/credential`,{token:'sk_test_fixture_secret',revision:1},'PUT')).status).toBe(503);expect(kv.size).toBe(0);
 });
 it('synchronizes provider invoice summaries idempotently without inventing receipts',async()=>{
  const {id}=await (await req('integrations',{provider:'stripe',label:'Billing',environment:'test'})).json();await req(`integrations/${id}/credential`,{token:'sk_test_fixture_secret',revision:1},'PUT');
  const fetcher=vi.spyOn(globalThis,'fetch').mockImplementation(async()=>Response.json({data:[{id:'in_fixture',number:'TEST-1',total:10000,amount_paid:10000,currency:'ron',customer_email:'private@example.test'}],has_more:false}));
  expect((await req(`integrations/${id}/sync`,{})).status).toBe(200);expect((await req(`integrations/${id}/sync`,{})).status).toBe(200);
  expect(fetcher).toHaveBeenCalledTimes(2);expect(db.prepare('SELECT COUNT(*) n FROM integration_documents').get()!.n).toBe(1);expect(db.prepare('SELECT COUNT(*) n FROM financial_receipts').get()!.n).toBe(0);expect(await (await req(`integrations/${id}/documents`)).text()).not.toContain('private@example.test');
  fetcher.mockImplementation(async()=>new Response('secret-response',{status:401}));const failure=await req(`integrations/${id}/verify`,{});expect(failure.status).toBe(503);expect(await failure.text()).not.toContain('secret-response');expect(db.prepare('SELECT status FROM integration_accounts').get()!.status).toBe('error');
 });
 const knowledge=(id:string,question:string,extra='')=>db.prepare(`INSERT INTO ai_knowledge(id,agent_slug,category,language,question,answer,keywords,source,status,priority,created_at,updated_at ${extra?',review_after':''}) VALUES (?,NULL,'general','ro',?,'Validated answer','cloudflare optimizare','manual','active',8,1,1 ${extra?',1':''})`).run(id,question);
 it('retrieves indexed Romanian knowledge, isolates agent scope and excludes expired/archived data',async()=>{
  db.exec('DELETE FROM ai_knowledge');knowledge('valid','Optimizare Cloudflare pentru agenți');knowledge('expired','Optimizare Cloudflare','expired');knowledge('private','Optimizare Cloudflare');db.exec("UPDATE ai_knowledge SET agent_slug='avy-finance' WHERE id='private'");
  const results=await retrieveKnowledge(env.DB,'avy','ro','Optimizare Cloudflare pentru agenti');expect(results.map(r=>r.entry.id)).toEqual(['valid']);expect(results[0].exact).toBe(true);expect(boundedKnowledgeContext(results,20).length).toBeLessThanOrEqual(20);
  db.exec("UPDATE ai_knowledge SET status='archived' WHERE id='valid'");expect(await retrieveKnowledge(env.DB,'avy','ro','Cloudflare')).toEqual([]);
 });
 it('updates FTS on editing and deletion, and treats query syntax as ordinary text',async()=>{
  db.exec('DELETE FROM ai_knowledge');knowledge('valid','Cloudflare optimizare');db.exec("UPDATE ai_knowledge SET question='Zebra unică',answer='Safely updated',keywords='' WHERE id='valid'");
  expect(await retrieveKnowledge(env.DB,'avy','ro','Cloudflare')).toEqual([]);expect((await retrieveKnowledge(env.DB,'avy','ro','Zebra " OR * --')).length).toBe(1);db.exec("DELETE FROM ai_knowledge WHERE id='valid'");expect(await retrieveKnowledge(env.DB,'avy','ro','Zebra')).toEqual([]);
 });
 it('persists configuration/retrieval evaluations and honors owner-only kill switches',async()=>{
  const result=await req('agents/avy/evaluate',{question:'Cloudflare optimizare',expected_knowledge_id:null});expect(result.status).toBe(200);expect((await result.json()).model_called).toBe(false);expect(db.prepare('SELECT COUNT(*) n FROM ai_evaluations').get()!.n).toBe(1);
  actor='delegated';expect((await req('agents/avy/stop',{enabled:true,reason:'Testing'})).status).toBe(403);actor='owner';expect((await req('agents/avy/stop',{enabled:true,reason:'Testing'})).status).toBe(200);expect(db.prepare("SELECT enabled FROM ai_kill_switches WHERE scope_type='agent' AND scope_id='avy'").get()!.enabled).toBe(1);
 });
 const reserve=(key:string,units=60,cost=0)=>reserveAiCost({db:env.DB,agentSlug:'avy',vendorId:'fin_vendor_cloudflare_ai',operation:'public_chat_generation',requestedUnits:units,estimatedCostMinor:cost,idempotencyKey:key});
 const budget=()=>db.exec("UPDATE financial_provider_quotas SET quota_total=100,quota_used=0,status='active'; UPDATE financial_agent_provider_policies SET status='active',daily_budget_minor=10,monthly_budget_minor=100,max_request_cost_minor=10 WHERE agent_slug='avy'");
 it('charges a duplicate concurrent AI reservation exactly once',async()=>{
  budget();const result=await Promise.all([reserve('same-key'),reserve('same-key')]);expect(result.every(r=>r.decision==='allowed')).toBe(true);expect(db.prepare('SELECT quota_used FROM financial_provider_quotas').get()!.quota_used).toBe(60);expect(db.prepare('SELECT COUNT(*) n FROM financial_usage_events').get()!.n).toBe(1);
 });
 it('accounts for native AI projects without using the CRM project foreign key',async()=>{
  budget();
  const aiProject=db.prepare('SELECT id FROM ai_projects LIMIT 1').get()!.id as string;
  expect(db.prepare('SELECT id FROM projects WHERE id=?').get(aiProject)).toBeUndefined();
  const request={db:env.DB,agentSlug:'avy',vendorId:'fin_vendor_cloudflare_ai',operation:'social_content_generation',requestedUnits:1,estimatedCostMinor:0,idempotencyKey:'native-ai-scope',aiProjectId:aiProject};
  expect(await reserveAiCost(request)).toMatchObject({decision:'allowed'});
  expect(await reserveAiCost(request)).toMatchObject({decision:'allowed'});
  expect(db.prepare("SELECT project_id,ai_project_id FROM financial_usage_events WHERE operation='social_content_generation'").get()).toMatchObject({project_id:null,ai_project_id:aiProject});
  expect(await reserveAiCost({...request,aiProjectId:null,projectId:'pa'})).toMatchObject({decision:'blocked',reason:'idempotency_key_reused'});
  expect(db.prepare('SELECT quota_used FROM financial_provider_quotas').get()!.quota_used).toBe(1);
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
 });
 it('resets an expired hard-stopped daily quota before reserving free units',async()=>{
  budget();db.exec("UPDATE financial_provider_quotas SET quota_used=100,status='exhausted',reset_frequency='daily',reset_date=1,hard_stop_before_paid=1");
  expect(await reserve('daily-reset',10)).toMatchObject({decision:'allowed'});
  const quota=db.prepare('SELECT quota_used,status,reset_date FROM financial_provider_quotas').get()!;
  expect(quota).toMatchObject({quota_used:10,status:'active'});expect(Number(quota.reset_date)).toBeGreaterThan(Date.now());
 });
 it('rejects reservation replay with different units, cost, agent or tenant',async()=>{
  budget();await reserve('bound-key');
  const input={db:env.DB,agentSlug:'avy',vendorId:'fin_vendor_cloudflare_ai',operation:'public_chat_generation',requestedUnits:60,estimatedCostMinor:0,idempotencyKey:'bound-key'};
  for(const patch of [{requestedUnits:61},{estimatedCostMinor:1},{agentSlug:'avy-finance'},{vendorId:'different'},{operation:'other'},{projectId:'pa'},{clientId:'a'}]){
   expect(await reserveAiCost({...input,...patch})).toMatchObject({decision:'blocked',reason:'idempotency_key_reused'});
  }
  expect(db.prepare('SELECT quota_used FROM financial_provider_quotas').get()!.quota_used).toBe(60);
  expect(db.prepare('SELECT COUNT(*) n FROM financial_usage_events').get()!.n).toBe(1);
 });
 it('rejects different concurrent requests sharing one reservation key',async()=>{
  budget();const results=await Promise.all([reserve('collision',10),reserve('collision',20)]);
  expect(results.filter(r=>r.decision==='allowed')).toHaveLength(1);
  expect(results.filter(r=>r.reason==='idempotency_key_reused')).toHaveLength(1);
 });
 it('serializes competing reservations at the quota and daily budget limits',async()=>{
  budget();const result=await Promise.all([reserve('first',60),reserve('second',60)]);expect(result.filter(r=>r.decision==='allowed')).toHaveLength(1);expect(db.prepare('SELECT quota_used FROM financial_provider_quotas').get()!.quota_used).toBe(60);
  db.exec('UPDATE financial_provider_quotas SET quota_used=0');const paid=await Promise.all([reserve('paid-first',1,6),reserve('paid-second',1,6)]);expect(paid.filter(r=>r.decision==='allowed')).toHaveLength(1);
 });
 it('validates and persists knowledge expiry from the admin API',async()=>{
  const save=(body:unknown)=>app.request('/api/ai/admin/knowledge',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)},env);
  const response=await save({question:'Termen verificat',answer:'Detaliu public',review_after:Date.now()+86400000});expect(response.status).toBe(200);const {id}=await response.json();expect(Number(db.prepare('SELECT review_after FROM ai_knowledge WHERE id=?').get(id)!.review_after)).toBeGreaterThan(Date.now());
  expect((await save({question:{bad:true},answer:'No'})).status).toBe(400);expect((await save({question:'Invalid',answer:'No',review_after:-1})).status).toBe(400);
 });
 const chat=(message:string,extra:Record<string,unknown>={})=>app.request('/api/ai/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message,agent:'avy',visitorId:'fixture-visitor',...extra})},env,{waitUntil:(p:Promise<unknown>)=>pending.push(p),passThroughOnException:()=>{}} as ExecutionContext);
 const chatSeed=()=>{db.exec("DELETE FROM ai_knowledge; UPDATE ai_agents SET status='active',visibility='public' WHERE slug='avy'; UPDATE financial_provider_quotas SET quota_total=100000,quota_used=0,status='active'; UPDATE financial_agent_provider_policies SET status='active' WHERE agent_slug='avy'");knowledge('valid','Optimizare Cloudflare pentru agenți');};
 it('rejects malformed public AI input before rate limiting, persistence or model use',async()=>{
  const model=vi.fn();env.AI={run:model} as unknown as Ai;
  for(const body of [{message:42},{message:'Valid',agent:{}},{message:'Valid',visitorId:[]},{message:'Valid',page:42},{message:'x'.repeat(1001)},{message:'Valid',language:'invalid'}]){
   const response=await app.request('/api/ai/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)},env);expect(response.status).toBe(400);
  }
  for(const body of [{messageId:{id:'bad'},helpful:true},{messageId:'valid',helpful:'yes'}]){
   expect((await app.request('/api/ai/feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)},env)).status).toBe(400);
  }
  expect(model).not.toHaveBeenCalled();expect(db.prepare('SELECT COUNT(*) n FROM ai_runs').get()!.n).toBe(0);
 });
 it('answers exact verified questions without a model call or token charge',async()=>{
  chatSeed();const model=vi.fn();env.AI={run:model} as unknown as Ai;const response=await chat('Optimizare Cloudflare pentru agenti');expect(response.status).toBe(200);expect((await response.json()).reply).toBe('Validated answer');expect(model).not.toHaveBeenCalled();expect(db.prepare('SELECT input_tokens,output_tokens,usage_source FROM ai_runs').get()).toMatchObject({input_tokens:0,output_tokens:0,usage_source:'retrieval'});
 });
 it('accepts the null conversation id sent by the public widget on first message',async()=>{
  chatSeed();const model=vi.fn();env.AI={run:model} as unknown as Ai;
  const response=await chat('Optimizare Cloudflare pentru agenti',{conversationId:null,page:'/'});
  expect(response.status).toBe(200);
  const body=await response.json() as {conversationId:string;reply:string};
  expect(body.conversationId).toMatch(/^conv_/);
  expect(body.reply).toBe('Validated answer');
  expect(model).not.toHaveBeenCalled();
 });
 it('uses the current public service catalogue before stale FAQ prices',async()=>{
  chatSeed();db.prepare("INSERT INTO ai_knowledge(id,category,language,question,answer,keywords,source,priority,status,created_at,updated_at) VALUES('stale-price','preturi','ro','Cât costă un site?','Preț vechi: 300 euro.','site pret','seed',10,'active',1,1)").run();
  const response=await chat('Cât costă un site?');expect(response.status).toBe(200);
  const body=await response.json() as {reply:string;sources:Array<{id:string}>};
  expect(body.reply).toContain('1.450 RON');expect(body.reply).not.toContain('300 euro');expect(body.sources[0].id).toBe('service:premium-website');
  const monthly=await chat('Cât costă?',{page:'/servicii/website-prin-abonament'});
  expect(monthly.status).toBe(200);
  const subscription=await monthly.json() as {reply:string;sources:Array<{id:string}>};
  expect(subscription.reply).toContain('30 de zile de la aprobare');
  for (const price of ['199', '299', '399']) expect(subscription.reply).toContain(`${price} lei / lună`);
  expect(subscription.reply).not.toContain('1.450 RON');
  expect(subscription.sources[0].id).toBe('service:website-subscription');
 });
 it('uses the last service for a short follow-up and does not carry pricing into a new question',async()=>{
  chatSeed();
  const first=await (await chat('Vreau un magazin online')).json();
  const second=await (await chat('Și ce include?',{conversationId:first.conversationId})).json();
  expect(second.reply).toMatch(/catalogul.+coșul.+checkoutul/i);
  expect(second.sources).toEqual(expect.arrayContaining([expect.objectContaining({path:'/servicii/magazin-online'})]));
  expect(second.reply).not.toMatch(/RON|reper din catalog/);
  const third=await (await chat('Cât costă?',{conversationId:first.conversationId})).json();
  expect(third.sources[0].id).toBe('service:online-store');
  const other=await (await chat('Ce include un agent AI?',{conversationId:first.conversationId})).json();
  expect(other.reply).toMatch(/automatiza sarcini/);
  expect(other.reply).not.toMatch(/reper din catalog|checkout/);
 });
 it('provides real public sources and avoids reading internal profiles for contact and portfolio questions',async()=>{
  chatSeed();
  const contact=await (await chat('Cum vorbesc cu echipa?')).json();
  expect(contact.reply).toContain('contact@avyron.ro');
  expect(contact.sources[0]).toMatchObject({id:'public-guide:contact',path:'/#cta'});
  const portfolio=await (await chat('Where is your portfolio?',{language:'en'})).json();
  expect(portfolio.reply).toMatch(/wellness.+legal/i);
  expect(portfolio.sources[0]).toMatchObject({id:'public-guide:portfolio',path:'/en/portfolio'});
 });
 it('keeps stale seeded prices out of model context for a matched service',async()=>{
  chatSeed();db.prepare("INSERT INTO ai_knowledge(id,category,language,question,answer,keywords,source,priority,status,created_at,updated_at) VALUES('stale-price','preturi','ro','Cât costă un site?','Preț vechi: 300 euro.','site pret','seed',10,'active',1,1)").run();
  const model=vi.fn(async()=>({response:'Descriere actuală'}));env.AI={run:model} as unknown as Ai;
  const response=await chat('Prezintă-mi un site de prezentare');expect(response.status).toBe(200);expect(model).toHaveBeenCalledTimes(1);
  const input=model.mock.calls[0] as unknown as [string,{messages:{content:string}[]}];
  expect(input[1].messages[0].content).toContain('1.450 RON');expect(input[1].messages[0].content).not.toContain('300 euro');
 });
 it.each(['Cât costă un proiect?', 'Cat costa un proiect pentru afacerea mea?', 'Care este prețul unui proiect?', 'How much does a project cost?'])('clarifies project pricing without quoting a cheap digital product: %s',async message=>{
  chatSeed();const model=vi.fn();env.AI={run:model} as unknown as Ai;
  const response=await chat(message,{language:message.startsWith('How')?'en':'ro'});expect(response.status).toBe(200);
  const body=await response.json() as {reply:string;answerSource:string;sources:{id:string}[]};
  expect(body.answerSource).toBe('conversation');expect(body.reply).not.toMatch(/50|calculator|24 (?:ore|hours)/i);expect(body.reply).toMatch(/site de prezentare|business website/);expect(body.sources.some(source=>source.id.startsWith('product:'))).toBe(false);expect(model).not.toHaveBeenCalled();
 });
 it('keeps the actual 50 RON calculator product discoverable when it is explicitly requested',async()=>{
  chatSeed();const response=await chat('Cât costă Calculator de cost pentru proiect?');expect(response.status).toBe(200);
  const body=await response.json() as {reply:string;sources:{id:string}[]};expect(body.reply).toContain('50 RON');expect(body.reply).toContain('Calculator de cost pentru proiect');expect(body.sources[0].id).toBe('product:calculator-cost-proiect');
 });
 it('keeps price clarification useful when the LLM quota is exhausted',async()=>{
  chatSeed();db.exec('UPDATE financial_provider_quotas SET quota_used=quota_total');const model=vi.fn();env.AI={run:model} as unknown as Ai;
  const response=await chat('Cât costă un proiect?');expect(response.status).toBe(200);expect((await response.json()).reply).toContain('Sigur, te ajut');expect(model).not.toHaveBeenCalled();
 });
 it('uses an established service in follow-ups and lets a new explicit service override it and the page',async()=>{
  chatSeed();const first=await (await chat('Cât costă un proiect?')).json();
  const next=await (await chat('Un site de prezentare pentru un salon cu programări online',{conversationId:first.conversationId})).json();expect(next.reply).toContain('1.450 RON');expect(next.reply).not.toMatch(/\b50\s+RON/);expect(next.sources[0].id).toBe('service:premium-website');
  const continued=await (await chat('Și cât costă?',{conversationId:first.conversationId})).json();expect(continued.reply).toContain('1.450 RON');
  const switched=await (await chat('Cât costă un magazin online?',{conversationId:first.conversationId,page:'/servicii/website-prin-abonament'})).json();expect(switched.reply).toContain('5.250 RON');expect(switched.reply).not.toContain('1.450 RON');expect(switched.sources[0].id).toBe('service:online-store');
 });
 it('does not use a previous cheap product as the price of a newly requested website',async()=>{
  chatSeed();const first=await (await chat('Cât costă Calculator de cost pentru proiect?')).json();
  const next=await (await chat('Cât costă un site de prezentare?',{conversationId:first.conversationId})).json();expect(next.reply).toContain('1.450 RON');expect(next.reply).not.toMatch(/\b50\s+RON/);expect(next.sources.every((source:{id:string})=>!source.id.startsWith('product:'))).toBe(true);
 });
 it('clarifies a generic project after a calculator discussion even on the product page',async()=>{
  chatSeed();const first=await (await chat('Cât costă Calculator de cost pentru proiect?')).json();
  const next=await (await chat('Cât costă un proiect?',{conversationId:first.conversationId,page:'/produse/unelte/calculator-cost-proiect'})).json();expect(next.answerSource).toBe('conversation');expect(next.reply).not.toMatch(/\b50\s+RON/);expect(next.sources.every((source:{id:string})=>!source.id.startsWith('product:'))).toBe(true);
 });
 it('resolves a generic price from the actual public service page without mixing all web services',async()=>{
  chatSeed();const response=await chat('Cât costă?',{page:'/servicii/aplicatii-si-platforme'});const body=await response.json();expect(body.reply).toContain('7.900 RON');expect(body.reply).not.toContain('1.450 RON');expect(body.sources[0].id).toBe('service:apps');
 });
 // 0117 registers the canonical service before the scenario; vary its financial facts without replacing its identity.
 const servicePrice=(price:number|null,model='starting_at',cycle='one_time',currency='RON',active=1)=>db.prepare("UPDATE commercial_catalog_codes SET base_price_minor=?,currency=?,price_model=?,billing_cycle=?,active=? WHERE entity_type='service' AND entity_key='premium-website'").run(price,currency,model,cycle,active);
 it('reads current D1 prices, currency and billing period instead of bundled defaults',async()=>{
  chatSeed();servicePrice(230000,'fixed','monthly','EUR');const body=await (await chat('Cât costă un site?')).json();expect(body.reply).toContain('2.300 EUR / lună');expect(body.reply).not.toContain('1.450');
  db.exec("UPDATE commercial_catalog_codes SET base_price_minor=260000 WHERE entity_type='service' AND entity_key='premium-website'");expect((await (await chat('Cât costă un site?')).json()).reply).toContain('2.600 EUR / lună');
 });
 it.each([[null,'quote'],[145000,'quote'],[145000,'unreviewed']])('never restores a stale bundled price when D1 requires a quote: %s / %s',async(price,model)=>{
  chatSeed();servicePrice(price as number|null,model as string);const body=await (await chat('Cât costă un site?')).json();expect(body.reply).toContain('ofertă personalizată');expect(body.reply).not.toContain('1.450');
 });
 it('does not quote inactive services',async()=>{
  chatSeed();servicePrice(145000,'starting_at','one_time','RON',0);const body=await (await chat('Cât costă un site?')).json();expect(body.reply).not.toContain('1.450');expect(body.sources.some((source:{id:string})=>source.id==='service:premium-website')).toBe(false);
 });
 it('does not expose private accounting labels or unlisted service identities to the public model',async()=>{
  chatSeed();servicePrice(175000);db.exec("UPDATE commercial_catalog_codes SET display_name='Private Client Name' WHERE entity_type='service' AND entity_key='premium-website'");
  const site=await (await chat('Cât costă un site?')).json();expect(site.reply).toContain('1.750 RON');expect(site.reply).not.toContain('Private Client Name');
  db.exec("INSERT INTO commercial_catalog_codes(id,entity_type,entity_key,display_name,category,base_price_minor,currency,price_model,billing_cycle,active,created_at,updated_at) VALUES('private-code','service','private-special','Private Secret Service','internal',123400,'RON','fixed','one_time',1,1,1)");
  expect((await retrievePublicSources(env.DB,'ro','Private Secret Service')).some(match=>match.entry.id==='service:private-special')).toBe(false);
 });
 it('rejects invented model prices while preserving charged usage and a failed model step',async()=>{
  chatSeed();const model=vi.fn(async()=>({response:'Îți realizăm site-ul complet pentru 50 de lei.'}));env.AI={run:model} as unknown as Ai;
  const body=await (await chat('Cum ai aborda un site pentru un salon?')).json();expect(model).toHaveBeenCalledOnce();expect(body.reply).not.toContain('50 de lei');expect(body.answerSource).not.toBe('model');expect(db.prepare("SELECT status,output_json FROM ai_run_steps WHERE kind='model'").get()).toMatchObject({status:'failed',output_json:expect.stringContaining('"rejectedPrice":true')});expect(Number(db.prepare('SELECT output_tokens FROM ai_runs').get()!.output_tokens)).toBeGreaterThan(0);
 });
 it('preserves useful grounded model advice and uses only the current service facts in its prompt',async()=>{
  chatSeed();const model=vi.fn(async()=>({response:'Pentru salonul tău, aș începe cu o prezentare clară a tratamentelor și un flux de programări. Reperul de pornire este 1.450 lei; oferta finală depinde de funcțiile agreate.'}));env.AI={run:model} as unknown as Ai;
  const body=await (await chat('Cum ai aborda un site pentru un salon?')).json();expect(body.answerSource).toBe('model');expect(body.reply).toContain('programări');expect(model).toHaveBeenCalledOnce();
 });
 it('discovers published products from D1 for a broad catalogue question',async()=>{
  const found=await retrievePublicSources(env.DB,'ro','Ce produse aveți?');
  expect(found.find((item)=>item.entry.id==='product:catalog')?.entry.answer).toContain('produse sunt publicate acum');
  expect(found.find((item)=>item.entry.id==='product:catalog')?.entry.answer).toContain('/produse');
 });
 it('uses only approved documents from verified public sources',async()=>{
  db.prepare(`INSERT INTO knowledge_documents(id,source_id,language,title,content_hash,content_text,visibility,status,fetched_at,approved_at,created_at,updated_at) VALUES(?,?,?,?,?,?,'public',?,1,1,1,1)`).run('public-doc','ks_avyron_site','ro','Ghid integrare publică','hash-public','Integrare publică verificată','approved');
  db.prepare(`INSERT INTO knowledge_documents(id,source_id,language,title,content_hash,content_text,visibility,status,fetched_at,approved_at,created_at,updated_at) VALUES(?,?,?,?,?,?,'internal',?,1,1,1,1)`).run('internal-doc','ks_avyron_site','ro','Ghid integrare secretă','hash-private','Integrare secretă internă','approved');
  const found=await retrievePublicSources(env.DB,'ro','integrare publică');expect(found.map(item=>item.entry.id)).toContain('document:public-doc');expect(found.map(item=>item.entry.id)).not.toContain('document:internal-doc');
 });
 it('shows why the public agent is in knowledge-only mode',async()=>{
  db.exec("UPDATE financial_agent_provider_policies SET status='paused' WHERE agent_slug='avy' AND vendor_id='fin_vendor_cloudflare_ai'");
  const response=await app.request('/api/ai/admin/runtime',{},env);expect(response.status).toBe(200);
  const body=await response.json() as {mode:string;blockers:string[];knowledge:{faq:number;publicServices:number}};
  expect(body.mode).toBe('knowledge_only');expect(body.blockers).toContain('provider_policy_inactive');expect(body.knowledge.publicServices).toBeGreaterThan(0);
 });
 it('uses the approved prompt snapshot and provider-reported token usage',async()=>{
  chatSeed();db.exec("UPDATE ai_agents SET system_prompt='UNAPPROVED_CHANGE' WHERE slug='avy'; UPDATE ai_agent_versions SET system_prompt='APPROVED_SNAPSHOT' WHERE agent_slug='avy'");const model=vi.fn(async()=>({response:'Grounded reply',usage:{prompt_tokens:123,completion_tokens:12}}));env.AI={run:model} as unknown as Ai;
  const response=await chat('Cloudflare optimizare',{page:'/servicii/website-prezentare-profesional'});expect(response.status).toBe(200);expect((await response.json()).reply).toBe('Grounded reply');expect(model).toHaveBeenCalledTimes(1);const input=model.mock.calls[0] as unknown as [string,{messages:{content:string}[]}];expect(input[1].messages[0].content).toContain('APPROVED_SNAPSHOT');expect(input[1].messages[0].content).not.toContain('UNAPPROVED_CHANGE');expect(input[1].messages[0].content).toContain('pagina serviciului Website Prezentare Profesional');expect(db.prepare('SELECT input_tokens,output_tokens,usage_source FROM ai_runs').get()).toMatchObject({input_tokens:123,output_tokens:12,usage_source:'provider'});
 });
 it('routes public chat through the replacement model in the migrated central registry',async()=>{
  chatSeed();const model=vi.fn(async()=>({response:'Un proiect web reunește obiectivele, conținutul și funcționalitățile unui site.'}));env.AI={run:model} as unknown as Ai;
  const response=await chat('Cloudflare optimizare');expect(response.status).toBe(200);
  expect(model).toHaveBeenCalledWith('@cf/mistralai/mistral-small-3.1-24b-instruct',expect.objectContaining({messages:expect.any(Array)}));
  expect((await response.json()).answerSource).toBe('model');
 });
 it('sends JSON constraints through AI Core using the Mistral-specific API field',async()=>{
  const model=vi.fn(async()=>({response:'{"answer":"ok"}'}));env.AI={run:model} as unknown as Ai;
  const schema={type:'object',properties:{answer:{type:'string'}},required:['answer'],additionalProperties:false};
  const result=await runAiCore({env,agentSlug:'avy',operation:'model_compatibility_test',idempotencyKey:'model-json-test',promptCharacters:32,requestedMaxTokens:64,input:{messages:[{role:'user',content:'Return an answer object.'}],response_format:{type:'json_schema',json_schema:schema}}});
  expect(result.model).toBe('@cf/mistralai/mistral-small-3.1-24b-instruct');
  expect(model).toHaveBeenCalledWith(result.model,{messages:[{role:'user',content:'Return an answer object.'}],guided_json:schema,max_tokens:64});
 });
  it("keeps a Free-only request blocked if its selected registry role becomes paid even when overage is enabled", async () => {
    const model = vi.fn(async () => ({ response: "must not run" }));
    env.AI = { run: model } as unknown as Ai;
    env.PAID_AI_ENABLED = "true";
    env.ALLOW_AI_OVERAGE = "true";
    db.exec(
      "UPDATE ai_model_registry SET requires_billing=1 WHERE role='primary'",
    );
    await expect(
      runAiCore({
        env,
        agentSlug: "avy",
        operation: "free_workflow",
        idempotencyKey: "paid-transition",
        promptCharacters: 32,
        freeOnly: true,
        input: { messages: [] },
      }),
    ).rejects.toThrow("paid_ai_disabled");
    expect(model).not.toHaveBeenCalled();
    expect(
      db.prepare("SELECT count(*) n FROM ai_core_reservations").get()!.n,
    ).toBe(0);
  });
 it('publishes dashboard-managed chat prompts and rejects malformed prompt lists',async()=>{
  const publicResponse=await app.request('/api/ai/agents',{},env);expect(publicResponse.status).toBe(200);expect(publicResponse.headers.get('cache-control')).toBe('no-store');const publicBody=await publicResponse.json() as {data:Array<{starterQuestions:{ro:string[]};proactivePrompts:{ro:string[]}}>};expect(publicBody.data[0].starterQuestions.ro).toContain('Vreau un site');expect(publicBody.data[0].proactivePrompts.ro).toContain('Ai nevoie de un site?');
  const update=(body:unknown)=>app.request('/api/ai/admin/agents/avy',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(body)},env);
  expect((await update({starter_questions_ro:'["Întrebare clară"]',proactive_prompts_ro:'["Ai nevoie de ajutor?"]'})).status).toBe(200);expect(db.prepare("SELECT starter_questions_ro FROM ai_agents WHERE slug='avy'").get()!.starter_questions_ro).toBe('["Întrebare clară"]');
  expect((await update({starter_questions_ro:'not-json'})).status).toBe(400);expect((await update({proactive_prompts_ro:JSON.stringify(['x'.repeat(121)])})).status).toBe(400);
 });
 it('keeps conservative usage and a failed model step when generation fails',async()=>{
  chatSeed();env.AI={run:async()=>{throw new Error('provider error');}} as unknown as Ai;const response=await chat('Cloudflare optimizare');expect(response.status).toBe(200);expect((await response.json()).reply).toBe('Validated answer');const run=db.prepare('SELECT input_tokens,output_tokens,usage_source FROM ai_runs').get()!;expect(run.usage_source).toBe('estimated');expect(Number(run.input_tokens)).toBeGreaterThan(0);expect(Number(run.output_tokens)).toBeGreaterThan(0);expect(db.prepare("SELECT status FROM ai_run_steps WHERE kind='model'").get()!.status).toBe('failed');
 });
 it('answers general questions through the guarded model without adding them to company knowledge',async()=>{
  chatSeed();const model=vi.fn(async()=>({response:'Explicație generală verificabilă'}));env.AI={run:model} as unknown as Ai;
  const response=await chat('Explică fotosinteza simplu');expect(response.status).toBe(200);expect(await response.json()).toMatchObject({reply:'Explicație generală verificabilă',answerSource:'model'});expect(model).toHaveBeenCalledTimes(1);
  const input=model.mock.calls[0] as unknown as [string,{messages:{content:string}[]}];expect(input[1].messages[0].content).toContain('poți discuta subiecte generale');expect(input[1].messages[0].content).toContain('Nu ai acces la documente private');
  await Promise.all(pending);expect(db.prepare('SELECT COUNT(*) n FROM ai_learning_queue').get()!.n).toBe(0);
  await req('agents/avy/stop',{enabled:true,reason:'Test pause'});expect((await chat('Cloudflare optimizare')).status).toBe(503);expect(model).toHaveBeenCalledTimes(1);
  const health=await (await app.request('/api/ai/admin/runtime',{},env)).json();expect(health.blockers).toContain('paused');
 });
 it('handles Romanian greetings with diacritics and thanks locally without model costs',async()=>{
  chatSeed();const model=vi.fn();env.AI={run:model} as unknown as Ai;
  for(const message of ['Bună!','Mulțumesc mult!','Hello']){const response=await chat(message);expect(response.status).toBe(200);expect(await response.json()).toMatchObject({answerSource:'conversation'});}
  expect(model).not.toHaveBeenCalled();expect(db.prepare('SELECT SUM(input_tokens+output_tokens) n FROM ai_runs').get()!.n).toBe(0);
 });
 it('shows an honest general-conversation fallback if the provider policy is inactive',async()=>{
  chatSeed();db.exec("UPDATE financial_agent_provider_policies SET status='paused' WHERE agent_slug='avy'");const model=vi.fn();env.AI={run:model} as unknown as Ai;
  const response=await chat('Explică fotosinteza simplu');expect(response.status).toBe(200);expect(await response.json()).toMatchObject({answerSource:'unavailable',reply:expect.stringContaining('momentan indisponibil')});expect(model).not.toHaveBeenCalled();
 });
 it('preserves owned follow-up history and excludes another visitor from it',async()=>{
  chatSeed();db.exec("UPDATE ai_model_registry SET daily_neuron_limit=5000 WHERE role='primary'; UPDATE ai_agent_versions SET max_tokens=64 WHERE agent_slug='avy'");const model=vi.fn(async()=>({response:'Explicație cu context'}));env.AI={run:model} as unknown as Ai;
  const first=await (await chat('Explică fotosinteza simplu')).json() as {conversationId:string};
  const next=await chat('Și de ce este importantă?',{conversationId:first.conversationId});expect((await next.json()).conversationId).toBe(first.conversationId);
  const messages=(model.mock.calls[1] as unknown as [string,{messages:{content:string}[]}])[1].messages;expect(messages.map(m=>m.content).join(' ')).toContain('Explică fotosinteza simplu');
  const other=await chat('Și de ce este importantă?',{conversationId:first.conversationId,visitorId:'other-visitor'});expect((await other.json()).conversationId).not.toBe(first.conversationId);
  expect((model.mock.calls[2] as unknown as [string,{messages:{content:string}[]}])[1].messages.slice(1).map(m=>m.content).join(' ')).not.toContain('Explică fotosinteza simplu');
 });
 it('rejects stale configuration versions and delegated writes without replacing approved history',async()=>{
  const version=db.prepare("SELECT current_version FROM ai_agents WHERE slug='avy'").get()!.current_version as number;
  const update=(body:unknown)=>app.request('/api/ai/admin/agents/avy',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(body)},env);
  expect((await update({name:'AVY configurat',expectedVersion:version})).status).toBe(200);
  expect((await update({name:'Schimbare veche',expectedVersion:version})).status).toBe(409);
  expect(db.prepare("SELECT name,current_version FROM ai_agents WHERE slug='avy'").get()).toMatchObject({name:'AVY configurat',current_version:version+1});
  expect(db.prepare("SELECT COUNT(*) n FROM ai_agent_versions WHERE agent_slug='avy' AND version=?").get(version)!.n).toBe(1);
  actor='delegated';expect((await update({name:'Interzis'})).status).toBe(403);
 });
 it('filters public-chat conversation history by agent',async()=>{
  chatSeed();await chat('Bună!');db.prepare("INSERT INTO ai_conversations(id,agent_slug,channel,language,created_at,last_at,messages) VALUES('other-agent','leads','site','ro',1,1,0)").run();
  const response=await app.request('/api/ai/admin/conversations?agent=avy',{},env);expect(response.status).toBe(200);expect((await response.json()).data.map((row:{agent_slug:string})=>row.agent_slug)).toEqual(['avy']);
 });
 it('rolls back quota consumption if usage persistence fails',async()=>{
  budget();db.exec("CREATE TRIGGER fail_usage AFTER INSERT ON financial_usage_events BEGIN SELECT RAISE(ABORT,'injected usage failure'); END");await expect(reserve('rollback')).rejects.toThrow();expect(db.prepare('SELECT quota_used FROM financial_provider_quotas').get()!.quota_used).toBe(0);
 });
});
describe('Integration adapter boundaries',()=>{
 it('uses single-use PKCE state and the minimum Drive OAuth scope',async()=>{
  const stateStore=new Map<string,string>();
  const oauthEnv={APP_URL:'https://avyron.ro',GOOGLE_OAUTH_CLIENT_ID:'fixture-client',GOOGLE_OAUTH_CLIENT_SECRET:'fixture-secret',KV:{get:async(key:string)=>stateStore.get(key)||null,put:async(key:string,value:string)=>{stateStore.set(key,value);},delete:async(key:string)=>{stateStore.delete(key);}}} as unknown as Env;
  const authorization=new URL(await googleOAuthAuthorization(oauthEnv,'account-1','owner-1',7));
  expect(authorization.origin).toBe('https://accounts.google.com');expect(authorization.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/drive.file');expect(authorization.searchParams.get('code_challenge_method')).toBe('S256');expect(authorization.searchParams.get('login_hint')).toBe('avyrontech@gmail.com');
  expect(authorization.searchParams.has('include_granted_scopes')).toBe(false);
  const state=authorization.searchParams.get('state')!;
  const fetcher=vi.fn(async(url:string,init?:RequestInit)=>url.includes('/token')?Response.json({access_token:'fixture-access',refresh_token:'fixture-refresh',expires_in:3600,scope:'https://www.googleapis.com/auth/drive.file'}):Response.json({user:{displayName:'AVYRON',emailAddress:'avyrontech@gmail.com'},storageQuota:{limit:'1000',usage:'100',usageInDrive:'80'}})) as unknown as typeof fetch;
  const completed=await completeGoogleOAuth(oauthEnv,state,'fixture-authorization-code',fetcher);
  expect(completed).toMatchObject({accountId:'account-1',userId:'owner-1',revision:7,summary:{account_email:'avyrontech@gmail.com',mode:'verification_only'}});expect(stateStore.size).toBe(0);expect(fetcher).toHaveBeenCalledTimes(2);
  await expect(completeGoogleOAuth(oauthEnv,state,'fixture-authorization-code',fetcher)).rejects.toThrow('google_oauth_state_invalid');
 });
 it.each(['google_drive','supabase'] as const)('rejects disabled %s sync before any external I/O', async provider => {
  const fetcher = vi.fn();
  await expect(readIntegration({} as Env, {id:'a',provider,environment:'live',secret_reference:'ref',revision:1,status:'configured'},true,fetcher))
    .rejects.toThrow('data_operations_disabled');
  expect(fetcher).not.toHaveBeenCalled();
 });
 it.each(['stored', 'refreshed'])('rejects excess permissions in the %s Drive grant', async stage => {
  const master = 'fixture-master-key-with-at-least-32-characters';
  const scope = 'https://www.googleapis.com/auth/drive.file';
  const excess = scope + ' https://www.googleapis.com/auth/calendar';
  const cipher = await sealCredential(JSON.stringify({type:'google_oauth_v1',access_token:'access',refresh_token:'refresh',
    expires_at:0,scope:stage === 'stored' ? excess : scope}),master,'ref');
  const put = vi.fn();
  const env = {KV:{get:async()=>cipher,put},MFA_ENCRYPTION_KEY:master,GOOGLE_OAUTH_CLIENT_ID:'client',GOOGLE_OAUTH_CLIENT_SECRET:'fixture'} as unknown as Env;
  const fetcher = vi.fn(async()=>Response.json({access_token:'new',expires_in:3600,scope:excess}));
  await expect(readIntegration(env,{id:'a',provider:'google_drive',environment:'live',secret_reference:'ref',revision:1,status:'configured'},false,fetcher))
    .rejects.toThrow('google_oauth_scope_invalid');
  expect(fetcher).toHaveBeenCalledTimes(stage === 'stored' ? 0 : 1);
  expect(put).not.toHaveBeenCalled();
 });
 it('binds ciphertext to its key reference and master key',async()=>{
  const master='fixture-master-key-with-at-least-32-characters',sealed=await sealCredential('fixture-token',master,'ref-a');await expect(openCredential(sealed,master,'ref-b')).rejects.toThrow();await expect(openCredential(sealed,master+'different','ref-a')).rejects.toThrow();expect(await openCredential(sealed,master,'ref-a')).toBe('fixture-token');
 });
 it('denies alternate hosts, cleartext and redirects; bounds response bodies',async()=>{
  const fetcher=vi.fn(async()=>new Response('x'.repeat(512*1024+1))) as unknown as typeof fetch;
  for(const url of ['http://api.github.com/user','https://evil.test/user','https://user@api.github.com/user'])await expect(boundedProviderJson(url,'token','github',fetcher)).rejects.toThrow('provider_url_denied');expect(fetcher).not.toHaveBeenCalled();
  await expect(boundedProviderJson('https://api.github.com/user','token','github',fetcher)).rejects.toThrow('provider_response_too_large');expect(fetcher).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({redirect:'manual',headers:expect.objectContaining({'X-GitHub-Api-Version':'2026-03-10'})}));
 });
 it.each(['github','cloudflare'] as const)('reads %s through fixed provider endpoints and retains only summarized fields',async(provider)=>{
  const master='fixture-master-key-with-at-least-32-characters',cipher=await sealCredential('fixture-token',master,'ref');const urls:string[]=[];
  const fetcher=vi.fn(async(url:string)=>{urls.push(url);return Response.json(provider==='github'?(url.endsWith('/user')?{login:'fixture',id:1}:[{id:11,full_name:'fixture/repo',private:true,default_branch:'main',token:'never-store'}]):{success:true,result:url.includes('/verify')?{status:'active'}:[{id:'zone',name:'example.test',status:'active',secret:'never-store'}]});}) as unknown as typeof fetch;
  const result=await readIntegration({KV:{get:async()=>cipher},MFA_ENCRYPTION_KEY:master} as unknown as Env,{id:'a',provider,environment:'live',secret_reference:'ref',revision:1,status:'configured'},true,fetcher);
  expect(result.documents).toHaveLength(1);expect(JSON.stringify(result)).not.toContain('never-store');expect(urls.every(url=>url.startsWith('https://'))).toBe(true);
 });
 it('rejects legacy bank reads before accessing credentials or network',async()=>{
  const fetcher=vi.fn() as unknown as typeof fetch;
  await expect(readIntegration({} as Env,{id:'legacy-bank',provider:'revolut',environment:'live',secret_reference:null,revision:1,status:'configured'},true,fetcher)).rejects.toThrow('bank_connection_not_required_for_checkout');
  expect(fetcher).not.toHaveBeenCalled();
 });
 it('rejects a Stripe test/live mismatch before calling the provider',async()=>{
  const master='fixture-master-key-with-at-least-32-characters',cipher=await sealCredential('sk_live_fixture',master,'ref'),fetcher=vi.fn() as unknown as typeof fetch;
  await expect(readIntegration({KV:{get:async()=>cipher},MFA_ENCRYPTION_KEY:master} as unknown as Env,{id:'a',provider:'stripe',environment:'test',secret_reference:'ref',revision:1,status:'configured'},true,fetcher)).rejects.toThrow('credential_environment_mismatch');expect(fetcher).not.toHaveBeenCalled();
 });
 it('reads only Supabase schema metadata and rejects privileged keys',async()=>{
  const master='fixture-master-key-with-at-least-32-characters',token='sb_publishable_fixture_key_with_enough_length',cipher=await sealCredential(token,master,'ref'),fetcher=vi.fn(async()=>Response.json({openapi:'3.0.0',paths:{'/public_items':{get:{}},'/private_notes':{get:{}}},definitions:{secret:{}}})) as unknown as typeof fetch;
  const result=await readIntegration({KV:{get:async()=>cipher},MFA_ENCRYPTION_KEY:master} as unknown as Env,{id:'a',provider:'supabase',environment:'live',secret_reference:'ref',revision:1,status:'configured',config_json:'{"projectUrl":"https://projectref123.supabase.co"}'},false,fetcher);
  expect(result.summary).toMatchObject({project_host:'projectref123.supabase.co',data_api_available:true,mode:'verification_only'});expect(result.documents).toEqual([]);
  expect(fetcher).toHaveBeenCalledWith('https://projectref123.supabase.co/rest/v1/',expect.objectContaining({headers:expect.objectContaining({apikey:token})}));expect(JSON.stringify(result)).not.toContain('definitions');
  const privileged=await sealCredential('sb_secret_fixture_privileged_key',master,'ref');await expect(readIntegration({KV:{get:async()=>privileged},MFA_ENCRYPTION_KEY:master} as unknown as Env,{id:'a',provider:'supabase',environment:'live',secret_reference:'ref',revision:1,status:'configured',config_json:'{"projectUrl":"https://projectref123.supabase.co"}'},false,fetcher)).rejects.toThrow('supabase_privileged_key_denied');
 });
 it('verifies only the expected Google Drive account and quota without listing files',async()=>{
  const master='fixture-master-key-with-at-least-32-characters',credential=JSON.stringify({type:'google_oauth_v1',access_token:'fixture-google-oauth-token',refresh_token:'fixture-refresh-token',expires_at:Date.now()+3600000,scope:'https://www.googleapis.com/auth/drive.file'}),cipher=await sealCredential(credential,master,'ref');const urls:string[]=[];
  const fetcher=vi.fn(async(url:string)=>{urls.push(url);return Response.json({user:{displayName:'Avyron',emailAddress:'avyrontech@gmail.com'},storageQuota:{limit:'1000',usage:'100',usageInDrive:'80'}});}) as unknown as typeof fetch;
  const result=await readIntegration({KV:{get:async()=>cipher,put:async()=>{}},MFA_ENCRYPTION_KEY:master} as unknown as Env,{id:'a',provider:'google_drive',environment:'live',secret_reference:'ref',revision:1,status:'configured'},false,fetcher);
  expect(result.summary).toMatchObject({account_email:'avyrontech@gmail.com',display_name:'Avyron',storage_limit_bytes:'1000',mode:'verification_only'});expect(result.documents).toEqual([]);expect(urls).toHaveLength(1);expect(urls[0]).toContain('/drive/v3/about');
  const wrong=vi.fn(async()=>Response.json({user:{displayName:'Other',emailAddress:'other@example.test'},storageQuota:{}})) as unknown as typeof fetch;
  await expect(readIntegration({KV:{get:async()=>cipher,put:async()=>{}},MFA_ENCRYPTION_KEY:master} as unknown as Env,{id:'a',provider:'google_drive',environment:'live',secret_reference:'ref',revision:1,status:'configured'},false,wrong)).rejects.toThrow('google_account_mismatch');
 });
 it('maps provider quota and scope failures without exposing response bodies',async()=>{
  const quota=vi.fn(async()=>new Response('private quota detail',{status:429})) as unknown as typeof fetch;await expect(boundedProviderJson('https://www.googleapis.com/drive/v3/files','token','google_drive',quota)).rejects.toThrow('provider_quota_exceeded');
  const denied=vi.fn(async()=>new Response('private policy detail',{status:403})) as unknown as typeof fetch;await expect(boundedProviderJson('https://projectref123.supabase.co/rest/v1/','token','supabase',denied)).rejects.toThrow('provider_scope_or_access_denied');
  await expect(boundedProviderJson('https://projectref123.supabase.co.evil.test/rest/v1/','token','supabase',vi.fn() as unknown as typeof fetch)).rejects.toThrow('provider_url_denied');
 });
});
