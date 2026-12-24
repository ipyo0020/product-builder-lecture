const key='mongmongi.readings.v1';

function read(storage) {
  try {
    const records=JSON.parse(globalThis[storage].getItem(key));
    return Array.isArray(records) ? records.filter(item=>Number.isFinite(item?.createdAt) &&
      Array.isArray(item.result?.tags) && typeof item.input?.text==='string' &&
      Array.isArray(item.input.moods) && Array.isArray(item.result.areas) &&
      Array.isArray(item.result.elements) && (!item.entry || Array.isArray(item.entry.numbers)) &&
      (item.source==='live' ? item.report?.status==='ok' : item.source==='mock')) : [];
  } catch { return []; }
}

function write(storage,records) {
  try {
    if (records.length) globalThis[storage].setItem(key,JSON.stringify(records));
    else globalThis[storage].removeItem(key);
    return true;
  } catch { return false; }
}

export const recent=()=>read('localStorage');
export const lastReading=()=>read('sessionStorage')[0]??null;

export function saveReading(session) {
  if (!session || (session.source==='live' && session.report.status!=='ok')) return;
  const {createdAt,input,result,report,source,game,entry,round,luckyError}=session;
  const record={createdAt,input,result,report,source,game,entry,round,luckyError,
    revealedCount:entry ? entry.numbers.length+Number(entry.special!=null) : 0};
  const saved=write('sessionStorage',[record]);
  if (!input.keep) return saved;
  return write('localStorage',[record,...recent().filter(item=>item.createdAt!==createdAt)].slice(0,10)) && saved;
}

export function removeReading(id) {
  const saved=write('localStorage',recent().filter(item=>item.createdAt!==id));
  if (lastReading()?.createdAt!==id) return saved;
  return write('sessionStorage',[]) && saved;
}
