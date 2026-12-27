import {standIns} from './stand-ins.mjs'
export function exampleTable(){
const preferredSeats = [
  ['claude','claude-opus-5-6'],['codex','gpt-6.3-astra'],['gemini','gemini-4-neon'],
  ['claude','claude-haiku-5-5'],['codex','gpt-6.2-sol']
].map(([provider,model],i)=>({provider,model:provider+'-cli:'+model,id:provider+i}))
// Offline examples only. Each plan is shared by all seats using that provider.
const demoProviders=standIns().options.providers
for (const [id,now,week] of [['claude',null,87],['codex',94,63],['gemini',74,18]]) {
  demoProviders[id].planQuota={fiveHourPct:now,weeklyPct:week,minPct:Math.min(now??100,week),seenLabel:null,lowWarning:week<=20 ? week+'% left this week' : null}
}
return {preferredSeats,demoProviders}
}
