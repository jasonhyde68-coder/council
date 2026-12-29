import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
export const cases=JSON.parse(readFileSync(new URL('./cases.json',import.meta.url),'utf8'))
export const lenses={'01':'original-thinking','02':'product-design','03':'ship-readiness','04':'find-blind-spots'}
export function pair(id,provider='codex'){
  const c=cases.find(x=>x.id===id)
  if(!c)throw Error('Choose 01 through 04')
  const question=c.question+'\n\n'+c.context
  const plain={scope:'repo',question,seats:[{provider}]}
  return [plain,{...structuredClone(plain),lens_id:lenses[id]}]
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) console.log(pair(process.argv[2])[0].question)
