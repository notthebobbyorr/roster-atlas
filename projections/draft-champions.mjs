import {slots} from './lineup.mjs';
import {teamTotals} from './roster-builder-core.mjs?v=pa-budget-20261120';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
export const dcLevels=[50,80,90];
// DC season totals and team ratios. Counting targets are normalized to starting spots.
export const dcTargets={
 50:{R:972,HR:263,RBI:932,SB:143,AB:7099,H:1764,AVG:.249,K:1240,W:77,SV:45,IP:1262,ER:548,ERA:3.936,WHIP:1.240},
 80:{R:1034,HR:290,RBI:996,SB:168,AB:7415,H:1866,AVG:.254,K:1355,W:87,SV:67,IP:1348,ER:497,ERA:3.667,WHIP:1.195},
 90:{R:1062,HR:303,RBI:1027,SB:182,AB:7548,H:1913,AVG:.257,K:1410,W:91,SV:77,IP:1389,ER:466,ERA:3.528,WHIP:1.172}
};
const metrics=[
 {key:'HR',kind:'Hitter',label:'Home runs'},
 {key:'R',kind:'Hitter',label:'Runs'},
 {key:'RBI',kind:'Hitter',label:'RBI'},
 {key:'SB',kind:'Hitter',label:'Stolen bases'},
 {key:'AVG',kind:'Hitter',label:'Batting average',weight:'AB'},
 {key:'W',kind:'Pitcher',label:'Wins'},
 {key:'K',kind:'Pitcher',label:'Strikeouts'},
 {key:'SV',kind:'Pitcher',label:'Saves'},
 {key:'WHIP',kind:'Pitcher',label:'WHIP',weight:'IP',lower:true},
 {key:'ERA',kind:'Pitcher',label:'ERA',weight:'IP',lower:true}
];

function categoryPace(rows,metric,level){
 const {key,kind,weight,lower}=metric;
 const saves=key==='SV';
 const group=rows.filter(({pick})=>pick.kind===kind&&(!saves||pick.position==='RP'));
 const spots=saves?2:slots[kind].length;
 const unit=weight?key:key+' per '+(saves?'RP':kind.toLowerCase());
 const targets=Object.fromEntries(dcLevels.map(p=>[p,dcTargets[p][key]/(weight?1:spots)]));
 let sum=0,denominator=0,known=0;
 for(const {forecast} of group){
  const stat=forecast?.stats?.[key];
  const exposure=weight?forecast?.[weight]:1;
  if(!finite(stat)||stat<0||!finite(exposure)||exposure<=0)continue;
  sum+=stat*exposure;
  denominator+=exposure;
  known++;
 }
 const value=denominator>0?sum/denominator:null;
 const gap=value===null?null:lower?value-targets[level]:targets[level]-value;
 const status=gap===null?'unknown':Math.abs(gap)<1e-8?'on':gap>0?'behind':'ahead';
 return {...metric,unit,digits:weight?3:1,value,targets,gap,status,known,total:group.length,
  partial:known<group.length,fullLineup:weight||value===null?null:value*spots};
}

export function draftChampionsPace(rows,level=80,production=teamTotals(rows)){
 if(!dcLevels.includes(level))throw Error('Choose a 50%, 80% or 90% DC target.');
 const target=dcTargets[level],rates=metrics.map(metric=>categoryPace(rows,metric,level));
 const volumes=['AB','IP'].map(key=>({key,value:production.totals[key],target:target[key],coverage:production.coverage[key],fraction:finite(production.totals[key])?production.totals[key]/target[key]:null}));
 const milestones=['R','HR','RBI','SB','K','W','SV'].map(key=>({key,value:production.totals[key],target:target[key],coverage:production.coverage[key],gap:finite(production.totals[key])?target[key]-production.totals[key]:null}));
 return {level,target,rates,volumes,milestones,known:rates.filter(r=>r.status!=='unknown').length,met:rates.filter(r=>['ahead','on'].includes(r.status)).length,partial:rates.some(r=>r.partial)};
}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=1)=>finite(n)?n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
function gapText(r){
 if(r.status==='unknown')return '—';
 if(r.status==='on')return 'On pace';
 const magnitude=Math.abs(r.gap);
 const step=10**(-r.digits);
 const amount=magnitude<step?'&lt;'+fmt(step,r.digits):fmt(magnitude,r.digits);
 return amount+(r.gap>0?' behind':' ahead');
}
export function draftChampionsHTML(pace){
 const volumes=pace.volumes.map(v=>'<div class="dc-volume"><strong>'+v.key+': '+fmt(v.value,0)+' / '+fmt(v.target,0)+'</strong><progress max="'+v.target+'" value="'+(finite(v.value)?Math.min(v.value,v.target):0)+'" aria-label="Projected '+v.key+' against selected DC volume target"></progress><small>'+(v.fraction===null?'No known workload':fmt(100*v.fraction,0)+'% of listed volume')+' · '+v.coverage.known+'/'+v.coverage.total+' known</small></div>').join('');
 const head='<tr><th>Category</th><th>Your average</th>'+dcLevels.map(p=>'<th'+(p===pace.level?' class="dc-selected"':'')+'>'+p+'% target</th>').join('')+'<th>Gap to '+pace.level+'%</th><th>Full lineup at this pace</th><th>Coverage</th></tr>';
 const body=pace.rates.map(r=>'<tr><th scope="row">'+esc(r.label)+'<small>'+esc(r.unit)+' · '+(r.lower?'lower':'higher')+' is better</small></th><td class="number dc-'+r.status+'">'+fmt(r.value,r.digits)+'</td>'+dcLevels.map(p=>'<td class="number'+(p===pace.level?' dc-selected':'')+'">'+fmt(r.targets[p],r.digits)+'</td>').join('')+'<td class="dc-'+r.status+'">'+gapText(r)+'</td><td class="number">'+fmt(r.fullLineup)+'</td><td>'+r.known+'/'+r.total+(r.partial?' · partial':'')+'</td></tr>').join('');
 const milestones=pace.milestones.map(r=>'<tr><th>'+r.key+'</th><td class="number">'+fmt(r.value)+'</td><td class="number">'+fmt(r.target,0)+'</td><td class="number">'+(r.gap===null?'—':r.gap>0?fmt(r.gap)+' remaining':fmt(-r.gap)+' above')+'</td><td>'+r.coverage.known+'/'+r.coverage.total+(r.coverage.known<r.coverage.total?' · partial':'')+'</td></tr>').join('');
 return '<div class="dc-volumes">'+volumes+'</div><div class="dc-scroll"><table><thead>'+head+'</thead><tbody>'+body+'</tbody></table></div><p class="dc-note">Counting averages include known projections, including zeros. Full lineup projects those averages across 14 hitters, 9 pitchers or 2 RPs for saves. AVG uses AB, and ERA and WHIP use IP. Gaps use the units shown in each row.</p><details class="dc-milestones"><summary>Season count milestones · full drafted roster</summary><p>Includes bench production. Season totals include saves from every pitcher.</p><div class="dc-scroll"><table><thead><tr><th>Category</th><th>Projected total</th><th>'+pace.level+'% total target</th><th>Gap</th><th>Coverage</th></tr></thead><tbody>'+milestones+'</tbody></table></div></details>';
}
export function draftChampionsCSV(pace){
 const rows=[['DC target','Category','Unit','Roster average','50% target','80% target','90% target','Gap (positive = behind)','Full lineup at this pace','Known players','Total players'],...pace.rates.map(r=>[pace.level+'%',r.label,r.unit,r.value,...dcLevels.map(p=>r.targets[p]),r.gap,r.fullLineup,r.known,r.total])];
 return rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
}
