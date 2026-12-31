const assert=require('node:assert/strict'),{parse,planner}=require('./agent'),catalog=require('./catalog.json')
assert(catalog.length>200)
for(const p of catalog)for(const m of p.models)assert(['Video','Image','Live'].includes(m.mode))
for(const bad of [{action:'click',x:-1,y:0},{action:'shell'},{action:'type',text:'a\n'}])assert.throws(()=>parse(JSON.stringify(bad)))
assert.equal(parse('{"action":"click","x":20,"y":80}').x,20)
require('node:test')('vision adapters',async()=>{
 for(const id of ['google','openai','anthropic','openrouter']){
 const p=catalog.find(x=>x.id===id),m=p.models.find(x=>x.mode!=='Live')
 global.fetch=async(url,opt)=>{
 assert(url.startsWith(p.url));assert(opt.body.includes('sampledata'))
 return {ok:true,json:()=>({choices:[{message:{content:'ok'}}],content:[{type:'text',text:'ok'}],candidates:[{content:{parts:[{text:'ok'}]}}]})}}
 assert.equal(await planner(p,m,'key',new AbortController().signal)('task','sampledata'),'ok')
 }
})
