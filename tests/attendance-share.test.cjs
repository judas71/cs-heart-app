const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
test('perfect attendance requires recorded participation, honors group, month and two sessions per day',()=>{
  const values=['2026-12','A','perfect',''];
  const context={React:{createElement:(type,props,...children)=>({props,children}),useState:()=>[values.shift(),()=>{}]},
    window:{CSHeartMembershipFees:{},CSHeartMonthlyFeeOptions:{},CSHeartFeeLedger:{},CSHeartNoTraining:{affected:t=>t.type==='no-training'}}};
  const src=fs.readFileSync(path.join(__dirname,'../src/extra-payments.js'),'utf8');
  vm.runInNewContext(src.replace('window.ReportsView = ReportsView;', 'window.report = AttendanceReportsView;'),context);
  const athletes=['a','b','c','d','e','f'].map(id=>({id,firstName:'TEST',lastName:id,active:true,group:id==='d'?'B':'A'}));
  const trainings=[
    {date:'2026-11-30',attendance:{a:'absent',c:'prezent'}},
    {date:'2026-12-01',attendance:{a:'prezent',b:'prezent',d:'prezent',e:'învoit',f:'accidentat'}},
    {date:'2026-12-01',type:'mixt',attendance:{a:'prezent',b:'absent'}},
    {date:'2026-12-02',type:'no-training',attendance:{}}
  ];
  const report=context.window.report({athletes,trainings}).children.at(-1);
  assert.equal(report.props.open,true);
  assert.equal(report.props.meta,'1 sportiv');
  const items=report.children[0].children.flat();
  assert.equal(items[0].props.key,'a');
  assert.equal(items[0].props.amount,'100% (2/2)');
});
test('parent report includes canceled days without changing attendance counts', () => {
  const context = { React: { createElement() {} }, window: { CSHeartMembershipFees: {}, CSHeartMonthlyFeeOptions: {}, CSHeartFeeLedger: {} } };
  const source = fs.readFileSync(path.join(__dirname, '../src/extra-payments.js'), 'utf8').replace('window.ReportsView = ReportsView;', 'window.messageForTest = attendanceShareMessage; window.ReportsView = ReportsView;');
  vm.runInNewContext(source, context);
  const athlete = { id: 'a', firstName: 'TEST', lastName: 'SPORTIV' };
  const off = { type: 'no-training', date: '2026-09-20', attendance: {}, reason: 'Sală închisă' };
  const text = context.window.messageForTest(athlete, '2026-09', [{ date: '2026-09-21', attendance: { a: 'prezent' } }], [off]);
  assert.match(text, /Antrenamente inregistrate: 1/);
  assert.match(text, /Absent: 0/);
  assert.match(text, /Procent prezenta: 100%/);
  assert.match(text, /20.09.2026 - Nu s-a ținut antrenamentul: Sală închisă/);
  assert.ok(text.indexOf('20.09.2026') < text.indexOf('21.09.2026'));
  assert.match(context.window.messageForTest(athlete, '2026-09', [], [off]), /Nu s-a ținut antrenamentul/);
});
