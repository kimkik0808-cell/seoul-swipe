/* SAI's optional BYOK connection. No API credentials are bundled or sent until the player configures it. */
(function(){
 'use strict';
 const RELAY='https://nuyheaj.pages.dev/api/user-ai';
 const PUBLIC_RELAY='https://nuyheaj.pages.dev/api/sai-reply';
 const PUBLIC_KEY='sai.ai.public.enabled.v1';
 let publicEnabled=true;try{publicEnabled=localStorage.getItem(PUBLIC_KEY)!=='0'}catch{}
 let publicStatus='checking',publicLimit=null,publicMode='checking',publicUntil=null,healthPromise=null;
 function publishStatus(){if(typeof window.dispatchEvent==='function'&&typeof CustomEvent==='function')window.dispatchEvent(new CustomEvent('sai:ai-source'))}
 function setPublicEnabled(enabled){publicEnabled=!!enabled;try{localStorage.setItem(PUBLIC_KEY,publicEnabled?'1':'0')}catch{}if(publicEnabled&&publicStatus!=='ready')checkPublic();publishStatus()}
 function checkPublic(){
  if(healthPromise)return healthPromise;
  publicStatus='checking';publishStatus();
  healthPromise=(async()=>{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
   try{
    const res=await fetch(PUBLIC_RELAY,{method:'GET',cache:'no-store',credentials:'omit',signal:controller.signal});
    const data=await res.json();publicStatus=res.ok&&data.status==='configured'?'ready':'unavailable';
    publicMode=data.mode==='test'?'test':'capped';publicUntil=typeof data.testUntil==='string'?data.testUntil:null;publicLimit=typeof data.dailyLimit==='number'&&Number.isFinite(data.dailyLimit)?data.dailyLimit:null;
   }catch{publicStatus='unavailable'}finally{clearTimeout(timer);healthPromise=null;publishStatus()}
   return publicStatus==='ready'
  })();
  return healthPromise
 }
 const KEY='sai.ai.settings.v1',LEGACY_KEY='iphone26_user_ai_profiles_v1';
 const blank=()=>({name:'OpenAI',endpoint:'https://api.openai.com/v1',apiKey:'',model:'',temperature:.7,maxTokens:260,remember:false});
 function normalize(x={}){
  const temp=Number(x.temperature),tokens=Number(x.maxTokens);
  return {name:String(x.name||'OpenAI').trim().slice(0,40),endpoint:String(x.endpoint||'').trim().slice(0,500),apiKey:String(x.apiKey||'').trim().slice(0,1000),model:String(x.model||'').trim().slice(0,160),temperature:Number.isFinite(temp)?Math.min(2,Math.max(0,temp)):.7,maxTokens:Number.isFinite(tokens)&&tokens>0?Math.min(8192,Math.max(16,Math.round(tokens))):260,remember:x.remember===true}
 }
 function read(){try{const v=sessionStorage.getItem(KEY)||localStorage.getItem(KEY);if(v)return normalize(JSON.parse(v))}catch{}return blank()}
 let current=read();
 function validEndpoint(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.hostname!=='localhost'&&!u.hostname.endsWith('.local')&&!/^127\.|^10\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(u.hostname)&&!['0.0.0.0','[::1]'].includes(u.hostname)}catch{return false}}
 const complete=p=>validEndpoint(p.endpoint)&&!!p.apiKey&&!!p.model;
 function persist(p){try{sessionStorage.removeItem(KEY);localStorage.removeItem(KEY);(p.remember?localStorage:sessionStorage).setItem(KEY,JSON.stringify(p))}catch{}}
 function save(p){const next=normalize(p);if(!complete(next))throw new Error('invalid_configuration');current=next;persist(current);return {...current}}
 function clear(){current=blank();try{sessionStorage.removeItem(KEY);localStorage.removeItem(KEY)}catch{}}
 // Import is only invoked by the explicit player-operated button. It does not save or connect.
 function importLegacy(){
  try{
   const old=JSON.parse(localStorage.getItem(LEGACY_KEY)||'null');
   const active=old?.profiles?.find(p=>p.id===old.activeId)||old?.profiles?.[0];
   if(active&&active.endpoint&&active.apiKey&&active.model)return normalize({...active,remember:false});
  }catch{}
  throw new Error('legacy_missing');
 }
 async function request(action,profile,extra={}){
  const p=normalize(profile===undefined?current:profile);
  if(!validEndpoint(p.endpoint)||!p.apiKey||(action==='chat'&&!p.model))throw new Error('invalid_configuration');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),28000);
  try{
   const res=await fetch(RELAY,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,config:{endpoint:p.endpoint,apiKey:p.apiKey,model:p.model,temperature:p.temperature,maxTokens:p.maxTokens},...extra}),signal:controller.signal,cache:'no-store',credentials:'omit'});
   const type=res.headers.get('content-type')||'';
   if(!type.includes('application/json'))throw new Error(res.status===404?'backend_missing':'backend_unavailable');
   const data=await res.json();
   if(!res.ok)throw new Error(['key_or_region_error','quota_exceeded','model_unavailable','model_busy','upstream_timeout','upstream_network','empty_reply','invalid_configuration','invalid_request','origin_not_allowed'].includes(data.error)?data.error:'request_failed');
   return data;
  }catch(e){if(controller.signal.aborted)throw new Error('upstream_timeout');if(e instanceof TypeError)throw new Error('upstream_network');throw e}
  finally{clearTimeout(timer)}
 }
 async function models(profile){const r=await request('models',profile);return Array.isArray(r.models)?r.models.filter(x=>typeof x==='string'&&x.trim()).slice(0,180):[]}
 async function chat(messages,profile=current){
  const safe=messages.slice(-22).filter(m=>['system','user','assistant'].includes(m.role)&&typeof m.content==='string').map(m=>({role:m.role,content:m.content.slice(0,7000)}));
  const r=await request('chat',profile,{messages:safe,maxTokens:260});
  const reply=typeof r.reply==='string'?r.reply.trim():'';
  if(!reply)throw new Error('empty_reply');return reply
 }
 async function publicChat(data){
  if(publicStatus!=='ready')throw new Error('ai_not_configured');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),40000);
  try{
   const body={characterId:data.characterId,history:(data.history||[]).slice(-12).filter(m=>m.role==='assistant'||m.role==='user').map(m=>({role:m.role,content:String(m.content).slice(0,700)})),message:String(data.message||'').slice(0,500),phase:data.phase,ig:data.ig===true};
   const res=await fetch(PUBLIC_RELAY,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:controller.signal,cache:'no-store',credentials:'omit'});
   const type=res.headers.get('content-type')||'';
   if(!type.includes('application/json'))throw new Error(res.status===404?'backend_missing':'backend_unavailable');
   const result=await res.json();
   if(!res.ok)throw new Error(['ai_not_configured','usage_not_configured','usage_unavailable','daily_limit_reached','key_or_region_error','quota_exceeded','model_unavailable','model_busy','upstream_timeout','upstream_network','empty_reply','invalid_configuration','invalid_request','origin_not_allowed'].includes(result.error)?result.error:'request_failed');
   const reply=typeof result.reply==='string'?result.reply.trim():'';
   if(!reply)throw new Error('empty_reply');return reply
  }catch(e){if(controller.signal.aborted)throw new Error('upstream_timeout');if(e instanceof TypeError)throw new Error('upstream_network');throw e}
  finally{clearTimeout(timer)}
 }
 function test(profile){return chat([{role:'system',content:'仅回复 OK，不要其他内容。'},{role:'user',content:'连接测试'}],{...profile,maxTokens:32})}
 const errors={daily_limit_reached:'今日公共 Gemini 共享次数已用完，明天再试或使用自定义 API',usage_not_configured:'公共接口的每日用量上限尚未启用',usage_unavailable:'公共接口用量控制暂不可用',ai_not_configured:'公共 Gemini 尚未配置，请稍后再试',invalid_configuration:'请填写有效的 HTTPS API 地址、密钥和模型',legacy_missing:'当前浏览器未找到旧项目的 API 配置',key_or_region_error:'API Key 无效或服务地区、权限受限',quota_exceeded:'API 额度已用完或请求过于频繁，请稍后再试',model_unavailable:'模型不可用，请检查模型名和 API 地址',model_busy:'服务暂时繁忙，请稍后重试',upstream_timeout:'请求超时，请重试',upstream_network:'接口网络连接失败',empty_reply:'服务没有返回有效内容',backend_unavailable:'旧项目的中转服务暂不可用',backend_missing:'中转接口不存在',origin_not_allowed:'当前网页地址未获中转服务授权',invalid_request:'请求参数不正确',request_failed:'接口调用失败'};
 window.SAI_AI={blank,save,clear,importLegacy,models,chat,publicChat,setPublicEnabled,checkPublic,test,error:e=>errors[e?.message||e]||'接口暂不可用，请检查配置并重试',get profile(){return {...current}},get configured(){return complete(current)},get publicEnabled(){return publicEnabled},get publicStatus(){return publicStatus},get publicReady(){return publicEnabled&&publicStatus==='ready'},get publicLimit(){return publicLimit},get publicMode(){return publicMode},get publicUntil(){return publicUntil},get source(){return complete(current)?'custom':publicEnabled&&publicStatus==='ready'?'public':'local'}};
 if(publicEnabled)checkPublic();
})();
