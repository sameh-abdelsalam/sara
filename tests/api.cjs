const assert=require('assert');const cfg=require('../supabase/config.json');
const call=async(h,url,query={})=>{const r={h:{},code:200,setHeader(k,v){this.h[k]=v},status(c){this.code=c;return this},json(b){this.body=b;return this},send(b){this.body=b;return this},end(){return this}};await h({url,query},r);return r};
(async()=>{const C=require('../api/content.js'),M=require('../api/media.js'),K=require('../api/keepalive.js');console.error=()=>{};
let r=await call(C,'/api/content');assert(r.code===200&&r.body.gallery.length===8);
assert((await call(C,'/api/content?x=1')).code===400);
cfg.url='http://x';delete require.cache[require.resolve('../api/content.js')];const C2=require('../api/content.js');
let n=0;global.fetch=async()=>{throw Error('down')};assert((await call(C2,'/api/content')).code===502);
global.fetch=async()=>{n++;return{ok:true,json:async()=>[{key:'stories',value:[]}]}};
r=await call(C2,'/api/content');await call(C2,'/api/content');assert(r.body.stories.length===0&&r.body.clients.length===27&&n===1);
assert((await call(M,'',{f:'../secret'})).code===404);assert((await call(M,'',{f:undefined})).code===404);
console.log('api ok')})().catch(e=>{console.log(e);process.exit(1)})
