import {siteOrigin} from './site.js';

const databaseName='mongmongi-optional-stats';
const storeName='visitor';
const consentKey='mongmongi.analytics';
const browserIdKey='browserId';
let pendingVisit;
let pendingDay;

function permitsVisits() {
  try {
    return globalThis.location?.origin===siteOrigin && localStorage.getItem(consentKey)==='allow' &&
      Boolean(globalThis.indexedDB) && Boolean(globalThis.crypto?.randomUUID);
  } catch {
    return false;
  }
}

function browserId() {
  return new Promise((resolve,reject)=>{
    const opening=indexedDB.open(databaseName,1);
    opening.onupgradeneeded=()=>opening.result.createObjectStore(storeName);
    opening.onerror=()=>reject(opening.error);
    opening.onblocked=()=>reject(new Error('Visit storage unavailable'));
    opening.onsuccess=()=>{
      const db=opening.result;
      db.onversionchange=()=>db.close();
      // A readwrite transaction serializes first-use ID creation across tabs.
      const transaction=db.transaction(storeName,'readwrite');
      const store=transaction.objectStore(storeName);
      const lookup=store.get(browserIdKey);
      let id;
      lookup.onsuccess=()=>{
        id=lookup.result??crypto.randomUUID();
        if (!lookup.result) store.put(id,browserIdKey);
      };
      transaction.oncomplete=()=>{
        db.close();
        resolve(id);
      };
      transaction.onabort=()=>{
        db.close();
        reject(transaction.error);
      };
    };
  });
}

export function recordStatsVisit() {
  if (!permitsVisits()) return Promise.resolve(false);
  const day=new Date(Date.now()+9*60*60*1000).toISOString().slice(0,10);
  if (!pendingVisit || pendingDay!==day) {
    const attempt=browserId().then(async id=>{
      if (pendingVisit!==attempt || !permitsVisits()) return false;
      const response=await fetch('/api/stats/visit',{
        method:'POST',credentials:'omit',signal:AbortSignal.timeout(5000),headers:{'Content-Type':'application/json'},
        body:JSON.stringify({consent:true,browserId:id})
      });
      return response.status===204;
    }).catch(()=>false).then(recorded=>{
      if (!recorded && pendingVisit===attempt) pendingVisit=undefined;
      return recorded;
    });
    pendingDay=day;
    pendingVisit=attempt;
  }
  return pendingVisit;
}

export function clearStatsVisitor() {
  pendingVisit=undefined;
  return new Promise(resolve=>{
    try {
      const request=globalThis.indexedDB?.deleteDatabase(databaseName);
      if (!request) return resolve();
      request.onsuccess=resolve;
      request.onerror=resolve;
      request.onblocked=resolve;
    } catch { resolve(); }
  });
}
