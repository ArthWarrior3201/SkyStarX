const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('api',Object.fromEntries(['refresh','config','save','run','stop','step','voice'].map(k=>[k,(...args)=>ipcRenderer.invoke(k,...args)])))
ipcRenderer.on('halt',()=>window.dispatchEvent(new Event('halt')))
