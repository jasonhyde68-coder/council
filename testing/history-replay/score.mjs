import { pathToFileURL } from 'node:url'
export function score(a,b){
  if(![a,b].every(x=>typeof x==='string'&&/^[01]{4}$/.test(x)))throw Error('Enter four 0/1 marks per answer, plain first, then lens.')
  const count=s=>s.split('1').length-1
  const diff=(x,y)=>[1,2,3,4].filter(i=>x[i-1]==='1'&&y[i-1]==='0')
  return {plain:count(a),lens:count(b),change:count(b)-count(a),gained:diff(b,a),lost:diff(a,b)}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(score(...process.argv.slice(2))))
