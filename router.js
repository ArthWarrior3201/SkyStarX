const specialist=/ocr|content-safety|health.?care|medical|medgemma|radiology|daybreak|embedding|image[-_ ]?(gen|edit)|-image\b|gpt-image|banana|lyria|moderation|deep[-_ ]?research|customtools|:batch|rerank|[-_/]ocr\b|transcrib|\btts\b|\bguard\b|\bveo\b|\bsora\b|\bwhisper\b|\bcodex\b|\btranslate\b|\bsearch\b|\bcomputer-use\b|\bpaint\b/i

// Only IDs explicitly returned by OpenRouter are routable. Never synthesize suffixes.
function routerModels(data){
 const models=new Map()
 for(const {id:name,name:title,architecture,pricing} of data){
  if(typeof name!=='string'||specialist.test(name+' '+title)||/live|realtime/i.test(name))continue
  const input=architecture?.input_modalities||[],out=architecture?.output_modalities||[]
  if(!input.includes('text')||!input.some(i=>['image','video'].includes(i))||!out.includes('text')||out.some(i=>['image','video'].includes(i)))continue
  const free=name==='openrouter/free'||name.endsWith(':free')
  if(free&&(!pricing||!['prompt','completion'].every(k=>/^0(?:\.0+)?$/.test(pricing[k]))||
    Object.values(pricing).some(n=>Number(n)>0)))continue
  const route=['image','video','audio'].filter(i=>input.includes(i))
  const inputs=/gpt-6[.-]3-astra\b|gemini-(4-)?helium\b/i.test(name)?['image','video','audio']:route
  models.set(name,{name,inputs,route,mode:route.includes('video')?'Video':'Image',free,tee:name.endsWith(':tee')})
 }
 return [...models.values()].sort((a,b)=>Number(b.free)-Number(a.free)||Number(a.tee)-Number(b.tee)||a.name.localeCompare(b.name))
}
async function refreshRouter(provider){
 const response=await fetch('https://openrouter.ai/api/v1/models',{redirect:'error',signal:AbortSignal.timeout(7000)})
 if(!response.ok)throw Error('Unable to refresh OpenRouter')
 const models=routerModels((await response.json()).data)
 if(!models.length)throw Error('No vision models returned')
 provider.models=models
 return models
}
module.exports={routerModels,refreshRouter,specialist}
