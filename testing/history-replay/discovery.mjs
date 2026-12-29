import fs from 'node:fs'
import { pathToFileURL } from 'node:url'

// Each subset and each possible next reviewer have equal weight at a fixed size.
export function curve(answers) {
  const n=answers.length
  if(!Array.isArray(answers)||!n||n>8||!answers.every(a=>Array.isArray(a)&&a.every(f=>typeof f==='string'&&f.trim()===f&&f))) throw Error('Expected 1-8 complete lists of verified finding IDs')
  const rows=answers.map((_,i)=>({size:i+1,choices:0,hits:0,gain:0,total:0}))
  for(let mask=0;mask<(1<<n)-1;mask++){
    const prior=answers.filter((_,i)=>mask&(1<<i))
    const seen=new Set(prior.flat()),r=rows[prior.length]
    answers.forEach((a,i)=>{
      if(mask&(1<<i))return
      const added=new Set(a.filter(f=>!seen.has(f))).size
      r.choices++;r.hits+=Number(added>0);r.gain+=added;r.total+=seen.size+added
    })
  }
  return rows.map(r=>({size:r.size,chance:r.hits/r.choices,added:r.gain/r.choices,total:r.total/r.choices}))
}
export function compare({plain,lens}){
  const ids=Object.keys(plain).sort()
  if(!ids.length||JSON.stringify(ids)!==JSON.stringify(Object.keys(lens).sort()))throw Error('Match reviewer IDs across both arms')
  const [a,b]=[plain,lens].map(x=>curve(ids.map(id=>x[id])))
  const round=x=>+x.toFixed(2)
  return a.map((r,i)=>({reviewers:r.size,plainPct:round(100*r.chance),lensPct:round(100*b[i].chance),changePoints:round(100*(b[i].chance-r.chance)),plainAdded:round(r.added),lensAdded:round(b[i].added),plainTotal:round(r.total),lensTotal:round(b[i].total)}))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))
  if(data.example)console.log('Synthetic example only')
  console.table(compare(data))
}
