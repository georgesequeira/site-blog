/* The simulation playground and its guessing game. A fluid-queue model: queue change = admitted requests minus capacity. */
(function(){
'use strict';
const $=s=>document.querySelector(s), canvas=$('#visual');
if(!canvas)return;
const ctx=canvas.getContext('2d'), root=canvas.closest('.play');
const REDUCE=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* one place to change the palette */
const INK='#000', MUTED='#555', LINE='#cfcfcf', ACCENT='#000', WARN='#000';
const state={view:0,mode:'none',traffic:20,service:10,q:24,base:24,t:0,phase:0,fast:1,paused:matchMedia('(prefers-reduced-motion: reduce)').matches,dropped:0,baseDropped:0,history:[24],baseHistory:[24],sample:0,strain:0,down:false};
const copy=[['OBSERVE / CHANGE / WATCH','A small change. A different future.','Watch requests move through a system. Change what happens next.','Solid = live history · dashed = forecast'],['ONE PRESENT / THREE POSSIBILITIES','The future is still a choice.','Compare three forecasts from the same current state. Select a path to apply it.','Each branch starts from the current queue · forecast horizon: 30 s'],['SAME TRAFFIC / DIFFERENT DECISIONS','What if you changed one thing?','An untouched system and your intervention, running side by side.','Both worlds share the same traffic and worker settings']];
function rates(mode){let arrival=state.traffic,capacity=state.service;if(mode==='worker')capacity*=2;if(mode==='limit')arrival=Math.min(arrival,capacity*.8);return{arrival,capacity,delta:arrival-capacity};}
function stepQueue(q,delta,dt){const raw=q+delta*dt;return{q:Math.max(0,Math.min(100,raw)),dropped:Math.max(0,raw-100)};}
/* The database is the part nobody scaled. It accepts DB_LIMIT writes a second. Push more than that and strain builds;
   at DB_MAX it falls over, the workers have nowhere to write, and it stays down until the load offered to it is back under the limit. */
const DB_LIMIT=18, DB_MAX=40, DB_RECOVER=8;
function throughput(q,mode,down){const r=rates(mode);return down?0:(q>0?r.capacity:Math.min(r.arrival,r.capacity));}
function step(sys,mode,dt){const r=rates(mode);
  if(sys.down){if(r.capacity<=DB_LIMIT){sys.strain=Math.max(0,sys.strain-DB_RECOVER*dt);if(sys.strain<=0)sys.down=false;}}
  const thru=throughput(sys.q,mode,sys.down);
  if(!sys.down){sys.strain=Math.max(0,Math.min(DB_MAX,sys.strain+(thru-DB_LIMIT)*dt));if(sys.strain>=DB_MAX)sys.down=true;}
  const raw=sys.q+(r.arrival-thru)*dt;sys.q=Math.max(0,Math.min(100,raw));sys.dropped=(sys.dropped||0)+Math.max(0,raw-100);return sys;}
const CLEAN={strain:0,down:false};
/* Thirty simulated seconds from a starting point: queue depth each second, and when anything breaks. */
function project(q,mode,from){from=from||state;const sys={q,strain:from.strain,down:from.down,dropped:0},qs=[q];let dbAt=sys.down?0:null,overAt=null;
  for(let i=1;i<=120;i++){step(sys,mode,.25);if(dbAt===null&&sys.down)dbAt=i*.25;if(overAt===null&&sys.dropped>0)overAt=i*.25;if(i%4===0)qs.push(sys.q);}
  return{qs,dbAt,overAt,end:sys.q};}
function forecast(q,mode,seconds=30,from){return project(q,mode,from).qs[Math.round(seconds)];}
function outcome(q,mode,from){const P=project(q,mode,from);
  if(P.dbAt===0)return rates(mode).capacity>DB_LIMIT?'Database is down':'Database recovering';
  if(P.dbAt!==null)return 'Database falls over in '+P.dbAt.toFixed(0)+' s';
  if(P.overAt!==null)return 'Overflow in '+P.overAt.toFixed(0)+' s';
  return P.end>q+.5?'Queue grows':P.end<q-.5?'Queue drains':'Queue holds';}
function line(x1,y1,x2,y2,color=LINE,width=1,dash=[]){ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([]);}
function text(s,x,y,size=13,color=MUTED,align='left'){ctx.fillStyle=color;ctx.font=size+'px ui-monospace, Menlo, Consolas, monospace';ctx.textAlign=align;ctx.fillText(s,x,y);}
function dot(x,y,r=3,color=INK){ctx.beginPath();ctx.fillStyle=color;ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
function path(points,color=INK,width=1.5,dash=[]){ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();ctx.setLineDash([]);}
function particles(a,b,seed=0,color=INK,density=1){const n=Math.max(2,Math.round(state.traffic*.45*density));for(let i=0;i<n;i++){let f=((state.phase*.13+i/n+seed)%1);dot(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,2.5,color);}}
function edge(a,b,active=true,color=INK,density=1){line(...a,...b,active?LINE:'#ebebeb');if(active)particles(a,b,.13,color,density);}
function node(x,y,label,active=true){ctx.fillStyle=active?INK:'#bdbdbd';ctx.fillRect(x-6,y-6,12,12);text(label,x,y+29,13,active?INK:MUTED,'center');}
function queue(x,y,q){ctx.strokeStyle=q>=99?WARN:INK;ctx.lineWidth=1;ctx.strokeRect(x-11,y-35,22,70);for(let i=0;i<Math.round(q/10);i++)dot(x,y+28-i*6,2.5,q>=99?WARN:INK);}
function database(x,y,q,mode,sys){const thru=throughput(q,mode,sys.down),over=thru>DB_LIMIT;
  if(sys.down){ctx.fillStyle='#fff';ctx.fillRect(x-7,y-7,14,14);ctx.strokeStyle=INK;ctx.lineWidth=1.5;ctx.strokeRect(x-7,y-7,14,14);line(x-7,y-7,x+7,y+7,INK,1.5);line(x+7,y-7,x-7,y+7,INK,1.5);text('database down',x,y+29,13,INK,'center');text(rates(mode).capacity>DB_LIMIT?'stays down under this load':'recovering',x,y+46,11,MUTED,'center');}
  else{node(x,y,'database');text(Math.round(thru)+' / '+DB_LIMIT+' writes/s',x,y+46,11,over?INK:MUTED,'center');}
  /* strain gauge */
  const w=56,f=sys.strain/DB_MAX;ctx.strokeStyle=INK;ctx.lineWidth=1;ctx.strokeRect(x-w/2,y-30,w,6);ctx.fillStyle=INK;ctx.fillRect(x-w/2,y-30,w*f,6);text(sys.down?'fell over':over?'over its limit':f>0?'recovering':'healthy',x,y-38,11,over||sys.down?INK:MUTED,'center');}
function network(x,y,w,q,mode,sys){sys=sys||state;const xs=[x,x+w*.22,x+w*.47,x+w*.72,x+w];const r=rates(mode),thru=throughput(q,mode,sys.down),flow=Math.min(1,thru/state.traffic);
  for(let i=0;i<4;i++)edge([xs[i],y],[xs[i+1],y],i<2||!sys.down,INK,i<2?1:flow);
  node(xs[0],y,'gateway');node(xs[1],y,'api');queue(xs[2],y,q);text('queue',xs[2],y+57,13,INK,'center');node(xs[3],y,'worker',!sys.down);
  if(mode==='worker'){edge([xs[2],y],[xs[3],y-65],!sys.down,ACCENT);edge([xs[3],y-65],[xs[4],y],!sys.down,ACCENT);ctx.fillStyle=sys.down?'#bdbdbd':ACCENT;ctx.fillRect(xs[3]-6,y-71,12,12);text('+ worker',xs[3],y-83,12,sys.down?MUTED:ACCENT,'center');}
  database(xs[4],y,q,mode,sys);
  if(mode==='limit'){line(xs[0]+40,y-14,xs[0]+40,y+14,ACCENT,2);text('admission limit',xs[0]+40,y-28,11,ACCENT,'center');}
  const d=r.arrival-thru;text(q>=99?'at capacity':d>0?'building':q>0?'draining':'clear',xs[2],y-51,12,q>=99?WARN:MUTED,'center');}
function chart(x,y,w,h,history,q,mode,baseline=false,from){const mid=x+w*.48, yy=v=>y+h-v/110*h;line(x,y+h,x+w,y+h);line(x,yy(100),x+w,yy(100),MUTED,1,[2,5]);text('capacity',x+4,yy(100)-8,11);line(mid,y,mid,y+h,LINE,1,[3,5]);text('now',mid,y+h+20,11,MUTED,'center');text('+30 s',x+w,y+h+20,11,MUTED,'right');text('recent history',x,y+h+20,11);let hist=history.slice(-121), pts=hist.map((v,i)=>[mid-(hist.length-1-i)*(mid-x)/120,yy(v)]);path(pts,INK,1.6);const P=project(q,mode,from),pred=P.qs.map((v,s)=>[mid+s/30*(w*.52),yy(v)]);path(pred,mode==='none'?INK:ACCENT,1.5,[4,4]);if(P.dbAt!==null&&P.dbAt>0){const fx=mid+P.dbAt/30*(w*.52);line(fx,y,fx,y+h,INK,1,[1,3]);text('database falls over',fx+6,y+10,11,INK);}if(baseline&&mode!=='none'){path(project(q,'none',from).qs.map((v,s)=>[mid+s/30*(w*.52),yy(v)]),'#a8a8a8',1,[2,5]);}dot(mid,yy(q),3);}
function drawNetwork(){text('LIVE SYSTEM',55,28,12);text('FORECAST / 30 SECONDS',1145,28,12,MUTED,'right');network(110,135,960,state.q,state.mode);text('QUEUE DEPTH',55,267,12);text(outcome(state.q,state.mode),1145,267,13,rates(state.mode).delta>0?WARN:ACCENT,'right');chart(55,289,1090,120,state.history,state.q,state.mode,true);}
function curve(s,e){ctx.beginPath();ctx.moveTo(...s);ctx.bezierCurveTo(s[0]+170,s[1],e[0]-170,e[1],...e);ctx.stroke();}
function bezier(t,s,e){const u=1-t;return[u*u*u*s[0]+3*u*u*t*(s[0]+170)+3*u*t*t*(e[0]-170)+t*t*t*e[0],u*u*u*s[1]+3*u*u*t*s[1]+3*u*t*t*e[1]+t*t*t*e[1]];}
function drawFutures(){const start=[300,225],endX=805;queue(140,225,state.q);text('PRESENT',140,141,12,MUTED,'center');text(Math.round(state.q)+' queued',140,295,14,INK,'center');edge([155,225],start);dot(...start,5);['none','worker','limit'].forEach((m,i)=>{const y=80+i*145,selected=state.mode===m,end=[endX,y],color=selected?ACCENT:'#b0b0b0';ctx.strokeStyle=color;ctx.lineWidth=selected?2:1;curve(start,end);for(let j=0;j<5;j++){let p=bezier((state.phase*.1+j/5)%1,start,end);dot(...p,selected?3:2,color);}dot(...end,selected?5:3,color);text(['No change','Add worker','Limit traffic'][i],endX+30,y-17,18,selected?INK:MUTED);text(outcome(state.q,m),endX+30,y+9,13,selected?ACCENT:MUTED);const fq=forecast(state.q,m);line(endX+30,y+33,endX+230,y+33,LINE,3);line(endX+30,y+33,endX+30+fq*2,y+33,selected?ACCENT:'#b0b0b0',3);text(Math.round(fq)+' / 100 at +30 s',endX+30,y+57,11);});text('Select an intervention below to follow that future.',55,445,12);}
function drawParallel(){line(600,22,600,432);text('WITHOUT INTERVENTION',45,29,12);text('YOUR SYSTEM',645,29,12,ACCENT);network(60,151,470,state.base,'none',CLEAN);network(660,151,470,state.q,state.mode);text(Math.round(state.base)+' queued / '+Math.floor(state.baseDropped)+' dropped',45,255,13,state.base>=99?WARN:MUTED);text(Math.round(state.q)+' queued / '+Math.floor(state.dropped)+' dropped',645,255,13,state.q>=99?WARN:ACCENT);chart(45,282,510,120,state.baseHistory,state.base,'none',false,CLEAN);chart(645,282,510,120,state.history,state.q,state.mode);}
/* Phones use their actual CSS width, not a horizontally clipped desktop drawing. */
let mobile=false,drawWidth=1200,drawHeight=460;
function mobileText(s,x,y,width,size=12,color=MUTED){
  ctx.font=size+'px ui-monospace, Menlo, Consolas, monospace';
  let row='',lineY=y;for(const word of s.split(' ')){const next=row?row+' '+word:word;if(row&&ctx.measureText(next).width>width){text(row,x,lineY,size,color);row=word;lineY+=18;}else row=next;}if(row)text(row,x,lineY,size,color);
}
function mobileChart(y,q,mode,history,from){
  const x=8,w=drawWidth-16,h=88,mid=x+w*.44,yy=v=>y+h-v/110*h;
  line(x,y+h,x+w,y+h);line(x,yy(100),x+w,yy(100),MUTED,1,[2,5]);text('capacity',x,yy(100)-8,12);
  line(mid,y,mid,y+h,LINE,1,[3,5]);
  const hist=history.slice(-121);path(hist.map((v,i)=>[mid-(hist.length-1-i)*(mid-x)/120,yy(v)]),INK,1.6);
  const P=project(q,mode,from);path(P.qs.map((v,i)=>[mid+i/30*(x+w-mid),yy(v)]),INK,1.5,[4,4]);dot(mid,yy(q),3);
  text('history',x,y+h+22,12);text('now',mid,y+h+22,12,MUTED,'center');text('+30 s',x+w,y+h+22,12,MUTED,'right');
}
function drawMobileNetwork(){
  const x=38,right=drawWidth-40,ys=[48,104,184,276,364],r=rates(state.mode),thru=throughput(state.q,state.mode,state.down);
  text('LIVE SYSTEM',8,15,12);
  for(let i=0;i<4;i++)edge([x,ys[i]],[x,ys[i+1]],i<2||!state.down);
  [0,1,3].forEach(i=>{ctx.fillStyle=i===3&&state.down?'#bdbdbd':INK;ctx.fillRect(x-6,ys[i]-6,12,12);text(['gateway','api','','worker'][i],x+28,ys[i]+5,14,INK);});
  queue(x,ys[2],state.q);text('queue',x+28,ys[2]-8,14,INK);text(Math.round(state.q)+' / 100 waiting',x+28,ys[2]+13,12);
  if(state.mode==='worker'){edge([x,ys[2]],[right,ys[3]],!state.down);edge([right,ys[3]],[x,ys[4]],!state.down);ctx.fillStyle=INK;ctx.fillRect(right-6,ys[3]-6,12,12);text('+ worker',right,ys[3]-20,12,INK,'right');}
  if(state.mode==='limit')text('admitting '+r.arrival.toFixed(1)+'/s',x+28,ys[1]+27,12);
  ctx.strokeStyle=INK;ctx.strokeRect(x-7,ys[4]-7,14,14);if(state.down){line(x-7,ys[4]-7,x+7,ys[4]+7,INK);line(x+7,ys[4]-7,x-7,ys[4]+7,INK);}
  text(state.down?'database down':'database',x+28,ys[4]+4,14,INK);
  text(Math.round(thru)+' / '+DB_LIMIT+' writes/s',x+28,ys[4]+25,12);
  mobileText(outcome(state.q,state.mode),8,430,drawWidth-16,13,INK);
  mobileChart(478,state.q,state.mode,state.history);
}
function drawMobileFutures(){
  text('ONE PRESENT / THREE FUTURES',8,22,12);text(Math.round(state.q)+' requests waiting now',8,52,14,INK);
  ['none','worker','limit'].forEach((m,i)=>{const y=105+i*160,chosen=m===state.mode,color=chosen?INK:MUTED;
    line(8,y-18,drawWidth-8,y-18);dot(14,y+5,chosen?4:2,color);text(['No change','Add worker','Limit traffic'][i],28,y+9,16,color);
    edge([14,y+27],[14,y+111],true,color);mobileText(outcome(state.q,m),28,y+40,drawWidth-40,12,color);
    const f=forecast(state.q,m);line(28,y+87,drawWidth-8,y+87,LINE,3);line(28,y+87,28+(drawWidth-36)*f/100,y+87,color,3);text(Math.round(f)+' / 100 at +30 s',28,y+111,12,color);
  });
}
function drawMobileParallel(){
  [{title:'WITHOUT INTERVENTION',q:state.base,mode:'none',history:state.baseHistory,from:CLEAN,dropped:state.baseDropped},{title:'YOUR SYSTEM',q:state.q,mode:state.mode,history:state.history,from:state,dropped:state.dropped}].forEach((p,i)=>{
    const y=18+i*300;text(p.title,8,y,12,INK);text(Math.round(p.q)+' queued / '+Math.floor(p.dropped)+' dropped',8,y+30,13,INK);mobileText(outcome(p.q,p.mode,p.from),8,y+58,drawWidth-16,12);mobileChart(y+112,p.q,p.mode,p.history,p.from);if(i===0)line(8,285,drawWidth-8,285);
  });
}
function draw(){const scale=canvas.width/drawWidth;ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,drawWidth,drawHeight);if(mobile&&!game.active)[drawMobileNetwork,drawMobileFutures,drawMobileParallel][state.view]();else if(game.active&&!game.revealed)drawChallenge();else if(game.active)drawNetwork();else [drawNetwork,drawFutures,drawParallel][state.view]();}
function resize(){mobile=window.innerWidth<=760&&!game.active;drawWidth=mobile?Math.max(240,canvas.parentElement.clientWidth):1200;drawHeight=mobile?620:460;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(drawWidth*dpr);canvas.height=Math.round(drawHeight*dpr);canvas.style.aspectRatio=drawWidth+' / '+drawHeight;draw();}window.addEventListener('resize',resize);
let lastSummary='';function updateUI(){ $('#queue-value').textContent=Math.round(state.q)+' / 100';$('#clock').textContent='t + '+state.t.toFixed(1).padStart(4,'0')+' s';$('#run-state').textContent=state.paused?'Paused':'Running';$('#pause').textContent=state.paused?'Play':'Pause';$('#traffic-value').textContent=state.traffic+' req/s';$('#service-value').textContent=state.service+' req/s';const r=rates(state.mode);$('#effect').textContent=state.mode==='worker'?'Two workers · '+r.capacity+' req/s total capacity. The database accepts '+DB_LIMIT+'.':state.mode==='limit'?'Admitting '+r.arrival.toFixed(1)+' req/s · rejecting '+(state.traffic-r.arrival).toFixed(1)+' req/s.':'One worker · all incoming traffic admitted.';const summary=outcome(state.q,state.mode)+'. '+Math.floor(state.dropped)+' requests dropped so far.';if(summary!==lastSummary){$('#summary').textContent=summary;lastSummary=summary;}}
function chooseMode(mode){state.mode=mode;document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));updateUI();draw();}
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{state.view=Number(b.dataset.view);document.querySelectorAll('[data-view]').forEach(v=>v.setAttribute('aria-pressed',String(v===b)));const c=copy[state.view];$('#eyebrow').textContent=c[0];$('#title').textContent=c[1];$('#description').textContent=c[2];$('#figure-note').textContent=c[3];draw();}));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>chooseMode(b.dataset.mode)));
['traffic','service'].forEach(key=>$('#'+key).addEventListener('input',e=>{state[key]=Number(e.target.value);updateUI();draw();}));
function togglePause(){state.paused=!state.paused;updateUI();}$('#pause').addEventListener('click',togglePause);
$('#reset').addEventListener('click',()=>{Object.assign(state,{traffic:20,service:10,q:24,base:24,t:0,phase:0,dropped:0,baseDropped:0,history:[24],baseHistory:[24],sample:0,strain:0,down:false});$('#traffic').value=20;$('#service').value=10;chooseMode('none');});

const rounds=[
{q:50,traffic:12,service:10,mode:'none',context:'50 requests are waiting. 12 arrive each second; one worker processes 10. The queue holds 100.',explain:'Two extra requests accumulate each second. The queue fills after 25 seconds, then drops 10 requests before the 30-second mark.'},
{q:60,traffic:14,service:9,mode:'worker',context:'60 requests are waiting. 14 arrive each second. You add a second worker; each processes 9 per second. The database accepts 18 writes per second.',explain:'Two workers process 18 requests per second. That drains the backlog at 4 per second, so the queue empties after 15 seconds. 18 is exactly what the database accepts, so it holds.'},
{q:42,traffic:10,service:10,mode:'none',context:'42 requests are waiting. 10 arrive each second; one worker processes 10.',explain:'Arrivals exactly match processing capacity. The existing backlog stays at 42: no overflow, but no recovery either.'},
{q:80,traffic:20,service:10,mode:'limit',context:'80 requests are waiting. 20 arrive each second. The traffic limiter admits only 8 per second; the worker processes 10.',explain:'The queue falls by 2 requests per second, reaching 20 after 30 seconds. But 12 incoming requests per second are rejected: protecting the queue has a cost.'},
{q:90,traffic:3,service:16,mode:'worker',context:'90 requests are waiting. 3 arrive each second. You add a second worker; each processes 16 per second. The database accepts 18 writes per second.',explain:'Two workers push 32 writes per second at a database that accepts 18. It falls over in about 3 seconds, nothing gets processed after that, and the queue climbs back to nearly 90. The fix moved the failure downstream.'}
];
const game={active:false,revealed:false,index:0,score:0,results:[],pending:null};
function meta(){return 'ROUND '+(game.index+1)+' / '+rounds.length+'   '+rounds.map((_,i)=>i<game.results.length?(game.results[i]?'\u25CF':'\u00D7'):'\u25CB').join(' ')+'   SCORE '+game.score;}
function expectedAnswer(r){const old={traffic:state.traffic,service:state.service};state.traffic=r.traffic;state.service=r.service;const raw=r.q+rates(r.mode).delta*30,P=project(r.q,r.mode,CLEAN);Object.assign(state,old);return P.dbAt!==null?'db':raw>100?'overflow':raw<=0?'empty':'holds';}
function drawChallenge(){text('OBSERVE THE SYSTEM / FORECAST HIDDEN',55,30,12);network(110,180,960,state.q,state.mode);text(state.traffic+' requests / second',110,100,14,INK);const r=rates(state.mode);text(r.capacity+' processed / second',832,100,14,INK,'center');text('Starting queue: '+state.q+' of 100',600,310,19,INK,'center');text('The database accepts '+DB_LIMIT+' writes / second',600,340,14,MUTED,'center');text('Make your prediction above. Then reveal the outcome.',600,380,14,MUTED,'center');}
function setGameLocks(locked){document.querySelectorAll('.controls button,.controls input').forEach(e=>e.disabled=locked);}
function loadRound(){const r=rounds[game.index];game.revealed=false;Object.assign(state,{q:r.q,base:r.q,traffic:r.traffic,service:r.service,t:0,phase:0,paused:true,dropped:0,baseDropped:0,history:[r.q],baseHistory:[r.q],sample:0,strain:0,down:false});$('#traffic').value=r.traffic;$('#service').value=r.service;chooseMode(r.mode);$('#game-meta').textContent=meta();$('#game-context').textContent=r.context;$('#game-feedback').textContent='';$('#next-round').hidden=true;$('#explore-round').hidden=true;$('#clock').textContent='Forecast hidden';document.querySelectorAll('[data-answer]').forEach(b=>{b.disabled=false;b.classList.remove('correct','wrong');});$('#game-question').focus();draw();}
function startGame(){game.active=true;game.index=0;game.score=0;game.results=[];game.pending=null;state.fast=1;root.classList.add('guessing');$('#game-panel').hidden=false;$('#start-game').textContent='Restart challenge';setGameLocks(true);loadRound();}
function exitGame(){game.active=false;game.revealed=false;game.pending=null;state.fast=1;root.classList.remove('guessing');$('#game-panel').hidden=true;$('#start-game').textContent='Play guessing game';setGameLocks(false);state.paused=matchMedia('(prefers-reduced-motion: reduce)').matches;updateUI();draw();$('#start-game').focus();}
/* The guessing game is switched off on the home page: its controls are only wired up when its markup is present. */
const HAS_GAME=!!$('#start-game');
if(HAS_GAME){$('#start-game').addEventListener('click',startGame);$('#exit-game').addEventListener('click',exitGame);$('#explore-round').addEventListener('click',exitGame);}
/* After a guess, the next 30 seconds play out at speed; the verdict comes when they have. */
function finishReveal(){const p=game.pending;game.pending=null;state.paused=true;state.fast=1;game.results.push(p.correct);$('#game-feedback').textContent=(p.correct?'Correct. ':'Not quite. ')+p.explain;$('#game-meta').textContent=meta();document.querySelectorAll('[data-answer]').forEach(el=>{el.classList.toggle('correct',el.dataset.answer===p.answer);el.classList.toggle('wrong',el===p.picked&&!p.correct);});$('#next-round').hidden=false;$('#next-round').textContent=game.index===rounds.length-1?'Finish \u00B7 '+game.score+' / '+rounds.length:'Next round';$('#explore-round').hidden=false;updateUI();draw();$('#next-round').focus();}
document.querySelectorAll('[data-answer]').forEach(b=>b.addEventListener('click',()=>{if(!game.active||game.revealed)return;game.revealed=true;const r=rounds[game.index],answer=expectedAnswer(r),correct=b.dataset.answer===answer;if(correct)game.score++;document.querySelectorAll('[data-answer]').forEach(el=>{el.disabled=true;el.classList.toggle('picked',el===b);});game.pending={correct,answer,picked:b,explain:r.explain};$('#game-feedback').textContent='Watching the next 30 seconds\u2026';state.t=0;if(REDUCE){for(let s=0;s<120;s++){step(state,state.mode,.25);state.history.push(state.q);}state.t=30;finishReveal();}else{state.fast=7;state.paused=false;draw();}}));
if(HAS_GAME)$('#next-round').addEventListener('click',()=>{if(game.index===rounds.length-1){exitGame();$('#game-feedback').textContent='';$('#game-bar-result')?.remove();const result=document.createElement('span');result.id='game-bar-result';result.textContent='Your score: '+game.score+' / '+rounds.length+'. Explore the interventions below or play again.';$('.game-bar p').replaceChildren(result);}else{game.index++;loadRound();}});
let last=0,uiTime=0;
function tick(now){
  const raw=last?Math.min((now-last)/1000,.05):0;last=now;
  if(!state.paused&&!document.hidden){
    let dt=raw*(state.fast||1);
    if(game.pending&&state.t+dt>30)dt=30-state.t;
    state.t+=dt;state.phase+=raw*(state.fast>1?3:1);
    step(state,state.mode,dt);const b=stepQueue(state.base,rates('none').delta,dt);
    state.base=b.q;state.baseDropped+=b.dropped;state.sample+=dt;
    if(state.sample>=.25){state.sample=0;state.history.push(state.q);state.baseHistory.push(state.base);if(state.history.length>121){state.history.shift();state.baseHistory.shift();}}
    draw();
    if(game.pending&&state.t>=30-1e-6)finishReveal();
  }
  if(now-uiTime>200){updateUI();uiTime=now;}
  requestAnimationFrame(tick);
}
resize();updateUI();requestAnimationFrame(tick);
/* Hold the clock until the simulation is first scrolled into view, so nobody arrives to a system that has already failed. */
if(!REDUCE&&'IntersectionObserver' in window){state.paused=true;updateUI();const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();state.paused=false;updateUI();}},{threshold:.1});io.observe(canvas.parentElement);}
})();
