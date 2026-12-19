import type { AchievementId, AchievementUnlockMap, EvaluatedAchievement, WorkspaceSnapshot } from "@/types/study";
import { addDaysToKey, getRollingWeekKeys, todayKey, toLocalDateKey } from "@/utils/dates";
import { DEFAULT_SUBJECTS } from "@/utils/constants";

export interface AchievementDefinition {
  id: AchievementId; category: string; title: string; description: string;
  rule: string; target: number; unit: string; rarity: "Common" | "Uncommon" | "Rare" | "Epic" | "Legendary" | "Mythic" | "Secret";
}
export const ACHIEVEMENT_DEFINITIONS: readonly AchievementDefinition[] = [
  { id:"first-footprint",category:"The Foundation",title:"First Spark",description:"Your first recorded study block.",rule:"Complete a genuine session of at least 15 minutes.",target:1,unit:"session",rarity:"Common" },
  { id:"settling-in",category:"The Foundation",title:"Five Alive",description:"Five hours of focused work.",rule:"Accumulate 5 focused hours.",target:300,unit:"minutes",rarity:"Common" },
  { id:"finding-your-pace",category:"The Foundation",title:"Pace Ace",description:"Twenty hours of focused work.",rule:"Accumulate 20 focused hours.",target:1200,unit:"minutes",rarity:"Epic" },
  { id:"the-century",category:"The Foundation",title:"Century Sanctuary",description:"A hundred hours, one session at a time.",rule:"Accumulate 100 focused hours.",target:6000,unit:"minutes",rarity:"Mythic" },
  { id:"three-day-thread",category:"Consistency",title:"Three-Day Way",description:"Three consecutive days of showing up.",rule:"Study at least 20 minutes on 3 consecutive local days.",target:3,unit:"days",rarity:"Common" },
  { id:"five-day-flow",category:"Consistency",title:"Five-Day Drive",description:"A steady five-day rhythm.",rule:"Study at least 20 minutes on 5 consecutive local days.",target:5,unit:"days",rarity:"Uncommon" },
  { id:"wider-week",category:"Consistency",title:"Subject Circuit",description:"Give three subjects some attention.",rule:"Study 3 subjects for at least 20 minutes each in a rolling 7-day window.",target:3,unit:"subjects",rarity:"Uncommon" },
  { id:"monthly-rhythm",category:"Consistency",title:"Monthly Momentum",description:"Build a rhythm across the month.",rule:"Study at least 20 minutes on 12 different days in one calendar month.",target:12,unit:"days",rarity:"Rare" },
  { id:"first-discovery",category:"Academic Explorer",title:"Second Horizon",description:"Explore a second subject.",rule:"Record genuine study in 2 distinct subjects.",target:2,unit:"subjects",rarity:"Common" },
  { id:"subject-explorer",category:"Academic Explorer",title:"Five-Subject Flight",description:"Explore five distinct subjects.",rule:"Record genuine study in 5 distinct subjects.",target:5,unit:"subjects",rarity:"Uncommon" },
  { id:"full-spectrum",category:"Academic Explorer",title:"Full-Spectrum Trek",description:"Visit every subject in your workspace.",rule:"Study every subject in your active subject list.",target:1,unit:"complete",rarity:"Rare" },
  { id:"second-look",category:"Academic Explorer",title:"Revision Precision",description:"Turn a difficult topic into a stronger one.",rule:"Complete a revision that starts at confidence 2 or below and improves by at least 1 point.",target:1,unit:"revision",rarity:"Rare" },
  { id:"first-commitment",category:"Planning & Execution",title:"Plan to Span",description:"Turn one plan into real study.",rule:"Complete one planned task with a linked non-sample session of at least 15 minutes.",target:1,unit:"task",rarity:"Common" },
  { id:"plan-into-practice",category:"Planning & Execution",title:"Five-Task Blast",description:"Five planned tasks followed through.",rule:"Complete 5 planned tasks, each with a linked session of at least 15 minutes.",target:5,unit:"tasks",rarity:"Uncommon" },
  { id:"the-organiser",category:"Planning & Execution",title:"Twenty Plenty",description:"Complete twenty planned tasks.",rule:"Complete 20 non-sample planned tasks.",target:20,unit:"tasks",rarity:"Legendary" },
  { id:"complete-the-cycle",category:"Planning & Execution",title:"Cycle Complete",description:"Finish a full daily plan.",rule:"Complete every task in at least one non-empty local-day plan.",target:1,unit:"day",rarity:"Epic" },
  { id:"first-retrieval",category:"Active Recall",title:"Recall Debut",description:"Your first successful active recall.",rule:"Successfully recall one distinct non-sample flashcard.",target:1,unit:"card",rarity:"Common" },
  { id:"memory-builder",category:"Active Recall",title:"Ten Again",description:"Ten distinct cards recalled successfully.",rule:"Successfully recall 10 distinct non-sample flashcards.",target:10,unit:"cards",rarity:"Uncommon" },
  { id:"recall-specialist",category:"Active Recall",title:"Fifty Nifty",description:"Fifty distinct cards recalled successfully.",rule:"Successfully recall 50 distinct non-sample flashcards.",target:50,unit:"cards",rarity:"Legendary" },
  { id:"knowledge-keeper",category:"Active Recall",title:"Knowledge Acknowledged",description:"One hundred distinct cards recalled successfully.",rule:"Successfully recall 100 distinct non-sample flashcards.",target:100,unit:"cards",rarity:"Mythic" },
  { id:"hour-power",category:"The Long Haul",title:"Hour Power",description:"150 hours of genuine study.",rule:"Accumulate 150 focused hours.",target:9000,unit:"minutes",rarity:"Rare" },
  { id:"time-to-climb",category:"The Long Haul",title:"Time to Climb",description:"250 hours of genuine study.",rule:"Accumulate 250 focused hours.",target:15000,unit:"minutes",rarity:"Epic" },
  { id:"endurance-assurance",category:"The Long Haul",title:"Endurance Assurance",description:"500 hours of genuine study.",rule:"Accumulate 500 focused hours.",target:30000,unit:"minutes",rarity:"Legendary" },
  { id:"unbroken-month",category:"The Long Haul",title:"The Unbroken Month",description:"Thirty consecutive days at 100% of each day's target.",rule:"Complete 100% of the daily study target on 30 consecutive local days. Each day uses its own recorded target.",target:30,unit:"days",rarity:"Secret" }
] as const;
export const ACHIEVEMENT_IDS: readonly AchievementId[] = [...ACHIEVEMENT_DEFINITIONS.map(x=>x.id), "first-block", "three-day-rhythm", "recall-in-use", "thirty-day-rhythm"];

// Preserve unlocks recorded by the earlier seven-milestone catalogue.
export const LEGACY_ACHIEVEMENT_ALIASES: Partial<Record<AchievementId, AchievementId>> = {
  "first-block": "first-footprint",
  "three-day-rhythm": "three-day-thread",
  "recall-in-use": "memory-builder",
  "thirty-day-rhythm": "monthly-rhythm",
};

function dailyMinutes(sessions: WorkspaceSnapshot["sessions"]): Map<string,number> {
 const map=new Map<string,number>();
 for(const s of sessions){if(s.sample)continue;const k=toLocalDateKey(s.date);if(k)map.set(k,(map.get(k)??0)+s.minutes);}
 return map;
}
function maxRun(map:Map<string,number>,min=20):number {
 const keys=[...map].filter(([,m])=>m>=min).map(([k])=>k).sort();let best=0,run=0,prev="";
 for(const k of keys){run=prev&&addDaysToKey(prev,1)===k?run+1:1;best=Math.max(best,run);prev=k;}return best;
}
function rollingSubjects(sessions:WorkspaceSnapshot["sessions"],now:Date):number{
 const keys=getRollingWeekKeys(now),mins=new Map<string,number>();
 for(const s of sessions){if(s.sample)continue;const k=toLocalDateKey(s.date);if(k&&k>=keys[0]&&k<=keys[6])mins.set(s.subject,(mins.get(s.subject)??0)+s.minutes);}
 return [...mins.values()].filter(x=>x>=20).length;
}
function linkedTasks(tasks:WorkspaceSnapshot["tasks"],sessions:WorkspaceSnapshot["sessions"]):number{
 const ids=new Set(sessions.filter(s=>!s.sample&&s.taskId&&s.minutes>=15).map(s=>s.taskId));
 return tasks.filter(t=>!t.sample&&t.done&&ids.has(t.id)).length;
}
function recalledCards(cards:NonNullable<WorkspaceSnapshot["flashcards"]>):number{
 return new Set(cards.filter(c=>!c.sample&&c.reviewCount>0&&c.lastReviewResult==="remembered").map(c=>c.id)).size;
}
function monthDays(map:Map<string,number>,now:Date):number{
 const prefix=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
 return [...map].filter(([k,m])=>k.startsWith(prefix)&&m>=20).length;
}
export function evaluateAchievements(snapshot:Pick<WorkspaceSnapshot,"sessions"|"tasks"|"revisions"|"flashcards"|"achievements"|"preferences"|"dailyGoalHistory">,now:Date=new Date()):EvaluatedAchievement[]{
 const sessions=snapshot.sessions??[],tasks=snapshot.tasks??[],revisions=snapshot.revisions??[],cards=snapshot.flashcards??[];
 const dm=dailyMinutes(sessions),hours=sessions.filter(s=>!s.sample).reduce((n,s)=>n+s.minutes,0);
 const subjects=new Set(sessions.filter(s=>!s.sample).map(s=>s.subject));
 const goodRevision=revisions.some(r=>!r.sample&&r.reviewCount>0&&typeof r.previousConfidence==="number"&&r.previousConfidence<=2&&r.confidence>=r.previousConfidence+1);
 const completed=linkedTasks(tasks,sessions),doneTasks=tasks.filter(t=>!t.sample&&t.done).length,recall=recalledCards(cards);
 const daysInMonth=monthDays(dm,now),today=todayKey(now),start=addDaysToKey(today,-29);
 const goalHistory=snapshot.dailyGoalHistory??{};
 const dailyTarget=snapshot.preferences?.dailyGoal??90;
 const qualifyingDays=Array.from({length:30},(_,i)=>addDaysToKey(start,i));
 const days30=qualifyingDays.reduce((run,key)=>{const target=goalHistory[key]??(key===today?dailyTarget:0);const minutes=dm.get(key)??0;return run+(target>0&&minutes>=target?1:0);},0);
 let consecutiveGoalDays=0;for(const key of qualifyingDays){const target=goalHistory[key]??(key===today?dailyTarget:0);if(target>0&&(dm.get(key)??0)>=target)consecutiveGoalDays++;else consecutiveGoalDays=0;}
 const week=rollingSubjects(sessions,now);
 const subjectTotal=subjects.size;
 const activeSubjectList=new Set(sessions.filter(s=>!s.sample).map(s=>s.subject));
 const allSubjectsCovered=DEFAULT_SUBJECTS.every(subject=>activeSubjectList.has(subject));
 const allTasksByDay=new Map<string,{all:number;done:number}>();
 for(const t of tasks){if(t.sample)continue;const x=allTasksByDay.get(t.due)??{all:0,done:0};x.all++;if(t.done)x.done++;allTasksByDay.set(t.due,x);}
 const completeCycle=[...allTasksByDay.values()].some(x=>x.all>0&&x.done===x.all);
 const values:Record<string,number>={
 "first-footprint":sessions.some(s=>!s.sample&&s.minutes>=15)?1:0,
 "hour-power":Math.min(9000,hours),"time-to-climb":Math.min(15000,hours),"endurance-assurance":Math.min(30000,hours),"unbroken-month":Math.min(30,consecutiveGoalDays),
 "settling-in":Math.min(300,hours),"finding-your-pace":Math.min(1200,hours),"the-century":Math.min(6000,hours),
 "three-day-thread":Math.min(3,maxRun(dm)),"five-day-flow":Math.min(5,maxRun(dm)),"wider-week":Math.min(3,week),"monthly-rhythm":Math.min(12,daysInMonth),
 "first-discovery":Math.min(2,subjectTotal),"subject-explorer":Math.min(5,subjectTotal),"full-spectrum":allSubjectsCovered?1:0,"second-look":goodRevision?1:0,
 "first-commitment":Math.min(1,completed),"plan-into-practice":Math.min(5,completed),"the-organiser":Math.min(20,doneTasks),"complete-the-cycle":completeCycle?1:0,
 "first-retrieval":Math.min(1,recall),"memory-builder":Math.min(10,recall),"recall-specialist":Math.min(50,recall),"knowledge-keeper":Math.min(100,recall),
 "first-block":sessions.some(s=>!s.sample&&s.minutes>=15)?1:0,"three-day-rhythm":Math.min(3,maxRun(dm)),"recall-in-use":Math.min(10,recall),"thirty-day-rhythm":Math.min(12,days30)
 };
 const persisted=snapshot.achievements??{};
 return ACHIEVEMENT_DEFINITIONS.map(d=>{const unlock=persisted[d.id];const current=values[d.id]??0;const earned=Boolean(unlock?.unlockedAt)||current>=d.target;return {...d,category:d.category,rarity:d.rarity,earned,unlockedAt:unlock?.unlockedAt??null,current:earned?d.target:current};});
}
export function reconcileAchievements(snapshot:Pick<WorkspaceSnapshot,"sessions"|"tasks"|"revisions"|"flashcards"|"achievements"|"preferences"|"dailyGoalHistory">,now:Date=new Date()){
 const existing:AchievementUnlockMap={...(snapshot.achievements??{})};
 for (const [legacyId, currentId] of Object.entries(LEGACY_ACHIEVEMENT_ALIASES) as [AchievementId, AchievementId][]) {
   const legacyUnlock = existing[legacyId];
   if (legacyUnlock && !existing[currentId]) existing[currentId] = legacyUnlock;
 }
 const evaluated=evaluateAchievements({...snapshot,achievements:existing},now);
 const newlyUnlocked:EvaluatedAchievement[]=[];const nextAchievements:AchievementUnlockMap={...existing};const stamp=now.toISOString();
 for(const item of evaluated){if(item.earned&&!nextAchievements[item.id]){nextAchievements[item.id]={unlockedAt:stamp};newlyUnlocked.push({...item,unlockedAt:stamp});}}
 const final=evaluated.map(item=>{const record=nextAchievements[item.id];return record?{...item,earned:true,unlockedAt:record.unlockedAt,current:item.target}:item;});
 return {nextAchievements,newlyUnlocked,evaluated:final};
}
