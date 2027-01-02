const {app,BrowserWindow,ipcMain,session,screen,safeStorage,globalShortcut,systemPreferences,desktopCapturer,dialog,Tray,nativeImage,Menu}=require('electron')
const fs=require('fs'),path=require('path'),robot=require('@jitsi/robotjs')
const catalog=require('./catalog.json'),{planner,parse,request}=require('./agent')
let win,file,state,job,tray
const find=id=>catalog.find(p=>p.id===id)
function key(id){
 if(!state.keys[id])throw Error('Save a key first.')
 return safeStorage.decryptString(Buffer.from(state.keys[id],'base64'))
}
function persist(){fs.writeFileSync(file+'.tmp',JSON.stringify(state),{mode:0o600});fs.renameSync(file+'.tmp',file)}
function stop(){
 if(!job)return
 job.controller.abort();job=null;tray?.destroy();tray=null
 globalShortcut.unregister('CommandOrControl+Shift+X')
 win.show();win.webContents.send('halt')
}
function handle(k,fn){ipcMain.handle(k,(_, ...args)=>fn(...args))}
app.whenReady().then(()=>{
 file=path.join(app.getPath('userData'),'settings.json')
 state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{keys:{}}
 win=new BrowserWindow({width:790,height:820,minWidth:560,minHeight:640,backgroundColor:'#10111c',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,backgroundThrottling:false}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.on('render-process-gone',stop)
 session.defaultSession.setDisplayMediaRequestHandler(async(_,cb)=>{
 try{
 const sources=await desktopCapturer.getSources({types:['screen']})
 const primary=sources.find(s=>s.display_id===String(screen.getPrimaryDisplay().id))||(sources.length===1?sources[0]:null)
 if(job&&primary)return cb({video:primary})
 }catch{}
 cb({})
 })
 handle('refresh',()=>require('./router').refreshRouter(find('openrouter')))
 handle('config',()=>({catalog,saved:Object.keys(state.keys),id:state.id,model:state.model}))
 handle('save',(id,value)=>{
 if(!find(id))throw Error('Unknown provider')
 if(value){
 if(!safeStorage.isEncryptionAvailable()||process.platform==='linux'&&safeStorage.getSelectedStorageBackend()==='basic_text')throw Error('Enable your OS keyring to save keys.')
 state.keys[id]=safeStorage.encryptString(value).toString('base64')
 }else delete state.keys[id]
 state.id=id;persist()
 })
 handle('voice',async(id,bytes)=>{
 if(id==='google')return require('./media').googleVoice(request,find(id),key(id),bytes)
 if(!['openai','groq'].includes(id))throw Error('Choose Google, OpenAI or Groq for voice.')
 const form=new FormData()
 form.append('model',id==='groq'?'whisper-large-v3-turbo':'whisper-1')
 form.append('file',new Blob([bytes],{type:'audio/webm'}),'command.webm')
 return (await request(find(id).url+'/audio/transcriptions',{Authorization:'Bearer '+key(id)},form,new AbortController().signal)).text
 })
 handle('run',async(id,name,task,review)=>{
 if(id==='openrouter'&&(name.endsWith(':free')||name==='openrouter/free')){
 try{await require('./router').refreshRouter(find(id))}catch{throw Error('Could not verify free access. Try again when OpenRouter is available.')}
 if(!find(id).models.some(m=>m.name===name&&m.free))throw Error('Free route unavailable. Refresh the list and choose another free model.')
 }
 if(job)throw Error('Already running')
 const p=find(id),m=p.models.find(x=>x.name===name),secret=key(id)
 if(!m||!task.trim())throw Error('Choose a model and enter a command.')
 if(process.platform==='darwin'&&!systemPreferences.isTrustedAccessibilityClient(true))throw Error('Allow Accessibility in System Settings, then reopen SkyStarX.')
 if(!globalShortcut.register('CommandOrControl+Shift+X',stop))throw Error('Stop shortcut unavailable')
 state.id=id;state.model=name;persist()
 const controller=new AbortController()
 job={controller,task,review,history:[],plan:planner(p,m,secret,controller.signal)}
 tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'icon.png')).resize({width:18,height:18}))
 tray.setToolTip('SkyStarX sharing screen • Stop')
 tray.setContextMenu(Menu.buildFromTemplate([{label:'Stop screen sharing',click:stop}]))
 if(process.platform==='darwin')tray.setTitle(' Stop ■')
 tray.on('click',stop)
 win.hide()
 })
 handle('stop',stop)
 handle('step',async data=>{
 const j=job
 if(!j)throw Error('Session ended.')
 const a=parse(await j.plan('Task: '+j.task+'\nRecent actions: '+JSON.stringify(j.history),data))
 j.controller.signal.throwIfAborted()
 const action=a.action
 if(['done','stop'].includes(action))return {end:true,message:String(a.reason||action)}
 if(action!=='wait'&&(j.review||action==='type'||action==='key')){
 const r=await dialog.showMessageBox({message:'Allow this desktop action?',detail:JSON.stringify(a,null,2),buttons:['Stop','Allow once'],defaultId:0,cancelId:0})
 if(!r.response)return {end:true,message:'Stopped by you.'}
 await new Promise(r=>setTimeout(r,450))
 }
 j.controller.signal.throwIfAborted()
 if(action==='click'||action==='double'){
 const {width,height}=robot.getScreenSize()
 robot.moveMouse(Math.round(a.x*(width-1)/1000),Math.round(a.y*(height-1)/1000));robot.mouseClick('left',action==='double')
 }else if(action==='type')robot.typeString(a.text)
 else if(action==='key')robot.keyTap(a.key)
 else if(action==='scroll')robot.scrollMouse(0,a.y)
 if(action!=='wait'){
  await new Promise(r=>setTimeout(r,800))
  j.controller.signal.throwIfAborted()
 }
 j.history.push(a)
 if(j.history.length>6)j.history.shift()
 return {action}
 })
 win.loadFile('index.html')
 if(process.env.SKYSTARX_SMOKE==='1'&&!app.isPackaged)win.webContents.once('did-finish-load',async()=>{
 console.log(await win.webContents.executeJavaScript("new Promise(r=>setTimeout(()=>r(document.querySelector('select').length),500))"));app.quit()
 })
})
app.on('window-all-closed',()=>app.quit())
app.on('will-quit',()=>{job?.controller.abort();globalShortcut.unregisterAll()})
