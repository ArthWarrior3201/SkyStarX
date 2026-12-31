const data=JSON.parse(require('fs').readFileSync(process.argv[2]))
const endpoints={openai:'https://api.openai.com/v1',anthropic:'https://api.anthropic.com/v1',google:'https://generativelanguage.googleapis.com/v1beta',groq:'https://api.groq.com/openai/v1',mistral:'https://api.mistral.ai/v1',xai:'https://api.x.ai/v1'}
let catalog=[]
for(let [id,p] of Object.entries(data)){
 let url=endpoints[id]||p.api
 if(!(id in endpoints||id==='openrouter'||p.npm==='@ai-sdk/openai-compatible')||!/^https:\/\/[\w.-]+(\/[\w./-]*)?$/.test(url))continue
 let models=[]
 for(let [name,m] of Object.entries(p.models)){
 let input=m.modalities?.input||[]
 if(!m.modalities?.output?.includes('text')||!input.includes('text')||!(input.includes('image')||input.includes('video'))||m.status==='deprecated'||/embedding|image-gen|gpt-image|banana|lyria|moderation/i.test(name))continue
 let mode=input.includes('video')?'Video':'Image'
 if(/live|realtime/i.test(name)){if(id!=='google'&&id!=='openai')continue;mode='Live'}
 models.push({name,mode,free:name.endsWith(':free')||m.cost?.input===0&&m.cost?.output===0})
 }
 if(id==='openai')models.unshift({name:'gpt-realtime',mode:'Live'})
 if(models.length)catalog.push({id,name:p.name,url:url.replace(/\/$/,''),models:models.sort((a,b)=>a.name.localeCompare(b.name))})
}
require('fs').writeFileSync('catalog.json',JSON.stringify(catalog.sort((a,b)=>a.name.localeCompare(b.name))))
console.log(catalog.length,catalog.reduce((n,p)=>n+p.models.length,0))
