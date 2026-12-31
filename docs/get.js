const $=id=>document.getElementById(id)
const platform=$('platform'),get=$('get')
platform.value=/Windows/i.test(navigator.userAgent)?'.exe':/Linux/i.test(navigator.userAgent)?'.deb':'.dmg'
let releases=[],index=0
function show(){
 const r=releases[index],asset=r.assets.find(a=>a.name.toLowerCase().endsWith(platform.value))
 $('selected').textContent='Selected version '+r.tag_name+(r.prerelease?' · Prerelease':'')
 get.removeAttribute('href')
 if(asset)get.href=asset.browser_download_url
 get.style.display=asset?'inline-block':'none'
 $('detail').textContent=asset?asset.name+' · '+Math.round(asset.size/1048576)+' MB':'No installer for this selection. Choose another package.'
 get.onclick=()=>{$('detail').textContent='Download requested for '+r.tag_name+' · '+asset.name}
 $('versions').replaceChildren(...releases.map((v,i)=>{
 const b=document.createElement('button')
 b.textContent=v.tag_name+(i===0?' · Latest':'')+(v.prerelease?' · Prerelease':'')+(index===i?'  ✓ Selected':'')
 b.setAttribute('aria-pressed',index===i);b.onclick=()=>{index=i;show()};return b
 }))
}
async function load(){
 try{
 for(let page=1;;page++){
 const res=await fetch('https://api.github.com/repos/ArthWarrior3201/SkyStarX/releases?per_page=100&page='+page)
 if(!res.ok)throw Error()
 const items=await res.json();releases.push(...items)
 if(items.length<100)break
 }
 if(!releases.length)throw Error()
 }catch{releases=await (await fetch('releases.json')).json()}
 releases.sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at))
 platform.onchange=show;show()
}
load().catch(()=>{$('selected').textContent='Unable to load installers. Open Releases above.'})
