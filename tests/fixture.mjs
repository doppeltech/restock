import fs from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';

const source = fs.readFileSync(new URL('../apps-script/Code.gs',import.meta.url),'utf8');
export const request = {email:'reader@example.org', variant:'42', handle:'vase',lang:'en',consent:true};

export function fixture() {
  const db = new Map();
  const state = {db, sent:[], urls:[], triggers:[], stock:false, quota:50, status:200, reject:false, locked:false};
  const store = {
    getProperties:()=>Object.fromEntries(db), getProperty:k=>db.get(k),
    setProperty:(k,v)=>db.set(k,v), deleteProperty:k=>db.delete(k)
  };
  const context = vm.createContext({
    Utilities:{getUuid:randomUUID},
    PropertiesService:{getScriptProperties:()=>store},
    LockService:{getScriptLock:()=>({tryLock:()=>!state.locked,releaseLock(){}})},
    ScriptApp:{
      getProjectTriggers:()=>state.triggers,
      newTrigger:name=>({timeBased:()=>({everyMinutes:minutes=>({
        create:()=>state.triggers.push({getHandlerFunction:()=>name,minutes})
      })})})
    },
    ContentService:{createTextOutput:s=>({setMimeType:()=>JSON.parse(s).result}),MimeType:{JSON:'JSON'}},
    MailApp:{getRemainingDailyQuota:()=>state.quota,sendEmail:mail=>{
      if(state.reject) throw Error('timeout');
      state.sent.push(mail);
    }},
    UrlFetchApp:{fetch:(url,options)=>{
      if(options.followRedirects !== false) throw Error('Unexpected redirect policy');
      state.urls.push(url);
      const handle = new URL(url).pathname.split('/').at(-1).slice(0,-3);
      return {getResponseCode:()=>state.status,getContentText:()=>JSON.stringify({
        handle, title:state.title || 'Arc Vase',
        variants:[{id:42, title:url.includes('/tr/')?'Adaçayı':'Sage',available:state.stock},
          {id:43,title:'Sky',available:true}]
      })};
    }}
  });
  vm.runInContext(source+'\nthis.config = STORE;',context);
  const config = context.config;
  Object.assign(state,{
    config, setup:context.setup, run:context.checkStock, raw:contents=>context.doPost({postData:{contents}}),
    post:(extra={})=>state.raw(JSON.stringify({...request,...extra})),
    pending:()=>[...db.keys()].filter(k=>k.startsWith('watch:')),
    ready:()=>{Object.assign(config,{site:'https://studio.example.org',replyTo:'hello@example.org'});context.setup();return state;}
  });
  return state;
}
