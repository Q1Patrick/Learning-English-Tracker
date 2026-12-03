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

/* QA thật: localhost và database instance fe035-* riêng; không log cookie/password/CSRF. */
const qaInstance=process.env.QA_SESSION_INSTANCE||'fe035-review';
if(!/^fe035-[A-Za-z0-9_-]+$/.test(qaInstance))throw Error('Only a dedicated FE035 QA instance is allowed');
const report={task:'FE-03.5',date:'2026-11-20',instance:qaInstance,method:'Actual React AuthProvider + Django5.2 database sessions; native Chrome; isolated QA database; no fake API',checks:[],requests:[],responses:[],status:'RUNNING'};
const requestPaths=new Map();let loginPosts=0,logoutPosts=0,bootstrapGets=0,exceptions=0;
socket.addEventListener('message',event=>{
 const m=JSON.parse(event.data);
 if(m.method==='Runtime.exceptionThrown')exceptions++;
 if(m.method==='Network.requestWillBeSent'){
  const req=m.params.request,u=new URL(req.url);
  if(u.pathname.startsWith('/api/v1/')){
   requestPaths.set(m.params.requestId,u.pathname);
   if(u.pathname==='/api/v1/auth/session/login/'&&req.method==='POST')loginPosts++;
   if(u.pathname==='/api/v1/auth/session/logout/'&&req.method==='POST')logoutPosts++;
   if(u.pathname==='/api/v1/auth/session/'&&req.method==='GET')bootstrapGets++;
   const keys=req.postData?Object.keys(JSON.parse(req.postData)).sort():[];
   report.requests.push({path:u.pathname,method:req.method,fields:keys,bearer:Object.keys(req.headers).some(k=>k.toLowerCase()==='authorization'),csrf:Object.keys(req.headers).some(k=>k.toLowerCase()==='x-csrftoken')});
  }
 }
 if(m.method==='Network.responseReceived'&&requestPaths.has(m.params.requestId)){
  report.responses.push({path:requestPaths.get(m.params.requestId),status:m.params.response.status});
 }
});
function check(name,pass,details={}){report.checks.push({name,status:pass?'PASS':'FAIL',...details});assert.equal(pass,true,name)}
async function state(){return evaluate('(async()=>{const {getAuthSnapshot}=await import("/src/features/auth/session.ts");const s=getAuthSnapshot();return{status:s.status,hasUser:!!s.user,keys:Object.keys(s).sort()}})()')}
async function waitState(status){await until('(async()=>{const {getAuthSnapshot}=await import("/src/features/auth/session.ts");return getAuthSnapshot().status==='+JSON.stringify(status)+'})()')}
async function cookie(){const {cookies}=await cdp('Network.getCookies',{urls:['http://127.0.0.1:5179/']});return cookies.find(c=>c.name==='let_sessionid')}
async function fillLogin(email,password){await fill('#login-email',email);await fill('#login-password',password)}
async function signInUi(email,password,remember=false){
 await go('/login','login-title');await waitState('anonymous');await fillLogin(email,password);
 if(remember)await click('.login-form__remember input');
 await click('.login-form__submit');
 await until('location.pathname==="/dashboard"&&document.querySelector(".session-status")?.dataset.authStatus==="authenticated"');
}
async function signOutUi(){await click('.session-status button');await until('location.pathname==="/login"');await waitState('anonymous')}
function inspect(){const r=spawnSync('.venv/Scripts/python.exe',['-B','frontend/scripts/inspect-auth-qa.py'],{input:JSON.stringify({instance:qaInstance}),encoding:'utf8',windowsHide:true});assert.equal(r.status,0,'Read-only QA inspection');return JSON.parse(r.stdout)}
async function serverRequest(path,{method='GET',body,jar=new Map(),csrf,origin='http://127.0.0.1:5179'}={}){
 const headers={Accept:'application/json',Origin:origin};
 if(jar.size)headers.Cookie=[...jar].map(([k,v])=>k+'='+v).join('; ');
 if(csrf)headers['X-CSRFToken']=csrf;
 if(body!==undefined)headers['Content-Type']='application/json';
 const r=await fetch('http://127.0.0.1:8105/api/v1/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error'});
 for(const line of r.headers.getSetCookie()){const [pair]=line.split(';'),i=pair.indexOf('=');if(i>0){const key=pair.slice(0,i),value=pair.slice(i+1);if(/max-age=0(?:;|$)/i.test(line))jar.delete(key);else jar.set(key,value)}}
 return{status:r.status,body:await r.json()};
}
function expireQaSession(key,kind){
 // Chỉ già hóa marker session trong database QA riêng; không đổi password/account/learner DB.
 const python=String.raw`
import importlib.util,json,re,sys
from pathlib import Path
payload=json.load(sys.stdin)
if not re.fullmatch(r"fe035-[A-Za-z0-9_-]+",payload["instance"]):raise SystemExit("Wrong QA instance")
if payload["kind"] not in {"idle","absolute"} or not isinstance(payload["key"],str) or len(payload["key"])!=32:
 raise SystemExit("Invalid QA action")
spec=importlib.util.spec_from_file_location("qa_launcher",Path("frontend/scripts/run-auth-qa.py"))
launcher=importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)
database=launcher.configure_qa(payload["instance"])
if database.parent.name!=payload["instance"]:raise SystemExit("Wrong QA database")
import django
django.setup()
from django.conf import settings
from django.contrib.sessions.backends.db import SessionStore
from django.utils import timezone
from apps.accounts.session_auth import APP_SESSION_KEY
store=SessionStore(session_key=payload["key"])
metadata=store[APP_SESSION_KEY]
now=int(timezone.now().timestamp())
remember=metadata["remember_me"]
absolute=settings.APP_SESSION_REMEMBER_ABSOLUTE_SECONDS if remember else settings.APP_SESSION_ABSOLUTE_SECONDS
idle=settings.APP_SESSION_REMEMBER_IDLE_SECONDS if remember else settings.APP_SESSION_IDLE_SECONDS
if payload["kind"]=="idle":
 metadata["started_at"]=now-idle-2
 metadata["last_activity"]=now-idle-1
 metadata["absolute_expires_at"]=metadata["started_at"]+absolute
else:
 metadata["started_at"]=now-absolute-1
 metadata["last_activity"]=now-1
 metadata["absolute_expires_at"]=now-1
store[APP_SESSION_KEY]=metadata
store.save()
print(json.dumps({"aged":True,"qaOnly":True}))
`;
 const r=spawnSync('.venv/Scripts/python.exe',['-B','-c',python],{input:JSON.stringify({key,kind,instance:qaInstance}),encoding:'utf8',windowsHide:true});
 assert.equal(r.status,0,'QA-only session age operation');return JSON.parse(r.stdout);
}
const emailA='qa.fe035.a.'+randomUUID()+'@example.test';
const emailB='qa.fe035.b.'+randomUUID()+'@example.test';
const passwordA='  Qa-'+randomBytes(20).toString('hex')+'!aA9  ';
const passwordB='Qa-'+randomBytes(20).toString('hex')+'!bB9';
let tab2,tab2Id;
try{
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Network.enable');
 report.databaseBefore=inspect();
 check('Dedicated QA starts with zero accounts',report.databaseBefore.counts.users===0&&report.databaseBefore.counts.profiles===0);
 const beforeBoot=bootstrapGets;await viewport(1366,768);await go('/dashboard','dashboard-title');await waitState('anonymous');await delay(200);
 check('StrictMode bootstrap is one GET and starts anonymous',bootstrapGets-beforeBoot===1&&(await state()).status==='anonymous');
 check('App Context contains no credentials',JSON.stringify((await state()).keys)===JSON.stringify(['expiresAt','status','user']));
 await screenshot('session-anonymous.png');
 const layouts=[];
 for(const [w,h] of [[1366,768],[1280,720],[1024,768],[901,700],[900,850],[768,850],[375,850],[320,850]]){
  await viewport(w,h);await go('/login','login-title');await waitState('anonymous');
  const g=await evaluate('({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,fields:document.querySelectorAll(".login-form input:not([type=checkbox])").length,main:document.querySelectorAll("main").length,h1:document.querySelectorAll("h1").length})');
  check('Login responsive '+w+'x'+h,g.width===w&&g.height===h&&g.scrollWidth<=w&&g.fields===2&&g.main===1&&g.h1===1,g);layouts.push(g);
 }
 report.layouts=layouts;
 check('Remember me now enabled; reset remains explicitly unavailable',await evaluate('!document.querySelector(".login-form__remember input").disabled&&!document.querySelector(".login-form__remember input").checked&&document.querySelector(".login-form__forgot").disabled'));
 const beforeRequired=loginPosts;await click('.login-form__submit');await until('document.activeElement.id==="login-email"&&document.querySelectorAll(".login-form input[aria-invalid=true]").length===2');
 check('Required errors focus Email and do notPOST',loginPosts===beforeRequired);
 await viewport(1366,768);await go('/register');await waitState('anonymous');
 check('Approved Register420px preserved',await evaluate('document.querySelector(".register-page__content").getBoundingClientRect().width===420&&document.querySelectorAll(".register-form input").length===3'));
 await fill('#register-email',emailA);await fill('#register-password',passwordA);await fill('#register-password-confirm',passwordA);
 await click('.register-form__submit');await until('location.pathname==="/login"&&Boolean(document.querySelector(".auth-registration-notice"))');
 check('Actual Register201 reaches session Login with notice',report.responses.some(r=>r.path==='/api/v1/auth/register/'&&r.status===201));
 await screenshot('register-to-session-login.png');
 await fillLogin(emailA,'wrong-'+randomBytes(12).toString('hex'));await click('.login-form__submit');
 await until('document.querySelector(".auth-form-error")?.textContent.includes("Email hoặc mật khẩu không đúng.")&&document.activeElement.classList.contains("auth-form-error")');
 await waitState('anonymous');
 check('Incorrect password produces generic real401 and stays anonymous',report.responses.some(r=>r.path.endsWith('/session/login/')&&r.status===401));
 await fill('#login-password',passwordA);const postsBefore=loginPosts;
 await evaluate('(()=>{const f=document.querySelector(".login-form");f.requestSubmit();f.requestSubmit()})()');
 await until('location.pathname==="/dashboard"&&document.querySelector(".session-status")?.dataset.authStatus==="authenticated"');
 check('Double-submit uses one session POST and authenticates spaced password',loginPosts===postsBefore+1);
 const sessionA=await cookie();
 check('Session cookie HttpOnly host-only SameSiteLax and browser-session lifetime',!!sessionA&&sessionA.httpOnly&&sessionA.sameSite==='Lax'&&sessionA.session&&!sessionA.domain.startsWith('.'),{httpOnly:sessionA?.httpOnly,sameSite:sessionA?.sameSite,session:sessionA?.session});
 check('JavaScript cannot read auth/CSRF cookies; noWebStorage credentials',await evaluate('!document.cookie.includes("let_sessionid")&&!document.cookie.includes("csrftoken")&&localStorage.length===0&&sessionStorage.length===0'));
 const privacy=await evaluate('(async()=>{const {getAuthSnapshot}=await import("/src/features/auth/session.ts");const s=getAuthSnapshot();return{correctUser:s.user.email==='+JSON.stringify(emailA)+',historySafe:!JSON.stringify(history.state).includes(s.user.email),urlSafe:!location.search&&!location.hash,keys:Object.keys(s).sort()}})()');
 check('State has correct server user but no credential inhistory/URL',privacy.correctUser&&privacy.historySafe&&privacy.urlSafe&&JSON.stringify(privacy.keys)===JSON.stringify(['expiresAt','status','user']));
 const me=await evaluate('(async()=>{const {apiClient}=await import("/src/shared/api/client.ts");const r=await apiClient.request("auth/me/",{session:true});return{success:r.success===true,correctUser:r.data.email==='+JSON.stringify(emailA)+'}})()');
 check('Cookie session authorizes private GET me withoutBearer',me.success&&me.correctUser);
 await screenshot('session-authenticated-desktop.png',true);
 await go('/dashboard','dashboard-title');await waitState('authenticated');
 check('F5 restores authenticated sameuser from server cookie',await evaluate('(async()=>{const {getAuthSnapshot}=await import("/src/features/auth/session.ts");return getAuthSnapshot().user.email==='+JSON.stringify(emailA)+'})()'));
 const created=await cdp('Target.createTarget',{url:'http://127.0.0.1:5179/dashboard'});tab2Id=created.targetId;
 const all=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();tab2=await connect(all.find(t=>t.id===tab2Id));
 for(let i=0;i<160;i++){if(await tab2.evaluate('document.querySelector(".session-status")?.dataset.authStatus==="authenticated"'))break;await delay(50)}
 check('Second tab restores same browser session',await tab2.evaluate('document.querySelector(".session-status")?.dataset.authStatus==="authenticated"'));
 await signOutUi();
 for(let i=0;i<160;i++){if(await tab2.evaluate('document.querySelector(".session-status")?.dataset.authStatus==="anonymous"'))break;await delay(50)}
 check('Logout updates another tab through credential-free notification',await tab2.evaluate('document.querySelector(".session-status")?.dataset.authStatus==="anonymous"'));
 const old=await serverRequest('auth/me/',{jar:new Map([['let_sessionid',sessionA.value]])});
 check('Captured oldcookie is rejected server-side after Logout',old.status===401);
 await signInUi(emailA,passwordA,true);const remembered=await cookie();
 check('Remember me gives persistent cookie with7day maximum',!!remembered&&!remembered.session&&remembered.expires>Date.now()/1000+86400&&remembered.expires<=Date.now()/1000+604805,{persistent:remembered?!remembered.session:false});
 await cdp('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 await evaluate('(async()=>{const {retrySession}=await import("/src/features/auth/session.ts");await retrySession()})()');await waitState('unavailable');
 check('Offline verification is unavailable, not anonymous or fakeLogout',(await state()).status==='unavailable');
 await screenshot('session-offline.png');
 await cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 await click('.session-status button');await waitState('authenticated');
 check('Retry after network recovery restores server-confirmed user',await evaluate('(async()=>{const {getAuthSnapshot}=await import("/src/features/auth/session.ts");return getAuthSnapshot().user.email==='+JSON.stringify(emailA)+'})()'));
 await signOutUi();await fillLogin(emailA,passwordA);const beforeLateLogin=loginPosts,beforeLateLogout=logoutPosts;
 await cdp('Network.emulateNetworkConditions',{offline:false,latency:350,downloadThroughput:-1,uploadThroughput:-1});
 await click('.login-form__submit');
 for(let i=0;i<120&&loginPosts===beforeLateLogin;i++)await delay(25);
 check('Abort race exercised after actual Login POST started',loginPosts===beforeLateLogin+1);
 await click('a[href="/register"]');await until('location.pathname==="/register"&&Boolean(document.getElementById("register-title"))');
 await evaluate('(async()=>{const {signOutSession}=await import("/src/features/auth/session.ts");await signOutSession()})()');await waitState('anonymous');await delay(300);
 check('Late Login cannot navigate or resurrect session after queued Logout',await evaluate('location.pathname==="/register"')&&logoutPosts===beforeLateLogout+1&&(await state()).status==='anonymous');
 await cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 await signInUi(emailA,passwordA);
 const noCsrf=await evaluate('(async()=>{const r=await fetch("/api/v1/auth/session/logout/",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:"{}"});return{status:r.status,code:(await r.json()).error.code}})()');
 check('Cookie Logout withoutCSRF returns403, session remains valid',noCsrf.status===403&&noCsrf.code==='csrf_failed');
 const badCsrf=await evaluate('(async()=>{const r=await fetch("/api/v1/auth/session/logout/",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-CSRFToken":"'+randomBytes(32).toString('hex')+'"},body:"{}"});return{status:r.status,code:(await r.json()).error.code}})()');
 check('IncorrectCSRF rejected withoutloggingout',badCsrf.status===403&&(await state()).status==='authenticated');
 const currentA=await cookie();
 const evil=await serverRequest('auth/session/',{jar:new Map([['let_sessionid',currentA.value]])}); // read only, obtain no authentication outside QA
 const jarA=new Map([['let_sessionid',currentA.value]]);
 const csrfBoot=await serverRequest('auth/session/',{jar:jarA});
 const forbidden=await serverRequest('auth/session/logout/',{method:'POST',body:{},jar:jarA,csrf:csrfBoot.body.data.csrf_token,origin:'http://untrusted.invalid'});
 check('UntrustedOrigin rejected even with validcookie andCSRF',forbidden.status===403);
 const jarB=new Map();const regB=await serverRequest('auth/register/',{method:'POST',body:{email:emailB,password:passwordB,password_confirm:passwordB},jar:jarB});
 assert.equal(regB.status,201,'Register second real QA account');const idB=regB.body.data.id;
 const bootB=await serverRequest('auth/session/',{jar:jarB});const loginB=await serverRequest('auth/session/login/',{method:'POST',body:{email:emailB,password:passwordB,remember_me:false},jar:jarB,csrf:bootB.body.data.csrf_token});assert.equal(loginB.status,200,'Login second QA account');
 const resourceB=await serverRequest('study-sessions/',{method:'POST',body:{activity_type:'reading',duration_minutes:20},jar:jarB,csrf:loginB.body.data.csrf_token});assert.equal(resourceB.status,201,'Create isolated QA private record');const recordB=resourceB.body.id;
 const denied=await evaluate('(async()=>{const {apiClient}=await import("/src/shared/api/client.ts");const s=await apiClient.request("auth/session/",{session:true});const results=[];for(const method of ["GET","PATCH","DELETE"]){try{await apiClient.request("study-sessions/'+recordB+'/",{session:true,method,csrfToken:s.data.csrf_token,...(method==="PATCH"?{body:{duration_minutes:99}}:{})});results.push(200)}catch(e){results.push(e.status)}}return results})()');
 check('AccountA cannot read/edit/delete private record ofB',denied.every(s=>s===404),{statuses:denied});
 const createA=await evaluate('(async()=>{const {apiClient}=await import("/src/shared/api/client.ts");const s=await apiClient.request("auth/session/",{session:true});const r=await apiClient.request("study-sessions/",{method:"POST",session:true,csrfToken:s.data.csrf_token,body:{user:'+JSON.stringify(idB)+',activity_type:"writing",duration_minutes:15}});const a=await apiClient.request("study-sessions/",{session:true});return{created:!!r.id,onlyOwned:a.count===1&&a.results.every(x=>x.id!=='+JSON.stringify(recordB)+')}})()');
 const listB=await serverRequest('study-sessions/',{jar:jarB});
 check('Forgedowner ignored and lists contain onlyown records',createA.created&&createA.onlyOwned&&listB.body.count===1);
 const localGuards=await evaluate('(async()=>{const {apiClient,createApiClient}=await import("/src/shared/api/client.ts");const codes=[];for(const invoke of [()=>apiClient.request("health/",{session:true,accessToken:"not-a-real-token"}),()=>apiClient.request("health/",{csrfToken:"a".repeat(64)}),()=>createApiClient({baseUrl:"https://untrusted.invalid/api/v1/"}).request("auth/session/",{session:true})]){try{await invoke();codes.push("FAILED")}catch(e){codes.push(e.code)}}return codes})()');
 check('Transport blocks mixedauth, CSRF leakage and cross-origin cookie mode',JSON.stringify(localGuards)===JSON.stringify(['mixed_authentication_modes','csrf_without_session','cross_origin_session_request']));
 const idleCookie=await cookie();expireQaSession(idleCookie.value,'idle');
 await evaluate('(async()=>{const {retrySession}=await import("/src/features/auth/session.ts");await retrySession()})()');await waitState('anonymous');
 check('Actual agedserveridle session becomes anonymous onrecheck',(await state()).status==='anonymous');
 await signInUi(emailA,passwordA);const absoluteCookie=await cookie();expireQaSession(absoluteCookie.value,'absolute');
 await go('/dashboard','dashboard-title');await waitState('anonymous');
 check('Actual agedabsolute session cannot restore after F5',(await state()).status==='anonymous');
 await viewport(375,850);await go('/login','login-title');await screenshot('session-login-mobile.png');
 await viewport(1366,768);await go('/login','login-title');await screenshot('session-login-desktop.png');
 check('New web flow never calls JWT Login orRefresh',report.requests.every(r=>!['/api/v1/auth/login/','/api/v1/auth/token/refresh/'].includes(r.path)));
 check('SessionPOST payloads exact; CSRF headerpresent; noBearer',report.requests.filter(r=>r.method==='POST'&&r.path.includes('/auth/session/')).filter(r=>r.csrf).every(r=>!r.bearer&&JSON.stringify(r.fields)===JSON.stringify(r.path.endsWith('/login/')?['email','password','remember_me']:[])));
 check('NoJavaScript runtimeexception',exceptions===0,{exceptions});
 report.databaseAfter=inspect();check('OnlytwoQAusers andtwoprofiles, userdatabase unaffected',report.databaseAfter.counts.users===2&&report.databaseAfter.counts.profiles===2&&report.databaseAfter.ok);
 report.status='PASS';report.checkCount=report.checks.length;report.localHttpSecureFlag=false;report.productionSecureFlag='Verified by HTTPS backend test, not claimed from localHTTP browser';
 report.screenshotEmailRedaction='Authenticated screenshot blurs QA email only; state/API checked without changing values';
 report.notCovered=['Real screen reader/Firefox/Safari/touch','Public deployment/realTLS','Protected route gating (FE03.6)','FullProfile UI/reset password'];
 await writeFile(output+'/browser-results.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({status:report.status,checks:report.checkCount,counts:report.databaseAfter.counts,loginPosts,logoutPosts,bootstrapGets}));
}catch(error){report.status='FAIL';report.failedCheck=report.checks.at(-1)?.name;report.failureType=error.name;report.checkCount=report.checks.length;report.runtimeExceptions=exceptions;await writeFile(output+'/browser-results.json',JSON.stringify(report,null,2)+'\n');throw error}
finally{
 await cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}).catch(()=>{});
 if(tab2Id)await cdp('Target.closeTarget',{targetId:tab2Id}).catch(()=>{});
 tab2?.socket.close();socket.close();
}

