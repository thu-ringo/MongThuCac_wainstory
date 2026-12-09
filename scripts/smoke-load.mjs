import {performance} from 'node:perf_hooks';
const base=process.env.API_BASE_URL||'http://127.0.0.1:8090/api/v1';
const catalog=await (await fetch(base+'/stories')).json();
if(!catalog.data?.length)throw Error('No seeded stories');
const chapters=await (await fetch(base+'/stories/'+catalog.data[0].id+'/chapters')).json();
const chapter=chapters.data.find(c=>c.sequence===1);
const paths=['/stories','/stories?q=thach+lam','/stories/'+catalog.data[0].id,'/chapters/'+chapter.id+'/content'];
for(const path of paths){const r=await fetch(base+path);await r.arrayBuffer();if(!r.ok)throw Error('Warm-up failed: '+r.status)}
const count=120,concurrency=8,samples=[];let next=0,errors=0;
const start=performance.now();
await Promise.all(Array.from({length:concurrency},async()=>{while(true){const index=next++;if(index>=count)break;const t=performance.now();try{const r=await fetch(base+paths[index%paths.length]);await r.arrayBuffer();if(!r.ok)errors++}catch{errors++}samples.push(performance.now()-t)}}));
const elapsed=(performance.now()-start)/1000;samples.sort((a,b)=>a-b);
console.log(JSON.stringify({scope:'Loopback API smoke load; 6 seeded stories, local default database. Not a production capacity claim.',requests:count,concurrency,errors,elapsedSeconds:+elapsed.toFixed(3),requestsPerSecond:+(count/elapsed).toFixed(1),p50ms:+samples[Math.floor(samples.length*.5)].toFixed(2),p95ms:+samples[Math.floor(samples.length*.95)].toFixed(2),p99ms:+samples[Math.floor(samples.length*.99)].toFixed(2)},null,2));
if(errors)process.exitCode=1;
