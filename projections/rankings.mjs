import {componentRiskColumns} from './component-risk.mjs?v=pa-budget-20261120';
import {lineupRoles,lineupOrders} from './hitter-lineup-pa.mjs?v=lineup-pa-20261111-1';
import {workloadProfile,universalHitterNote} from './universal-hitter-context.mjs?v=combined-blend-20261119';
import {downsideBadgeHTML,mountDownsideTooltips} from './hitter-downside.mjs?v=downside-or-20261105-2';
import {hitterOutcomeColumns} from './hitter-outcomes.mjs?v=single-hr-total-20261109-1';
import {pitcherRateColumns,withPitcherDifference} from './pitcher-outcomes.mjs?v=pitcher-research-20261118';
import {mountWorkloadScenarios} from './playing-time-scenarios-ui.mjs?v=pa-budget-20261120';
import {playingTimePreviewStore,playingTimeInput,parsePlayingTime} from './playing-time-preview.mjs?v=saved-workloads-1';
import {rotationContext} from './rotation-context.mjs?v=combined-blend-20261119';
import {pitcherTeamControls} from './pitcher-team-preview.mjs?v=pitcher-teams-20261118';
import {mountWHIPComparison,whipComparisonButton} from './whip-comparison.mjs?v=pa-budget-20261120';
import {projectedSkillsHTML} from './projected-skills.mjs?v=universal-600pa-1';
import {playerOrganizations} from './player-organizations.mjs?v=rr-20261113-1';
import {rosterStatus} from './roster-status.mjs?v=rr-20261113-1';
import {saveRoleOptions,savesExplainer} from './saves.mjs?v=closer-availability-20261116';
import {pitcherHand,pitcherHandLabel} from './handedness.mjs?v=rotation-rates-20261104-1';
import {starterRoles} from './starter-roles.mjs?v=rr-20261113-1';
import {fantasyRoles,rrRoleOptions,compileLists,reconcileOrder,moveRank,readBackup,readExclusions,projection} from './rankings-core.mjs?v=nfbc-2027-1';
import {attachContracts} from './rankings-contracts.mjs?v=recommended-contracts-1';
import {rankingSortOptions,normalizeRankingSort,sortRankingRows,rankingNumericValue} from './rankings-sort.mjs?v=official-component-20261120';
import {uniqueRankingEntries,createCustomList,renameCustomList,addCustomMembers,removeCustomMember,customListEntries,normalizeCustomLists,readCustomLists} from './rankings-lists.mjs?v=unassigned-1';
import {formatInnings} from './workload-rounding.mjs?v=workload-rounding-1';
import {matchesTableFilters,mountTableFilters} from './table-filters.mjs?v=official-component-20261120';
import {is2027Rookie,rookieFilterNote} from './rookie-status.mjs?v=table-filters-20261107-1';
mountDownsideTooltips();
document.getElementById('rookie-filter-note').textContent=rookieFilterNote;
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite=x=>typeof x==='number'&&Number.isFinite(x),fmt=(x,d=1)=>finite(x)?x.toFixed(d):'—';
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

let core,pt,contracts,owner,saves,savesError='';
try{
 if(parent===window||!parent.skillGradesLoad||!parent.projectionRankingOwner)throw Error('Open Roster Atlas projections and sign in to view starter rankings.');
 if(!parent.projectionContractsLoad)throw Error('Reload the Roster Atlas projections page to load the free-agent-year update.');
 owner=parent.projectionRankingOwner;
 [core,pt,contracts,saves]=await Promise.all([parent.skillGradesLoad(),parent.skillGradesWorkloadsLoad(),parent.projectionContractsLoad(),parent.projectionSavesLoad?.().catch(error=>{savesError=error.message;return null})||null]);
 if(owner!==parent.projectionRankingOwner)throw Error('Session changed. Sign in again.');
}catch(error){$('status').textContent=error.message;throw error;}
const model=parent.skillGradesModel(),positionLists=attachContracts(compileLists(starterRoles,core.players,parent.projectionEligiblePositions),contracts,core.projection_season||2027);
if($('selected-model-note'))$('selected-model-note').textContent=core.projection_note||'';
if(core.official_component_workload){
 const option=$('workload').querySelector?.('[value=projected]');
 if(option)option.textContent=core.mcMedian?'MC median · 12,000 seasons':'Dynamic PA · team or league budget';
}else $('workload').querySelector?.('[value=dynamic_unbudgeted]')?.remove();
if(!core.runs_rbi_context)$('workload').querySelector?.('[value=fa_context]')?.remove();
if(!core.rotation_context)$('workload').querySelector?.('[value=rotation_context]')?.remove();
if(core.park_mode==='as_projected'){$('park').disabled=true;$('park').title='Open Compare Models for a pitcher to preview a destination team or neutral park.';}
const lists={...positionLists},entries=uniqueRankingEntries(positionLists),entryByKey=new Map(entries.map(p=>[p.key,p]));
const compareWHIP=core.projection_model==='complete_20261104'&&parent.projectionWHIPComparison;
const compareHitters=core.projection_model==='complete_20261104'&&parent.projectionHitterComparison;
const pitcherTeams=await pitcherTeamControls(parent,core,()=>{forecastCache.clear();render();},$('status'));
mountWHIPComparison(document,compareWHIP,key=>entryByKey.get(key),pitcherTeams,compareHitters);
function pitcherTeamNote(entry){const name=pitcherTeams?.name(entry);return name?'<small>Team preview: '+esc(name)+'</small>':'';}
const available=Object.fromEntries(fantasyRoles.map(role=>[role,lists[role].map(p=>p.key)]));
const storageKey='ra-starter-rankings:v1:'+owner;
let saved=null;
try{const text=localStorage.getItem(storageKey);if(text)saved=JSON.parse(text);}catch{$('status').textContent='Saved lists could not be read. Export a backup after editing; device storage may be unavailable.';}
const numericFilters=mountTableFilters({document,initial:saved?.preferences?.numericFilters,onChange:()=>{dragged=null;render();persist();}});
let customLists=normalizeCustomLists(saved?.customLists,entries);
const initialGrades=new Map();
const initial=p=>{if(!initialGrades.has(p.key))initialGrades.set(p.key,projection(core,pt,p,{model}).sum);return initialGrades.get(p.key);};
const orders=Object.fromEntries(fantasyRoles.map(role=>[role,reconcileOrder(saved?.orders?.[role],[...lists[role]].sort((a,b)=>{const x=initial(a),y=initial(b);return finite(x)&&finite(y)?y-x||a.name.localeCompare(b.name):finite(x)?-1:finite(y)?1:a.name.localeCompare(b.name)}).map(p=>p.key))]));
const rrSelections=Object.fromEntries(fantasyRoles.map(role=>{const values=rrRoleOptions(lists[role]).map(o=>o.value),previous=saved?.rrRoles?.[role];return [role,new Set((Array.isArray(previous)?[...previous,...(!saved?.poolVersion&&values.includes('Unassigned')?['Unassigned']:[])]:values).filter(v=>values.includes(v)))];}));
const exclusions=Object.fromEntries(fantasyRoles.map(role=>[role,new Set((Array.isArray(saved?.excluded?.[role])?saved.excluded[role]:[]).filter(id=>available[role].includes(id)))]));
rebuildCustomLists(saved||{});renderListOptions(saved?.preferences?.role);
$('team').innerHTML+=[...new Set(entries.map(p=>p.team))].sort().map(t=>'<option value="'+esc(t)+'">'+esc(t.replaceAll('-',' '))+'</option>').join('');
for(const id of ['role','workload','view','park','search','team','throws','forty-man','options-remaining'])if(saved?.preferences?.[id]!=null)$(id).value=saved.preferences[id];
if(!$('workload').value)$('workload').value='projected';
for(const [id,values] of [['forty-man',['','yes','no','unknown','rookie']],['options-remaining',['','0','1','2','3','4','remaining','unknown']]])if(!values.includes($(id).value))$(id).value='';
if(!['','L','R','S','unknown'].includes($('throws').value))$('throws').value='';
if(!Object.hasOwn(lists,$('role').value))$('role').value='SP';
const restoredSort=normalizeRankingSort(sortRole(),saved?.preferences?.sort,saved?.preferences?.['sort-direction']);
renderSortOptions(restoredSort.value,restoredSort.direction);
$('source').innerHTML='2027 projections · RosterResource roles retrieved '+esc(new Date(starterRoles.retrieved_at).toLocaleDateString('en-US',{timeZone:'America/New_York'}))+' · <a href="'+esc(starterRoles.source)+'" target="_blank" rel="noopener">RosterResource roster grid</a>. New position lists start in projected contribution Sum order. Custom lists start in the order players are added; each list saves your edits.';
$('policy').textContent=parent.projectionPositionNote(2026)+' Players without an RR role use their current FanGraphs MLB organization when linked by player IDs. Organization membership does not imply an MLB job or change their neutral park, workload or save role. Players without a known org remain unassigned. Current RR roles determine pitcher position lists; hitter eligibility retains the existing rules. FanGraphs org snapshot: '+playerOrganizations.as_of.slice(0,10)+(playerOrganizations.membership_refreshed_at?' · RR organization memberships refreshed '+playerOrganizations.membership_refreshed_at.slice(0,10):'')+'.';
$('roster-policy').textContent=(rosterStatus.membership_source?'40-man membership and option years: '+rosterStatus.membership_source+' as of '+rosterStatus.as_of+'. '+rosterStatus.membership_policy+' ':'40-man membership: all 30 official MLB rosters (60-day IL excluded). Minor-league option years: RosterResource snapshot '+rosterStatus.as_of+'. ')+'Blank/non-numeric option values are Unknown, not zero. These are observed values, not projected 2027 roster decisions or contract options.';
$('contract-policy').textContent='FA year is the first season of free agency: 2027 means after 2026; 2028 means after the projected 2027 season. * marks conditional option or opt-out scenarios. Source-listed service-time control years may change with service time. No control end is inferred when absent. Payroll contracts retrieved '+contracts.as_of+'. FA sorting uses the earliest listed scenario; unknown years stay last. Your saved ranking order is preserved.';
const savesMarkup=()=>savesError?'<p>'+esc(savesError)+'</p>':savesExplainer(saves);
$('saves-explainer').addEventListener('toggle',()=>{if($('saves-explainer').open&&!$('saves-methodology').innerHTML)$('saves-methodology').innerHTML=savesMarkup();});
let page=0;const pageSize=100;let pageFilterKey='',forecastSettings='';const forecastCache=new Map();
let displayed=[],columns=[],processColumns=[],categoryColumns=[],dragged=null,selectedKeys=new Set(),selectionKind=listKind(),lastSentList=null;
$('create-list-kind').value=listKind()==='Mixed'?'Pitcher':listKind();
function persist(message='Saved on this device · export a backup to transfer lists.'){
 if(parent.projectionRankingOwner!==owner)throw Error('Session changed. Sign in again.');
 syncCustomOrders();
 const preferences=readPreferences();
 try{localStorage.setItem(storageKey,JSON.stringify({poolVersion:1,orders,preferences,customLists,rrRoles:serializeSets(rrSelections),excluded:serializeSets(exclusions),updated_at:new Date().toISOString()}));$('status').textContent=message;}
 catch{$('status').textContent='Device storage unavailable. Your changes are in this page only; export a JSON backup before leaving.';}
}
function listKind(id=$('role').value){return id==='All Players'?'Mixed':customLists[id]?.kind||(['SP','RP','All P'].includes(id)?'Pitcher':'Hitter');}
function listLabel(id=$('role').value){return customLists[id]?.name||id;}
function sortRole(){return listKind()==='Mixed'?'All Players':listKind()==='Pitcher'?'All P':'UT-only';}
function serializeSets(collection){return Object.fromEntries(Object.keys(lists).map(id=>[id,[...(collection[id]||[])]]));}
function readPreferences(){return {...Object.fromEntries(['role','workload','view','park','search','team','throws','forty-man','options-remaining','sort','sort-direction'].map(id=>[id,$(id).value])),numericFilters:numericFilters.get()};}
function syncCustomOrders(){for(const id of Object.keys(customLists))customLists[id]={...customLists[id],keys:[...orders[id]]};}
function rebuildCustomLists(seed={}){
 const active=new Set([...fantasyRoles,...Object.keys(customLists)]);
 for(const id of Object.keys(lists))if(!active.has(id))for(const collection of [lists,available,orders,rrSelections,exclusions])delete collection[id];
 for(const [id,list] of Object.entries(customLists)){
  const previousCodes=new Set(rrRoleOptions(lists[id]||[]).map(o=>o.value)),rows=customListEntries(list,entries),codes=rrRoleOptions(rows).map(o=>o.value),existing=rrSelections[id];
  lists[id]=rows;available[id]=rows.map(p=>p.key);orders[id]=reconcileOrder(seed.orders?.[id]||orders[id]||list.keys,available[id]);
  const prior=existing?[...existing]:Array.isArray(seed.rrRoles?.[id])?seed.rrRoles[id]:codes;
  rrSelections[id]=new Set(codes.filter(code=>prior.includes(code)||(existing&&!previousCodes.has(code))));
  exclusions[id]=new Set([...(exclusions[id]||seed.excluded?.[id]||[])].filter(key=>available[id].includes(key)));
 }
 syncCustomOrders();
}
function renderListOptions(value=$('role').value){
 $('role').innerHTML='<optgroup label="Positions">'+fantasyRoles.map(id=>'<option value="'+esc(id)+'">'+esc(id)+'</option>').join('')+'</optgroup>'+(Object.keys(customLists).length?'<optgroup label="Custom lists">'+Object.values(customLists).map(list=>'<option value="'+esc(list.id)+'">'+esc(list.name)+' · '+(list.kind==='Pitcher'?'Pitchers':'Hitters')+'</option>').join('')+'</optgroup>':'');
 $('role').value=Object.hasOwn(lists,value)?value:'SP';
}
function enterList(id){
 if(!Object.hasOwn(lists,id))return;
 const kind=listKind(id);if(kind!==selectionKind&&kind!=='Mixed')for(const key of selectedKeys)if(entryByKey.get(key)?.kind!==kind)selectedKeys.delete(key);selectionKind=kind;$('role').value=id;$('create-list-kind').value=kind==='Mixed'?'Pitcher':kind;
 if(customLists[id]){for(const control of ['search','team','throws','forty-man','options-remaining'])$(control).value='';numericFilters.set(null);$('sort').value='rank';}
 dragged=null;render();persist();
}
function renderCustomTools(){
 const id=$('role').value,list=customLists[id],destination=$('list-destination').value,compatible=Object.values(customLists).filter(item=>selectionKind==='Mixed'||item.kind===selectionKind);
 $('custom-controls').hidden=!list;if(list)$('custom-list-name').value=list.name;
 $('list-membership-policy').textContent=list?'Click × to remove a player from this custom list. Other lists and projections stay unchanged. Add them again from a position list whenever needed.':'Click × beside a player to exclude them from this position list. Exclusions apply across its filters and all models; other lists and projections stay unchanged. Restore players below. Rank numbers retain their place in the complete list.';
 $('selected-count').textContent=selectedKeys.size+' '+(selectionKind==='Mixed'?'player':selectionKind==='Pitcher'?'pitcher':'hitter')+(selectedKeys.size===1?'':'s')+' selected';
 $('list-destination').innerHTML='<option value="">Choose a custom list</option>'+compatible.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.name)+'</option>').join('');
 $('list-destination').value=compatible.some(item=>item.id===destination)?destination:'';
 $('send-selected').disabled=![...selectedKeys].some(key=>entryByKey.get(key)?.kind===customLists[$('list-destination').value]?.kind);$('clear-selection').disabled=!selectedKeys.size;$('select-visible').disabled=!displayed.length;
 $('open-destination').hidden=!customLists[lastSentList];if(customLists[lastSentList])$('open-destination').textContent='Open '+customLists[lastSentList].name;
 syncTableSelection();
}
function syncTableSelection(){
 const checkbox=$('select-all-displayed');if(!checkbox)return;
 const selected=displayed.filter(row=>selectedKeys.has(row.entry.key)).length;
 checkbox.checked=displayed.length>0&&selected===displayed.length;
 checkbox.indeterminate=selected>0&&selected<displayed.length;
 checkbox.disabled=displayed.length===0;
}
function setDisplayedSelection(selected){
 for(const row of displayed){if(selected)selectedKeys.add(row.entry.key);else selectedKeys.delete(row.entry.key);}
 render();
}
function createList(){
 try{customLists=createCustomList(customLists,$('create-list-name').value,$('create-list-kind').value);rebuildCustomLists();renderListOptions();$('create-list-name').value='';render();persist('Custom list created. Check players and choose it as the destination.');}
 catch(error){$('status').textContent=error.message;}
}
function sendSelected(){
 try{
  const id=$('list-destination').value,list=customLists[id];if(!list||!selectedKeys.size)throw Error('Select players and choose a destination list.');
  const matching=[...selectedKeys].filter(key=>entryByKey.get(key)?.kind===list.kind);if(!matching.length)throw Error('Select '+(list.kind==='Pitcher'?'pitchers':'hitters')+' for this custom list.');
  const next=addCustomMembers(list,matching,entries),added=next.keys.length-list.keys.length;customLists={...customLists,[id]:next};rebuildCustomLists();for(const key of matching)selectedKeys.delete(key);lastSentList=id;render();persist('Added '+added+' player'+(added===1?'':'s')+' to '+next.name+'. Your current list is unchanged.'+(selectedKeys.size?' '+selectedKeys.size+' other players remain selected.':''));
 }catch(error){$('status').textContent=error.message;}
}
let renderOverrides={};
function parameters(p){return {model,...scenarioSettings($('workload').value),...pitcherTeams?.options(p),view:$('view').value,park:$('park').value,saves,savesRole:renderOverrides[String(p?.mlbid)]||parent.projectionSavesRole?.(p?.mlbid)||'auto',savesOverrides:renderOverrides};}
function playerForecast(entry){if(!forecastCache.has(entry.key))forecastCache.set(entry.key,projection(core,pt,entry,parameters(entry)));return forecastCache.get(entry.key);}
function change(key,index){const role=$('role').value;orders[role]=moveRank(orders[role],key,index);persist();render();}
function excludePlayer(key){const role=$('role').value;if(!available[role].includes(key))return;selectedKeys.delete(key);if(customLists[role]){customLists={...customLists,[role]:removeCustomMember(customLists[role],key)};rebuildCustomLists();persist('Player removed from '+listLabel(role)+'. Other lists are unchanged.');}else{exclusions[role].add(key);persist('Player excluded from '+role+' on this device. Restore them under Excluded players.');}render();}
function restorePlayer(key){exclusions[$('role').value].delete(key);persist('Player restored to this position list.');render();}
function renderExcluded(){const role=$('role').value,removed=lists[role].filter(p=>exclusions[role].has(p.key));$('excluded-count').textContent=removed.length;$('excluded-panel').hidden=removed.length===0;$('excluded-rows').innerHTML=removed.map(p=>'<div><span>'+esc(p.name)+' · '+esc(p.team.replaceAll('-',' '))+'</span> <button type="button" data-restore="'+esc(p.key)+'">Restore</button></div>').join('');$('restore-all').disabled=removed.length===0;}
function renderRRRoles(){
 const role=$('role').value,options=rrRoleOptions(lists[role]),selected=rrSelections[role];
 $('rr-checks').innerHTML=options.map(o=>'<label><input type="checkbox" data-rr-role="'+esc(o.value)+'" '+(selected.has(o.value)?'checked':'')+'>'+esc(o.label)+' · '+o.count+'</label>').join('');
 $('rr-summary').textContent=selected.size===options.length?'All '+options.length+' roles':selected.size===0?'No roles selected':options.filter(o=>selected.has(o.value)).map(o=>o.value).join(' + ');
}
function rosterFacts(p){
 const record=rosterStatus.players[String(p.mlbid)]||{};
 return {forty:['yes','no'].includes(record.forty_man)?record.forty_man:rosterStatus.official_teams===30&&Number.isInteger(Number(p.mlbid))&&Number(p.mlbid)>0?'no':'unknown',options:Number.isInteger(record.options)&&record.options>=0&&record.options<=4?record.options:null};
}
function matchesRosterFilters(p){
 const facts=rosterFacts(p),forty=$('forty-man').value,options=$('options-remaining').value;
 return (!forty||(forty==='rookie'?is2027Rookie(p):facts.forty===forty))&&(!options||(options==='unknown'?facts.options===null:options==='remaining'?facts.options>0:facts.options!==null&&facts.options===Number(options)));
}
function rosterCells(p){const facts=rosterFacts(p);return '<td>'+({yes:'On 40-man',no:'Off 40-man',unknown:'Unknown'})[facts.forty]+'</td><td class="number">'+(facts.options??'Unknown')+'</td>';}
function contractCell(p){
 const info=p.contractInfo,link=info.sourceUrl?'<a href="'+esc(info.sourceUrl)+'" target="_blank" rel="noopener">'+esc(info.label)+'</a>':esc(info.label);
 return '<td class="fa'+(info.upcoming?' fa-upcoming':'')+'" title="'+esc(info.title)+'">'+link+'<small>'+esc(info.detail)+'</small>'+(info.flag?'<strong>'+esc(info.flag)+'</strong>':'')+'</td>';
}
function hitterLineupCell(entry){
 const settings=entry.kind==='Hitter'?parent.projectionHitterLineup?.(entry.mlbid):null;
 if(!settings)return '';
 const name=esc(entry.name);
 const controls=[['role','Hitter role',lineupRoles],['vsR','Order vs RHP',lineupOrders],['vsL','Order vs LHP',lineupOrders]];
 return '<div class="hitter-lineup">'+controls.map(([field,label,options])=>'<label>'+label+
  ' <select data-hitter-lineup="'+field+'" data-hitter-id="'+esc(entry.mlbid)+'" aria-label="'+label+' for '+name+'">'+
  options.map(value=>'<option value="'+esc(value)+'"'+(settings[field]===value?' selected':'')+'>'+esc(value===0?'No order':value)+'</option>').join('')+
  '</select></label>').join('')+'<button type="button" data-reset-hitter-lineup="'+esc(entry.mlbid)+'" aria-label="Reset lineup for '+name+'">Reset</button></div>';
}
function editHitterLineup(id,field,value){
 try{
  const saved=parent.projectionSetHitterLineup(id,field,value);
  forecastCache.clear();render();
  $('status').textContent=saved?'Hitter lineup saved on this device. Projected playing time updated.':'Hitter lineup changed for this session. Device storage is unavailable.';
 }catch(error){$('status').textContent=error.message;}
}
function savesRoleCell(p){
 const selected=parent.projectionSavesRole?.(p.mlbid)||'auto',record=saves?.players?.[String(p.mlbid)],auto=record?.auto_role||(record?.fallback_role?record.fallback_role+' · prior/projected role':'unassigned');
 return '<td><select data-save-role="'+esc(p.mlbid)+'" title="Starter and relief overrides update projected innings and pitcher rates in Complete Projections." aria-label="Saves role for '+esc(p.name)+'"'+(!parent.projectionSetSavesRole?' disabled':'')+'>'+(parent.projectionSavesRoleOptions?.()??saveRoleOptions).map(([code,label])=>'<option value="'+code+'"'+(selected===code?' selected':'')+'>'+esc(label+(code==='auto'?' · '+auto:''))+'</option>').join('')+'</select></td>';
}
function processValue(p,field){if(field==='pitching_grade')return p.kind==='Pitcher'?p.profile?.pitching_grade:null;if(field==='offense_grade')return p.kind==='Hitter'?p.profile?.offense_grade:null;return (['stuff','SwStr'].includes(field)?p.kind==='Pitcher':p.kind==='Hitter')?p.profile?.input_skills?.[field]:null;}
function statCell(f,c,d,entry){
 if(entry?.profile&&c===(entry.kind==='Pitcher'?'IP':'PA')){
  const input=playingTimeInput(entry,f,workloadPreviews(),pt.players[entry.key]);if(input)return '<td class="number">'+input+'</td>';
 }
 const value=c==='IP'?formatInnings(f.IP):fmt(f[c]??f.stats[c],d);
 const title=c==='IP_per_start'&&f.startLength?.model?' title="Projected SP length from BF/start and the retained out rate; expected starts '+esc(fmt(f.startLength.expected_starts))+'."':c==='IP_per_start'?' title="Three-year MLB starter-only innings/start estimate; '+(f.startLength?.observed_starts??0)+' observed starts. Selected playing-time recency weights; no extra age/park adjustment."':c==='SV'&&f.saves?.detailText?' title="'+esc(f.saves.detailText)+'"':c==='closer_probability_pct'?' title="Preseason chance of leading this club in full-season closing assignments."':'';
 return '<td class="number"'+title+'>'+value+'</td>';
}
function renderSortOptions(value=$('sort').value,direction=$('sort-direction').value){
 const selected=normalizeRankingSort(sortRole(),value,direction);
 $('sort').innerHTML=rankingSortOptions(sortRole()).map(option=>'<option value="'+esc(option.value)+'">'+esc(option.label)+'</option>').join('');
 $('sort').value=selected.value;$('sort-direction').value=selected.direction;
 $('sort-direction').disabled=selected.value==='rank';
}
function sortableHeader(label,value){
 const active=$('sort').value===value,ascending=value==='rank'||$('sort-direction').value==='asc';
 return '<th'+(active?' aria-sort="'+(ascending?'ascending':'descending')+'"':'')+'><button type="button" class="column-sort" data-sort="'+esc(value)+'" title="Sort by '+esc(label)+'; click again to reverse">'+esc(label)+(active?(ascending?' ↑':' ↓'):'')+'</button></th>';
}
function render(){
 scenarioUI?.sync();
 renderPreviewControls();
 const filters=JSON.stringify(readPreferences());if(filters!==pageFilterKey){page=0;pageFilterKey=filters;}
 renderOverrides=parent.projectionSavesRoleOverrides?.()||{};
 const settings=JSON.stringify([$('workload').value,$('view').value,$('park').value,renderOverrides,workloadPreviews()]);
 if(settings!==forecastSettings){forecastCache.clear();forecastSettings=settings;}
 renderSortOptions();
 renderRRRoles();
 renderExcluded();
 const role=$('role').value,entries=new Map(lists[role].map(p=>[p.key,p])),query=$('search').value.trim().toLowerCase(),team=$('team').value,hand=$('throws').value,hitter=listKind(role)==='Hitter',mixed=listKind(role)==='Mixed';
 $('throws-filter').hidden=hitter;
 displayed=orders[role].map((key,index)=>({entry:entries.get(key),rank:index+1})).filter(({entry:p})=>!exclusions[role].has(p.key)&&matchesRosterFilters(p)&&rrSelections[role].has(p.rr_role||'Unlisted')&&(!team||p.team===team)&&(hitter||!hand||(p.kind==='Pitcher'&&(pitcherHand(p.mlbid)??'unknown')===hand))&&(!query||`${p.name} ${p.mlbid||''}`.toLowerCase().includes(query))).map(row=>({...row,forecast:playerForecast(row.entry)}));
 const conditions=numericFilters.get();displayed=displayed.filter(row=>matchesTableFilters(row,conditions));
 const sorting=$('sort').value,reordering=sorting==='rank';
 displayed=sortRankingRows(displayed,sorting,$('sort-direction').value);
 processColumns=mixed?[['stuff','Pitch grade'],['SwStr','SwStr %'],['damage_rate','Damage %'],['SEAGER','SEAGER'],['contact_vs_avg','Contact vs exp (pp)']]:hitter?[['damage_rate','Damage %'],['SEAGER','SEAGER'],['contact_vs_avg','Contact vs exp (pp)']]:[['stuff','Pitch grade'],['SwStr','SwStr %']];const cats=mixed?['Power','Speed','AVG','R','RBI','K','ERA','WHIP','W','SV']:hitter?['Power','Speed','AVG','R','RBI']:['K','ERA','WHIP','W','SV'];
 if(['platoon','complete_20261104'].includes(model))processColumns=[];
 if(!hitter)processColumns.push(['pitching_grade','ACE']);
 if(hitter||mixed)processColumns.push(['offense_grade','SLAM']);
 categoryColumns=cats;
 const pitcherColumns=[['IP','IP',2],['IP_per_start','IP/Start est.',1],['K','K',0],['W','W',1],['SV','SV',0],['SVO_share_pct','Team SVO %',1],['closer_probability_pct','Closer %',1],['ERA','ERA',2],['WHIP','WHIP',3]];
 columns=mixed?[...withPitcherDifference(hitterOutcomeColumns),...pitcherColumns]:hitter?[...hitterOutcomeColumns]:[...pitcherColumns,...pitcherRateColumns];

 $('head').innerHTML='<tr><th><label class="select-all-control" title="Select or deselect all players matching the current filters across every page"><input id="select-all-displayed" class="select-player" type="checkbox" data-select-all aria-label="Select all matching players"><span>Select all matches</span></label></th><th class="player">Player</th>'+sortableHeader('Age (July 1)','age')+sortableHeader('Rank / reorder','rank')+(mixed?'<th>Player type</th>':'')+'<th>MLB org</th><th>RR role</th>'+sortableHeader('FA year','fa')+'<th>40-man</th><th>Options remaining</th><th>Eligibility</th>'+(!hitter?'<th>Throws</th><th>Saves role</th>':'')+columns.map(([key,name])=>sortableHeader(name,'stat:'+key)).join('')+cats.map(c=>sortableHeader(c+' SD','grade:'+c)).join('')+sortableHeader('Sum SD (base 3)','sum')+sortableHeader('Sum SD (with R/RBI)','sum_with_runs_rbi')+sortableHeader('Sum SD (all 5)','sum_full')+processColumns.map(([key,label])=>sortableHeader(label,'input:'+key)).join('')+componentRiskColumns.map(([key,label])=>sortableHeader(label,'stat:'+key)).join('')+'</tr>';
 const pages=Math.max(1,Math.ceil(displayed.length/pageSize));page=Math.min(page,pages-1);
 $('previous-page').disabled=page===0;$('next-page').disabled=page>=pages-1;
 $('page-status').textContent='Page '+(page+1)+' of '+pages+' · '+displayed.length+' matches';
 $('rows').innerHTML=displayed.slice(page*pageSize,(page+1)*pageSize).map(({entry:p,rank,forecast:f},rowIndex)=>{const i=page*pageSize+rowIndex;return '<tr draggable="'+reordering+'" data-key="'+esc(p.key)+'"><td><input class="select-player" type="checkbox" data-select="'+esc(p.key)+'" aria-label="Select '+esc(p.name)+'"'+(selectedKeys.has(p.key)?' checked':'')+'></td><td class="player"><button type="button" class="exclude-player" data-exclude="'+esc(p.key)+'" aria-label="'+(customLists[role]?'Remove ':'Exclude ')+esc(p.name)+' from '+esc(listLabel(role))+'" title="'+(customLists[role]?'Remove from this custom list':'Exclude from this position list')+'">×</button>'+esc(p.name)+downsideBadgeHTML(p,f,core.projection_season||2027)+(p.profile?'':'<small>Projection unavailable</small>')+whipComparisonButton(p,compareWHIP,compareHitters)+pitcherTeamNote(p)+projectedSkillsHTML(workloadProfile(core,pt,p,scenarioSettings($('workload').value).method),core.projected_skill_dictionary)+'</td><td class="number">'+fmt(rankingNumericValue({entry:p},'age'))+'</td><td><input aria-label="Rank for '+esc(p.name)+'" data-rank="'+esc(p.key)+'" type="number" min="1" max="'+orders[role].length+'" value="'+rank+'" title="Saved personal rank; editable in any sort view"><button data-move="up" data-key="'+esc(p.key)+'" aria-label="Move '+esc(p.name)+' up" '+(!reordering||i===0?'disabled':'')+'>↑</button><button data-move="down" data-key="'+esc(p.key)+'" aria-label="Move '+esc(p.name)+' down" '+(!reordering||i===displayed.length-1?'disabled':'')+'>↓</button></td>'+(mixed?'<td>'+esc(p.kind)+'</td>':'')+'<td>'+esc(p.team.replaceAll('-',' '))+'</td><td><a href="'+esc(p.source_url)+'" target="_blank" rel="noopener">'+esc(p.rr_role==='Unassigned'?(p.organization_id?'No MLB role':'Unassigned / FA'):p.role==='Hitter'?(p.section==='mlb-bn'?'Platoon starter':'Lineup '+p.rr_role):p.rr_role)+'</a>'+(p.platoon?' · '+esc(p.platoon):'')+hitterLineupCell(p)+'</td>'+contractCell(p)+rosterCells(p)+'<td>'+esc(p.positions.join(' / ')||p.role)+'</td>'+(!hitter?'<td>'+(p.kind==='Pitcher'?esc(pitcherHandLabel(p.mlbid)):'—')+'</td>'+(p.kind==='Pitcher'?savesRoleCell(p):'<td>—</td>'):'')+columns.map(([c,,d])=>statCell(f,c,d,p)).join('')+[...cats,'Sum','SumWithRunsRBI','SumFull'].map(c=>{const value=c==='Sum'?f.sum:c==='SumWithRunsRBI'?f.sum_with_runs_rbi:c==='SumFull'?f.sum_full:f.grades[c];return '<td class="number '+(finite(value)?value>=0?'good':'bad':'')+'">'+fmt(value)+'</td>'}).join('')+processColumns.map(([field])=>'<td class="number">'+fmt(processValue(p,field))+'</td>').join('')+componentRiskColumns.map(([key,,digits])=>statCell(f,key,digits,p)).join('')+'</tr>';}).join('')||'<tr><td colspan="'+(13+columns.length+cats.length+processColumns.length+(!hitter?2:0)+(mixed?1:0))+'">'+(customLists[role]&&!orders[role].length?'This custom list is empty. Select players from a position list and send them here.':'No matching players.')+'</td></tr>';
 $('runs-rbi-note').textContent=scenarioSettings($('workload').value).method==='standard'?universalHitterNote:scenarioSettings($('workload').value).method==='rotation_context'?(core.rotation_context?.note||''):(core.runs_rbi_default||scenarioSettings($('workload').value).method==='fa_context')?(core.runs_rbi_context?.note||''):core.runs_rbi_context?'Choose Projected + FA-aware R/RBI under Playing time to show runs and RBI.':'FA-aware R/RBI is available with the Platoon skill-aged model.';
 $('count').textContent=displayed.length+' of '+orders[role].length+' players · '+listLabel(role)+' · '+(({recommended:'Recommended cutoffs',hybrid_full:'Full skills-first hybrid'})[model]||model)+' · '+$('view').selectedOptions[0].text+(exclusions[role].size?' · '+exclusions[role].size+' excluded':'');
 renderCustomTools();
}
$('head').addEventListener('click',event=>{const button=event.target.closest('button[data-sort]');if(!button)return;const value=button.dataset.sort;if(!rankingSortOptions(sortRole()).some(option=>option.value===value))return;$('sort-direction').value=value==='rank'?'asc':$('sort').value===value?($('sort-direction').value==='asc'?'desc':'asc'):['stat:ERA','stat:WHIP','stat:BABIP_against','fa','age',...componentRiskColumns.map(([key])=>'stat:'+key)].includes(value)?'asc':'desc';$('sort').value=value;dragged=null;render();persist();document.querySelector?.('button[data-sort="'+value+'"]')?.focus();});
$('head').addEventListener('change',event=>{const checkbox=event.target.closest('input[data-select-all]');if(!checkbox||!displayed.length)return;setDisplayedSelection(checkbox.checked);$('select-all-displayed')?.focus();});
$('rows').addEventListener('click',event=>{const reset=event.target.closest('[data-reset-hitter-lineup]');if(reset){editHitterLineup(reset.dataset.resetHitterLineup,'all',null);}});
$('rows').addEventListener('click',event=>{const reset=event.target.closest('button[data-reset-workload]');if(reset?.dataset?.resetWorkload){setWorkloadPreview(reset.dataset.resetWorkload,null);forecastCache.clear();render();$('status').textContent='Selected playing-time estimate restored.';return;}
 const excluded=event.target.closest('button[data-exclude]');if(excluded){excludePlayer(excluded.dataset.exclude);return;}
 const button=event.target.closest('button[data-move]');if(!button)return;
 const index=displayed.findIndex(row=>row.entry.key===button.dataset.key),target=displayed[index+(button.dataset.move==='up'?-1:1)];
 if(target)change(button.dataset.key,target.rank-1);
});
$('rows').addEventListener('change',event=>{const lineup=event.target.closest('select[data-hitter-lineup]');if(lineup){const {hitterId,hitterLineup}=lineup.dataset;editHitterLineup(hitterId,hitterLineup,hitterLineup==='role'?lineup.value:Number(lineup.value));return;}if(event.target?.dataset?.workloadPreview){editWorkload(event.target);return;}const checkbox=event.target.closest('input[data-select]');if(checkbox){const key=checkbox.dataset.select;if(!entryByKey.has(key)||(selectionKind!=='Mixed'&&entryByKey.get(key)?.kind!==selectionKind))return;if(checkbox.checked)selectedKeys.add(key);else selectedKeys.delete(key);renderCustomTools();return;}const scenario=event.target.closest('select[data-save-role]');if(scenario){parent.projectionSetSavesRole(scenario.dataset.saveRole,scenario.value);forecastCache.clear();render();return;}const input=event.target.closest('input[data-rank]');if(!input)return;const rank=Number(input.value);if(!Number.isInteger(rank)||rank<1||rank>orders[$('role').value].length){$('status').textContent='Enter a rank within this list.';render();return;}change(input.dataset.rank,rank-1);});
$('rows').addEventListener('dragstart',event=>{if(event.target?.dataset?.workloadPreview){event.preventDefault();return;}if($('sort').value!=='rank'){event.preventDefault();return;}const row=event.target.closest('tr[data-key]');if(!row)return;dragged=row.dataset.key;event.dataTransfer.setData('text/plain',dragged);event.dataTransfer.effectAllowed='move';});
$('rows').addEventListener('dragover',event=>{if(event.target.closest('tr[data-key]'))event.preventDefault();});
$('rows').addEventListener('drop',event=>{event.preventDefault();if($('sort').value!=='rank'){dragged=null;return;}const row=event.target.closest('tr[data-key]');if(row&&dragged&&row.dataset.key!==dragged)change(dragged,orders[$('role').value].indexOf(row.dataset.key));dragged=null;});
$('rows').addEventListener('dragend',()=>{dragged=null;});
$('excluded-rows').addEventListener('click',event=>{const button=event.target.closest('button[data-restore]');if(button)restorePlayer(button.dataset.restore);});
$('restore-all').onclick=()=>{exclusions[$('role').value].clear();persist('All excluded players restored in this position list.');render();};
$('rr-checks').addEventListener('change',event=>{const input=event.target,code=input.dataset?.rrRole;if(!code||!rrRoleOptions(lists[$('role').value]).some(o=>o.value===code))return;const selected=rrSelections[$('role').value];if(input.checked)selected.add(code);else selected.delete(code);persist();render();document.querySelector?.('input[data-rr-role="'+code+'"]')?.focus();});
$('rr-all').onclick=()=>{rrSelections[$('role').value]=new Set(rrRoleOptions(lists[$('role').value]).map(o=>o.value));persist();render();};
$('rr-none').onclick=()=>{rrSelections[$('role').value]=new Set();persist();render();};
$('role').addEventListener('change',()=>enterList($('role').value));
for(const id of ['team','throws','forty-man','options-remaining','workload','view','park','sort','sort-direction'])$(id).addEventListener(id==='search'?'input':'change',()=>{dragged=null;render();persist();});
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('backup').onclick=()=>{syncCustomOrders();download('starter-rankings.json',JSON.stringify({kind:'roster-atlas-starter-rankings',version:2,source_retrieved_at:starterRoles.retrieved_at,orders,customLists,excluded:serializeSets(exclusions),rrRoles:serializeSets(rrSelections),preferences:readPreferences()},null,2),'application/json');};
$('import').onchange=async event=>{try{
 const file=event.target.files[0];if(!file)return;if(file.size>2_000_000)throw Error('Ranking backup is too large.');
 const data=JSON.parse(await file.text()),imported=readBackup(data,available),removed=readExclusions(data,available),nextCustoms=data.version===2?readCustomLists(data,entries):customLists;
 if(data.version===2)for(const [id,list] of Object.entries(nextCustoms)){const keys=data.excluded?.[id]||[];if(!Array.isArray(keys)||keys.some(key=>typeof key!=='string')||new Set(keys).size!==keys.length)throw Error('Invalid custom list exclusions.');}
 Object.assign(orders,imported);for(const role of fantasyRoles)exclusions[role]=new Set(removed[role]);
 if(data.version===2){for(const id of Object.keys(customLists)){delete lists[id];delete orders[id];delete exclusions[id];delete rrSelections[id];delete available[id];}customLists=nextCustoms;rebuildCustomLists({...data,orders:{}});}
 if(data.preferences?.numericFilters)numericFilters.set(data.preferences.numericFilters);
 if(['','yes','no','unknown','rookie'].includes(data.preferences?.['forty-man']))$('forty-man').value=data.preferences['forty-man'];
 renderListOptions();selectedKeys.clear();selectionKind=listKind();$('create-list-kind').value=selectionKind==='Mixed'?'Pitcher':selectionKind;render();persist('Imported lists and saved on this device. Inactive players were removed; new starters appended to position lists.');
 }catch(error){$('status').textContent=error.message;}finally{event.target.value='';}};
let searchTimer;
$('search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{dragged=null;render();persist();},180);});
$('previous-page').onclick=()=>{if(page>0){page--;render();}};
$('next-page').onclick=()=>{if((page+1)*pageSize<displayed.length){page++;render();}};
$('model-explainer').addEventListener('toggle',()=>{if($('model-explainer').open&&!$('model-notes').src){const notes=parent.projectionModelNotes?.();if(notes){$('model-notes').src=notes;$('model-notes').hidden=false;}}});
$('model-report').onclick=()=>parent.skillGradesDownload?.('REPORT.md').catch(error=>{$('status').textContent=error.message;});
$('create-list').onclick=createList;$('send-selected').onclick=sendSelected;
$('list-destination').addEventListener('change',renderCustomTools);
$('select-visible').onclick=()=>setDisplayedSelection(true);
$('clear-selection').onclick=()=>{selectedKeys.clear();render();};
$('open-destination').onclick=()=>enterList(lastSentList);
$('rename-list').onclick=()=>{try{const id=$('role').value;customLists=renameCustomList(customLists,id,$('custom-list-name').value);renderListOptions(id);render();persist('Custom list renamed.');}catch(error){$('status').textContent=error.message;}};
$('delete-list').onclick=()=>{const id=$('role').value,list=customLists[id];if(!list||!window.confirm('Delete "'+list.name+'"? Players and other lists will stay unchanged.'))return;const next={...customLists};delete next[id];customLists=next;rebuildCustomLists();renderListOptions();for(const control of ['search','team','throws','forty-man','options-remaining'])$(control).value='';enterList(list.kind==='Pitcher'?'All P':'UT-only');persist('Custom list deleted.');};
$('export').onclick=()=>{
 const cats=categoryColumns;
 const rows=[['Rank','Player','Age (July 1)','Player type','MLB ID','Team','RR role','FA year (first FA season)','FA status','Earliest FA scenario','FA if options declined','FA if options exercised','Earliest opt-out FA year','Contract options','FA control notes','FA source','FA retrieved at','40-man status','Minor-league options remaining','Roster status as of','Eligibility',...(listKind()!=='Hitter'?['Throws']:[]),'Model','Playing time','Saved scenario','Scenario base','Temporary PA/IP','Park','Grade view','Saves role scenario',...columns.map(([,label])=>label),...cats.map(c=>c+' SD'),'Sum SD (base 3)','Sum SD (with R/RBI)','Sum SD (all 5)',...processColumns.map(([,label])=>label),...componentRiskColumns.map(([,label])=>label)],
 ...displayed.map(({entry:p,rank,forecast:f})=>[rank,p.name,rankingNumericValue({entry:p},'age')??'',p.kind,p.mlbid,p.team,p.rr_role,p.contractInfo.listed??'',p.contractInfo.status,p.contractInfo.earliest??'',p.contractInfo.declined??'',p.contractInfo.exercised??'',p.contractInfo.optOut??'',p.contract?.contract_options??'',p.contract?.control_notes??'',p.contractInfo.sourceUrl??'',p.contract?.retrieved_at??'',rosterFacts(p).forty,rosterFacts(p).options??'',rosterStatus.as_of,p.positions.join('/'),...(listKind()!=='Hitter'?[p.kind==='Pitcher'?pitcherHandLabel(p.mlbid):'']:[]),model,$('workload').value,scenarioUI?.selected()?.name||'',scenarioUI?.selected()?.base||'',workloadPreviews()[p.key]??'',$('park').value,$('view').value,p.kind==='Pitcher'?f.saves?.role||'unassigned':'',...columns.map(([c])=>f[c]??f.stats[c]??''),...cats.map(c=>f.grades[c]??''),f.sum??'',f.sum_with_runs_rbi??'',f.sum_full??'',...processColumns.map(([field])=>processValue(p,field)??''),...componentRiskColumns.map(([key])=>f.stats?.[key]??'')])];
 download('starter-rankings-'+listLabel().replace(/[^A-Za-z0-9_-]+/g,'-')+'.csv',rows.map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');
};
try{scenarioUI=mountWorkloadScenarios({document,storage:localStorage,owner,assertOwner:()=>{if(parent.projectionRankingOwner!==owner)throw Error('Session changed. Sign in again.');},model,snapshot:parent.skillGradesSnapshot?.()||model,core,pt,entries:[...entryByKey.values()],getPreviews:workloadPreviews,select:id=>{$('workload').value=id;},onChange:()=>{if(parent.projectionClearWorkloadPreviews)parent.projectionClearWorkloadPreviews();else localPreviews.clear(model);forecastCache.clear();render();persist();},download:(...args)=>download(...args)});scenarioUI.sync();if(saved?.preferences?.workload){try{scenarioUI.resolve(saved.preferences.workload);$('workload').value=saved.preferences.workload;}catch{$('workload').value='projected';$('status').textContent='Saved playing-time scenario unavailable for this snapshot. Projected playing time selected.';}}scenarioUI.sync();if(!$('workload').value)$('workload').value='projected';}catch(error){$('status').textContent='Saved scenarios unavailable: '+error.message;}
function scenarioSettings(method){return scenarioUI?scenarioUI.resolve(method,workloadPreviews()):{method,workloadOverrides:workloadPreviews()};}
render();

document.addEventListener('click',event=>{const link=event.target.closest('a[href]'),path=link?.getAttribute('href');if(['saves/REPORT.md','saves/season_errors.csv','saves/overall_errors.csv','saves/team_budgets.csv','saves/team_season_errors.csv','saves/team_overall_errors.csv','saves/team_allocations_2027.csv','saves/forecasts_2027.csv'].includes(path)){event.preventDefault();parent.skillGradesDownload(path).catch(error=>{$('status').textContent=error.message;});}});

$('rows').addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target?.dataset?.workloadPreview){event.preventDefault();editWorkload(event.target);}});


$('reset-playing-time').onclick=()=>{if(parent.projectionClearWorkloadPreviews)parent.projectionClearWorkloadPreviews();else localPreviews.clear(model);forecastCache.clear();render();$('status').textContent='All temporary edits cleared; selected playing-time estimates restored.';};
