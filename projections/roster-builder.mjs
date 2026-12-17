import {componentRiskColumns} from './component-risk.mjs?v=pa-budget-20261120';
import {workloadProfile,universalHitterNote} from './universal-hitter-context.mjs?v=combined-blend-20261119';
import {downsideBadgeHTML,mountDownsideTooltips} from './hitter-downside.mjs?v=downside-or-20261105-2';
import {hitterOutcomeColumns} from './hitter-outcomes.mjs?v=single-hr-total-20261109-1';
import {withPitcherDifference} from './pitcher-outcomes.mjs?v=pitcher-research-20261118';
import {mountWorkloadScenarios} from './playing-time-scenarios-ui.mjs?v=pa-budget-20261120';
import {playingTimePreviewStore,playingTimeInput,parsePlayingTime} from './playing-time-preview.mjs?v=saved-workloads-1';
import {draftChampionsPace,draftChampionsHTML,draftChampionsCSV} from './draft-champions.mjs?v=per-spot-1';
import {rotationContext} from './rotation-context.mjs?v=combined-blend-20261119';
import {pitcherTeamControls} from './pitcher-team-preview.mjs?v=pitcher-teams-20261118';
import {mountWHIPComparison,whipComparisonButton} from './whip-comparison.mjs?v=pa-budget-20261120';
import {projectedSkillsHTML} from './projected-skills.mjs?v=universal-600pa-1';
import {compileLists,projection} from './rankings-core.mjs?v=nfbc-2027-1';
import {starterRoles} from './starter-roles.mjs?v=rr-20261113-1';
import {rosterStatus} from './roster-status.mjs?v=rr-20261113-1';
import {formatInnings} from './workload-rounding.mjs?v=workload-rounding-1';
import {refreshNfbcPicks,assignmentOptions,createTeam,addPick,addPlaceholder,positionProgress,teamTotals,validateTeam,readTeamFile,cleanForecast,projectionAge,rosterAges} from './roster-builder-core.mjs?v=nfbc-2027-1';
import {lineupOptions,setLineupSlot,slots,unitSkills,playerUnitSkills,weightedSkill} from './lineup.mjs';
import {draftGuidelines} from './draft-guidelines.mjs?v=roster-builder-1';
import {attachContracts} from './rankings-contracts.mjs?v=recommended-contracts-1';
import {matchesTableFilters,mountTableFilters} from './table-filters.mjs?v=official-component-20261120';
import {is2027Rookie,rookieFilterNote} from './rookie-status.mjs?v=table-filters-20261107-1';

mountDownsideTooltips();
document.getElementById('rookie-filter-note').textContent=rookieFilterNote;
const $=id=>document.getElementById(id),esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite=value=>typeof value==='number'&&Number.isFinite(value),fmt=(value,digits=1)=>finite(value)?value.toFixed(digits):'—';
const parent=window.parent;
let scenarioUI=null;
const localPreviews=playingTimePreviewStore();
function workloadPreviews(){return parent.projectionWorkloadPreviews?.()??localPreviews.get(model);}
function setWorkloadPreview(key,value){if(parent.projectionSetWorkloadPreview)parent.projectionSetWorkloadPreview(key,value);else localPreviews.set(model,key,value);}
function renderPreviewControls(){const n=Object.keys(workloadPreviews()).length;$('playing-time-preview-count').textContent=n?n+' temporary edit'+(n===1?'':'s'):'';$('reset-playing-time').disabled=!n;}
function editWorkload(input){
 const key=input.dataset.workloadPreview,entry=entryByKey.get(key);if(!entry?.profile)return;
 try{const value=parsePlayingTime(input.value,entry.kind);setWorkloadPreview(key,value);forecastCache.clear();render();$('status').textContent=value===null?'Selected playing-time estimate restored.':'Temporary playing-time preview; save a scenario to redistribute and retain these workloads.';}
 catch(error){$('status').textContent=error.message;input.focus();}
}

let core,pt,saves,contracts,owner;
try{
 if(parent===window||!parent.projectionRankingOwner||!parent.skillGradesLoad)throw Error('Open Roster Atlas and sign in to use the roster builder.');
 owner=parent.projectionRankingOwner;
 [core,pt,saves,contracts]=await Promise.all([
  parent.skillGradesLoad(),
  parent.skillGradesWorkloadsLoad(),
  parent.projectionSavesLoad?.().catch(()=>null)??null,
  parent.projectionContractsLoad?.()??null
 ]);
 if(owner!==parent.projectionRankingOwner)throw Error('Session changed. Sign in again.');
}catch(error){$('status').textContent=error.message;throw error;}
const model=parent.skillGradesModel(),season=core.projection_season||2027;
if($('selected-model-note'))$('selected-model-note').textContent=core.projection_note||'';
if(core.official_component_workload){
 const option=$('workload').querySelector?.('[value=projected]');
 if(option)option.textContent=core.mcMedian?'MC median · 12,000 seasons':'Dynamic PA · team or league budget';
}else $('workload').querySelector?.('[value=dynamic_unbudgeted]')?.remove();
if(!core.runs_rbi_context)$('workload').querySelector?.('[value=fa_context]')?.remove();
if(!core.rotation_context)$('workload').querySelector?.('[value=rotation_context]')?.remove();
if(core.park_mode==='as_projected'){$('park').disabled=true;$('park').title='Open Compare Models for a pitcher to preview a destination team or neutral park.';}
const pool=compileLists(starterRoles,core.players,parent.projectionEligiblePositions)['All Players'];
attachContracts({pool},contracts,season);
let extraSkills={},lineupSkillNote='';
if(parent.projectionLineupSkills){
 try{
  const supplement=await parent.projectionLineupSkills();
  if(supplement.season===season)extraSkills=supplement.players;
 }catch{lineupSkillNote=' Supplement unavailable for takeoff and pSwStr.';}
 if(owner!==parent.projectionRankingOwner)throw Error('Session changed.');
}
const entryByKey=new Map(pool.map(entry=>[entry.key,entry]));
const compareWHIP=core.projection_model==='complete_20261104'&&parent.projectionWHIPComparison;
const compareHitters=core.projection_model==='complete_20261104'&&parent.projectionHitterComparison;
const pitcherTeams=await pitcherTeamControls(parent,core,()=>{forecastCache.clear();render();},$('status'));
mountWHIPComparison(document,compareWHIP,key=>entryByKey.get(key),pitcherTeams,compareHitters);
function pitcherTeamNote(entry){const name=pitcherTeams?.name(entry);return name?'<small>Team preview: '+esc(name)+'</small>':'';}
$('organization').innerHTML+=[...new Set(pool.map(p=>p.team))].sort().map(team=>'<option value="'+esc(team)+'">'+esc(team.replaceAll('-',' '))+'</option>').join('');
const storageKey='ra-draft-teams:v1:'+owner;
let teams={},activeId=null,page=0,filtered=[],rosterRows=[],forecastCache=new Map(),loadError='';
const poolFilterKey='ra-draft-pool-filters:v1:'+owner;
let savedPoolFilters=null;try{savedPoolFilters=JSON.parse(localStorage.getItem(poolFilterKey)||'null');}catch{}
const numericFilters=mountTableFilters({document,initial:savedPoolFilters?.numericFilters,onChange:()=>action(()=>{page=0;renderPool();persistPoolFilters();})});
for(const id of ['search','kind','position','forty-man','organization'])if(typeof savedPoolFilters?.[id]==='string')$(id).value=savedPoolFilters[id];
if(!['','yes','no','unknown','rookie'].includes($('forty-man').value))$('forty-man').value='';
function persistPoolFilters(){try{localStorage.setItem(poolFilterKey,JSON.stringify({...Object.fromEntries(['search','kind','position','forty-man','organization'].map(id=>[id,$(id).value])),numericFilters:numericFilters.get()}));}catch{$('status').textContent='Pool filters are active; device storage is unavailable.';}}
const eligibilityChanges=new WeakMap();
function applyEligibility(team){
 eligibilityChanges.set(team,refreshNfbcPicks(team,season));
 return team;
}
try{
 const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
 if(saved){
  if(saved.version!==1||!saved.teams||typeof saved.teams!=='object'||Object.keys(saved.teams).length>100)throw Error('Invalid saved team data.');
  for(const [id,raw] of Object.entries(saved.teams)){const team=applyEligibility(validateTeam(raw));if(id!==team.id)throw Error('Invalid saved team identity.');teams[id]=team;}
  activeId=saved.activeId;
 }
}catch(error){loadError='Saved teams could not be loaded: '+error.message;}
if(!Object.keys(teams).length){const team=createTeam();teams[team.id]=team;}
if(!core.official_component_workload)for(const team of Object.values(teams))if(team.method==='dynamic_unbudgeted')team.method='projected';
if(!core.runs_rbi_context)for(const team of Object.values(teams))if(team.method==='fa_context')team.method='projected';
if(!Object.hasOwn(teams,activeId))activeId=Object.keys(teams)[0];
const totalsColumns=[['PA','PA',0],['AB','AB',0],['R','R',1],['HR','HR',1],['RBI','RBI',1],['SB','SB',1],['AVG','AVG',3],['OPS','OPS',3],['IP','IP',2],['K','K',1],['W','W',1],['SV','SV',1],['ERA','ERA',2],['WHIP','WHIP',3]];
const playerColumns=[...withPitcherDifference(hitterOutcomeColumns),...totalsColumns.filter(([key])=>['IP','K','W','SV','ERA','WHIP'].includes(key)).flatMap(col=>col[0]==='IP'?[col,['IP_per_start','IP/Start est.',1]]:col[0]==='SV'?[col,['SVO_share_pct','Team SVO %',1],['closer_probability_pct','Closer %',1]]:[col])];
const gradeColumns=['Power','Speed','AVG','K','ERA','WHIP','R','RBI','W','SV'];
const modelNames={platoon:'Platoon skill-aged · integrated hitter splits',hybrid_full:'Full skills-first hybrid',recommended:'Recommended cutoffs',native:'Native sample regression',research:'Bayesian feature model',original:'Original live model'};
function currentTeam(){return teams[activeId];}
function assertOwner(){if(parent.projectionRankingOwner!==owner)throw Error('Session changed. Sign in again.');}
function forecast(entry,{preview=true}={}){
 const team=currentTeam(),key=entry.key+':'+team.method+':'+team.park+':'+team.view+':'+preview;
 if(!forecastCache.has(key))forecastCache.set(key,projection(core,pt,entry,{model,...scenarioSettings(team.method,preview),...pitcherTeams?.options(entry),park:team.park,view:team.view,saves,savesRole:parent.projectionSavesRole?.(entry.mlbid)||'auto',savesOverrides:parent.projectionSavesRoleOverrides?.()||{}}));
 return forecastCache.get(key);
}
function liveSkills(entry,f){
 const profile=workloadProfile(core,pt,entry,scenarioSettings(currentTeam().method,false).method);
 return playerUnitSkills(entry.kind,profile,f,extraSkills[entry.key]);
}
function pickForecast(pick){
 const entry=entryByKey.get(pick.key),live=Boolean(entry?.profile);
 if(live){const f=forecast(entry);return {pick,entry,live,forecast:f,skills:liveSkills(entry,f)};}
 const saved=pick.snapshot.forecast;
 const risk=pick.snapshot.season===season?core.component_blend_risk?.[pick.key]:null;
 return {pick,entry,live,skills:pick.snapshot.skills,forecast:risk?{...saved,stats:{...saved.stats,...risk}}:saved};
}
function optionsForPick(pick){
 const entry=entryByKey.get(pick.key),options=entry?assignmentOptions(entry):pick.eligible;
 return [...new Set([...options,pick.position])];
}
function refreshSnapshots(){
 const team=currentTeam();
 team.picks=team.picks.map(pick=>{
  const entry=entryByKey.get(pick.key);if(!entry?.profile)return pick;
  const f=forecast(entry,{preview:false});
  return {...pick,eligible:optionsForPick(pick),snapshot:{model,season,age:projectionAge(entry,pick,season),saved_at:new Date().toISOString(),skills:liveSkills(entry,f),forecast:cleanForecast(f)}};
 });
}
function persist(message='Saved on this device · export a team file for backup or another device.'){
 assertOwner();const selected=scenarioUI?.selected();if(selected&&currentTeam().method===selected.id)currentTeam().workloadScenario=selected;refreshSnapshots();
 try{localStorage.setItem(storageKey,JSON.stringify({version:1,activeId,teams,updated_at:new Date().toISOString()}));$('status').textContent=message;}
 catch{$('status').textContent='Device storage is unavailable. Export a team file before leaving this page.';}
}
function action(fn){try{assertOwner();fn();}catch(error){$('status').textContent=error.message;}}
function teamControls(){
 const team=currentTeam();
 if(scenarioUI){scenarioUI.sync(team.workloadScenario);}
 $('dc-target').value=String(team.dcTarget??80);
 $('team').innerHTML=Object.values(teams).map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join('');$('team').value=activeId;
 $('team-name').value=team.name;$('split').value=team.split;$('workload').value=team.method;$('park').value=team.park;$('view').value=team.view;$('show-guidelines').checked=team.showGuidelines;$('pool-sum-sort').value=team.sumSort||'sum';
 scenarioUI?.sync();
}
function renderTracker(){
 const progress=positionProgress(currentTeam()),target=progress.targets;
 $('split-tracker').innerHTML='<span><strong>'+progress.spots+' / 50</strong> spots</span><span class="'+(progress.hitters>target.hitters?'over':'')+'">Hitters <strong>'+progress.hitters+' / '+target.hitters+'</strong></span><span class="'+(progress.pitchers>target.pitchers?'over':'')+'">Pitchers <strong>'+progress.pitchers+' / '+target.pitchers+'</strong></span>';
 $('position-tracker').innerHTML=['C','1B','2B','SS','3B','OF','SP','RP'].map(pos=>{
  const count=progress.counts[pos],goal=target.positions[pos];return '<span class="position-chip '+(count>=goal?'met':'open')+'" title="'+Math.max(0,goal-count)+' more '+pos+' needed">'+pos+' <strong>'+count+'/'+goal+'</strong></span>';
 }).join('')+'<span class="position-chip '+(progress.extraHitters>=target.positions.UT?'met':'open')+'" title="Hitters beyond the 26 position minimums, including UT assignments">Extra H <strong>'+progress.extraHitters+'/'+target.positions.UT+'</strong></span>';
 const ages=rosterAges(rosterRows,season);
 $('age-tracker').innerHTML='<span class="muted">July 1, '+season+'</span>'+['Hitter','Pitcher'].map(kind=>{const group=ages[kind];return '<span title="Arithmetic mean of known ages at July 1, '+season+'; every drafted player has equal weight">Avg '+kind.toLowerCase()+' age <strong>'+fmt(group.average)+'</strong> <small>'+group.known+'/'+group.total+' known</small></span>';}).join('');
 $('roster-count').textContent=progress.spots+' drafted · '+Math.max(0,50-progress.spots)+' spots open';
 $('position-note').textContent='Targets are minimums; extra players can fill any eligible hitter position or UT. Each player is counted once, in the assigned position. Extra H counts hitter depth beyond the 26 position minimums. '+parent.projectionPositionNote(2026);
 const changes=eligibilityChanges.get(currentTeam());
 if(changes?.length)$('position-note').textContent='NFBC changes on load. '+changes.join(' ')+' '+$('position-note').textContent;
}
function renderTotals(){
 const {totals,coverage}=teamTotals(rosterRows);
 const pace=draftChampionsPace(rosterRows,currentTeam().dcTarget??80,{totals,coverage});
 $('dc-rates').innerHTML=draftChampionsHTML(pace);
 $('dc-summary').textContent=pace.known?pace.met+'/10 categories meet '+pace.level+'% pace'+(pace.known<10?' · '+pace.known+'/10 rated':'')+(pace.partial?' · partial coverage':''):'Add players to compare pace';
 $('dc-export').disabled=!pace.known;
 $('totals').innerHTML=totalsColumns.map(([key,label,digits])=>{
  const value=key==='IP'?formatInnings(totals[key]):fmt(totals[key],digits),c=coverage[key];
  return '<dl class="total"><dt>'+label+'</dt><dd>'+value+'</dd><small>'+(c.known<c.total?'Partial · '+c.known+'/'+c.total+' players':'')+'</small></dl>';
 }).join('');
 const saved=rosterRows.filter(row=>!row.live&&!row.pick.placeholder).length,manual=rosterRows.filter(row=>row.pick.placeholder).length;
 $('projection-label').textContent=season+' · '+(core.model_name||modelNames[model]||model);
 $('runs-rbi-note').textContent=scenarioSettings(currentTeam().method,false).method==='standard'?universalHitterNote:(core.runs_rbi_default||scenarioSettings(currentTeam().method,false).method==='fa_context')?(core.runs_rbi_context?.note||''):core.runs_rbi_context?'Choose Projected + FA-aware R/RBI under Playing time to show runs and RBI.':'FA-aware R/RBI is available with the Platoon skill-aged model.';
 $('totals-note').textContent=(scenarioSettings(currentTeam().method,false).method==='rotation_context'?(core.rotation_context?.note||'')+' ':'')+'AVG is weighted by AB; OPS combines the OBP and SLG component counts; ERA and WHIP by IP. Missing projections are excluded and marked partial. '+(core.runs_rbi_default?'R/RBI totals and SDs are included by default.':'R/RBI SDs are available through Projected + FA-aware R/RBI.')+' '+(core.pitcher_outcomes?'Wins use ratios, start depth, innings and team R/162. All-5 Sum SD includes W/SV for pitchers and R/RBI for hitters. W/SV SDs are category grades, not forecast uncertainty. ':'')+(core.complete_projection?' Base-3 and with-R/RBI sums remain available. Completed W/SV totals scale with innings; manual saves-role choices retain the existing scenario model. ':' Base-3 and with-R/RBI sums remain available. Saves use the existing role/IP model. ')+(model==='platoon'?'Supported SPs use projected starts and BF/start to determine workload. Their projected IP/Start uses that depth estimate. Saves allocation retains its previously published workload assumptions. Other roles and workload alternatives retain their previous estimates. ':'IP/Start is a separate three-year MLB starter-only length estimate using the selected playing-time recency weights; it does not change projected IP. No MLB starts in the window means unavailable. ')+''+(saved?saved+' player(s) use their saved projection because the current pool has no usable profile.':'Available players use the current selected model.')+(manual?' '+manual+' placeholder(s) count toward roster and position targets; their projections and ages are unknown.':'');
}
function statValue(f,key){return key==='PA'||key==='AB'||key==='IP'||key==='IP_per_start'?f?.[key]:f?.stats?.[key];}
function statCells(f,showStart=true,entry=null){return playerColumns.map(([key,,digits])=>{
 const input=entry?.profile&&key===(entry.kind==='Pitcher'?'IP':'PA')?playingTimeInput(entry,f,workloadPreviews(),pt.players[entry.key]):'';
 return '<td class="number">'+(input||(key==='IP'?formatInnings(statValue(f,key)):fmt(key==='IP_per_start'&&!showStart?null:statValue(f,key),digits)))+'</td>';
}).join('');}
function gradeCells(f){return gradeColumns.map(key=>'<td class="number">'+fmt(f?.grades?.[key])+'</td>').join('')+'<td class="number">'+fmt(f?.sum)+'</td><td class="number">'+fmt(f?.sum_with_runs_rbi)+'</td><td class="number">'+fmt(f?.sum_full)+'</td><td class="number">'+fmt(f?.offense_grade)+'</td><td class="number">'+fmt(f?.pitching_grade)+'</td>';}
function riskHeaders(){return componentRiskColumns.map(([,label])=>'<th>'+label+'</th>').join('');}
function riskCells(f){return componentRiskColumns.map(([key,,digits])=>'<td class="number">'+fmt(statValue(f,key),digits)+'</td>').join('');}
function statHeaders(){return playerColumns.map(([,label])=>'<th>'+label+'</th>').join('');}
function renderLineup(){
 const rateCell=r=>{
  const value=fmt(r.value,r.digits);
  const status={ahead:'Ahead',on:'On target',behind:'Behind',unknown:'Unrated'}[r.status];
  return '<td class="dc-'+r.status+'">'+value+'<small>'+status+' · '+r.known+'/'+r.total+'</small></td>';
 };
 const skillCell=(rows,key,weight)=>{
  const stat=weightedSkill(rows,key,weight);
  return '<td>'+fmt(stat.value)+'<small>'+stat.known+'/'+stat.total+' known</small></td>';
 };
 $('lineup-units').innerHTML=['Hitter','Pitcher'].map(kind=>{
  const rows=rosterRows.filter(r=>r.pick.kind===kind);
  const starters=rows.filter(r=>r.pick.lineupSlot),bench=rows.filter(r=>!r.pick.lineupSlot);
  const rates=unit=>draftChampionsPace(unit,80).rates.filter(r=>r.kind===kind);
  const benchRates=rates(bench);
  const categoryRows=rates(starters).map((r,i)=>'<tr><th scope="row">'+r.unit+'<small>'+(r.lower?'Lower':'Higher')+' is better</small></th>'+rateCell(r)+'<td>'+fmt(r.targets[80],r.digits)+'</td>'+rateCell(benchRates[i])+'</tr>').join('');
  const weight=kind==='Hitter'?'PA':'IP';
  const skills=unitSkills[kind].map(([key,label])=>'<tr><th scope="row">'+label+'</th>'+skillCell(starters,key,weight)+skillCell(bench,key,weight)+'</tr>').join('');
  return '<div><h3>'+kind+'s</h3><p>'+starters.length+'/'+slots[kind].length+' starting slots filled · '+bench.length+' on bench</p><div class="dc-scroll"><table><thead><tr><th>Per spot</th><th>Starters</th><th>DC 80th</th><th>Bench</th></tr></thead><tbody>'+categoryRows+'</tbody></table></div><div class="dc-scroll"><table><thead><tr><th>Projected skill</th><th>Starters</th><th>Bench</th></tr></thead><tbody>'+skills+'</tbody></table></div></div>';
 }).join('');
 $('lineup-weight-note').textContent='Counting stats average known projections in each group. Saves use pitchers assigned to RP. DC targets use 14 hitters, 9 pitchers and 2 RPs for saves. AVG is weighted by AB, ERA and WHIP by IP. Skills use PA or IP.'+lineupSkillNote;
}
function allowedSlots(pick){return lineupOptions(pick,optionsForPick(pick));}
function lineupControl(pick){
 const options=allowedSlots(pick).map(slot=>{
  const occupant=currentTeam().picks.find(p=>p.lineupSlot===slot&&p!==pick);
  return '<option value="'+slot+'"'+(pick.lineupSlot===slot?' selected':'')+'>'+slot+(occupant?' · '+esc(occupant.name):'')+'</option>';
 });
 return '<select data-lineup="'+esc(pick.key)+'" aria-label="Lineup slot for '+esc(pick.name)+'"><option value="">Bench</option>'+options.join('')+'</select>';
}
function renderRoster(){
 $('roster-head').innerHTML='<tr><th>Round</th><th class="player">Player</th><th title="Age at July 1 of the projection season">Age</th><th>Lineup slot</th><th>Assigned position</th><th>RP plan</th>'+statHeaders()+gradeColumns.map(key=>'<th>'+key+' SD</th>').join('')+'<th>Sum SD (base 3)</th><th>Sum SD (with R/RBI)</th><th>Sum SD (all 5)</th><th>SLAM</th><th>ACE</th>'+riskHeaders()+'<th>Draft notes</th><th>Remove</th></tr>';
 $('roster-rows').innerHTML=rosterRows.map(({pick,entry,live,forecast:f})=>'<tr><td><input class="round" type="number" min="1" max="50" data-round="'+esc(pick.key)+'" value="'+pick.round+'" aria-label="Draft round for '+esc(pick.name)+'"></td><td class="player">'+esc(pick.name)+downsideBadgeHTML(pick.placeholder?null:(entry||pick),f,season)+'<small>'+esc(pick.kind)+' · '+(pick.placeholder?'Placeholder · no projection':live?esc(entry.team.replaceAll('-',' ')):'Saved '+esc(pick.snapshot.model)+' · '+pick.snapshot.season)+'</small>'+whipComparisonButton(entry,compareWHIP,compareHitters)+pitcherTeamNote(entry)+projectedSkillsHTML(entry?workloadProfile(core,pt,entry,scenarioSettings(currentTeam().method,false).method):null,core.projected_skill_dictionary)+'</td><td class="number">'+fmt(projectionAge(entry,pick,season))+'</td><td>'+lineupControl(pick)+'</td><td><select data-position="'+esc(pick.key)+'" aria-label="Assigned position for '+esc(pick.name)+'">'+optionsForPick(pick).map(pos=>'<option value="'+pos+'"'+(pos===pick.position?' selected':'')+'>'+pos+'</option>').join('')+'</select></td><td>'+(pick.position==='RP'?'<select data-relief="'+esc(pick.key)+'" aria-label="Relief plan for '+esc(pick.name)+'">'+[['closer','Closer'],['spec','Spec'],['other','Other RP']].map(([code,label])=>'<option value="'+code+'"'+(pick.reliefType===code?' selected':'')+'>'+label+'</option>').join('')+'</select>':'—')+'</td>'+statCells(f,pick.position==='SP',entry)+gradeCells(f)+riskCells(f)+'<td><input class="note" maxlength="500" data-note="'+esc(pick.key)+'" value="'+esc(pick.note)+'" aria-label="Draft notes for '+esc(pick.name)+'"></td><td><button class="danger" type="button" data-remove="'+esc(pick.key)+'" aria-label="Remove '+esc(pick.name)+'">×</button></td></tr>').join('')||'<tr><td class="empty" colspan="25">Your roster is empty. Find a drafted player below and click Add.</td></tr>';
}
function fortyMan(entry){return rosterStatus.players[String(entry.mlbid)]?.forty_man||(rosterStatus.official_teams===30?'no':'unknown');}
function renderPool(){
 const query=$('search').value.trim().toLowerCase(),kind=$('kind').value,position=$('position').value,forty=$('forty-man').value,organization=$('organization').value,team=currentTeam(),picked=new Set(team.picks.map(p=>p.mlbid));
 const conditions=numericFilters.get();
 filtered=pool.filter(entry=>(!kind||entry.kind===kind)&&(!organization||entry.team===organization)&&(!position||assignmentOptions(entry).includes(position))&&(!forty||(forty==='rookie'?is2027Rookie(entry):fortyMan(entry)===forty))&&(!query||`${entry.name} ${entry.mlbid}`.toLowerCase().includes(query))).map(entry=>({entry,forecast:forecast(entry)})).filter(row=>matchesTableFilters(row,conditions)).sort((a,b)=>{const field=team.sumSort||'sum',x=a.forecast[field],y=b.forecast[field];return finite(x)&&finite(y)?y-x||a.entry.name.localeCompare(b.entry.name):finite(x)?-1:finite(y)?1:a.entry.name.localeCompare(b.entry.name);});
 const pages=Math.max(1,Math.ceil(filtered.length/50));page=Math.max(0,Math.min(page,pages-1));
 $('pool-head').innerHTML='<tr><th>Add</th><th class="player">Player</th><th title="Age at July 1 of the projection season">Age</th><th>Group</th><th>Eligible / plan</th>'+statHeaders()+'<th>R SD</th><th>RBI SD</th><th>W SD</th><th>SV SD</th><th>Sum SD (base 3)</th><th>Sum SD (with R/RBI)</th><th>Sum SD (all 5)</th><th>SLAM</th><th>ACE</th>'+riskHeaders()+'</tr>';
 $('pool-rows').innerHTML=filtered.slice(page*50,page*50+50).map(({entry,forecast:f})=>'<tr><td><button type="button" data-add="'+esc(entry.key)+'"'+(picked.has(Number(entry.mlbid))||team.picks.length>=50?' disabled':'')+'>'+(picked.has(Number(entry.mlbid))?'Drafted':'Add')+'</button></td><td class="player">'+esc(entry.name)+downsideBadgeHTML(entry,f,season)+'<small>'+esc(entry.team.replaceAll('-',' '))+' · ID '+entry.mlbid+'</small>'+whipComparisonButton(entry,compareWHIP,compareHitters)+pitcherTeamNote(entry)+projectedSkillsHTML(workloadProfile(core,pt,entry,scenarioSettings(currentTeam().method,false).method),core.projected_skill_dictionary)+'</td><td class="number">'+fmt(projectionAge(entry,null,season))+'</td><td>'+esc(entry.kind)+'</td><td>'+assignmentOptions(entry).join(' / ')+'</td>'+statCells(f,true,entry)+'<td class="number">'+fmt(f.grades?.R)+'</td><td class="number">'+fmt(f.grades?.RBI)+'</td><td class="number">'+fmt(f.grades?.W)+'</td><td class="number">'+fmt(f.grades?.SV)+'</td><td class="number">'+fmt(f.sum)+'</td><td class="number">'+fmt(f.sum_with_runs_rbi)+'</td><td class="number">'+fmt(f.sum_full)+'</td><td class="number">'+fmt(f.offense_grade)+'</td><td class="number">'+fmt(f.pitching_grade)+'</td>'+riskCells(f)+'</tr>').join('')||'<tr><td class="empty" colspan="18">No matching players. Clear a filter or try an MLB ID.</td></tr>';
 $('pool-count').textContent=filtered.length+' matching players';$('page-count').textContent='Page '+(page+1)+' of '+pages+' · 50 per page';$('previous-page').disabled=page===0;$('next-page').disabled=page>=pages-1;
}
function renderGuidelines(){
 const team=currentTeam();$('guidelines-content').hidden=!team.showGuidelines;if(!team.showGuidelines)return;
 const round=Math.min(50,Math.max(0,...team.picks.map(p=>p.round))+1),catchers=team.picks.filter(p=>p.position==='C'),closers=team.picks.filter(p=>p.position==='RP'&&p.reliefType==='closer'),specs=team.picks.filter(p=>p.position==='RP'&&p.reliefType==='spec');
 const volume=rosterRows.filter(row=>row.pick.kind==='Hitter'&&finite(row.forecast?.AB)&&row.forecast.AB>=400).length;
 const stages=draftGuidelines.stages.filter(stage=>round>=stage.start&&round<=stage.end);
 const bullets=items=>'<ul>'+items.map(text=>'<li>'+esc(text)+'</li>').join('')+'</ul>';
 $('guidelines-content').innerHTML='<p class="muted">'+esc(draftGuidelines.context)+'</p><div class="guideline-live"><span>'+(team.picks.length===50?'Draft complete':'Next draft round: '+round)+'</span><span class="'+(volume<13?'attention':'')+'">400+ projected AB: '+volume+' / 13 hitters</span><span class="'+(round>=13&&catchers.length<2?'attention':'')+'">Catchers: '+catchers.length+' · two by round 13</span><span class="'+(round>=10&&closers.length<2?'attention':'')+'">Marked closers: '+closers.length+' / 2</span><span>Marked specs: '+specs.length+' / 5</span></div><p class="muted">Closer/spec labels are your draft-plan tags, not changes to saves projections. Catcher counts do not establish starting jobs. The 400-AB screen uses the selected playing-time scenario; use projected playing time for this volume check.</p>'+stages.map(stage=>'<h3>'+esc(stage.title)+'</h3><p>'+esc(stage.text)+'</p>').join('')+'<details><summary>Full cheat-sheet guidelines</summary><h3>Core principles</h3>'+bullets(draftGuidelines.principles)+'<h3>Closers & specs</h3>'+bullets(draftGuidelines.closers)+'<h3>Rounds 41–50</h3>'+bullets(draftGuidelines.late)+'<h3>When to fill each spot · historical top-12 median rounds</h3><div class="scroll"><table><thead><tr><th>Spot</th><th>Round</th></tr></thead><tbody>'+draftGuidelines.timing.map(([spot,when])=>'<tr><td>'+esc(spot)+'</td><td>'+esc(when)+'</td></tr>').join('')+'</tbody></table></div><p>'+esc(draftGuidelines.timingNote)+'</p><h3>Round-by-round plan</h3>'+bullets(draftGuidelines.stages.map(stage=>stage.title+': '+stage.text))+'</details>';
}
function render(){renderPreviewControls();teamControls();rosterRows=currentTeam().picks.map(pickForecast);renderTracker();renderTotals();renderLineup();renderRoster();renderGuidelines();renderPool();}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const fileName=()=>currentTeam().name.replace(/[^A-Za-z0-9_-]+/g,'-')||'draft-team';
$('dc-target').addEventListener('change',()=>action(()=>{const level=Number($('dc-target').value);if(![50,80,90].includes(level))throw Error('Choose a DC target.');currentTeam().dcTarget=level;renderTotals();persist('Draft Champions target saved for this roster.');}));
$('dc-export').onclick=()=>action(()=>download(fileName()+'-dc-pace.csv',draftChampionsCSV(draftChampionsPace(rosterRows,currentTeam().dcTarget??80)),'text/csv;charset=utf-8'));
$('team').addEventListener('change',()=>action(()=>{if(!Object.hasOwn(teams,$('team').value))return;activeId=$('team').value;page=0;render();persist();}));
$('new-team').onclick=()=>action(()=>{if(Object.keys(teams).length>=100)throw Error('You can save at most 100 teams.');const team=createTeam('Draft '+(Object.keys(teams).length+1));teams[team.id]=team;activeId=team.id;page=0;render();persist('New team created. Change its name above.');});
$('rename-team').onclick=()=>action(()=>{const name=$('team-name').value.trim();if(!name||name.length>80)throw Error('Enter a team name from 1 to 80 characters.');currentTeam().name=name;render();persist('Team name saved.');});
$('delete-team').onclick=()=>action(()=>{if(!window.confirm('Delete '+currentTeam().name+' and its drafted players from this device? Export a team file first if you want to keep it.'))return;delete teams[activeId];if(!Object.keys(teams).length){const team=createTeam();teams[team.id]=team;}activeId=Object.keys(teams)[0];page=0;render();persist('Team deleted from this device.');});
for(const [id,field] of [['split','split'],['workload','method'],['park','park'],['view','view'],['pool-sum-sort','sumSort']])$(id).addEventListener('change',()=>action(()=>{currentTeam()[field]=$(id).value;forecastCache.clear();render();persist();}));
$('show-guidelines').addEventListener('change',()=>action(()=>{currentTeam().showGuidelines=$('show-guidelines').checked;renderGuidelines();persist();}));
for(const id of ['search','kind','position','forty-man','organization'])$(id).addEventListener(id==='search'?'input':'change',()=>action(()=>{page=0;renderPool();persistPoolFilters();}));
$('previous-page').onclick=()=>action(()=>{page--;renderPool();});$('next-page').onclick=()=>action(()=>{page++;renderPool();});
$('add-placeholder').onclick=()=>action(()=>{
 const name=$('placeholder-name').value;
 teams[activeId]=addPlaceholder(currentTeam(),{name,position:$('placeholder-position').value,note:$('placeholder-note').value},{season});
 $('placeholder-name').value='';$('placeholder-note').value='';render();persist(name.trim()+' added as a placeholder. It counts toward your roster; projections remain blank.');
});
$('placeholder-name').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();$('add-placeholder').onclick();}});
$('pool-rows').addEventListener('change',event=>{if(event.target?.dataset?.workloadPreview)action(()=>editWorkload(event.target));});
$('pool-rows').addEventListener('click',event=>{const reset=event.target.closest('button[data-reset-workload]');if(reset?.dataset?.resetWorkload){setWorkloadPreview(reset.dataset.resetWorkload,null);forecastCache.clear();render();$('status').textContent='Selected playing-time estimate restored.';return;}const button=event.target.closest('button[data-add]');if(!button)return;action(()=>{const entry=entryByKey.get(button.dataset.add);if(!entry)throw Error('Player unavailable.');teams[activeId]=addPick(currentTeam(),entry,forecast(entry,{preview:false}),{model,season});render();persist(entry.name+' added. Position assignment can be changed in Your roster.');});});
$('roster-rows').addEventListener('click',event=>{const reset=event.target.closest('button[data-reset-workload]');if(reset?.dataset?.resetWorkload){setWorkloadPreview(reset.dataset.resetWorkload,null);forecastCache.clear();render();$('status').textContent='Selected playing-time estimate restored.';return;}const button=event.target.closest('button[data-remove]');if(!button)return;action(()=>{currentTeam().picks=currentTeam().picks.filter(pick=>pick.key!==button.dataset.remove);render();persist('Player removed.');});});
$('roster-rows').addEventListener('change',event=>{if(event.target?.dataset?.workloadPreview){action(()=>editWorkload(event.target));return;}action(()=>{
 const input=event.target,data=input.dataset||{},key=data.lineup||data.position||data.round||data.note||data.relief,pick=currentTeam().picks.find(p=>p.key===key);if(!pick)return;
 if(data.lineup)setLineupSlot(currentTeam(),pick,input.value,allowedSlots);
 if(data.position){if(!optionsForPick(pick).includes(input.value))throw Error('Choose an eligible position.');pick.position=input.value;if(pick.position==='RP'&&pick.reliefType==='other')pick.reliefType='spec';}
 if(data.round){const value=Number(input.value);if(!Number.isInteger(value)||value<1||value>50){renderRoster();throw Error('Draft round must be a whole number from 1 to 50.');}pick.round=value;}
 if(data.note)pick.note=input.value.slice(0,500);
 if(data.relief){if(!['closer','spec','other'].includes(input.value))throw Error('Invalid relief designation.');pick.reliefType=input.value;}
 render();persist();
});});
$('export-team').onclick=()=>action(()=>{refreshSnapshots();download(fileName()+'.json',JSON.stringify({kind:'roster-atlas-draft-team',version:1,exported_at:new Date().toISOString(),team:currentTeam()},null,2),'application/json');persist('Team file exported with assignments and projection snapshots.');});
$('import-team').onchange=async event=>{
 try{
  assertOwner();const file=event.target.files[0];if(!file)return;if(file.size>2_000_000)throw Error('Team file is too large.');
  const team=applyEligibility(readTeamFile(JSON.parse(await file.text())));assertOwner();
  if(Object.hasOwn(teams,team.id)&&!window.confirm('Replace the saved team '+teams[team.id].name+' with this team file?'))return;
  if(!Object.hasOwn(teams,team.id)&&Object.keys(teams).length>=100)throw Error('You can save at most 100 teams.');
  if(team.method.startsWith('saved:')){if(!team.workloadScenario)throw Error('This team file needs its saved playing-time scenario.');scenarioUI.adopt(team.workloadScenario,{replace:true});}
  teams[team.id]=team;activeId=team.id;forecastCache.clear();page=0;render();persist('Team imported. Available players use the current model; others retain their saved projection.');
 }catch(error){$('status').textContent=error.message;}finally{event.target.value='';}
};
$('export-csv').onclick=()=>action(()=>{
 const header=['Round','Player','Age (July 1)','MLB ID','Group','Lineup slot','Assigned position','RP plan','Notes','Projection source','Playing time','Saved scenario','Scenario base','Temporary PA/IP',...playerColumns.map(([,label])=>label),...gradeColumns.map(key=>key+' SD'),'Sum SD (base 3)','Sum SD (with R/RBI)','Sum SD (all 5)','SLAM','ACE',...componentRiskColumns.map(([,label])=>label)];
 const rows=rosterRows.map(({pick,entry,live,forecast:f})=>[pick.round,pick.name,projectionAge(entry,pick,season)??'',pick.mlbid,pick.kind,pick.lineupSlot||'Bench',pick.position,pick.position==='RP'?pick.reliefType:'',pick.note,pick.placeholder?'Placeholder (no projection)':live?model:pick.snapshot.model+' (saved)',currentTeam().method,scenarioUI?.selected()?.name||'',scenarioUI?.selected()?.base||'',workloadPreviews()[pick.key]??'',...playerColumns.map(([key])=>key==='IP_per_start'&&pick.position!=='SP'?'':statValue(f,key)??''),...gradeColumns.map(key=>f?.grades?.[key]??''),f?.sum??'',f?.sum_with_runs_rbi??'',f?.sum_full??'',f?.offense_grade??'',f?.pitching_grade??'',...componentRiskColumns.map(([key])=>statValue(f,key)??'')]);
 download(fileName()+'.csv',[header,...rows].map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');
});
try{scenarioUI=mountWorkloadScenarios({document,storage:localStorage,owner,assertOwner,model,snapshot:parent.skillGradesSnapshot?.()||model,core,pt,entries:pool,getPreviews:workloadPreviews,select:id=>{currentTeam().method=id;$('workload').value=id;},onChange:s=>{if(s)currentTeam().workloadScenario=s;else delete currentTeam().workloadScenario;if(parent.projectionClearWorkloadPreviews)parent.projectionClearWorkloadPreviews();else localPreviews.clear(model);forecastCache.clear();render();persist();},download:(...args)=>download(...args)});for(const team of Object.values(teams))if(team.workloadScenario?.model===model&&team.workloadScenario?.snapshot===(parent.skillGradesSnapshot?.()||model))scenarioUI.adopt(team.workloadScenario);for(const team of Object.values(teams))if(team.method.startsWith('saved:')){try{scenarioUI.resolve(team.method);}catch{team.method='projected';loadError='The saved playing-time scenario is unavailable for this model/snapshot. Projected playing time selected; import a matching scenario to restore it.';}}}catch(error){loadError='Saved scenarios unavailable: '+error.message;for(const team of Object.values(teams))if(team.method.startsWith('saved:'))team.method='projected';}
function scenarioSettings(method,preview=true){return scenarioUI?scenarioUI.resolve(method,preview?workloadPreviews():{}):{method,workloadOverrides:preview?workloadPreviews():{}};}
render();if(loadError)$('status').textContent=loadError;else $('status').textContent='Ready · saved on this device; export a team file for backup.';

$('pool-rows').addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target?.dataset?.workloadPreview){event.preventDefault();editWorkload(event.target);}});


$('roster-rows').addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target?.dataset?.workloadPreview){event.preventDefault();editWorkload(event.target);}});


$('reset-playing-time').onclick=()=>{if(parent.projectionClearWorkloadPreviews)parent.projectionClearWorkloadPreviews();else localPreviews.clear(model);forecastCache.clear();render();$('status').textContent='All temporary edits cleared; selected playing-time estimates restored.';};
