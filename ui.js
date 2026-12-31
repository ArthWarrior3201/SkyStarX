const $=id=>document.getElementById(id)
const provider=$('provider'),model=$('model'),secret=$('secret'),statusEl=$('status')
let config,p,m,speech,rec,stream,busy=false
const pause=ms=>new Promise(r=>setTimeout(r,ms))
function say(s){statusEl.textContent=s}
function error(e){say(e.message.replace(/^.*?Error: /,''))}
function update(){
 m=p.models.find(x=>x.name===model.value)
 $('notice').textContent='Run shares your entire primary screen with '+p.name+' via '+({Video:'adaptive video clips',Image:'repeated screenshots',Live:'a live connection'})[m.mode]+'. Close private windows first. Up to 20 steps. Stop with Ctrl/⌘ + Shift + X or the tray icon.'
}
function choose(){
 p=config.catalog.find(x=>x.id===provider.value)
 model.replaceChildren(...p.models.map(x=>new Option(x.name+' · '+x.mode+(x.free?' · Free':''),x.name)))
 if(config.id===p.id&&p.models.some(x=>x.name===config.model))model.value=config.model
 else if(p.id==='openai'&&p.models.some(x=>x.name==='gpt-4.1-mini'))model.value='gpt-4.1-mini'
 $('host').textContent=p.url
 secret.value=''
 $('forget').hidden=!config.saved.includes(p.id)
 secret.placeholder=$('forget').hidden?'Enter API key':'Key saved • enter to replace'
 speech=['openai','groq'].find(x=>config.saved.includes(x))
 $('voice').textContent=speech?'Voice via '+speech:'Save an OpenAI or Groq key for voice'
 update()
}
async function init(){
 config=await api.config()
 const top=['openai','anthropic','google','openrouter','groq']
 config.catalog.sort((a,b)=>(top.indexOf(a.id)+1||99)-(top.indexOf(b.id)+1||99))
 provider.replaceChildren(...config.catalog.map(x=>new Option(x.name,x.id)))
 provider.value=config.id||'openai';choose()
}
provider.onchange=choose;model.onchange=update
async function save(value){
 try{await api.save(p.id,value);config=await api.config();choose();say(value?'Key saved securely.':'Key removed.')}catch(e){error(e)}
}
$('save').onclick=()=>secret.value.trim()?save(secret.value.trim()):say('Enter a key first.')
$('forget').onclick=()=>save('')
$('mic').onclick=async()=>{
 if(rec?.state==='recording')return rec.stop()
 if(!speech)return say('Save a transcription key or use system dictation in the command field.')
 const id=speech
 try{
 const s=await navigator.mediaDevices.getUserMedia({audio:true})
 const r=rec=new MediaRecorder(s,{mimeType:'audio/webm'})
 r.ondataavailable=async e=>{
 s.getTracks().forEach(t=>t.stop());$('mic').textContent='◉ Speak';$('start').disabled=false
 try{$('task').value=await api.voice(id,await e.data.arrayBuffer());say('Review the command before running.')}catch(e){error(e)}
 }
 r.start();$('mic').textContent='■ Finish';$('start').disabled=true
 setTimeout(()=>{if(r.state==='recording')r.stop()},30000)
 }catch(e){error(e)}
}
const base64=blob=>new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(blob)})
async function clip(ms){
 const r=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1200000})
 const result=new Promise((resolve,reject)=>{r.ondataavailable=e=>resolve(base64(e.data));r.onerror=reject})
 r.start();await pause(ms);if(r.state==='recording')r.stop();return result
}
function halt(){stream?.getTracks().forEach(t=>t.stop());stream=null}
window.onbeforeunload=halt
window.addEventListener('halt',halt)
$('start').onclick=async()=>{
 if(busy)return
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
