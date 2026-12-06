
(function(){
'use strict';
var CFG=window.TM_ESTIMATOR||{};
/* Settings live in window.TM_ESTIMATOR on estimator.html. */
var ENDPOINT=CFG.endpoint||'';
var RATE_EDIT=!!CFG.allowRateEdit;
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var num=function(v,min,max){var n=parseFloat(v);if(!isFinite(n))return 0;if(min!=null&&n<min)n=min;if(max!=null&&n>max)n=max;return n};
var fmt=function(n){n=Math.round(n*10)/10;return Number.isInteger(n)?String(n):n.toFixed(1)};
var SK='technimonk-client-estimator-v1';
function nextMonday(){var d=new Date();d.setHours(0,0,0,0);var add=(8-d.getDay())%7||7;d.setDate(d.getDate()+add);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}

var SYS=[
 {key:'erp',name:'ERP',hint:'Materials, orders, inventory',sugg:['SAP S/4HANA','SAP ECC','Oracle ERP Cloud','Microsoft Dynamics 365','Infor']},
 {key:'lims',name:'LIMS',hint:'Lab results, sampling, release testing',sugg:['LabWare','STARLIMS','Thermo SampleManager','LabVantage','Waters NuGenesis']},
 {key:'qms',name:'QMS',hint:'Deviations, CAPA, change control',sugg:['Veeva Vault QMS','TrackWise','MasterControl','ETQ Reliance']},
 {key:'lms',name:'LMS',hint:'Operator training and qualification',sugg:['Veeva Vault Training','Cornerstone','SAP SuccessFactors','MasterControl Training']},
 {key:'wms',name:'WMS',hint:'Warehouse and material movements',sugg:['SAP EWM','Manhattan','Körber','Blue Yonder']},
 {key:'tt',name:'Track and trace, serialization',hint:'Packaging serial numbers and aggregation',sugg:['TraceLink','Systech','Antares Vision','rfxcel','Optel']},
 {key:'eq',name:'Equipment and automation',hint:'Balances, SCADA, PLC, historian',added:true,sugg:['Siemens WinCC','Rockwell FactoryTalk','Ignition','AVEVA PI','Mettler Toledo']},
 {key:'dms',name:'Document management',hint:'SOPs, specifications, controlled documents',added:true,sugg:['Veeva Vault','OpenText Documentum','SharePoint','MasterControl Documents']}
];
var FORMS=[['OSD','Oral Solid Dosage (OSD)'],['Injectable','Injectable'],['Biotech','Biotech']];
var PH=[{k:'mob',n:'Mobilize'},{k:'des',n:'Design'},{k:'bld',n:'Build'},{k:'tst',n:'Test'},{k:'go',n:'Go-live'},{k:'rol',n:'Rollout'}];
var PHN={};PH.forEach(function(p){PHN[p.k]=p.n});
var OWN={A:'Functional consultants',B:'MBR designers',C:'Integration engineers',D:'Validation specialists',PM:'Project manager',CU:'Customer team',F:'Consultants and customer QA'};

/* Technimonk planning baselines per MES platform (man-days). Indicative and editable; calibrate with your own project actuals. */
var MES=[
 {key:'apprentice',name:'Apprentice',short:'Apprentice',cls:'Cloud-native eBR platform',ref:[4,8],native:[],
  rates:{training:5,fitgap:10,ifDisc:5,master:5,recipe:9,ifInt:10,sat:5,golive:30,validation:20},
  pub:'No public duration published. Baseline reflects configuration-led delivery.',
  note:'Lean, configuration-led delivery. Short design phase, modest validation load.'},
 {key:'pasx',name:'Körber PAS-X (Werum)',short:'PAS-X',cls:'Enterprise pharma MES',ref:[8,16],native:['erp'],
  rates:{training:15,fitgap:25,ifDisc:8,master:20,recipe:18,ifInt:15,sat:10,golive:45,validation:40},
  pub:'Public cases: Unigen went live about 4 months after the Fit phase using preconfigured content packages. Dexa Medica, one site, 10 months. A top-5 pharma ran 52 sites in 2 years with a central factory model.',
  note:'Enterprise, template-based platform. Plan more design, master data and validation effort, and reuse a site template across lines and sites.'},
 {key:'pharmasuite',name:'Rockwell PharmaSuite',short:'PharmaSuite',cls:'Recipe-based eBR on FactoryTalk',ref:[8,14],native:['eq'],
  rates:{training:10,fitgap:20,ifDisc:6,master:15,recipe:15,ifInt:12,sat:8,golive:40,validation:30},
  pub:'Public case: a first MES at one division with 10 complex recipes (duration not published).',
  note:'Recipe-based MBR design with close Rockwell automation integration, so equipment interfaces are lighter.'},
 {key:'opcenter',name:'Siemens Opcenter Execution Pharma (SIMATIC IT)',short:'Opcenter',cls:'Pharma eBR and MES',ref:[8,16],native:['eq'],
  rates:{training:12,fitgap:22,ifDisc:7,master:15,recipe:16,ifInt:13,sat:8,golive:40,validation:32},
  note:'Broad MES scope with strong Siemens automation fit. Allow solid design and validation effort.'},
 {key:'syncade',name:'Emerson Syncade',short:'Syncade',cls:'Process MES with DeltaV fit',ref:[6,12],native:['eq'],
  rates:{training:8,fitgap:15,ifDisc:6,master:12,recipe:13,ifInt:12,sat:6,golive:35,validation:25},
  note:'Process-industry MES that pairs closely with DeltaV, so equipment integration is lighter.'},
 {key:'aveva',name:'AVEVA MES',short:'AVEVA',cls:'Configurable MES on System Platform',ref:[6,12],native:['eq'],
  rates:{training:8,fitgap:15,ifDisc:6,master:12,recipe:12,ifInt:12,sat:6,golive:32,validation:24},
  note:'Configurable platform. Pharma content and eBR templates usually need more design than a dedicated pharma MES.'},
 {key:'sapdm',name:'SAP Digital Manufacturing',short:'SAP DM',cls:'ERP-aligned MES',ref:[6,12],native:['erp'],
  rates:{training:8,fitgap:16,ifDisc:6,master:12,recipe:12,ifInt:10,sat:6,golive:32,validation:24},
  note:'Best fit where SAP is the ERP. Plan extra effort for pharma batch record content.'},
 {key:'apriso',name:'Dassault DELMIA Apriso',short:'Apriso',cls:'Global manufacturing MES',ref:[8,16],native:[],
  rates:{training:10,fitgap:20,ifDisc:7,master:15,recipe:15,ifInt:13,sat:8,golive:38,validation:28},
  note:'Global, multi-site capable platform. Plan for a larger design and rollout model.'},
 {key:'mastercontrol',name:'MasterControl Manufacturing Excellence',short:'MasterControl',cls:'Quality-led eBR',ref:[5,10],native:['qms','dms'],
  rates:{training:6,fitgap:12,ifDisc:5,master:8,recipe:10,ifInt:10,sat:5,golive:28,validation:20},
  note:'Quality-led eBR. Integration with MasterControl QMS and document control is lighter.'},
 {key:'tulip',name:'Tulip',short:'Tulip',cls:'No-code frontline operations platform',ref:[3,6],native:[],
  rates:{training:4,fitgap:8,ifDisc:4,master:4,recipe:6,ifInt:8,sat:4,golive:24,validation:16},
  note:'No-code apps built by the site team. Fast build, but validation of each app still needs planning.'},
 {key:'other',name:'Other / not listed',short:'the platform',cls:'Generic baseline',ref:[6,12],native:[],
  rates:{training:8,fitgap:15,ifDisc:6,master:10,recipe:14,ifInt:12,sat:6,golive:35,validation:25},
  note:'Generic baseline. Edit the rates on the estimate screen to match the platform.'}
];

function otherRow(){return {key:'other'+Math.random().toString(36).slice(2,7),name:'',status:'none',vendor:'',version:'',req:false,other:true}}
function baseSystems(){return SYS.map(function(y){return {key:y.key,name:y.name,status:'none',vendor:'',version:'',req:false,other:false}})}
function defaultState(){
  var st={sample:true,forms:['OSD'],products:12,batches:450,complexity:'standard',reuse:30,mbrs:10,systems:baseSystems(),
    mes:'pasx',customer:'',site:'',preparedBy:'',overrides:{},lastRef:'',
    pmPct:10,contPct:10,
    plan:{start:nextMonday(),fteA:2,fteB:2,fteC:2,fteD:1,focus:80,waves:0,waveWeeks:6}};
  function set(k,status,vendor,version,req){Object.assign(st.systems.filter(function(x){return x.key===k})[0],{status:status,vendor:vendor,version:version,req:req})}
  set('erp','in-use','SAP S/4HANA','2023',true);
  set('lims','in-use','LabWare','8.0',true);
  set('qms','planned','Veeva Vault QMS','24R3',false);
  set('lms','in-use','Veeva Vault Training','24R3',false);
  set('tt','planned','TraceLink','',true);
  set('eq','in-use','Mettler Toledo','',true);
  st.systems.push(otherRow());
  return st;
}
function blankState(prev){
  var st=defaultState();
  st.sample=false;st.forms=[];st.products=0;st.batches=0;st.complexity='standard';st.reuse=30;st.mbrs=0;
  st.systems=baseSystems();st.systems.push(otherRow());
  st.overrides=prev.overrides;st.mes=prev.mes;st.customer='';st.site='';st.preparedBy='';st.lastRef='';st.pmPct=prev.pmPct;st.contPct=prev.contPct;st.plan=prev.plan;
  return st;
}
function load(){
  var d=defaultState();
  try{
    var raw=localStorage.getItem(SK);
    if(raw){
      var o=JSON.parse(raw);
      var st=Object.assign({},d,o);
      st.overrides=o.overrides||{};if(!MES.some(function(m){return m.key===st.mes}))st.mes='apprentice';
      st.plan=Object.assign({},d.plan,o.plan||{});
      if(!Array.isArray(st.systems))st.systems=d.systems;
      SYS.forEach(function(y){if(!st.systems.some(function(x){return x.key===y.key})){st.systems.unshift({key:y.key,name:y.name,status:'none',vendor:'',version:'',req:false,other:false})}});
      if(!Array.isArray(st.forms))st.forms=[];
      return st;
    }
  }catch(e){}
  return d;
}
var state=load();
if(parseDate(state.plan.start)<new Date(new Date().setHours(0,0,0,0)))state.plan.start=nextMonday();
function save(){try{localStorage.setItem(SK,JSON.stringify(state))}catch(e){}}

/* ---------- effort ---------- */
function mesOf(k){for(var i=0;i<MES.length;i++)if(MES[i].key===k)return MES[i];return MES[0]}
function effRates(s,key){var m=mesOf(key||s.mes),o=(s.overrides&&s.overrides[m.key])||{},r={};Object.keys(m.rates).forEach(function(k){r[k]=o[k]!=null?o[k]:m.rates[k]});return r}
var FORMF={'OSD':1,'Injectable':1.2,'Biotech':1.3};
function formFactor(s){var f=1;(s.forms||[]).forEach(function(v){f=Math.max(f,FORMF[v]||1)});return f}
function half(x){return Math.round(x*2)/2}
function ifaceList(s){return s.systems.filter(function(x){return x.req})}
function ifaceName(x){return x.name||'Other application'}
var CPLX={simple:{n:'Simple',f:0.6},standard:{n:'Standard',f:1},complex:{n:'Complex',f:1.8}};
function calc(s,key){
  var m=mesOf(key||s.mes),R=effRates(s,m.key),ifs=ifaceList(s),N=ifs.length;
  var nat=ifs.filter(function(x){return m.native.indexOf(x.key)>-1}).length;
  var ff=formFactor(s),pf=Math.min(2,1+Math.max(0,(s.products||0)-10)*0.02);
  var nRec=Math.max(0,s.mbrs||0),reuse=num(s.reuse,0,90)/100,cx=CPLX[s.complexity]||CPLX.standard;
  var nVar=Math.round(nRec*reuse),eq=(nRec-nVar)+nVar*0.4;
  var recDays=half(eq*R.recipe*cx.f);
  var intDays=R.ifInt*(N-nat*0.25);
  var plural=N===1?'interface':'interfaces';
  var ffTxt=ff>1?' × '+ff+' for '+(s.forms||[]).join(' + '):'';
  var lines=[
   {id:1,key:'training',name:'Training',ph:'mob',unit:'MD per project',qty:'1 project',days:R.training,basis:m.short+' platform training for the project team'},
   {id:2,key:'fitgap',name:'Fit-gap workshops',ph:'des',unit:'MD per project',qty:'1 project',days:R.fitgap,basis:'Process understanding'},
   {id:3,key:'ifDisc',name:'Interface discussion',ph:'des',unit:'MD per interface',qty:N+' '+plural,days:R.ifDisc*N,basis:N+' × '+fmt(R.ifDisc)+' MD'},
   {id:4,key:'master',name:'Master data creation',ph:'bld',unit:'MD per project',qty:'1 project',days:half(R.master*pf),basis:'Materials, equipment, units, users'+(pf>1?' · × '+pf.toFixed(2)+' for '+s.products+' products':'')},
   {id:5,key:'recipe',name:'Recipe (MBR) design',ph:'bld',unit:'MD per standard recipe',qty:nRec+' recipes',days:recDays,basis:(nRec-nVar)+' new + '+nVar+' variants at 40%. Complexity '+cx.n.toLowerCase()+' × '+cx.f+'. Covers recipe design, configuration and internal testing'},
   {id:6,key:'ifInt',name:'Interface integration',ph:'bld',unit:'MD per interface',qty:N+' '+plural,days:intDays,basis:N+' × '+fmt(R.ifInt)+' MD'+(nat?'. '+nat+' with a native '+m.short+' connector at 75%':'')},
   {id:7,key:'sat',name:'SAT',ph:'tst',unit:'MD per project',qty:'1 project',days:R.sat,basis:'Site acceptance testing'},
   {id:8,key:'golive',name:'Go-live support',ph:'go',unit:'MD per project',qty:'1 project',days:R.golive,basis:'Cutover and hypercare'},
   {id:9,key:'validation',name:'Validation documentation',ph:'tst',unit:'MD per project',qty:'1 project',days:half(R.validation*ff),basis:'Validation plan, protocols and summary report'+ffTxt}
  ];
  var core=lines.reduce(function(a,l){return a+l.days},0);
  var pm=Math.round(core*s.pmPct/100*10)/10;
  var cont=Math.round((core+pm)*s.contPct/100*10)/10;
  var byPh={};lines.forEach(function(l){byPh[l.ph]=(byPh[l.ph]||0)+l.days});
  return {lines:lines,N:N,nat:nat,recipes:nRec,variants:nVar,cx:cx,core:core,pm:pm,cont:cont,total:core+pm+cont,byPh:byPh,ff:ff,pf:pf,mes:m,R:R};
}

/* ---------- schedule ---------- */
function parseDate(str){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(str||'');var d=m?new Date(+m[1],+m[2]-1,+m[3]):new Date(2026,10,16);return isNaN(d)?new Date(2026,10,16):d}
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function addDays(d,n){var r=new Date(d.getTime());r.setDate(r.getDate()+n);return r}
function dshort(d){return d.getDate()+' '+MON[d.getMonth()]}
function dlong(d){return d.getDate()+' '+MON[d.getMonth()]+' '+d.getFullYear()}
function weekStart(p,w){return addDays(parseDate(p.start),(w-1)*7)}
function weekEnd(p,w){return addDays(weekStart(p,w),4)}

function buildPlan(s,c){
  var P=s.plan,focus=num(P.focus,30,100)/100,ppw=5*focus;
  var fte=function(k){return Math.max(0.5,num(P[k],0.5,50))};
  var wk=function(md,k){return md>0?Math.max(1,Math.ceil(md/(fte(k)*ppw)-1e-9)):0};
  var L={};c.lines.forEach(function(l){L[l.key]=l.days});
  var T=[];
  var end=function(t){return t&&t.d>0?t.s+t.d-1:0};
  var mx=function(){return Math.max.apply(null,[0].concat([].slice.call(arguments)))};
  var add=function(o){o.d=o.d||0;T.push(o);return o};

  var m1=add({id:'M1',ph:'mob',name:'Kick-off and team onboarding',own:'PM',s:1,d:1});
  var m2=add({id:'M2',ph:'mob',name:'Governance set-up (steering, RACI, change control)',own:'PM',s:1,d:2});
  var m3=add({id:'M3',ph:'mob',name:'Scope baseline and project plan',own:'PM',s:2,d:2});
  var m4=add({id:'M4',ph:'mob',name:mesOf(s.mes).short+' platform training',own:'A',md:L.training,s:2,d:wk(L.training,'fteA')});

  var d1=add({id:'D1',ph:'des',name:'Fit-gap workshops',own:'A',md:L.fitgap,s:mx(end(m3),end(m4)),d:wk(L.fitgap,'fteA')});
  var d2=add({id:'D2',ph:'des',name:'Interface discussions and specs',own:'C',md:L.ifDisc,s:d1.s+1,d:wk(L.ifDisc,'fteC')});
  add({id:'X1',ph:'des',ms:true,name:'Design sign-off',w:mx(end(d1),end(d2))});

  var b1=add({id:'B1',ph:'bld',name:'MBR design',own:'B',md:L.recipe,s:end(d1)+1,d:wk(L.recipe,'fteB'),par:true});
  var b2=add({id:'B2',ph:'bld',name:'Interface integration',own:'C',md:L.ifInt,s:mx(end(d1),end(d2))+1,d:wk(L.ifInt,'fteC'),par:true});
  var b3=add({id:'B3',ph:'bld',name:'Master data creation',own:'A',md:L.master,s:end(d1)+1,d:wk(L.master,'fteA')});
  var bl=[b1,b2,b3].filter(function(t){return t.d>0});
  var bS=bl.length?Math.min.apply(null,bl.map(function(t){return t.s})):end(d1)+1;
  var bE=mx(end(b1),end(b2),end(b3));
  if(bE>0)add({id:'X2',ph:'bld',ms:true,name:'Build complete',w:bE});

  var vt=L.validation,v1md=vt*0.25,v2md=vt*0.5,v3md=vt-v1md-v2md;
  var v1=add({id:'V1',ph:'tst',name:'Validation plan, URS and risk assessment',own:'D',md:v1md,s:d1.s+1,d:wk(v1md,'fteD')});
  var v2=add({id:'V2',ph:'tst',name:'Test protocols (FAT, UAT, SAT)',own:'D',md:v2md,s:mx(end(v1),end(d1))+1,d:wk(v2md,'fteD')});
  var fatLag=Math.max(2,Math.ceil(b1.d*0.3));
  var t1s=Math.max(b1.s+fatLag,end(v2)+1);
  var t1e=Math.max(t1s+1,end(b1)+1,end(b2)+1);
  var t1=add({id:'T1',ph:'tst',name:'FAT (iterative, as MBRs and interfaces complete)',own:'F',s:t1s,d:t1e-t1s+1});
  var buildDur=Math.max(1,bE-bS+1);
  var t2=add({id:'T2',ph:'tst',name:'UAT (customer-led)',own:'CU',s:end(t1)+1,d:Math.max(2,Math.ceil(buildDur*0.2))});
  var t3=add({id:'T3',ph:'tst',name:'SAT',own:'A',md:L.sat,s:end(t2)+1,d:wk(L.sat,'fteA')});
  var v3=add({id:'V3',ph:'tst',name:'Validation summary report and release',own:'D',md:v3md,s:end(t2)+1,d:wk(v3md,'fteD')});
  var relW=mx(end(t3),end(v3));
  if(relW>0)add({id:'X3',ph:'tst',ms:true,name:'Validation pack approved',w:relW});
  var testEnd=mx(end(t3),end(v3),end(t2));
  var cb=s.contPct>0?Math.max(1,Math.round(s.contPct/100*testEnd)):0;
  add({id:'X4',ph:'tst',name:'Schedule contingency ('+s.contPct+'%)',own:'PM',s:testEnd+1,d:cb,buffer:true});

  var goS=testEnd+cb+1;
  var g1=add({id:'G1',ph:'go',name:'Cutover and rollback plan, go/no-go',own:'PM',s:goS,d:1});
  var g2=add({id:'G2',ph:'go',name:'End-user training',own:'CU',s:goS,d:2});
  var g3=add({id:'G3',ph:'go',name:'Go-live support',own:'A',md:L.golive,s:mx(end(g1),end(g2))+1,d:wk(L.golive,'fteA')});
  add({id:'X5',ph:'go',ms:true,name:'Go-live',w:g3.s});

  var r1=add({id:'R1',ph:'rol',name:'Hypercare exit review',own:'PM',s:mx(end(g1),end(g2),end(g3))+1,d:1});
  var cur=end(r1)+1,waves=Math.round(num(P.waves,0,6)),ww=Math.round(num(P.waveWeeks,1,26))||1;
  for(var i=1;i<=waves;i++){add({id:'R'+(i+1),ph:'rol',name:'Rollout wave '+i+' (not estimated)',own:'CU',s:cur,d:ww,hatch:true});cur+=ww}
  var r9=add({id:'R9',ph:'rol',name:'Handover to operations and closure',own:'PM',s:cur,d:1});
  add({id:'X6',ph:'rol',ms:true,name:'Project closed',w:end(r9)});

  var weeks=0;T.forEach(function(t){weeks=Math.max(weeks,t.ms?t.w:end(t))});
  var span=(b1.d>0&&b2.d>0)?mx(end(b1),end(b2))-Math.min(b1.s,b2.s)+1:0;
  var saved=(b1.d>0&&b2.d>0)?Math.max(0,b1.d+b2.d-span):0;
  return {tasks:T,weeks:weeks,goWeek:g3.s,b1:b1,b2:b2,saved:saved,bE:bE,bS:bS};
}

/* ---------- screen 1 ---------- */
function seg(f,opts,cur,dis){
  return '<div class="seg" role="radiogroup" data-f="'+f+'">'+opts.map(function(o){
    return '<button type="button" role="radio" data-v="'+o[0]+'" aria-checked="'+(String(cur)===String(o[0]))+'"'+(dis?' disabled':'')+'>'+o[1]+'</button>';
  }).join('')+'</div>';
}
function sysRow(x,i){
  var sy=SYS.filter(function(y){return y.key===x.key})[0];
  var off=false;
  var name=x.other
    ?'<input class="in" type="text" data-f="name" value="'+esc(x.name)+'" placeholder="Application name" aria-label="Application name"><button class="x" type="button" data-act="remove" aria-label="Remove application">×</button>'
    :'<span><span class="sname">'+esc(x.name)+'</span>'+(sy&&sy.added?'<span class="tag">Added</span>':'')+'</span><span class="shint">'+esc(sy?sy.hint:'')+'</span>';
  return '<div class="sys-row'+(off?' off':'')+'" data-i="'+i+'">'+
    '<div class="c c-name">'+name+'</div>'+
    '<div class="c c-status"><span class="m-label">Status</span>'+seg('status',[['none','Not used'],['in-use','In use'],['planned','Planned']],x.status)+'</div>'+
    '<div class="c c-vendor"><span class="m-label">Vendor</span><input class="in" type="text" data-f="vendor" aria-label="Vendor for '+esc(ifaceName(x))+'" value="'+esc(x.vendor)+'"'+(sy?' list="dl-'+x.key+'"':'')+(off?' disabled':'')+'></div>'+
    '<div class="c"><span class="m-label">Version</span><input class="in" type="text" data-f="version" aria-label="Version for '+esc(ifaceName(x))+'" value="'+esc(x.version)+'"'+(off?' disabled':'')+'></div>'+
    '<div class="c"><span class="m-label">MES interface?</span>'+seg('req',[['true','Yes'],['false','No']],x.req,off)+'</div>'+
  '</div>';
}
function renderSystems(){$('#sys-body').innerHTML=state.systems.map(sysRow).join('')}
function renderForms(){
  $('#forms').innerHTML=FORMS.map(function(f){return '<button type="button" class="chip" data-form="'+f[0]+'" aria-pressed="'+(state.forms.indexOf(f[0])>-1)+'">'+f[1]+'</button>'}).join('');
}
function mesCard(){
  var m=mesOf(state.mes),nat=m.native.map(function(k){return SYS.filter(function(y){return y.key===k})[0].name});
  $('#mes-card').innerHTML='<div><b>'+esc(m.name)+'</b><span class="hint"> · '+esc(m.cls)+'</span></div><p>'+esc(m.note)+'</p>'+
   '<div class="hint">Typical time to go-live: '+m.ref[0]+'–'+m.ref[1]+' months · Native connectors: '+(nat.length?esc(nat.join(', ')):'none assumed')+'</div>';
}
function syncQuestionnaire(){
  $('#f-mes').innerHTML=MES.map(function(m){return '<option value="'+m.key+'"'+(m.key===state.mes?' selected':'')+'>'+esc(m.name)+'</option>'}).join('');
  $$('[data-text]').forEach(function(el){el.value=state[el.dataset.text]||''});
  mesCard();
  ['products','batches','mbrs','reuse'].forEach(function(k){$('#f-'+k).value=state[k]||''});
  $('#f-cplx').value=state.complexity||'standard';
  renderForms();renderSystems();paintHints();paintAside();
  $('#sample-note').hidden=!state.sample;
}
function paintHints(){
  var h=$('#hint-mbrs');
  if(state.products>0&&state.mbrs>state.products){h.textContent='More MBRs than products ('+state.products+')';h.className='hint warn'}
  else{h.textContent=state.products>0?'Out of '+state.products+' products':'Products in scope for the first release';h.className='hint'}
  $('#hint-batches').textContent=state.batches>0?'About '+Math.round(state.batches/12)+' per month':'';
}
function paintAside(){
  var c=calc(state),p=buildPlan(state,c);
  $('#a-mes').textContent=c.mes.name;
  $('#a-total').textContent=fmt(c.total);
  $('#a-if').textContent=c.N;
  $('#a-pages').textContent=c.recipes;
  $('#a-weeks').textContent=p.weeks+' weeks';
  var names=ifaceList(state).map(ifaceName);
  $('#a-names').textContent=names.length?names.join(', '):'No interfaces selected yet.';
}
function changed(){save();paintAside();paintHints()}

$$('[data-bind]').forEach(function(el){el.addEventListener('input',function(){state[el.dataset.bind]=Math.round(num(el.value,0));changed()})});
$$('[data-text]').forEach(function(el){el.addEventListener('input',function(){state[el.dataset.text]=el.value;state.lastRef=state.lastRef;save()})});
$('#f-cplx').addEventListener('change',function(e){state.complexity=e.target.value;changed()});
$('#f-mes').addEventListener('change',function(e){state.mes=e.target.value;mesCard();changed()});
$('#forms').addEventListener('click',function(e){
  var b=e.target.closest('[data-form]');if(!b)return;
  var v=b.dataset.form,i=state.forms.indexOf(v);
  if(i>-1)state.forms.splice(i,1);else state.forms.push(v);
  b.setAttribute('aria-pressed',String(i===-1));save();
});
var sysBody=$('#sys-body');
sysBody.addEventListener('click',function(e){
  var row=e.target.closest('.sys-row');if(!row)return;
  var i=+row.dataset.i,x=state.systems[i];
  var rm=e.target.closest('[data-act="remove"]');
  if(rm){state.systems.splice(i,1);renderSystems();changed();return}
  var b=e.target.closest('.seg button');
  if(b&&!b.disabled){
    var f=b.parentElement.dataset.f;
    if(f==='status')x.status=b.dataset.v;
    else x.req=b.dataset.v==='true';
    row.outerHTML=sysRow(x,i);changed();
    var nb=sysBody.querySelector('.sys-row[data-i="'+i+'"] .seg[data-f="'+f+'"] button[data-v="'+b.dataset.v+'"]');
    if(nb)nb.focus();
  }
});
sysBody.addEventListener('input',function(e){
  var row=e.target.closest('.sys-row');if(!row||!e.target.dataset.f)return;
  state.systems[+row.dataset.i][e.target.dataset.f]=e.target.value;changed();
});
$('#btn-add').addEventListener('click',function(){
  state.systems.push(otherRow());renderSystems();changed();
  var ins=sysBody.querySelectorAll('.sys-row:last-child [data-f="name"]');if(ins.length)ins[0].focus();
});
$('#btn-clear').addEventListener('click',function(){state=blankState(state);save();syncQuestionnaire()});
$('#datalists').innerHTML=SYS.map(function(y){return '<datalist id="dl-'+y.key+'">'+y.sugg.map(function(v){return '<option value="'+esc(v)+'">'}).join('')+'</datalist>'}).join('');

/* ---------- screen 2 ---------- */
function buildEstimateRows(){
  var c=calc(state);
  $('#e-rows').innerHTML=c.lines.map(function(l){
    return '<div class="e-row" data-id="'+l.id+'"><div class="e-num">'+l.id+'</div>'+
      '<div class="e-act"><div class="e-name">'+l.name+'</div><div class="e-basis" data-o="basis"></div></div>'+
      '<div class="e-ph"><span class="pill ph-'+l.ph+'">'+PHN[l.ph]+'</span></div>'+
      '<div class="e-qty" data-o="qty"></div>'+
      '<div class="e-rate"><span class="m-label">Rate</span>'+(RATE_EDIT?'<input class="in sm" id="rate-'+l.key+'" type="number" min="0" step="0.5" data-rate="'+l.key+'" value="'+c.R[l.key]+'" aria-label="Rate for '+l.name+'">':'<b>'+fmt(c.R[l.key])+'</b>')+'<span class="unit">'+l.unit+'</span></div>'+
      '<div class="e-days" data-o="days"></div></div>';
  }).join('');
  $('#pm-pct').value=state.pmPct;$('#cont-pct').value=state.contPct;$('#pm-pct').disabled=!RATE_EDIT;$('#cont-pct').disabled=!RATE_EDIT;
}
function updateEstimate(){
  var c=calc(state),p=buildPlan(state,c),m=c.mes,mo=p.goWeek/4.35;
  var rng=mo<m.ref[0]?'shorter than the typical range, so check scope and team size':mo>m.ref[1]?'longer than the typical range, so check team size':'inside the typical range';
  var edited=Object.keys(state.overrides[m.key]||{}).length>0;
  $('#mes-banner').innerHTML='<div><b>'+esc(m.name)+'</b><span class="hint"> · '+esc(m.cls)+'</span><p>'+esc(m.note)+'</p>'+
    '<p class="hint">Typical single-site time to go-live on this platform: '+m.ref[0]+'–'+m.ref[1]+' months. Go-live in week '+p.goWeek+', about '+mo.toFixed(1)+' months from kick-off, '+rng+'.'+(c.ff>1?' Dosage-form factor × '+c.ff+' applies to validation.':'')+'</p>'+(m.pub?'<p class="hint">'+esc(m.pub)+'</p>':'')+'</div>'+
    (RATE_EDIT?'<div><button class="btn ghost sm" type="button" id="btn-reset"'+(edited?'':' disabled')+'>Reset to '+esc(m.short)+' baseline</button></div>':'');
  var rb=$('#btn-reset');if(rb)rb.addEventListener('click',function(){delete state.overrides[m.key];save();buildEstimateRows();updateEstimate()});
  var cmp=MES.map(function(x){return {k:x.key,n:x.name,t:calc(state,x.key).total}}).sort(function(a,b){return a.t-b.t});
  var mx=Math.max.apply(null,cmp.map(function(x){return x.t}))||1;
  $('#compare').innerHTML=cmp.map(function(x){return '<div class="cmp-row'+(x.k===m.key?' sel':'')+'"><span class="cmp-n">'+esc(x.n)+'</span><span class="cmp-bar"><i style="width:'+(x.t/mx*100)+'%"></i></span><b>'+fmt(x.t)+'</b></div>'}).join('');
  c.lines.forEach(function(l){
    var row=$('.e-row[data-id="'+l.id+'"]');
    row.querySelector('[data-o="basis"]').textContent=l.basis;
    row.querySelector('[data-o="qty"]').textContent=l.qty;
    row.querySelector('[data-o="days"]').textContent=fmt(l.days);
  });
  $('#v-core').textContent=fmt(c.core);$('#v-pm').textContent=fmt(c.pm);$('#v-cont').textContent=fmt(c.cont);$('#v-total').textContent=fmt(c.total);
  $('#est-stats').innerHTML=
    '<div class="stat"><b>'+fmt(c.total)+'</b><span>man-days in total on '+esc(m.short)+'</span></div>'+
    '<div class="stat"><b>'+fmt(c.total/20)+'</b><span>person-months at 20 days a month</span></div>'+
    '<div class="stat"><b>'+c.N+'</b><span>interfaces to build</span></div>'+
    '<div class="stat"><b>'+c.recipes+'</b><span>recipes to design ('+c.variants+' variants)</span></div>'+
    '<div class="stat"><b>'+p.weeks+'</b><span>weeks in the plan</span></div>';
  var segs=PH.filter(function(x){return (c.byPh[x.k]||0)>0}).map(function(x){return {cls:'ph-'+x.k,n:x.n,v:c.byPh[x.k]}});
  if(c.pm>0)segs.push({cls:'neutral',n:'Project management',v:c.pm});
  if(c.cont>0)segs.push({cls:'hatch',n:'Contingency',v:c.cont});
  var tot=segs.reduce(function(a,x){return a+x.v},0)||1;
  $('#phase-stack').innerHTML=segs.map(function(x){
    var pct=x.v/tot*100;
    return '<div class="seg-p '+x.cls+'" style="flex:'+x.v+' 1 0" title="'+x.n+': '+fmt(x.v)+' MD">'+(pct>=7?fmt(x.v):'')+'</div>';
  }).join('');
  $('#phase-legend').innerHTML=segs.map(function(x){
    return '<li class="'+x.cls+'"><i class="'+(x.cls==='neutral'||x.cls==='hatch'?'neutral':'')+'"></i>'+x.n+' <b>'+fmt(x.v)+'</b> ('+Math.round(x.v/tot*100)+'%)</li>';
  }).join('');
}
$('#e-rows').addEventListener('input',function(e){
  var k=e.target.dataset.rate;if(!k)return;
  var mk=state.mes;state.overrides[mk]=state.overrides[mk]||{};state.overrides[mk][k]=num(e.target.value,0);save();updateEstimate();
});
$('#pm-pct').addEventListener('input',function(e){state.pmPct=num(e.target.value,0,100);save();updateEstimate()});
$('#cont-pct').addEventListener('input',function(e){state.contPct=num(e.target.value,0,100);save();updateEstimate()});

function copyText(text,btn,box){
  var label=btn.textContent;
  var done=function(msg){btn.textContent=msg;setTimeout(function(){btn.textContent=label},1800)};
  var fallback=function(){box.hidden=false;box.value=text;box.focus();box.select();done('Select and copy below')};
  try{navigator.clipboard.writeText(text).then(function(){box.hidden=true;done('Copied')},fallback)}catch(e){fallback()}
}
$('#copy-est').addEventListener('click',function(){
  if(!isUnlocked()){go('report');return}
  var c=calc(state);
  var rows=[['MES platform',c.mes.name],['No','Activity','Basis','Quantity','Man-days']];
  c.lines.forEach(function(l){rows.push([l.id,l.name,l.basis,l.qty,fmt(l.days)])});
  rows.push(['','Core effort','','',fmt(c.core)]);
  rows.push(['','Project management and governance ('+state.pmPct+'%)','','',fmt(c.pm)]);
  rows.push(['','Contingency ('+state.contPct+'%)','','',fmt(c.cont)]);
  rows.push(['','Total effort','','',fmt(c.total)]);
  copyText(rows.map(function(r){return r.join('\t')}).join('\n'),this,$('#copybox-est'));
});

/* ---------- screen 3 ---------- */
var PF={'p-start':'start','p-fteA':'fteA','p-fteB':'fteB','p-fteC':'fteC','p-fteD':'fteD','p-focus':'focus','p-waves':'waves','p-wavew':'waveWeeks'};
Object.keys(PF).forEach(function(id){
  var el=$('#'+id);el.value=state.plan[PF[id]];
  el.addEventListener('input',function(){
    state.plan[PF[id]]=id==='p-start'?el.value:num(el.value,0);save();paintPlan();
  });
});
function weeksTxt(a,b){return b>a?'Wk '+a+'–'+b:'Wk '+a}
function paintPlan(){
  var c=calc(state),p=buildPlan(state,c),P=state.plan,n=Math.max(p.weeks,1);
  var go=p.goWeek;
  $('#plan-stats').innerHTML=
    '<div class="stat"><b>'+p.weeks+' weeks</b><span>about '+(p.weeks/4.35).toFixed(1)+' months from kick-off to closure</span></div>'+
    '<div class="stat"><b>Week '+go+'</b><span>go-live, starting '+dshort(weekStart(P,go))+'</span></div>'+
    '<div class="stat"><b>'+dlong(weekEnd(P,p.weeks))+'</b><span>planned project end</span></div>'+
    '<div class="stat"><b>'+fmt(c.total)+' MD</b><span>total effort with PM and contingency</span></div>';
  var ins;
  if(p.b1.d>0&&p.b2.d>0){
    ins='MBR design ('+p.b1.d+' weeks) and interface integration ('+p.b2.d+' weeks) run in parallel on separate teams'+(p.saved>0?', which saves '+p.saved+' weeks compared with doing them one after the other':'')+'. '+(p.b1.d>=p.b2.d?'MBR design':'Interface integration')+' sets the end of Build.';
  }else if(p.b1.d>0){ins='No interfaces are selected, so Build is driven by MBR design alone ('+p.b1.d+' weeks).'}
  else{ins='Add MBRs and interfaces in the questionnaire to see the parallel build work.'}
  $('#plan-insight').textContent=ins;
  $('#phase-key').innerHTML=PH.map(function(x){return '<span class="ph-'+x.k+'"><i></i>'+x.n+'</span>'}).join('')+'<span><i style="background:var(--go);width:3px;border-radius:0"></i>Go-live week</span>';

  var h='<div class="gantt" style="--n:'+n+'"><div class="g-row g-head"><div class="g-label">Task</div><div class="g-track" style="background-image:none">';
  for(var w=1;w<=n;w++){h+='<span class="wkc">'+w+((w-1)%4===0?'<em>'+dshort(weekStart(P,w))+'</em>':'')+'</span>'}
  h+='</div></div>';
  PH.forEach(function(ph){
    var ts=p.tasks.filter(function(t){return t.ph===ph.k&&(t.ms?t.w>0:t.d>0)});
    if(!ts.length)return;
    ts.sort(function(a,b){return (a.ms?a.w:a.s)-(b.ms?b.w:b.s)||(a.ms?1:0)-(b.ms?1:0)});
    var a=Infinity,z=0;
    ts.forEach(function(t){var s0=t.ms?t.w:t.s,e0=t.ms?t.w:t.s+t.d-1;a=Math.min(a,s0);z=Math.max(z,e0)});
    h+='<div class="g-row g-phase ph-'+ph.k+'"><div class="g-label"><span class="nm"><i></i>'+ph.n+'</span><span class="meta">'+weeksTxt(a,z)+' · '+(z-a+1)+' weeks</span></div><div class="g-track"><i class="sum" style="left:calc('+(a-1)+'*var(--wk));width:calc('+(z-a+1)+'*var(--wk))"></i></div></div>';
    ts.forEach(function(t){
      var meta,mark,tip;
      if(t.ms){
        meta='Milestone · Wk '+t.w;
        mark='<i class="ms" style="left:calc('+(t.w-0.5)+'*var(--wk) - 8px)"></i>';
        tip=t.name+' · week '+t.w;
      }else{
        var e=t.s+t.d-1;
        meta=(OWN[t.own]||'')+(t.md>0?' · '+fmt(t.md)+' MD':'')+' · '+weeksTxt(t.s,e);
        tip=t.name+' · '+weeksTxt(t.s,e)+' · '+dshort(weekStart(P,t.s))+' to '+dshort(weekEnd(P,e));
        mark='<i class="bar'+(t.hatch||t.buffer?' hatch':'')+'" title="'+esc(tip)+'" style="left:calc('+(t.s-1)+'*var(--wk) + 1px);width:calc('+t.d+'*var(--wk) - 2px)">'+(t.md>0?fmt(t.md)+' MD':'')+'</i>';
      }
      h+='<div class="g-row ph-'+ph.k+'"><div class="g-label" title="'+esc(tip)+'"><span class="nm">'+esc(t.name)+(t.par?'<span class="par">parallel</span>':'')+'</span><span class="meta">'+meta+'</span></div><div class="g-track">'+mark+'</div></div>';
    });
  });
  h+='<i class="golive-line" style="left:calc(var(--lw) + '+(go-1)+'*var(--wk))" title="Go-live, week '+go+'"></i></div>';
  $('#gantt-wrap').innerHTML=h;
}
$('#copy-plan').addEventListener('click',function(){
  if(!isUnlocked()){go('report');return}
  var c=calc(state),p=buildPlan(state,c),P=state.plan;
  var rows=[['Phase','Task','Owner','Man-days','Start week','End week','Start date','End date']];
  PH.forEach(function(ph){
    p.tasks.filter(function(t){return t.ph===ph.k&&(t.ms?t.w>0:t.d>0)}).sort(function(a,b){return (a.ms?a.w:a.s)-(b.ms?b.w:b.s)}).forEach(function(t){
      if(t.ms)rows.push([ph.n,t.name+' (milestone)','','',t.w,t.w,dlong(weekEnd(P,t.w)),dlong(weekEnd(P,t.w))]);
      else{var e=t.s+t.d-1;rows.push([ph.n,t.name,OWN[t.own]||'',t.md>0?fmt(t.md):'',t.s,e,dlong(weekStart(P,t.s)),dlong(weekEnd(P,e))])}
    });
  });
  copyText(rows.map(function(r){return r.join('\t')}).join('\n'),this,$('#copybox-plan'));
});

/* ---------- routing ---------- */
var ROUTES=['questionnaire','estimate','plan','report'];
function route(){var h=(location.hash||'').replace('#','');return ROUTES.indexOf(h)>-1?h:'questionnaire'}
function show(name){
  ROUTES.forEach(function(r){$('#s-'+r).hidden=r!==name});
  $$('.step').forEach(function(b){if(b.dataset.go===name)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
  if(name==='estimate'){buildEstimateRows();updateEstimate()}
  if(name==='report')paintReport();
  if(name==='plan')paintPlan();
}
function go(name){
  if(location.hash!=='#'+name)location.hash=name;else show(name);
  scrollToTool();
}
function scrollToTool(){var t=$('#est');if(t)window.scrollTo(0,t.getBoundingClientRect().top+window.scrollY-72)}
$$('[data-go]').forEach(function(b){b.addEventListener('click',function(){go(b.dataset.go)})});
window.addEventListener('hashchange',function(){show(route());scrollToTool()});


/* ---------- lead capture, gating and report ---------- */
var LK='technimonk-estimator-lead-v1';
var FREE=['gmail.com','googlemail.com','yahoo.com','yahoo.co.uk','yahoo.co.in','yahoo.ie','ymail.com','rocketmail.com','hotmail.com','hotmail.co.uk','hotmail.ie','outlook.com','outlook.ie','live.com','live.ie','live.co.uk','msn.com','aol.com','icloud.com','me.com','mac.com','proton.me','protonmail.com','pm.me','gmx.com','gmx.net','gmx.de','mail.com','email.com','yandex.com','yandex.ru','zoho.com','zohomail.com','rediffmail.com','rediff.com','eircom.net','tutanota.com','tuta.io','hey.com','fastmail.com','qq.com','163.com','126.com',
 'mailinator.com','yopmail.com','guerrillamail.com','sharklasers.com','10minutemail.com','tempmail.com','temp-mail.org','trashmail.com','dispostable.com','maildrop.cc','getnada.com','fakeinbox.com','throwawaymail.com','mintemail.com','mohmal.com','emailondeck.com','tempmailo.com','burnermail.io','spamgourmet.com'];
var JUNK=/^(test|testing|asdf|qwerty|abc|xyz|aaa+|none|na|n\/a|null|fake|demo|sample|no name|anonymous|xxx+)$/i;
var formShownAt=0,pending=null;

function getLead(){try{var l=JSON.parse(localStorage.getItem(LK)||'null');return l&&l.email?l:null}catch(e){return null}}
function setLead(l){try{localStorage.setItem(LK,JSON.stringify(l))}catch(e){}window.__tmLead=l}
function isUnlocked(){return !!(getLead()||window.__tmLead)}
function lead(){return getLead()||window.__tmLead||null}
function applyLock(){
  var root=$('#est');if(!root)return;
  root.classList.toggle('locked',CFG.gateDetails!==false&&!isUnlocked());
  $$('[data-need-unlock]').forEach(function(b){b.dataset.label=b.dataset.label||b.textContent;b.textContent=isUnlocked()?b.dataset.label:b.dataset.label+' (unlock first)'});
}
function phaseSpans(p){
  return PH.map(function(ph){
    var ts=p.tasks.filter(function(t){return t.ph===ph.k&&(t.ms?t.w>0:t.d>0)});
    if(!ts.length)return null;
    var a=Infinity,z=0;ts.forEach(function(t){a=Math.min(a,t.ms?t.w:t.s);z=Math.max(z,t.ms?t.w:t.s+t.d-1)});
    return {n:ph.n,k:ph.k,a:a,z:z};
  }).filter(Boolean);
}
var pad2=function(n){return (n<10?'0':'')+n};
function newRef(){var d=new Date();return 'TMK-'+d.getFullYear()+pad2(d.getMonth()+1)+pad2(d.getDate())+'-'+Math.random().toString(36).slice(2,6).toUpperCase()}
function sysLines(){
  return state.systems.filter(function(x){return x.status!=='none'||x.req}).map(function(x){
    return {name:ifaceName(x),status:{none:'Not used','in-use':'In use',planned:'Planned'}[x.status],vendor:[x.vendor,x.version].filter(Boolean).join(' '),req:x.req?'Yes':'No'};
  });
}
function reportText(){
  var c=calc(state),p=buildPlan(state,c),m=c.mes,P=state.plan,L=[],ld=lead()||{};
  L.push('TECHNIMONK MES IMPLEMENTATION ESTIMATE');
  if(ld.ref)L.push('Reference: '+ld.ref);
  L.push('Prepared for: '+[ld.first,ld.last].filter(Boolean).join(' ')+(ld.company?', '+ld.company:''));
  L.push('Site: '+(state.site||'-'));L.push('Date: '+dlong(new Date()));L.push('');
  L.push('MES PLATFORM');L.push(m.name+' ('+m.cls+')');L.push('Typical single-site time to go-live: '+m.ref[0]+'-'+m.ref[1]+' months');L.push('');
  L.push('SITE PROFILE');
  L.push('Dosage forms: '+((state.forms||[]).join(', ')||'-'));
  L.push('Products: '+state.products+' | Batches per year: '+state.batches+' | Recipes (MBRs): '+state.mbrs+' ('+c.variants+' variants) | Complexity: '+c.cx.n);L.push('');
  L.push('SYSTEMS AND INTERFACES');
  var sl=sysLines();if(!sl.length)L.push('- None selected');
  sl.forEach(function(x){L.push('- '+x.name+': '+x.status+(x.vendor?', '+x.vendor:'')+' | MES interface: '+x.req)});
  L.push('Interfaces to build: '+c.N);L.push('');
  L.push('EFFORT (MAN-DAYS)');
  c.lines.forEach(function(l){L.push(l.id+'. '+l.name+': '+fmt(l.days))});
  L.push('Core effort: '+fmt(c.core));
  L.push('Project management and governance ('+state.pmPct+'%): '+fmt(c.pm));
  L.push('Contingency ('+state.contPct+'%): '+fmt(c.cont));
  L.push('TOTAL: '+fmt(c.total)+' man-days (about '+fmt(c.total/20)+' person-months)');L.push('');
  L.push('PLAN');
  L.push('Start: '+dlong(parseDate(P.start))+' | Go-live: week '+p.goWeek+' ('+dshort(weekStart(P,p.goWeek))+') | End: '+dlong(weekEnd(P,p.weeks))+' | Length: '+p.weeks+' weeks');
  phaseSpans(p).forEach(function(s){L.push('- '+s.n+': week '+s.a+(s.z>s.a?' to '+s.z:'')+' ('+dshort(weekStart(P,s.a))+' to '+dshort(weekEnd(P,s.z))+')')});
  L.push('');L.push('Indicative estimate based on TechniMonk planning assumptions, not vendor figures. Confirm scope with TechniMonk before budgeting.');
  L.push('TechniMonk Limited | '+(CFG.email||'')+' | '+(CFG.phone||'')+' | Kildare, Ireland and Mumbai, India');
  return L.join('\n');
}
function snapshot(){
  var c=calc(state),p=buildPlan(state,c);
  return {mes:state.mes,mesName:c.mes.name,site:state.site,forms:state.forms,products:state.products,batches:state.batches,complexity:state.complexity,reuse:state.reuse,mbrs:state.mbrs,
    systems:sysLines(),pmPct:state.pmPct,contPct:state.contPct,plan:state.plan,
    result:{core:c.core,pm:c.pm,cont:c.cont,total:c.total,weeks:p.weeks,goWeek:p.goWeek,interfaces:c.N,recipes:c.recipes,lines:c.lines.map(function(l){return {n:l.name,d:l.days}})}};
}

/* report document, used for Save as PDF and the downloaded file */
var RCSS='.tmr{font:10.5pt/1.45 "DM Sans",Arial,sans-serif;color:#18222f;max-width:820px;margin:0 auto}.tmr h1{font:700 22pt/1.1 Sora,Arial,sans-serif;margin:6px 0 4px}.tmr h2{font:600 12.5pt Sora,Arial,sans-serif;margin:22px 0 8px;padding-bottom:4px;border-bottom:2px solid #f28c1e}.tmr table{width:100%;border-collapse:collapse;font-size:9.5pt}.tmr th,.tmr td{text-align:left;padding:6px 8px;border-bottom:1px solid #e2ded5;vertical-align:top}.tmr th{background:#f1efe9}.tmr td.num,.tmr th.num{text-align:right;white-space:nowrap}.tmr .hdr{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;border-bottom:1px solid #e2ded5;padding-bottom:12px}.tmr .hdr img{height:34px}.tmr .tag{color:#5b6878;font-size:9pt}.tmr .meta{color:#4d5b6b;font-size:9.5pt;text-align:right}.tmr .kpis{display:flex;gap:10px;margin:16px 0}.tmr .kpi{flex:1;border:1px solid #e2ded5;border-radius:8px;padding:10px 12px}.tmr .kpi b{display:block;font:700 17pt Sora,Arial,sans-serif;color:#1d3048}.tmr .kpi span{font-size:8.5pt;color:#5b6878}.tmr .tot td{font-weight:700;background:#fdf0e1}.tmr .bar{height:9px;background:#3f6185;border-radius:2px}.tmr .note{font-size:8.5pt;color:#5b6878;margin-top:18px}.tmr .cta{margin-top:18px;padding:12px 14px;border-radius:8px;background:#1d3048;color:#fff}.tmr .cta b{color:#f6a24b}.tmr .muted{color:#5b6878}';
function reportHTML(logoSrc){
  var c=calc(state),p=buildPlan(state,c),m=c.mes,P=state.plan,ld=lead()||{};
  var who=[ld.first,ld.last].filter(Boolean).join(' ');
  var spans=phaseSpans(p),n=Math.max(p.weeks,1);
  var rows=c.lines.map(function(l){return '<tr><td>'+l.id+'</td><td><b>'+esc(l.name)+'</b><div class="muted">'+esc(l.basis)+'</div></td><td>'+esc(PHN[l.ph])+'</td><td>'+esc(l.qty)+'</td><td class="num">'+fmt(l.days)+'</td></tr>'}).join('');
  var sys=sysLines().map(function(x){return '<tr><td>'+esc(x.name)+'</td><td>'+esc(x.status)+'</td><td>'+esc(x.vendor||'-')+'</td><td>'+esc(x.req)+'</td></tr>'}).join('')||'<tr><td colspan="4">None selected</td></tr>';
  var plan=spans.map(function(s){return '<tr><td>'+esc(s.n)+'</td><td>Week '+s.a+(s.z>s.a?'–'+s.z:'')+'</td><td>'+dshort(weekStart(P,s.a))+' – '+dlong(weekEnd(P,s.z))+'</td><td style="width:38%"><div style="margin-left:'+((s.a-1)/n*100)+'%;width:'+(Math.max(1,(s.z-s.a+1))/n*100)+'%" class="bar"></div></td></tr>'}).join('');
  return '<div class="tmr"><div class="hdr"><div>'+(logoSrc?'<img src="'+logoSrc+'" alt="TechniMonk">':'<b style="font:700 18pt Sora,Arial">TechniMonk</b>')+'<div class="tag">Discipline built into every system</div></div>'+
   '<div class="meta">'+(ld.ref?'Reference <b>'+esc(ld.ref)+'</b><br>':'')+dlong(new Date())+'</div></div>'+
   '<h1>MES implementation estimate</h1><div class="muted">Prepared for '+esc(who||'-')+(ld.title?', '+esc(ld.title):'')+(ld.company?' · '+esc(ld.company):'')+(state.site?' · '+esc(state.site):'')+'</div>'+
   '<div class="kpis"><div class="kpi"><b>'+fmt(c.total)+'</b><span>man-days in total</span></div><div class="kpi"><b>'+fmt(c.total/20)+'</b><span>person-months</span></div><div class="kpi"><b>Week '+p.goWeek+'</b><span>go-live ('+dshort(weekStart(P,p.goWeek))+')</span></div><div class="kpi"><b>'+p.weeks+'</b><span>weeks, kick-off to closure</span></div></div>'+
   '<h2>MES platform</h2><p><b>'+esc(m.name)+'</b> · '+esc(m.cls)+'<br><span class="muted">'+esc(m.note)+' Typical single-site time to go-live: '+m.ref[0]+'–'+m.ref[1]+' months.</span></p>'+
   '<h2>Site profile</h2><table><tr><th>Dosage forms</th><th>Products</th><th>Batches / year</th><th>Recipes (MBRs)</th><th>Complexity</th></tr><tr><td>'+esc((state.forms||[]).join(', ')||'-')+'</td><td>'+state.products+'</td><td>'+state.batches+'</td><td>'+state.mbrs+' ('+c.variants+' variants)</td><td>'+esc(c.cx.n)+'</td></tr></table>'+
   '<h2>Systems and interfaces ('+c.N+' to build)</h2><table><tr><th>System</th><th>Status</th><th>Vendor / version</th><th>MES interface</th></tr>'+sys+'</table>'+
   '<h2>Effort breakdown</h2><table><tr><th>#</th><th>Activity</th><th>Phase</th><th>Quantity</th><th class="num">Man-days</th></tr>'+rows+
   '<tr><td></td><td>Core effort</td><td></td><td></td><td class="num">'+fmt(c.core)+'</td></tr><tr><td></td><td>Project management and governance ('+state.pmPct+'%)</td><td></td><td></td><td class="num">'+fmt(c.pm)+'</td></tr><tr><td></td><td>Contingency ('+state.contPct+'%)</td><td></td><td></td><td class="num">'+fmt(c.cont)+'</td></tr><tr class="tot"><td></td><td>Total effort</td><td></td><td></td><td class="num">'+fmt(c.total)+'</td></tr></table>'+
   '<h2>Project plan</h2><p class="muted">Start '+dlong(parseDate(P.start))+' · team: '+P.fteA+' functional, '+P.fteB+' MBR, '+P.fteC+' integration, '+P.fteD+' validation FTE at '+P.focus+'% productive time.</p><table><tr><th>Phase</th><th>Weeks</th><th>Dates</th><th>Timeline</th></tr>'+plan+'</table>'+
   '<div class="cta">Want this estimate checked against your actual scope? <b>Ask TechniMonk for a free review</b>: '+esc(CFG.email||'')+' · '+esc(CFG.phone||'')+'</div>'+
   '<p class="note">Indicative estimate based on TechniMonk planning assumptions, not vendor figures. Platform names are trademarks of their owners; TechniMonk is not affiliated with or endorsed by any MES vendor. TechniMonk Limited · Kildare, Ireland · Mumbai, India · www.technimonk.ie</p></div>';
}
function savePDF(){
  if(!isUnlocked()){go('report');return}
  var r=$('#tm-print');if(!r){r=document.createElement('div');r.id='tm-print';document.body.appendChild(r)}
  r.innerHTML='<style>'+RCSS+'</style>'+reportHTML('assets/logo.png');
  document.body.classList.add('printing');
  var done=function(){document.body.classList.remove('printing');window.removeEventListener('afterprint',done)};
  window.addEventListener('afterprint',done);
  setTimeout(function(){try{window.print()}catch(e){done()}},150);
}
function download(name,blob){
  try{var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1500);return true}catch(e){return false}
}
function fileBase(){var ld=lead()||{};return 'TechniMonk-MES-estimate-'+String(ld.company||state.customer||'site').replace(/[^\w-]+/g,'-').replace(/-+/g,'-').slice(0,40)}
function downloadHTML(btn){
  if(!isUnlocked()){go('report');return}
  var build=function(logo){
    var html='<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TechniMonk MES estimate</title><style>body{margin:24px;background:#fff}'+RCSS+'@media print{body{margin:0}}</style></head><body>'+reportHTML(logo)+'</body></html>';
    if(!download(fileBase()+'.html',new Blob([html],{type:'text/html'})))dlStatus('Your browser blocked the download. Use Save as PDF instead.',true);
  };
  fetch('assets/logo.png').then(function(r){return r.blob()}).then(function(b){return new Promise(function(res){var f=new FileReader();f.onload=function(){res(f.result)};f.onerror=function(){res('')};f.readAsDataURL(b)})}).then(build).catch(function(){build('')});
}
function downloadCSV(){
  if(!isUnlocked()){go('report');return}
  var c=calc(state),p=buildPlan(state,c),P=state.plan;
  var q=function(v){v=String(v==null?'':v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  var rows=[['TechniMonk MES estimate',c.mes.name],[],['Activity','Phase','Quantity','Man-days']];
  c.lines.forEach(function(l){rows.push([l.name,PHN[l.ph],l.qty,fmt(l.days)])});
  rows.push(['Project management ('+state.pmPct+'%)','','',fmt(c.pm)],['Contingency ('+state.contPct+'%)','','',fmt(c.cont)],['Total effort','','',fmt(c.total)],[],['Phase','Task','Owner','Man-days','Start week','End week','Start date','End date']);
  PH.forEach(function(ph){
    p.tasks.filter(function(t){return t.ph===ph.k&&(t.ms?t.w>0:t.d>0)}).sort(function(a,b){return (a.ms?a.w:a.s)-(b.ms?b.w:b.s)}).forEach(function(t){
      if(t.ms)rows.push([ph.n,t.name+' (milestone)','','',t.w,t.w,dlong(weekEnd(P,t.w)),dlong(weekEnd(P,t.w))]);
      else{var e=t.s+t.d-1;rows.push([ph.n,t.name,OWN[t.own]||'',t.md>0?fmt(t.md):'',t.s,e,dlong(weekStart(P,t.s)),dlong(weekEnd(P,e))])}
    });
  });
  if(!download(fileBase()+'-plan.csv',new Blob(['﻿'+rows.map(function(r){return r.map(q).join(',')}).join('\r\n')],{type:'text/csv'})))dlStatus('Your browser blocked the download.',true);
}
function dlStatus(t,bad){var el=$('#dl-status');if(el){el.textContent=t;el.className='status'+(bad?' bad':'')}}

/* lead form */
function fieldEl(id){return $('#ld-'+id)}
function setErr(id,msg){var f=fieldEl(id).closest('.field');f.classList.toggle('bad',!!msg);var e=f.querySelector('.err');if(e)e.textContent=msg||''}
function validate(){
  var v={};['first','last','email','company','title','phone','country','timeline'].forEach(function(k){v[k]=(fieldEl(k).value||'').trim()});
  var errs={};
  var nameOk=function(s){return s.length>=2&&/^[\p{L}][\p{L}' .-]*$/u.test(s)&&!JUNK.test(s)};
  if(!nameOk(v.first))errs.first='Please enter your first name.';
  if(!nameOk(v.last))errs.last='Please enter your last name.';
  var em=v.email.toLowerCase(),dom=em.split('@')[1]||'';
  if(!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(em))errs.email='Please enter a valid email address.';
  else if(CFG.allowFreeEmail!==true&&(FREE.indexOf(dom)>-1||/(^|\.)(mailinator|yopmail|guerrillamail|tempmail|trashmail|10minutemail)\./.test(dom)))errs.email='Please use your work email address. Personal and temporary addresses are not accepted.';
  else if(JUNK.test(em.split('@')[0]))errs.email='Please enter your own work email address.';
  if(v.company.length<2||JUNK.test(v.company))errs.company='Please enter your company name.';
  if(v.title.length<2)errs.title='Please enter your job title.';
  var digits=v.phone.replace(/\D/g,'');
  if(!/^\+?[\d\s().-]+$/.test(v.phone)||digits.length<8||digits.length>15||/^(\d)\1+$/.test(digits))errs.phone='Please enter a phone number, including the country code.';
  if(!v.country)errs.country='Please choose your country.';
  if(!v.timeline)errs.timeline='Please choose a timeline.';
  Object.keys(v).forEach(function(k){setErr(k,errs[k])});
  var ok=$('#ld-consent').checked;$('#ld-consent').closest('.check').classList.toggle('bad',!ok);$('#consent-err').hidden=ok;
  var first=Object.keys(errs)[0];if(first)fieldEl(first).focus();else if(!ok)$('#ld-consent').focus();
  v.email=em;v.marketing=$('#ld-marketing').checked;
  return first||!ok?null:v;
}
function status(t,kind){var el=$('#lead-status');el.textContent=t||'';el.className='status'+(kind?' '+kind:'')}
function post(body){
  return fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)}).then(function(r){return r.json()});
}
var SERR={free_email:'Please use your work email address. Personal and temporary addresses are not accepted.',no_mx:'We could not find a mail server for that email domain. Please check the address.',bad_code:'That code is not right. Check the email and try again.',expired:'That code has expired. Request a new one.',rate_limited:'Too many attempts. Please wait a few minutes and try again.',invalid:'Some details look incomplete. Please check the form.'};
function finish(v,ref){
  var l={ref:ref,first:v.first,last:v.last,email:v.email,company:v.company,title:v.title,phone:v.phone,country:v.country,timeline:v.timeline,at:new Date().toISOString()};
  setLead(l);if(!state.customer){state.customer=v.company;save()}
  applyLock();paintReport();status('');
  var t=$('#est-unlocked');if(t){t.focus()}
}
function submitLead(e){
  e.preventDefault();
  if($('#ld-website').value){return}
  if(Date.now()-formShownAt<3000){status('Please take a moment to check your details, then submit again.','bad');return}
  var v=validate();if(!v){status('Please fix the highlighted fields.','bad');return}
  var ref=newRef(),payload={lead:Object.assign({ref:ref},v),estimate:snapshot(),report:reportText(),page:location.href};
  pending={v:v,ref:ref,payload:payload};
  if(!ENDPOINT){
    try{console.warn('TechniMonk estimator: no endpoint set, so this lead was not sent anywhere. See lead-capture/SETUP.md.')}catch(x){}
    finish(v,ref);return;
  }
  var btn=$('#ld-submit');btn.disabled=true;
  if(CFG.verifyEmail!==false){
    status('Sending a verification code to '+v.email+'...');
    post({action:'code',email:v.email,first:v.first}).then(function(r){
      btn.disabled=false;
      if(!r||!r.ok){status(SERR[r&&r.error]||'We could not send a code just now. Please try again.','bad');return}
      $('#lead-form').hidden=true;$('#code-wrap').hidden=false;$('#code-email').textContent=v.email;status('');$('#ld-code').focus();
    }).catch(function(){btn.disabled=false;status('We could not reach our server. Check your connection and try again, or email '+(CFG.email||'us')+'.','bad')});
  }else{
    status('Sending...');
    post(Object.assign({action:'lead'},payload)).then(function(r){
      btn.disabled=false;
      if(!r||!r.ok){status(SERR[r&&r.error]||'Something went wrong. Please try again.','bad');return}
      finish(v,r.ref||ref);
    }).catch(function(){btn.disabled=false;status('We could not reach our server. Please try again.','bad')});
  }
}
function submitCode(e){
  e.preventDefault();if(!pending)return;
  var code=($('#ld-code').value||'').replace(/\D/g,'');
  if(code.length!==6){status('Enter the 6-digit code from the email.','bad');return}
  var btn=$('#code-submit');btn.disabled=true;status('Checking...');
  post(Object.assign({action:'lead',code:code},pending.payload)).then(function(r){
    btn.disabled=false;
    if(!r||!r.ok){status(SERR[r&&r.error]||'Something went wrong. Please try again.','bad');return}
    finish(pending.v,r.ref||pending.ref);pending=null;
  }).catch(function(){btn.disabled=false;status('We could not reach our server. Please try again.','bad')});
}
function paintReport(){
  applyLock();
  var c=calc(state),p=buildPlan(state,c),ld=lead();
  $('#rep-stats').innerHTML=
    '<div class="stat"><b>'+esc(c.mes.short)+'</b><span>MES platform</span></div>'+
    '<div class="stat"><b>'+fmt(c.total)+'</b><span>man-days in total</span></div>'+
    '<div class="stat"><b>'+p.weeks+' weeks</b><span>go-live in week '+p.goWeek+'</span></div>'+
    '<div class="stat"><b>'+c.N+' · '+c.recipes+'</b><span>interfaces · recipes</span></div>';
  $('#lead-box').hidden=!!ld;$('#dl-box').hidden=!ld;
  if(ld){$('#who').innerHTML='<span>Unlocked for <b>'+esc(ld.first+' '+ld.last)+'</b>, '+esc(ld.company)+(ld.ref?' · ref '+esc(ld.ref):'')+'</span><button class="btn ghost sm" type="button" id="not-me">Not you?</button>';
    $('#not-me').addEventListener('click',function(){try{localStorage.removeItem(LK)}catch(x){}window.__tmLead=null;$('#lead-form').hidden=false;$('#code-wrap').hidden=true;formShownAt=Date.now();paintReport()});}
  else{
    if(!fieldEl('company').value&&state.customer)fieldEl('company').value=state.customer;
    if(!formShownAt)formShownAt=Date.now();
  }
}
$('#lead-form').addEventListener('submit',submitLead);
$('#code-form').addEventListener('submit',submitCode);
$('#code-resend').addEventListener('click',function(){$('#code-wrap').hidden=true;$('#lead-form').hidden=false;status('');formShownAt=Date.now()-3000;});
$('#lead-form').addEventListener('input',function(e){var f=e.target.closest('.field');if(f&&f.classList.contains('bad')&&e.target.id)setErr(e.target.id.slice(3),'')});
$('#dl-pdf').addEventListener('click',savePDF);
$('#dl-html').addEventListener('click',downloadHTML);
$('#dl-csv').addEventListener('click',downloadCSV);
$$('[data-unlock]').forEach(function(b){b.addEventListener('click',function(){go('report')})});
document.addEventListener('focusin',function(e){if(e.target.closest&&e.target.closest('#lead-form')&&!formShownAt)formShownAt=Date.now()});

syncQuestionnaire();
show(route());
applyLock();
})();
