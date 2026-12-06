export const slots = {
 Hitter: ['C1','C2','1B','2B','3B','SS','CI','MI','OF1','OF2','OF3','OF4','OF5','UT'],
 Pitcher: Array.from({length:9}, (_,i)=>'P'+(i+1))
};

export function lineupOptions(pick, eligible=pick.eligible){
 return slots[pick.kind].filter(slot=>{
  if(pick.kind==='Pitcher'||slot==='UT')return true;
  const positions=slot==='CI'?['1B','3B']:slot==='MI'?['2B','SS']:[slot.replace(/\d+$/,'')];
  return positions.some(position=>eligible.includes(position));
 });
}

export function setLineupSlot(team,pick,slot,options=lineupOptions){
 if(slot&&!options(pick).includes(slot))throw Error('Choose an eligible starting slot.');
 const replaced=slot&&team.picks.find(other=>other!==pick&&other.lineupSlot===slot);
 if(replaced){
  if(pick.lineupSlot&&options(replaced).includes(pick.lineupSlot))replaced.lineupSlot=pick.lineupSlot;
  else delete replaced.lineupSlot;
 }
 if(slot)pick.lineupSlot=slot;
 else delete pick.lineupSlot;
}

// The head selects the outcome model whose combined skill projection is used.
export const unitSkills={
 Hitter:[
  ['damage_rate','Damage/BBE %','HR_PA'],['EV90th','EV90 (mph)','HR_PA'],
  ['contact_vs_avg','Contact vs expected (pp)','K_PA'],['secondary_whiff_pct','Whiff vs secondaries %','K_PA'],
  ['whiffs_vs_95','Whiff vs 95+ %','K_PA'],['SEAGER','SEAGER','BB_PA'],['SwStr_pct','SwStr %'],
  ['chase','Chase %','BB_PA'],['z_con','Z-Con %','K_PA'],['takeoff_rate','Takeoff %']
 ],
 Pitcher:[
  ['stuff','Pitch grade','K_PA'],['grade_v13','Execution grade','K_PA'],['p_SwStr_pct','pSwStr %'],
  ['SwStr_pct','SwStr %','K_PA'],['Ball_pct','Ball %','BB_PA'],['Chase','Chase %','K_PA'],
  ['Z_Contact','Z-Con %','K_PA'],['K_minus_BB_pct','K-BB %']
 ]
};

export function playerUnitSkills(kind,profile,forecast,extra){
 const groups=profile?.projected_skills??{};
 const values={};
 for(const [key,,head] of unitSkills[kind]){
  const feature=key==='SwStr_pct'&&kind==='Pitcher'?'SwStr':key;
  const candidates=[forecast?.stats?.[key],groups[head]?.[feature]?.combined,
   ...Object.values(groups).map(group=>group[feature]?.combined),profile?.input_skills?.[feature],extra?.[key]];
  const value=candidates.find(Number.isFinite);
  if(value!==undefined)values[key]=value;
 }
 return values;
}

export function weightedSkill(rows,key,weight){
 let sum=0,volume=0,known=0;
 for(const {forecast,skills} of rows){
  const value=skills?.[key],w=forecast?.[weight];
  if(Number.isFinite(value)&&Number.isFinite(w)&&w>0){sum+=value*w;volume+=w;known++;}
 }
 return {value:volume?sum/volume:null,known,total:rows.length};
}
