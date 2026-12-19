(function () {
  const conflict = message => { throw Object.assign(new Error(message), {code:"attendance-conflict"}); };
  const kind = t => t.type || "grupa";
  function sameSlot(a,b) {
    if (a.date !== b.date || kind(a)!==kind(b)) return false;
    if (kind(a)==="mixt") return (a.groups||[]).some(g=>(b.groups||[]).includes(g));
    if (kind(a)==="individual") return true;
    return a.group===b.group;
  }
  function prepare(remote, op) {
    const equal = window.CSHeartSafeState.equal;
    const {record, before, remove, token, email} = op;
    if (!remote || !Array.isArray(remote.trainings) || !record.date || !record.id || !token)
      conflict("Nu pot identifica sigur antrenamentul. Verifică istoricul.");
    const list=remote.trainings;
    const existing=list.find(t=>t.id===record.id);
    if (existing?.saveToken===token && !remove) return remote;
    if (remove && before && !existing) return remote;
    if (!equal(existing || null,before || null) || (remove && !before))
      conflict("Această listă s-a modificat între timp. Nu am suprascris nimic.");
    const others=list.filter(t=>t.id!==record.id);
    if (!remove) {
      if (kind(record)==="no-training") {
        if (window.CSHeartNoTraining.conflicts(others,record,remote.athletes))
          conflict("Există deja o înregistrare pentru acea zi și grupă.");
      } else {
        if (!Object.keys(record.attendance||{}).length) conflict("Lista este goală.");
        if (others.some(t=>kind(t)==="no-training" && window.CSHeartNoTraining.conflicts([record],t,remote.athletes)))
          conflict("Ziua este marcată fără antrenament. Verifică istoricul.");
        if (!before && others.some(t=>sameSlot(t,record) && !op.known.includes(t.id)))
          conflict("Între timp a apărut altă listă pentru aceeași grupă și dată.");
        if (Object.keys(record.attendance).some(id=>!remote.athletes.some(a=>a.id===id)))
          conflict("Un sportiv nu mai există în registru. Verifică lista.");
      }
    }
    const saved={...record,saveToken:token,savedByEmail:email,savedAt:new Date().toISOString()};
    if (!before) {
      saved.createdByEmail=email;
      saved.createdAt=saved.savedAt;
    } else if (before.createdAt) {
      saved.createdByEmail=before.createdByEmail || "";
      saved.createdAt=before.createdAt;
    }
    const trainings=remove ? others : existing ? list.map(t=>t.id===record.id?saved:t) : [saved,...list];
    return {...remote,trainings,syncRevision:Number(remote.syncRevision||0)+1};
  }
  const prefix=uid=>"cs-heart:attendance:v1:"+uid+":";
  function store(op) {
    try { localStorage.setItem(prefix(op.uid)+op.token,JSON.stringify(op)); return true; }
    catch { return false; }
  }
  function clear(op) {
    try { localStorage.removeItem(prefix(op.uid)+op.token); } catch {}
  }
  function pending(uid) {
    const result=[];
    try {
      for (const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix(uid)))) {
        try {
          const op=JSON.parse(localStorage.getItem(key));
          if (op.uid===uid && op.record?.date && key===prefix(uid)+op.token) result.push(op);
        } catch {}
      }
    } catch {}
    return result;
  }
  window.CSHeartAttendanceSync={prepare,store,clear,pending};
})();
