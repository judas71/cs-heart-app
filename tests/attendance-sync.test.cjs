const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const storage={setItem(k,v){this[k]=v},getItem(k){return this[k]},removeItem(k){delete this[k]}};
const ctx=vm.createContext({window:{},localStorage:storage});
for(const name of ["safe-state","no-training","attendance-sync"])
  vm.runInContext(fs.readFileSync("src/"+name+".js","utf8"),ctx);
const {prepare,pending,clear,store}=ctx.window.CSHeartAttendanceSync;
const base={syncRevision:8,trainings:[],athletes:[{id:"a"},{id:"b"}],fees:[{amountPaid:250}]};
const op={uid:"1",email:"one",token:"test1",known:[],record:{id:"t1",date:"2026-12-02",type:"grupa",group:"GR 1",attendance:{a:"prezent"}}};
const other={...op,email:"two",token:"test2",record:{...op.record,id:"t2",group:"GR 2",attendance:{b:"absent"}}};
test("two phones can save different groups across an unrelated payment",()=>{
  const first=prepare(base,other);
  const later=prepare({...first,syncRevision:10,fees:[{amountPaid:400}]},op);
  assert.equal(later.fees[0].amountPaid,400);
  assert.equal(later.syncRevision,11);
  assert.equal(later.trainings.length,2);
  assert.equal(later.trainings[0].savedByEmail,"one");
  assert.equal(later.trainings[1].savedByEmail,"two");
  assert.ok(later.trainings[1].savedAt);
  assert.equal(prepare(later,op),later);
});
test("new duplicate, conflicting edit, stale deletion and resurrection are refused",()=>{
  const first=prepare(base,op);
  assert.throws(()=>prepare(first,{...other,record:{...op.record,id:"other"}}),/listă/);
  const correction={...op,token:"edit",before:first.trainings[0],record:{...op.record,attendance:{a:"absent"}}};
  const second=prepare(first,correction);
  assert.throws(()=>prepare(second,{...correction,token:"edit2"}),/modificat/);
  assert.throws(()=>prepare(second,{...correction,token:"delete",remove:true}),/modificat/);
  const deleted=prepare(first,{...correction,token:"delete",remove:true});
  assert.throws(()=>prepare(deleted,correction),/modificat/);
});
test("second practice stays separate; incompatible no-training marker blocked in both directions",()=>{
  const second={...other,record:{...other.record,type:"mixt",groups:["GR 1"]}};
  assert.equal(prepare(prepare(base,op),second).trainings.length,2);
  const off={...other,record:{...other.record,type:"no-training",scope:"all",attendance:{}}};
  assert.throws(()=>prepare(prepare(base,off),op),/antrenament/);
  assert.throws(()=>prepare(prepare(base,op),off),/înregistrare/);
});
test("recovery scoped by account, idempotent after lost acknowledgement",()=>{
  assert.equal(store(op),true);
  assert.equal(pending("2").length,0);
  const copy=pending("1")[0];
  const committed=prepare(base,op);
  assert.equal(prepare(committed,copy),committed);
  clear(copy);
  assert.equal(pending("1").length,0);
});
