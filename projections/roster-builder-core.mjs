import {componentRiskColumns} from './component-risk.mjs?v=pa-budget-20261120';
import {isSavedWorkload,validateWorkloadScenario} from './playing-time-scenarios.mjs?v=frozen-workloads-1';
import {roundInnings} from './workload-rounding.mjs?v=workload-rounding-1';

import {lineupOptions,unitSkills} from './lineup.mjs';
import {nfbcPositions} from './nfbc-2027.mjs';
export const rosterPositions=['C','1B','2B','SS','3B','OF','UT','SP','RP'];
export const hitterTargets={C:4,'1B':3,'2B':3,SS:3,'3B':3,OF:10};
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const plain=value=>value&&typeof value==='object'&&!Array.isArray(value);
const text=(value,max)=>typeof value==='string'&&value.length<=max;
const validAge=value=>finite(value)&&value>0&&value<100;
const externalIdentity=(id,identity)=>Number.isInteger(id)&&id<0&&identity?.source==='adp'&&Number.isInteger(identity.id)&&identity.id===-id;
export function projectionAge(entry,pick,season){
 if(validAge(entry?.profile?.projection_age))return entry.profile.projection_age;
 const snapshot=pick?.snapshot;
 const age=validAge(snapshot?.age)&&Number.isInteger(snapshot.season)?snapshot.age+season-snapshot.season:null;
 return validAge(age)?age:null;
}
export function rosterAges(rows,season){
 return Object.fromEntries(['Hitter','Pitcher'].map(kind=>{
  const group=rows.filter(row=>row.pick.kind===kind),ages=group.map(row=>projectionAge(row.entry,row.pick,season)).filter(validAge);
  return [kind,{average:ages.length?ages.reduce((a,b)=>a+b,0)/ages.length:null,known:ages.length,total:group.length}];
 }));
}
export function assignmentOptions(entry){
 if(entry.kind==='Pitcher')return ['SP','RP'];
 return [...new Set([...rosterPositions.filter(pos=>pos!=='UT'&&pos!=='SP'&&pos!=='RP'&&entry.positions?.includes(pos)),'UT'])];
}
// Reconcile validated local and imported picks without replacing a valid user choice.
export function refreshNfbcPicks(team,season){
 const changes=[];
 for(const pick of team.picks){
  if(pick.placeholder||pick.kind!=='Hitter')continue;
  const positions=nfbcPositions(pick.mlbid,pick.kind,season-1);
  if(!positions)continue;
  pick.eligible=assignmentOptions({kind:pick.kind,positions});
  if(!pick.eligible.includes(pick.position)){
   const old=pick.position;
   pick.position=pick.eligible[0];
   changes.push(pick.name+' moved from '+old+' to '+pick.position+'.');
  }
  if(pick.lineupSlot&&!lineupOptions(pick).includes(pick.lineupSlot)){
   changes.push(pick.name+' needs a new lineup slot (previously '+pick.lineupSlot+').');
   delete pick.lineupSlot;
  }
 }
 return changes;
}
export function rosterTargets(split='27/23'){
 const hitters=split==='28/22'?28:27,pitchers=50-hitters;
 return {hitters,pitchers,positions:{...hitterTargets,UT:hitters-26,SP:16,RP:pitchers-16}};
}
export function createTeam(name='My draft'){
 if(!text(name,80)||!name.trim())throw Error('Enter a team name from 1 to 80 characters.');
 return {id:'team:'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),name:name.trim(),split:'27/23',method:'projected',park:'current',view:'contribution',sumSort:'sum',dcTarget:80,showGuidelines:false,picks:[]};
}
export function cleanForecast(forecast){
 const number=value=>finite(value)?value:null;
 return {pitching_grade:number(forecast?.pitching_grade),offense_grade:number(forecast?.offense_grade),IP_per_start:number(forecast?.IP_per_start),PA:number(forecast?.PA),AB:number(forecast?.AB),IP:number(forecast?.IP),
  ...(plain(forecast?.batting)?{batting:Object.fromEntries(['H','BB','AB','TB','HBP','SF'].map(key=>[key,number(forecast.batting[key])]))}:{}),
  stats:{...Object.fromEntries(['R','HR','RBI','SB','AVG','K','SV','ERA','WHIP'].map(key=>[key,number(forecast?.stats?.[key])])),...Object.fromEntries(['OBP','SLG','OPS','BABIP','AVG_against','BABIP_against','xHR_FB_pct','xHR','HR_allowed','W','K_pct','BB_pct','H_per_100','OUT_per_100','K_minus_BB_pct','SwStr_pct','SVO_share_pct','closer_probability_pct',...componentRiskColumns.map(([field])=>field)].filter(key=>Object.hasOwn(forecast?.stats||{},key)).map(key=>[key,number(forecast.stats[key])]))},
  grades:Object.fromEntries([...['Power','Speed','AVG','K','ERA','WHIP','R','RBI'],...['W','SV'].filter(key=>Object.hasOwn(forecast?.grades||{},key))].map(key=>[key,number(forecast?.grades?.[key])])),sum:number(forecast?.sum),sum_with_runs_rbi:number(forecast?.sum_with_runs_rbi),...(Object.hasOwn(forecast||{},'sum_full')?{sum_full:number(forecast.sum_full)}:{})};
}
export function defaultAssignment(entry,team){
 const options=assignmentOptions(entry),counts=positionProgress(team).counts,targets=rosterTargets(team.split).positions;
 if(entry.kind==='Pitcher'){
  const role=entry.role==='SP'||entry.profile?.assigned_role==='SP'?'SP':'RP';
  return counts[role]<targets[role]?role:options.find(pos=>counts[pos]<targets[pos])||role;
 }
 return options.find(pos=>pos!=='UT'&&counts[pos]<targets[pos])||options[0];
}
export function addPick(team,entry,forecast,{model,season}={}){
 if(team.picks.length>=50)throw Error('This roster already has 50 players. Remove a player before adding another.');
 if(team.picks.some(p=>p.mlbid===Number(entry.mlbid)))throw Error('That player is already on this team. Each player occupies one roster spot.');
 if(!Number.isInteger(Number(entry.mlbid))||(Number(entry.mlbid)<=0&&!externalIdentity(Number(entry.mlbid),entry.identity)))throw Error('This player has no usable player identity.');
 const position=defaultAssignment(entry,team),eligible=assignmentOptions(entry),used=new Set(team.picks.map(p=>p.round));
 const round=Array.from({length:50},(_,i)=>i+1).find(value=>!used.has(value))||50;
 const pick={key:entry.key,mlbid:Number(entry.mlbid),...(externalIdentity(Number(entry.mlbid),entry.identity)?{identity:entry.identity}:{}),name:entry.name,kind:entry.kind,eligible,position,round,note:'',reliefType:position==='RP'?(entry.rr_role==='CL'?'closer':'spec'):'other',
  snapshot:{model:model||'recommended',season:season||2027,age:projectionAge(entry,null,season||2027),saved_at:new Date().toISOString(),forecast:cleanForecast(forecast)}};
 return {...team,picks:[...team.picks,pick]};
}
export function addPlaceholder(team,{name,position,note=''}={}, {season=2027}={}){
 if(team.picks.length>=50)throw Error('This roster already has 50 players. Remove a player before adding another.');
 if(!text(name,120)||!name.trim())throw Error('Enter a player name from 1 to 120 characters.');
 if(!rosterPositions.includes(position)||!text(note,500))throw Error('Choose a position and keep notes within 500 characters.');
 if(team.picks.some(p=>p.name.trim().toLowerCase()===name.trim().toLowerCase()))throw Error('That player name is already on this team.');
 const kind=['SP','RP'].includes(position)?'Pitcher':'Hitter';
 const eligible=rosterPositions.filter(pos=>kind==='Pitcher'?['SP','RP'].includes(pos):!['SP','RP'].includes(pos));
 const used=new Set(team.picks.map(p=>p.round)),round=Array.from({length:50},(_,i)=>i+1).find(n=>!used.has(n));
 let key;do{key='manual:'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);}while(team.picks.some(p=>p.key===key));
 const pick={key,mlbid:null,placeholder:true,name:name.trim(),kind,eligible,position,round,note,
  reliefType:position==='RP'?'spec':'other',snapshot:{model:'placeholder',season,age:null,saved_at:new Date().toISOString(),forecast:cleanForecast(null)}};
 return {...team,picks:[...team.picks,pick]};
}
export function positionProgress(team){
 const counts=Object.fromEntries(rosterPositions.map(pos=>[pos,0]));
 let hitters=0,pitchers=0;
 for(const pick of team.picks){counts[pick.position]++;if(pick.kind==='Hitter')hitters++;else pitchers++;}
 const filled=Object.entries(hitterTargets).reduce((sum,[pos,target])=>sum+Math.min(counts[pos],target),0);
 return {counts,hitters,pitchers,spots:team.picks.length,extraHitters:hitters-filled,targets:rosterTargets(team.split)};
}
export function teamTotals(rows){
 const totals={},coverage={};
 const sum=(metric,kind,get)=>{
  const group=rows.filter(row=>row.pick.kind===kind),values=group.map(get).filter(finite);
  totals[metric]=values.length?values.reduce((a,b)=>a+b,0):null;coverage[metric]={known:values.length,total:group.length};
 };
 for(const metric of ['PA','AB','R','HR','RBI','SB'])sum(metric,'Hitter',row=>metric==='PA'||metric==='AB'?row.forecast?.[metric]:row.forecast?.stats?.[metric]);
 for(const metric of ['IP','K','W','SV'])sum(metric,'Pitcher',row=>metric==='IP'?row.forecast?.IP:row.forecast?.stats?.[metric]);
 const ratio=(metric,kind,weight)=>{
  const group=rows.filter(row=>row.pick.kind===kind),valid=group.filter(row=>finite(row.forecast?.[weight])&&row.forecast[weight]>=0&&finite(row.forecast?.stats?.[metric]));
  const denominator=valid.reduce((sum,row)=>sum+row.forecast[weight],0);
  totals[metric]=denominator>0?valid.reduce((sum,row)=>sum+row.forecast.stats[metric]*row.forecast[weight],0)/denominator:null;
  coverage[metric]={known:valid.length,total:group.length};
 };
 ratio('AVG','Hitter','AB');ratio('ERA','Pitcher','IP');ratio('WHIP','Pitcher','IP');
 const hitters=rows.filter(row=>row.pick.kind==='Hitter'),valid=hitters.filter(row=>['H','BB','AB','TB','HBP','SF'].every(c=>finite(row.forecast?.batting?.[c])&&row.forecast.batting[c]>=0));
 const counts=Object.fromEntries(['H','BB','AB','TB','HBP','SF'].map(c=>[c,valid.reduce((sum,row)=>sum+row.forecast.batting[c],0)]));
 const obpDen=counts.AB+counts.BB+counts.HBP+counts.SF;
 totals.OPS=obpDen>0&&counts.AB>0?(counts.H+counts.BB+counts.HBP)/obpDen+counts.TB/counts.AB:null;
 coverage.OPS={known:valid.length,total:hitters.length};
 if(finite(totals.IP))totals.IP=roundInnings(totals.IP);
 return {totals,coverage};
}
export function validateTeam(raw){
 if(!plain(raw)||!text(raw.id,100)||!/^team:[A-Za-z0-9_-]+$/.test(raw.id)||!text(raw.name,80)||!raw.name.trim())throw Error('Invalid team identity or name.');
 if(!['27/23','28/22'].includes(raw.split)||(!['projected','dynamic_unbudgeted','fa_context','rotation_context','direct','ordered_ballast','standard'].includes(raw.method)&&!isSavedWorkload(raw.method))||!['current','neutral'].includes(raw.park)||!['contribution','quality'].includes(raw.view))throw Error('Invalid roster settings.');
 const workloadScenario=raw.workloadScenario?validateWorkloadScenario(raw.workloadScenario):null;
 if(isSavedWorkload(raw.method)&&workloadScenario?.id!==raw.method)throw Error('Missing saved playing-time scenario.');
 if(raw.sumSort!==undefined&&!['sum','sum_with_runs_rbi','sum_full'].includes(raw.sumSort))throw Error('Invalid Sum SD sort setting.');
 if(raw.dcTarget!==undefined&&![50,80,90].includes(raw.dcTarget))throw Error('Invalid Draft Champions target.');
 if(!Array.isArray(raw.picks)||raw.picks.length>50)throw Error('A team must contain at most 50 players.');
 const occupied=new Set(),seen=new Set(),picks=raw.picks.map(p=>{
  if(!plain(p)||!['Hitter','Pitcher'].includes(p.kind)||!text(p.name,120)||!p.name.trim())throw Error('Invalid or duplicate player.');
  const manual=p.placeholder===true;
  if(manual? p.mlbid!==null||!text(p.key,100)||!/^manual:[A-Za-z0-9_-]+$/.test(p.key)
    : !Number.isInteger(p.mlbid)||(p.mlbid<=0&&!externalIdentity(p.mlbid,p.identity))||p.key!==p.mlbid+':'+p.kind)throw Error('Invalid player identity.');
  const identity=manual?p.key:'mlb:'+p.mlbid;
  if(seen.has(identity))throw Error('Invalid or duplicate player.');seen.add(identity);
  if(!Array.isArray(p.eligible)||!p.eligible.length||p.eligible.some(pos=>!rosterPositions.includes(pos)||(p.kind==='Pitcher'?!['SP','RP'].includes(pos):['SP','RP'].includes(pos)))||!p.eligible.includes(p.position))throw Error('Invalid position assignment.');
  if(!Number.isInteger(p.round)||p.round<1||p.round>50||!text(p.note,500)||!['closer','spec','other'].includes(p.reliefType))throw Error('Invalid draft round, note, or relief designation.');
  if(!plain(p.snapshot)||!text(p.snapshot.model,40)||!Number.isInteger(p.snapshot.season)||!text(p.snapshot.saved_at,60)||!plain(p.snapshot.forecast))throw Error('Missing saved projection.');
  if(p.lineupSlot!==undefined){
   if(!lineupOptions(p).includes(p.lineupSlot)||occupied.has(p.lineupSlot))throw Error('Invalid or duplicate starting slot.');
   occupied.add(p.lineupSlot);
  }
  const skills=manual?{}:Object.fromEntries(unitSkills[p.kind].map(([key])=>[key,p.snapshot.skills?.[key]]).filter(([,value])=>finite(value)));
  const forecast=cleanForecast(manual?null:p.snapshot.forecast);
  if([forecast.IP_per_start,forecast.PA,forecast.AB,forecast.IP,...Object.entries(forecast.stats).filter(([key])=>key!=='K_minus_BB_pct').map(([,value])=>value),...Object.values(forecast.batting||{})].some(value=>finite(value)&&value<0))throw Error('Saved workload and outcome stats cannot be negative.');
  if(finite(forecast.stats.K_minus_BB_pct)&&Math.abs(forecast.stats.K_minus_BB_pct)>100)throw Error('Saved K-BB% must be between -100 and 100 percentage points.');
  if(finite(forecast.stats.BABIP_against)&&forecast.stats.BABIP_against>1)throw Error('Saved BABIP against must be between zero and one.');
  if(finite(forecast.stats.xHR_FB_pct)&&forecast.stats.xHR_FB_pct>100)throw Error('Saved xHR/FB% must be between 0 and 100.');
  return {...p,eligible:[...new Set(p.eligible)],snapshot:{model:manual?'placeholder':p.snapshot.model,season:p.snapshot.season,age:manual?null:validAge(p.snapshot.age)?p.snapshot.age:null,saved_at:p.snapshot.saved_at,...(Object.keys(skills).length?{skills}:{}),forecast}};
 });
 return {id:raw.id,name:raw.name.trim(),split:raw.split,method:raw.method,...(workloadScenario?{workloadScenario}:{}),park:raw.park,view:raw.view,sumSort:raw.sumSort||'sum',...(raw.dcTarget!==undefined?{dcTarget:raw.dcTarget}:{}),showGuidelines:raw.showGuidelines===true,picks};
}
export function readTeamFile(data){
 if(data?.kind!=='roster-atlas-draft-team'||data.version!==1)throw Error('This is not a Roster Atlas team file.');
 return validateTeam(data.team);
}
