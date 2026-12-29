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

export const recent=()=>read('localStorage').slice(0,10);

export function lastReading() {
  const records=recent();
  try {
    const id=sessionStorage.getItem(key);
    if (id && !id.startsWith('[')) return records.find(item=>item.createdAt===Number(id))??null;
  } catch {}
  // Older tabs kept a full snapshot rather than a reference.
  return read('sessionStorage')[0]??records[0]??null;
}

export function selectReading(record) {
  try { sessionStorage.setItem(key,String(record.createdAt)); } catch {}
}

export function saveReading(session) {
  if (!session || (session.source==='live' && session.report.status!=='ok')) return;
  const {createdAt,input,result,report,source,game,entry,round,luckyError,hallSummary}=session;
  const record={createdAt,input,result,report,source,game,entry,round,luckyError,hallSummary,
    revealedCount:entry ? entry.numbers.length+Number(entry.special!=null) : 0};
  const saved=write('localStorage',[record,...recent().filter(item=>item.createdAt!==createdAt)].slice(0,10));
  if (saved) selectReading(record);
  else write('sessionStorage',[record]);
  return saved;
}

export function removeReading(id) {
  const clearTab=id==null || lastReading()?.createdAt===id;
  const saved=write('localStorage',id==null?[]:recent().filter(item=>item.createdAt!==id));
  if (!clearTab) return saved;
  try { sessionStorage.removeItem('mongmongi.reveal'); } catch {}
  return write('sessionStorage',[]) && saved;
}
