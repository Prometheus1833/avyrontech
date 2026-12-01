INSERT INTO ai_agents(id,slug,name,mission,channel,status,visibility,model,system_prompt,guardrails,created_at,updated_at)
SELECT 'agent_travel_chapters','travel-chapters','AVY Travel Memories','Propune capitole din etapele alese de client.','intern','active','private',model_id,
 'Suggest short, factual chapter titles only for the supplied itinerary.','Draft only. No tools, publishing or changes to the journal.',unixepoch()*1000,unixepoch()*1000
FROM ai_model_registry WHERE role='primary';
INSERT INTO financial_agent_provider_policies(agent_slug,vendor_id,status,currency,created_at,updated_at)
SELECT slug,'fin_vendor_cloudflare_ai','needs_configuration','RON',unixepoch()*1000,unixepoch()*1000 FROM ai_agents WHERE slug='travel-chapters';
INSERT INTO ai_agent_versions(id,agent_slug,version,status,model,temperature,max_tokens,autonomy,system_prompt,guardrails,change_note,created_at,approved_at)
SELECT 'agent_version_travel_chapters_1',slug,1,'approved',model,0.2,400,'assist',system_prompt,guardrails,'Draft-only chapter suggestions; financial policy required.',created_at,created_at FROM ai_agents WHERE slug='travel-chapters';
