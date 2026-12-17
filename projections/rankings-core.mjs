import {rotationContext} from './rotation-context.mjs?v=combined-blend-20261119';
import {nfbcPositions} from './nfbc-2027.mjs';
import {hitterABPerPA} from './playing-time-preview.mjs?v=rotation-rates-20261104-1';
import {projectInningsPerStart} from './pitcher-starts.mjs?v=hybrid-full-1';
import {projectSaves} from './saves.mjs?v=closer-probability-20261115';
import {roundInnings,roundWorkloadVariant} from './workload-rounding.mjs?v=workload-rounding-1';
import {playerOrganizations} from './player-organizations.mjs?v=rr-20261113-1';
import {projectWins} from './pitcher-wins.mjs?v=rr-20261113-1';
import {completedProjection} from './complete-projection.mjs?v=pa-budget-20261120';
import {hitterOutcomeStats} from './hitter-outcomes.mjs?v=single-hr-total-20261109-1';
import {pitcherOutcomeStats} from './pitcher-outcomes.mjs?v=pitcher-research-20261118';
import {universalHitterProfile} from './universal-hitter-context.mjs?v=combined-blend-20261119';
export const fantasyRoles=['SP','RP','All P','All Hitters','All Players','C','1B','2B','3B','SS','OF','CI','MI','UT-only'];
const finite=x=>typeof x==='number'&&Number.isFinite(x);
export function rrRoleOptions(entries){
 const counts=new Map();for(const p of entries){const role=p.rr_role||'Unlisted';counts.set(role,(counts.get(role)||0)+1);}
 const priority=['CL','SU8','SU7','MID','LR'];
 const label=role=>({CL:'Closers / closer committees (CL)',SU8:'Setup · 8th inning (SU8)',SU7:'Setup · 7th inning (SU7)',MID:'Middle relief (MID)',LR:'Long relief (LR)',Bench:'Platoon starter (Bench)',Unassigned:'No RR role / unassigned'})[role]||(/^SP\d+$/.test(role)?'Rotation slot '+role.slice(2)+' ('+role+')':/^\d+$/.test(role)?'Lineup slot '+role:role);
 return [...counts].sort(([a],[b])=>{const ai=priority.indexOf(a),bi=priority.indexOf(b);return ai>=0||bi>=0?(ai<0?99:ai)-(bi<0?99:bi):a.localeCompare(b,undefined,{numeric:true});}).map(([value,count])=>({value,label:label(value),count}));
}
export function listRoles(rr,positions){
 if(rr.kind==='Pitcher')return rr.role==='Swingman'?['SP','RP','All P']:[rr.role,'All P'];
 const roles=['C','1B','2B','3B','SS','OF'].filter(p=>positions.includes(p));
 if(positions.some(p=>['1B','3B'].includes(p)))roles.push('CI');
 if(positions.some(p=>['2B','SS'].includes(p)))roles.push('MI');
 if(!roles.length&&positions.some(p=>['UT','DH'].includes(p)))roles.push('UT-only');
 return roles;
}
export function compileLists(rr,players,eligible){
 const profiles=new Map(players.map(p=>[`${p.mlbid}:${p.kind}`,p]));
 const resolve=(row,profile)=>nfbcPositions(row.mlbid,row.kind,2026)??
  (profile?.fantasy_positions?.length?profile.fantasy_positions:eligible(row.mlbid,row.kind,2026));
 const lists=Object.fromEntries(fantasyRoles.map(role=>[role,[]]));
 for(const row of rr.players){
  const profile=profiles.get(row.key)||null,positions=resolve(row,profile);
  const entry={...row,profile,identity:profile?.identity,name:profile?.player_name||row.name,positions};
  for(const role of listRoles(row,positions))lists[role].push(entry);
 }
 const assigned=new Set(rr.players.map(row=>row.key));
 for(const [key,profile] of profiles){
  const categories=profile.kind==='Pitcher'?['K_rate','ER_rate','H_rate','BB_rate']:['HR_rate','SB_rate','H_rate'];
  if(assigned.has(key)||!categories.every(field=>finite(profile.rates?.[field])))continue;
  const role=profile.kind==='Pitcher'?profile.assigned_role:'Hitter';
  if(!['Hitter','SP','RP','Swingman'].includes(role))continue;
  const positions=resolve(profile,profile);
  const membership=profile.neutral_context?null:playerOrganizations.players[String(profile.mlbid)],savedOrganization=profile.neutral_context?null:profile.projection_organization,
    org=membership?playerOrganizations.teams[String(membership[0])]:savedOrganization?[savedOrganization.id,savedOrganization.slug]:null;
  // Team filtering may use an organization; only RR assigns an MLB park/role.
  const entry={key,mlbid:profile.mlbid,identity:profile.identity,kind:profile.kind,role,name:profile.player_name,profile,positions,
    team:org?.[1]||'unassigned',team_id:null,organization_id:org?.[0]??null,
    organization_fgid:membership?.[1]??null,rr_role:'Unassigned',section:'unassigned',source_url:rr.source};
  for(const position of listRoles(entry,positions))lists[position].push(entry);
 }
 const pool=[...new Map(Object.values(lists).flat().map(entry=>[entry.key,entry])).values()];
 lists['All Hitters']=pool.filter(entry=>entry.kind==='Hitter');lists['All Players']=pool;
 for(const rows of Object.values(lists))if(new Set(rows.map(r=>r.key)).size!==rows.length)throw Error('Duplicate player in a role list.');
 return lists;
}
export function reconcileOrder(saved,available){
 const allowed=new Set(available),seen=new Set();
 return [...(Array.isArray(saved)?saved:[]),...available].filter(id=>allowed.has(id)&&!seen.has(id)&&seen.add(id));
}
export function moveRank(order,key,index){
 if(!order.includes(key)||!Number.isInteger(index))throw Error('Invalid rank change.');
 const next=order.filter(id=>id!==key);next.splice(Math.max(0,Math.min(next.length,index)),0,key);return next;
}
export function readBackup(data,available){
 if(data?.kind!=='roster-atlas-starter-rankings'||![1,2].includes(data.version)||!data.orders||typeof data.orders!=='object')throw Error('This is not a starter-ranking backup.');
 const result={};
 for(const role of fantasyRoles){
  const ids=((role==='All P'&&data.version===1)||['All Hitters','All Players'].includes(role))&&data.orders[role]==null?[]:data.orders[role];
  if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string')||new Set(ids).size!==ids.length)throw Error('Invalid '+role+' ranking.');
  result[role]=reconcileOrder(ids,available[role]);
 }
 return result;
}
export function readExclusions(data,available){
 const result={};
 for(const role of fantasyRoles){
  const ids=data.excluded?.[role]??[];
  if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string')||new Set(ids).size!==ids.length)throw Error('Invalid '+role+' exclusions.');
  result[role]=ids.filter(id=>available[role].includes(id));
 }
 return result;
}
export function projection(core,pt,entry,options={}){
 const forecast=playerProjection(core,pt,entry,options);
 const risk=core.component_blend_risk?.[entry.mlbid+':'+entry.kind];
 if(risk)Object.assign(forecast.stats,risk);
 const median=core.mcMedian?.[entry.mlbid+':'+entry.kind];
 if(median&&(options.method??'projected')==='projected'&&!options.pitcherDestination&&
    (options.savesRole??'auto')==='auto'&&!finite(options.workloadOverrides?.[entry.key])){
  return medianProjection(forecast,entry.kind,median,options.view);
 }
 return forecast;
}
// Each outcome is ranked independently. Reconstructing ratios from median counts
// or adding category medians would give a different result from the simulation.
export function medianProjection(base,kind,m,view){
 const bat=kind==='Hitter',stats={...base.stats};
 const visible=bat?['HR','SB','R','RBI','AVG','OBP','SLG','OPS']:['K','W','SV','ERA','WHIP'];
 for(const key of [...visible,'GS','FP','SD3','SD5'])stats[key]=m[key];
 for(const k of ['K_pct','BB_pct'])stats[k]=finite(m[k])?100*m[k]:null;
 stats.K_minus_BB_pct=finite(m.K_pct)&&finite(m.BB_pct)?100*(m.K_pct-m.BB_pct):null;
 const result={...base,stats,source:'2027 MC Median'};
 if(bat){
  result.PA=m.PA;result.AB=m.AB;
  stats.Power=m.AB>0?m.HR/m.AB:null;stats.Speed=m.AB>0?m.SB/m.AB:null;
  result.batting={H:m.H,BB:m.BB,AB:m.AB,HBP:m.HBP,TB:m.H+m.D+2*m.T+3*m.HR,SF:Math.max(0,m.PA-m.AB-m.BB-m.HBP)};
 }else{
  result.IP=m.IP;stats.HR_allowed=m.HR;
  result.wins={W:m.W,source:result.source};
  result.saves={...base.saves,SV:m.SV,source:result.source,detailText:'Median saves across 12,000 seasons.'};
 }
 if(view!=='quality'){
  result.grades=bat?{Power:m.z_HR,Speed:m.z_SB,AVG:m.z_AVG,R:m.z_R,RBI:m.z_RBI}:
   {K:m.z_K,ERA:m.z_ERA,WHIP:m.z_WHIP,W:m.z_W,SV:m.z_SV};
  result.sum=m.SD3;result.sum_full=m.SD5;result.sum_with_runs_rbi=bat?m.SD5:m.SD3;
 }
 return result;
}
function playerProjection(core,pt,entry,{model='original',method='projected',park='current',view='contribution',saves=null,savesRole='auto',savesOverrides={},workloadOverrides={},pitcherDestination,pitcherTeamContext}={}){
 if(core.projection_model==='complete_20261104')return completedProjection(core,pt,entry,{model,method,view,saves,savesRole,savesOverrides,workloadOverrides,pitcherDestination,pitcherTeamContext});
 if(method==='rotation_context'){
  const next=rotationContext(core,pt,entry);
  return projection(next.core,next.pt,next.entry,{model,method:'projected',park,view,saves,savesRole,savesOverrides,workloadOverrides});
 }
 const p=method==='standard'?universalHitterProfile(core,entry.profile):entry.profile;
 if(!p)return {PA:null,AB:null,IP:null,stats:{},grades:{},sum:null,offense_grade:null,pitching_grade:null};
 const contextMode=method==='fa_context'||core.runs_rbi_default===true,workloadMethod=method==='fa_context'?'projected':method;
 const r={...p.rates},factor=core.park_mode==='as_projected'||park==='neutral'?null:(p.parks?.[String(entry.team_id)]||core.park_priors?.[p.kind]?.[String(entry.team_id)]);
 if(factor&&finite(r.HR_rate)&&finite(r.H_rate)){
  const hr=r.HR_rate,nh=r.H_rate-hr;r.HR_rate=hr*factor.HR;r.H_rate=r.HR_rate+nh*factor.NH;
  if(p.kind==='Pitcher'&&finite(r.ER_rate))r.ER_rate=Math.max(0,r.ER_rate+core.run_weights.HR*(r.HR_rate-hr)+core.run_weights.NH*(nh*factor.NH-nh));
 }
 const record=pt.players[entry.key],variant=workloadMethod==='standard'?null:roundWorkloadVariant(record?.variants[workloadMethod==='projected'?record.selected.replace(/_age$/,''):workloadMethod]);
 const startVariant=workloadMethod==='standard'?record?.variants[record.selected?.replace(/_age$/,'')]:variant;
 const startLength=p.kind==='Pitcher'&&workloadMethod==='projected'&&p.sp_workload?{...p.sp_workload,model:'SP appearances × BF/appearance'}:p.kind==='Pitcher'&&[entry.role,p.assigned_role].some(role=>['SP','Swingman'].includes(role))?projectInningsPerStart(p.mlbid,startVariant?.weights):null;
 const preview=workloadOverrides[entry.key],hasPreview=finite(preview)&&preview>=0,abPA=hitterABPerPA(p,record,variant),previewPA=hasPreview&&p.kind==='Hitter'&&abPA>0?Math.round(preview):null;
 const workload=hasPreview&&p.kind==='Pitcher'?preview:finite(previewPA)?previewPA*abPA:workloadMethod==='standard'?(p.kind==='Hitter'?(abPA>0?600*abPA:null):entry.role==='SP'?175:entry.role==='Swingman'?100:60):(p.kind==='Hitter'?variant?.AB:variant?.IP),load=p.kind==='Pitcher'?roundInnings(workload):workload;
 const cat=(rates,c)=>({Power:rates.HR_rate,Speed:rates.SB_rate,AVG:rates.H_rate,K:rates.K_rate,ERA:finite(rates.ER_rate)?9*rates.ER_rate:null,WHIP:finite(rates.H_rate)&&finite(rates.BB_rate)?rates.H_rate+rates.BB_rate:null})[c];
 const categories=p.kind==='Hitter'?['Power','Speed','AVG']:['K','ERA','WHIP'],grades={},stats={};
 for(const c of categories){
  const rate=cat(r,c),base=cat(p.rates,c),env=core.standardized_model.environment[c],sign=['ERA','WHIP'].includes(c)?-1:1;
  stats[c]=finite(rate)?rate:null;
  const st=workloadMethod==='standard'?core.standards[c]:core.projected_contribution_standards?.[workloadMethod]?.[c]??pt.standards[model]?.[workloadMethod]?.[c];
  let z=null;
  if(view==='quality'&&finite(rate)&&finite(base)&&finite(p.category_standardized?.[c]))z=p.category_standardized[c]+sign*(rate-base)/env.sd;
  if(view==='contribution'&&st&&finite(rate)&&finite(load)){
   const value=['Power','Speed','K'].includes(c)?rate*load:c==='AVG'?(rate-st.reference_rate)*load:(st.reference_rate-rate)*load/(c==='ERA'?9:1);
   z=(value-st.contribution_mean)/st.contribution_sd;
  }
  grades[c]=finite(z)?z:null;
 }
 const total=c=>finite(stats[c])&&finite(load)?stats[c]*load:null;
 const savesLoad=!hasPreview&&workloadMethod==='projected'&&p.sp_workload?roundInnings(p.sp_workload.saves_reference_IP):load;
 const save=p.kind==='Pitcher'?projectSaves(saves,p.mlbid,savesLoad,savesRole,{method:workloadMethod,overrides:savesOverrides,workloadOverrides}):null;
 const win=p.kind==='Pitcher'?projectWins(core.pitcher_outcomes,p.mlbid,{IP:load,ERA:stats.ERA,WHIP:stats.WHIP,depth:workloadMethod==='projected'?null:startLength?.IP_per_start}):null;
 if(p.kind==='Pitcher'&&core.pitcher_outcomes){
  const refs=core.pitcher_outcomes.standards?.[view==='quality'?'quality':'contribution']?.[workloadMethod];
  for(const c of ['W','SV']){
   const count=c==='W'?win?.W:save?.SV,den=c==='W'?load:savesLoad,st=refs?.[c];
   const value=view==='quality'?(finite(count)&&den>0?count/den:null):count;
   grades[c]=st?.sd>0&&finite(value)?(value-st.mean)/st.sd:null;
  }
 }
 const context=core.runs_rbi_context?.players?.[String(p.mlbid)];
 const batting=p.kind==='Hitter'?p.projected_batting?.combined:null;
 if(p.kind==='Hitter')Object.assign(stats,hitterOutcomeStats(core,p,batting));
 else Object.assign(stats,pitcherOutcomeStats(p,stats),{SVO_share_pct:finite(save?.teamOpportunityShare)?100*save.teamOpportunityShare:null,
  closer_probability_pct:finite(save?.closerProbability)?100*save.closerProbability:null});
 const contextPA=finite(previewPA)?previewPA:workloadMethod==='standard'&&p.kind==='Hitter'?600:finite(variant?.PA)?variant.PA:null;
 const contextualTotal=category=>!context||!finite(contextPA)||!finite(context[category])?null:context.PA>0?context[category]*contextPA/context.PA:context.PA===0&&contextPA===0?0:null;
 const runStats=contextMode&&p.kind==='Hitter'?{R:contextualTotal('R'),RBI:contextualTotal('RBI')}:{};
 const sum=categories.every(c=>finite(grades[c]))?categories.reduce((a,c)=>a+grades[c],0):null;
 if(contextMode&&p.kind==='Hitter'&&core.runs_rbi_context?.standards){
  const references=core.runs_rbi_context.standards[view==='quality'?'quality':'contribution'];
  for(const c of ['R','RBI']){
   const st=references?.[c],value=view==='quality'?(context?.PA>0?context[c]/context.PA:null):runStats[c];
   grades[c]=st&&st.sd>0&&finite(value)?(value-st.mean)/st.sd:null;
  }
 }
 const sum_with_runs_rbi=p.kind==='Pitcher'?sum:finite(sum)&&finite(grades.R)&&finite(grades.RBI)?sum+grades.R+grades.RBI:null;
 const sum_full=p.kind==='Pitcher'?(finite(sum)&&finite(grades.W)&&finite(grades.SV)?sum+grades.W+grades.SV:null):sum_with_runs_rbi;
 const scale=batting&&finite(load)&&batting.AB_PA>0?load/batting.AB_PA:null;
 const battingCounts=batting?Object.fromEntries(['H','BB','AB','TB','HBP','SF'].map(c=>[c,finite(scale)?batting[c+'_PA']*scale:null])):null;
 return {pitching_grade:p.kind==='Pitcher'&&finite(p.pitching_grade)?p.pitching_grade:null,offense_grade:p.kind==='Hitter'&&finite(p.offense_grade)?p.offense_grade:null,IP_per_start:startLength?.IP_per_start??null,startLength,PA:finite(previewPA)?previewPA:workloadMethod==='standard'&&p.kind==='Hitter'?600:variant?.PA??null,AB:p.kind==='Hitter'&&finite(load)?load:null,IP:p.kind==='Pitcher'&&finite(load)?load:null,...(batting?{batting:battingCounts}:{}),stats:{...stats,HR:total('Power'),SB:total('Speed'),K:total('K'),SV:save?.SV??null,...(core.pitcher_outcomes&&p.kind==='Pitcher'?{W:win?.W??null}:{}),...runStats,...(batting?{OPS:batting.OPS}:{})},saves:save,...(win?{wins:win}:{}),grades,sum,sum_with_runs_rbi,...(core.pitcher_outcomes?{sum_full}:{})};
}
