const fs=require('fs')
const data=JSON.parse(fs.readFileSync(process.argv[2]))
const router=new Map(JSON.parse(fs.readFileSync(process.argv[3])).data.map(m=>[m.id,m.architecture]))
const endpoints={openai:'https://api.openai.com/v1',anthropic:'https://api.anthropic.com/v1',google:'https://generativelanguage.googleapis.com/v1beta',groq:'https://api.groq.com/openai/v1',mistral:'https://api.mistral.ai/v1',xai:'https://api.x.ai/v1'}
let catalog=[]
const specialist=/ocr|content-safety|health.?care|medical|medgemma|radiology|daybreak|embedding|image[-_ ]?(gen|edit)|-image\b|gpt-image|banana|lyria|moderation|deep[-_ ]?research|customtools|:batch|rerank|[-_/]ocr\b|transcrib|\btts\b|\bguard\b|\bveo\b|\bsora\b|\bwhisper\b|\bcodex\b|\btranslate\b|\bsearch\b|\bcomputer-use\b|\bpaint\b/i
for(let [id,p] of Object.entries(data)){
 let url=endpoints[id]||p.api
 if(!(id in endpoints||id==='openrouter'||p.npm==='@ai-sdk/openai-compatible')||!/^https:\/\/[\w.-]+(\/[\w./-]*)?$/.test(url))continue
 let models=[]
 for(let [name,m] of Object.entries(p.models)){
 const r=id==='openrouter'?router.get(name):null
 if(id==='openrouter'&&!r)continue
 const input=r?.input_modalities||m.modalities?.input||[],out=r?.output_modalities||m.modalities?.output||[]
 if(!out.includes('text')||out.includes('image')||out.includes('video')||!input.includes('text')||!(input.includes('image')||input.includes('video'))||m.status==='deprecated'||specialist.test(name+' '+m.name))continue
 const astra=/gpt-6[.-]3-astra\b/i.test(name)
 const helium=/gemini-(4-)?helium\b/i.test(name)
 let inputs=['image','video','audio'].filter(x=>input.includes(x))
 if(astra||helium)inputs=['image','video','audio']
 const tool=id==='openai'&&astra
 let mode=tool||input.includes('video')?'Video':'Image'
 if(/live|realtime/i.test(name)){if(id!=='google'&&id!=='openai')continue;mode='Live'}
 models.push({name,mode,inputs,tool,route:input.filter(x=>['image','video','audio'].includes(x)),free:name.endsWith(':free')||m.cost?.input===0&&m.cost?.output===0})
 }
 if(id==='openai'&&!models.some(m=>m.name==='gpt-realtime'))models.push({name:'gpt-realtime',mode:'Live',inputs:['image','audio'],route:['image','audio']})
 if(models.length)catalog.push({id,name:p.name,url:url.replace(/\/$/,''),models:models.sort((a,b)=>a.name.localeCompare(b.name))})
}
fs.writeFileSync('catalog.json',JSON.stringify(catalog.sort((a,b)=>a.name.localeCompare(b.name))))
console.log(catalog.length,catalog.reduce((n,p)=>n+p.models.length,0))
