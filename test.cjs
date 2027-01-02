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
const test=require('node:test')
test('catalog restrictions and input types',()=>{
 for(const p of catalog)for(const m of p.models){
 assert(!/healthcare|daybreak|medical|ocr|content-safety|embedding|deep-research|codex|:batch/i.test(m.name))
 assert(m.inputs.some(x=>['image','video'].includes(x)))
 }
 for(const [id,name] of [['openai','gpt-6.3-astra'],['google','gemini-helium']]){
 const m=catalog.find(p=>p.id===id).models.find(m=>m.name===name)
 assert.deepEqual(m.inputs,['image','video','audio'])
 assert.equal(m.mode,'Video')
 }
})
test('Astra uploads MP4, uses hosted video_read and removes upload even on failure',async()=>{
 const p=catalog.find(p=>p.id==='openai'),m=p.models.find(m=>m.tool)
 for(const fail of [false,true]){
 const calls=[]
 global.fetch=async(url,opt)=>{
 calls.push(opt.method)
 if(url.endsWith('/files')){
 assert.equal(opt.body.get('file').type,'video/mp4')
 return {ok:true,json:()=>({id:'file-test'})}
 }
 if(opt.method==='DELETE'){assert(url.endsWith('/files/file-test'));return {ok:true}}
 const b=JSON.parse(opt.body)
 assert.equal(b.tools[0].type,'video_read')
 assert.equal(b.input[0].content[0].file_id,'file-test')
 return {ok:!fail,status:400,text:async()=>'Invalid clip',json:()=>({output:[{content:[{type:'output_text',text:'ok'}]}]})}
 }
 const run=planner(p,m,'fake',new AbortController().signal)('test','AAAA')
 if(fail)await assert.rejects(run,/400/)
 else assert.equal(await run,'ok')
 assert.deepEqual(calls,['POST','POST','DELETE'])
 }
})
test('Google voice uses WAV and a Google key',async()=>{
 const result=await require('./media').googleVoice(async(url,h,body)=>{
 assert(url.endsWith('gemini-flash-latest:generateContent'))
 assert.equal(h['x-goog-api-key'],'fake')
 assert.equal(JSON.parse(body).contents[0].parts[1].inlineData.mimeType,'audio/wav')
 return {candidates:[{content:{parts:[{text:'hello'}]}}]}
 },catalog.find(p=>p.id==='google'),'fake',new Uint8Array([1,2]))
 assert.equal(result,'hello')
})
test('OpenRouter tiers use exact published IDs and never synthesize free variants',()=>{
 const {routerModels}=require('./router')
 const entry=(id,price='0',inputs=['text','image'])=>({id,architecture:{input_modalities:inputs,output_modalities:['text']},pricing:{prompt:price,completion:price}})
 const routes=routerModels([entry('openrouter/free'),entry('a/b:free'),entry('a/b','1'),entry('a/b:tee','1'),entry('c/d','2'),entry('bad:free','1'),entry('text:free','0',['text'])])
 assert.deepEqual(routes.filter(x=>x.free).map(x=>x.name),['a/b:free','openrouter/free'])
 assert.deepEqual(routes.filter(x=>!x.free).map(x=>x.name),['a/b','c/d','a/b:tee'])
 const bundled=catalog.find(p=>p.id==='openrouter').models
 assert(bundled.some(x=>x.name==='openrouter/free'))
 for(const m of bundled)assert.equal(m.free,m.name.endsWith(':free')||m.name==='openrouter/free')
})
test('Free chat sends the unmodified route and never retries a paid endpoint',async t=>{
 t.mock.method(require('node:timers/promises'),'setTimeout',async()=>{})
 const p=catalog.find(x=>x.id==='openrouter')
 for(const m of p.models.filter(x=>x.free)){
 let calls=0
 global.fetch=async(url,opts)=>{calls++;assert.equal(JSON.parse(opts.body).model,m.name);return new Response('Busy',{status:429})}
 await assert.rejects(planner(p,m,'fake',new AbortController().signal)('task','data'),/429/)
 assert.equal(calls,4)
 }
})
const {request}=require('./agent')
test('retry delays double with jitter and the fourth attempt may succeed',async t=>{
 const delays=[],responses=[429,502,503,200]
 t.mock.method(require('node:timers/promises'),'setTimeout',async ms=>{delays.push(ms)})
 t.mock.method(Math,'random',()=>0.25)
 global.fetch=async()=>new Response('{"ok":true}',{status:responses.shift()})
 assert.deepEqual(await request('mock',{},'',new AbortController().signal),{ok:true})
 assert.deepEqual(delays,[1750,3250,6250])
})
test('stop interrupts a 504 backoff before another request',async()=>{
 const controller=new AbortController()
 let calls=0
 global.fetch=async()=>{calls++;return new Response('busy',{status:504})}
 const pending=request('mock',{},'',controller.signal)
 setImmediate(()=>controller.abort())
 await assert.rejects(pending,{name:'AbortError'})
 assert.equal(calls,1)
})
test('non-retryable provider errors expose only the first 180 characters',async()=>{
 for(const status of [400,401,402,403,500]){
 let calls=0
 global.fetch=async()=>{calls++;return new Response('x'.repeat(180)+'extra',{status})}
 await assert.rejects(request('mock',{},'',new AbortController().signal),{message:'Provider returned HTTP '+status+'. '+'x'.repeat(180)})
 assert.equal(calls,1)
 }
})
test('standard video-capable routes send JPEG frames',async()=>{
 for(const id of ['google','openrouter']){
 const p=catalog.find(x=>x.id===id),m=p.models.find(x=>x.mode==='Video'&&!x.tool)
 global.fetch=async(url,opts)=>{
 const b=JSON.parse(opts.body)
 if(id==='google')assert.deepEqual(b.contents[0].parts[1].inlineData,{mimeType:'image/jpeg',data:'jpeg'})
 else assert.equal(b.messages[0].content[1].image_url.url,'data:image/jpeg;base64,jpeg')
 return Response.json({choices:[{message:{content:'ok'}}],candidates:[{content:{parts:[{text:'ok'}]}}]})
 }
 assert.equal(await planner(p,m,'fake',new AbortController().signal)('task','jpeg'),'ok')
 }
})
