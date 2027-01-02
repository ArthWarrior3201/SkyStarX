const $=id=>document.getElementById(id)
const provider=$('provider'),model=$('model'),secret=$('secret'),statusEl=$('status')
let config,p,m,speech,rec,stream,busy=false
const pause=ms=>new Promise(r=>setTimeout(r,ms))
function say(s){statusEl.textContent=s}
function error(e){say(e.message.replace(/^.*?Error: /,''))}
function update(){
 m=p.models.find(x=>x.name===model.value)
 $('start').disabled=!m||busy||rec?.state==='recording'
 if(!m){$('caps').replaceChildren('No matching route selected');$('route').textContent='Choose another tier or refresh.';$('notice').textContent='';return}
 $('caps').replaceChildren('Model inputs')
 for(const input of ['text',...m.inputs]){
 const tag=document.createElement('span');tag.textContent=input[0].toUpperCase()+input.slice(1);$('caps').append(tag)
 }
 const missing=m.inputs.filter(x=>!m.route.includes(x)&&!(x==='video'&&m.tool))
 $('route').textContent=(m.tool?'OpenAI Responses · Video read':{Video:'Video clips',Image:'Screenshots',Live:'Live session'}[m.mode])+(missing.length?' · '+missing.join(' and ')+' not listed by this gateway':'')
 if(p.id==='openrouter')$('route').textContent=(m.name==='openrouter/free'?'Free · Automatically picks a compatible model':m.free?'Free · No paid fallback':m.tee?'Paid · TEE uses hardware-isolated processing':'Paid')+' · '+$('route').textContent
 $('notice').textContent='Run shares your primary display with '+p.name+' for up to 20 steps. '+(m.tool?'Clips upload to OpenAI with a one-hour expiry. Deletion is requested after each step.':'Close private windows first. Screen audio stays off.')
}
function renderModels(preferred){
 const router=p.id==='openrouter'
 const tier=$('tier').value
 model.replaceChildren()
 for(const [label,filter] of router?[
  ['Free',x=>x.free],['Paid',x=>!x.free&&!x.tee],['Paid · Trusted Execution Environment',x=>x.tee]
 ]:[['',()=>true]]){
  const entries=p.models.filter(filter).filter(x=>!router||tier==='all'||(tier==='free'?x.free:tier==='paid'?!x.free:x.tee))
  if(!entries.length)continue
  const group=router?document.createElement('optgroup'):model
  if(router){group.label=label+' ('+entries.length+')';model.append(group)}
  for(const x of entries){
   const text=x.name==='openrouter/free'?'openrouter/free · Automatic':x.name
   group.append(new Option(text+' · '+(x.mode==='Live'?'Live · ':'')+x.inputs.map(i=>i[0].toUpperCase()+i.slice(1)).join(' + ')+(x.free?' · Free':router?' · Paid':''),x.name))
  }
 }
 if([...model.options].some(o=>o.value===preferred))model.value=preferred
 else if(router&&!preferred&&[...model.options].some(o=>o.value==='openrouter/free'))model.value='openrouter/free'
 else if(router&&preferred){model.selectedIndex=-1}
}
async function refresh(){
 const target=p,previous=model.value
 $('refresh').disabled=true;$('fresh').textContent='Checking routes…'
 try{
 const models=await api.refresh()
 if(p!==target)return
 const selected=model.value||previous
 p.models=models;renderModels(selected);update()
 $('fresh').textContent=models.filter(x=>x.free).length+' free routes · Updated'
 $('count').textContent=config.catalog.length+' providers · '+config.catalog.reduce((n,x)=>n+x.models.length,0).toLocaleString()+' models'
 }catch{$('fresh').textContent='Offline · Saved list'}
 finally{$('refresh').disabled=false}
}
$('refresh').onclick=refresh
$('tier').onchange=()=>{renderModels();update()}
function choose(){
 p=config.catalog.find(x=>x.id===provider.value)
 $('tiers').hidden=p.id!=='openrouter'
 $('tier').value='all'
 renderModels()
 if(config.id===p.id&&p.models.some(x=>x.name===config.model))model.value=config.model
 else if(p.id==='openai')model.value='gpt-6.3-astra'
 else if(p.id==='google')model.value='gemini-helium'
 $('host').textContent=p.url
 secret.value=''
 $('forget').hidden=!config.saved.includes(p.id)
 secret.placeholder=$('forget').hidden?'Enter API key':'Key saved • enter to replace'
 const voices={google:'Google',openai:'OpenAI',groq:'Groq'}
 const eligible=Object.keys(voices).filter(id=>config.saved.includes(id))
 speech=eligible.includes(p.id)?p.id:eligible[0]
 $('voice').replaceChildren(...eligible.map(id=>new Option('Voice via '+voices[id],id)))
 if(speech)$('voice').value=speech
 else $('voice').add(new Option('Google, OpenAI or Groq key required',''))
 $('voice').disabled=!speech
 $('voice').onchange=()=>{speech=$('voice').value}
 update()
}
async function init(){
 config=await api.config()
 const top=['openai','anthropic','google','openrouter','groq']
 config.catalog.sort((a,b)=>(top.indexOf(a.id)+1||99)-(top.indexOf(b.id)+1||99))
 provider.replaceChildren(...config.catalog.map(x=>new Option(x.name,x.id)))
 $('count').textContent=config.catalog.length+' providers · '+config.catalog.reduce((n,p)=>n+p.models.length,0).toLocaleString()+' models'
 provider.value=config.catalog.some(x=>x.id===config.id)?config.id:'openai';choose();if(p.id==='openrouter')refresh()
}
provider.onchange=()=>{choose();if(p.id==='openrouter')refresh()};model.onchange=update
async function save(value){
 try{await api.save(p.id,value);const previous=model.value,tier=$('tier').value;config=await api.config();choose();$('tier').value=tier;renderModels(previous);model.value=previous;update();say(value?'Key saved securely.':'Key removed.')}catch(e){error(e)}
}
$('save').onclick=()=>secret.value.trim()?save(secret.value.trim()):say('Enter a key first.')
$('forget').onclick=()=>save('')
async function wav(blob){
 const ctx=new AudioContext({sampleRate:16000})
 try{
 const audio=await ctx.decodeAudioData(await blob.arrayBuffer()),samples=audio.getChannelData(0)
 const buffer=new ArrayBuffer(44+samples.length*2),v=new DataView(buffer)
 const put=(i,s)=>[...s].forEach((c,n)=>v.setUint8(i+n,c.charCodeAt(0)))
 put(0,'RIFF');put(8,'WAVEfmt ');put(36,'data')
 for(const [i,n] of [[4,buffer.byteLength-8],[16,16],[24,16000],[28,32000],[40,samples.length*2]])v.setUint32(i,n,true)
 for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(i,n,true)
 samples.forEach((n,i)=>v.setInt16(44+i*2,Math.max(-1,Math.min(1,n))*32767,true))
 return buffer
 }finally{await ctx.close()}
}
$('mic').onclick=async()=>{
 if(rec?.state==='recording')return rec.stop()
 if(!speech)return say('Save a Google, OpenAI or Groq key for voice commands.')
 const id=speech
 let s
 function reset(){s?.getTracks().forEach(t=>t.stop());$('record').textContent='Speak';$('start').disabled=$('mic').disabled=false}
 try{
 $('start').disabled=$('mic').disabled=true
 s=await navigator.mediaDevices.getUserMedia({audio:true})
 const r=rec=new MediaRecorder(s,{mimeType:'audio/webm'})
 r.ondataavailable=async e=>{
 s.getTracks().forEach(t=>t.stop());$('mic').disabled=true;say('Transcribing…')
 try{$('task').value=await api.voice(id,id==='google'?await wav(e.data):await e.data.arrayBuffer());say('Review the command before running.')}catch(e){error(e)}finally{reset()}
 }
 r.start();$('record').textContent='Finish';$('mic').disabled=false;say('Listening for up to 30 seconds…')
 setTimeout(()=>{if(r.state==='recording')r.stop()},30000)
 }catch(e){reset();error(e)}
}
const base64=blob=>new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(blob)})
async function clip(ms){
 const r=new MediaRecorder(stream,{mimeType:m.tool?'video/mp4;codecs=avc1.42001E':'video/webm;codecs=vp8',videoBitsPerSecond:1200000})
 const result=new Promise((resolve,reject)=>{r.ondataavailable=e=>resolve(base64(e.data));r.onerror=reject})
 r.start();await pause(ms);if(r.state==='recording')r.stop();return result
}
function halt(){stream?.getTracks().forEach(t=>t.stop());stream=null}
window.onbeforeunload=halt
window.addEventListener('halt',halt)
$('start').onclick=async()=>{
 if(busy||!m)return
 busy=true;$('start').disabled=true;say('Stopped.')
 try{
 await api.run(p.id,m.name,$('task').value,$('review').checked)
 stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false})
 const track=stream.getVideoTracks()[0]
 track.onended=()=>api.stop()
 await track.applyConstraints({width:{ideal:1440},frameRate:{ideal:6}})
 const v=document.createElement('video');v.srcObject=stream;v.muted=true;await v.play()
 const canvas=document.createElement('canvas');canvas.width=v.videoWidth;canvas.height=v.videoHeight
 let action=''
 while(stream){
 await pause(m.mode==='Live'?1050:600)
 if(!stream)break
 let data
 if(m.mode==='Video')data=await clip(action==='wait'?6000:action==='scroll'?3500:1600)
 else{canvas.getContext('2d').drawImage(v,0,0);data=canvas.toDataURL('image/jpeg',.83).split(',')[1]}
 if(!stream)break
 const r=await api.step(data)
 if(r.end){say(r.message);break}
 action=r.action
 }
 }catch(e){error(e)}finally{halt();await api.stop();busy=false;$('start').disabled=false}
}
init().catch(error)
