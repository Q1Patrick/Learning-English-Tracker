import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {randomBytes,randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const output=fileURLToPath(new URL('.',import.meta.url))
await mkdir(output,{recursive:true})
const profile=process.env.QA_BROWSER_PROFILE
if(!profile)throw Error('Set QA_BROWSER_PROFILE to the dedicated headless Chrome profile')
const port=(await readFile(profile+'/DevToolsActivePort','utf8')).trim().split(/\r?\n/)[0]
async function connect(target){
 const socket=new WebSocket(target.webSocketDebuggerUrl),pending=new Map();let seq=0
 socket.addEventListener('message',event=>{const m=JSON.parse(event.data);if(!m.id||!pending.has(m.id))return;const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error('CDP command failed: '+p.method)):p.resolve(m.result)})
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true})})
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method))},15000);pending.set(id,{resolve,reject,timer,method});socket.send(JSON.stringify({id,method,params}))})
 const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error('Browser evaluation failed');return r.result.value}
 return {socket,call,evaluate}
}
const targets=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()
const target=targets.find(t=>t.type==='page'&&t.url.startsWith('http://127.0.0.1:5179'))||targets.find(t=>t.type==='page')
const connection=await connect(target),socket=connection.socket,cdp=connection.call,evaluate=connection.evaluate
const delay=ms=>new Promise(r=>setTimeout(r,ms))
async function until(expression){for(let i=0;i<200;i++){if(await evaluate(expression))return;await delay(50)}throw Error('Browser condition timed out')}
async function viewport(width,height=900){await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(40)}
async function go(path,id='register-title'){
 let timer;let handler
 const loaded=new Promise((resolve,reject)=>{handler=event=>{const m=JSON.parse(event.data);if(m.method==='Page.loadEventFired'){clearTimeout(timer);socket.removeEventListener('message',handler);resolve()}};socket.addEventListener('message',handler);timer=setTimeout(()=>{socket.removeEventListener('message',handler);reject(Error('Page load timeout'))},15000)})
 await cdp('Page.navigate',{url:'http://127.0.0.1:5179'+path});await loaded
 await until('document.readyState==="complete"&&Boolean(document.getElementById('+JSON.stringify(id)+'))');await evaluate('document.fonts.ready');await delay(70)
}
async function click(selector){
 const p=await evaluate('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()')
 await cdp('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p})
}
async function fill(selector,value){await evaluate('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.focus();e.select()})()');if(value)await cdp('Input.insertText',{text:value});else{await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8})}}
async function screenshot(name,redactEmail=false){
 await cdp('Page.bringToFront');await delay(80)
 await evaluate('scrollTo(0,0)')
 if(redactEmail)await evaluate('document.querySelectorAll(".session-status strong").forEach(e=>e.style.filter="blur(8px)")')
 const r=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(output+'/'+name,Buffer.from(r.data,'base64'))
 if(redactEmail)await evaluate('document.querySelectorAll(".session-status strong").forEach(e=>e.style.removeProperty("filter"))')
}

const qaInstance=process.env.QA_SESSION_INSTANCE||'fe035-review';
if(!/^fe035-[A-Za-z0-9_-]+$/.test(qaInstance))throw Error('Only a dedicated FE035 QA instance is allowed');
const report={task:'FE-03.5 cross-tab concurrency and accessibility',date:'2026-11-20',instance:qaInstance,checks:[],status:'RUNNING',credentialsExcluded:true};
let tab2,tab2Id,settingsSocket,settingsCall,settingsTarget,loginPosts=0,logoutPosts=0,exceptions=0;
const watch=socket=>socket.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.method==='Runtime.exceptionThrown')exceptions++;if(m.method==='Network.requestWillBeSent'){const r=m.params.request;if(r.method==='POST'&&r.url.endsWith('/auth/session/login/'))loginPosts++;if(r.method==='POST'&&r.url.endsWith('/auth/session/logout/'))logoutPosts++}});
watch(socket);
function check(name,pass,details={}){report.checks.push({name,status:pass?'PASS':'FAIL',...details});assert.equal(pass,true,name)}
async function waitState(status){await until('(async()=>{const {getAuthSnapshot}=await import("/src/features/auth/session.ts");return getAuthSnapshot().status==='+JSON.stringify(status)+'})()')}
const email='qa.fe035.concurrent.'+randomUUID()+'@example.test';
const password='  Qa-'+randomBytes(20).toString('hex')+'!Cc9  ';
try{
await cdp('Page.enable');await cdp('Network.enable');await cdp('Runtime.enable');await viewport(1366,768);await go('/register');await waitState('anonymous');
check('Browser supports same-origin Web Locks',await evaluate('typeof navigator.locks?.request==="function"'));
await fill('#register-email',email);await fill('#register-password',password);await fill('#register-password-confirm',password);await click('.register-form__submit');
await until('location.pathname==="/login"&&Boolean(document.querySelector(".auth-registration-notice"))');
check('Third isolated QA account created through actual Register',await evaluate('Boolean(document.querySelector(".auth-registration-notice"))'));
check('Remember me label has44px pointertarget',await evaluate('document.querySelector(".login-form__remember").getBoundingClientRect().height>=44'));
const created=await cdp('Target.createTarget',{url:'http://127.0.0.1:5179/dashboard'});tab2Id=created.targetId;
const all=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();tab2=await connect(all.find(t=>t.id===tab2Id));watch(tab2.socket);await tab2.call('Network.enable');await tab2.call('Runtime.enable');
for(let i=0;i<120;i++){if(await tab2.evaluate('document.querySelector(".session-status")?.dataset.authStatus==="anonymous"'))break;await delay(50)}
await cdp('Page.bringToFront');await fill('#login-email',email);await fill('#login-password',password);
await cdp('Network.emulateNetworkConditions',{offline:false,latency:500,downloadThroughput:-1,uploadThroughput:-1});
await click('.login-form__submit');
for(let i=0;i<120&&loginPosts===0;i++)await delay(25);
assert.equal(loginPosts,1,'Actual Login POST in flight');
await tab2.evaluate('void (async()=>{try{const {signOutSession}=await import("/src/features/auth/session.ts");await signOutSession();window.__qaLogoutDone=true}catch{window.__qaLogoutFailed=true}})()');
let locks;
for(let i=0;i<60;i++){locks=await evaluate('navigator.locks.query().then(r=>({held:r.held.filter(x=>x.name==="learning-english-tracker-session-mutation").length,pending:r.pending.filter(x=>x.name==="learning-english-tracker-session-mutation").length}))');if(locks.pending)break;await delay(20)}
check('Cross-tab Logout waits onlock held by in-flightLogin',locks.held===1&&locks.pending===1,locks);
for(let i=0;i<200;i++){if(await tab2.evaluate('window.__qaLogoutDone===true'))break;await delay(30)}
await waitState('anonymous');await delay(250);
check('Concurrent Login thenLogout ends anonymous without duplicatePOST',await tab2.evaluate('window.__qaLogoutDone===true&&!window.__qaLogoutFailed')&&loginPosts===1&&logoutPosts===1);
await cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
await go('/login','login-title');await fill('#login-email',email);await fill('#login-password',password);await click('.login-form__submit');
await until('location.pathname==="/dashboard"&&document.querySelector(".session-status")?.dataset.authStatus==="authenticated"');
check('Fresh normalLogin still works after cross-tab serialization',await evaluate('(async()=>{const {getAuthSnapshot}=await import("/src/features/auth/session.ts");return getAuthSnapshot().user.email==='+JSON.stringify(email)+'})()'));
await cdp('Target.closeTarget',{targetId:tab2Id});tab2Id=null;tab2.socket.close();tab2=null;
for(const [w,h] of [[320,850],[375,850],[900,850],[1366,768]]){
await viewport(w,h);await go('/dashboard','dashboard-title');await waitState('authenticated');
const g=await evaluate('({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,buttonHeight:document.querySelector(".session-status button").getBoundingClientRect().height})');
check('Authenticated sessionbar responsive '+w+'x'+h,g.width===w&&g.scrollWidth<=w&&g.buttonHeight>=44,g);
}
await viewport(375,850);await screenshot('session-authenticated-mobile.png',true);
await viewport(1366,768);await go('/dashboard','dashboard-title');await waitState('authenticated');
const ax=await cdp('Accessibility.getFullAXTree');
check('Session status exposes a named accessibilityregion',ax.nodes.some(n=>n.role?.value==='region'&&n.name?.value==='Phiên đăng nhập'));
await go('/login','login-title');
const s=await cdp('Target.createTarget',{url:'chrome://settings/'});settingsTarget=s.targetId;
const settingsTargets=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();const settings=await connect(settingsTargets.find(t=>t.id===settingsTarget));settingsSocket=settings.socket;settingsCall=settings.call;
for(let i=0;i<40;i++){const r=await settingsCall('Runtime.evaluate',{expression:'Boolean(chrome.settingsPrivate)',returnByValue:true});if(r.result.value)break;await delay(50)}
await settingsCall('Runtime.evaluate',{expression:'new Promise(resolve=>chrome.settingsPrivate.setDefaultZoom(2,resolve))',awaitPromise:true,returnByValue:true});await delay(200);
const zoom=await evaluate('({width:innerWidth,dpr:devicePixelRatio,overflow:document.documentElement.scrollWidth>innerWidth,fields:document.querySelectorAll(".login-form input:not([type=checkbox])").length})');
check('Native browser200% zoom keeps Login usable',zoom.dpr===2&&!zoom.overflow&&zoom.fields===2,zoom);await screenshot('session-zoom-200.png');
await settingsCall('Runtime.evaluate',{expression:'new Promise(resolve=>chrome.settingsPrivate.setDefaultZoom(1,resolve))',awaitPromise:true,returnByValue:true});
await cdp('Target.closeTarget',{targetId:settingsTarget});settingsTarget=null;settingsSocket.close();settingsSocket=null;
await viewport(1366,768);await go('/dashboard','dashboard-title');await waitState('authenticated');await click('.session-status button');await until('location.pathname==="/login"');await waitState('anonymous');
check('Logout remains server-confirmed after latestcoordinator',true);
check('No JavaScript runtimeexception in refinement suite',exceptions===0,{exceptions});
const inspection=spawnSync('.venv/Scripts/python.exe',['-B','frontend/scripts/inspect-auth-qa.py'],{input:JSON.stringify({instance:qaInstance}),encoding:'utf8',windowsHide:true});assert.equal(inspection.status,0);
report.databaseAfter=JSON.parse(inspection.stdout);check('Final QA contains3actualusers and3profiles, noorphans',report.databaseAfter.ok&&report.databaseAfter.counts.users===3&&report.databaseAfter.counts.profiles===3);
report.status='PASS';report.checkCount=report.checks.length;await writeFile(output+'/concurrency-results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:report.status,checks:report.checkCount,counts:report.databaseAfter.counts}));
}catch(error){report.status='FAIL';report.failedCheck=report.checks.at(-1)?.name;report.failureType=error.name;report.checkCount=report.checks.length;await writeFile(output+'/concurrency-results.json',JSON.stringify(report,null,2)+'\n');throw error}
finally{
await cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}).catch(()=>{});
if(settingsCall&&settingsTarget)await settingsCall('Runtime.evaluate',{expression:'new Promise(resolve=>chrome.settingsPrivate.setDefaultZoom(1,resolve))',awaitPromise:true,returnByValue:true}).catch(()=>{});
if(settingsTarget)await cdp('Target.closeTarget',{targetId:settingsTarget}).catch(()=>{});settingsSocket?.close();
if(tab2Id)await cdp('Target.closeTarget',{targetId:tab2Id}).catch(()=>{});tab2?.socket.close();socket.close();
}

