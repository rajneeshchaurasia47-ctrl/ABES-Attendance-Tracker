'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

class Node {
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.value='0';this.events={};}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  addEventListener(name,fn){this.events[name]=fn}
  click(){this.events.click?.()}
  showModal(){this.open=true}
  close(){this.open=false}
}
function fixture(htmlFile, loadDemo=false){
  const dir=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(dir,htmlFile),'utf8');
  const nodes=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Node('id')]));
  const ctx=vm.createContext({document:{getElementById:id=>nodes[id],createElement:tag=>new Node(tag),createTextNode:t=>t},Date,console});
  for(const file of ['attendance.js','dashboard.js',...(loadDemo?['demo.js']:[])]) vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),ctx);
  return {nodes,ctx,run:code=>vm.runInContext(code,ctx)};
}
test('popup renders overall plan, sanitizes cached markup, formats statuses and sorts history',()=>{
  const {nodes:n,run}=fixture('popup.html');
  run(`Dashboard.render({erpOverall:76,subjects:[{name:'Test subject',code:'T01',total:100,present:76,absent:24,history:[{date:'01 Oct 2026',lectures:1,status:"<span style='color: red;'>A</span>"},{date:'08 Dec 2026',lectures:2,status:"<span style='color: blue;'>P</span>"}]}]})`);
  assert.equal(n.overallPlanner.hidden,false);
  assert.match(n.overallAdvice.textContent,/Can miss 1 class/);
  assert.match(n.overallBasis.textContent,/Excludes any ERP adjustments/);
  assert.match(n.erpAdvice.textContent,/unavailable/);
  n.cards.children[0].children.at(-1).click();
  assert.equal(n.history.open,true);
  const body=n.hbody.children[0].children[1];
  assert.deepEqual(body.children.map(r=>r.children.map(c=>[c.textContent,c.className||''])),[
    [['08 Dec 2026',''],['2',''],['Present','good']],
    [['01 Oct 2026',''],['1',''],['Absent','bad']]
  ]);
  run('Dashboard.reset()');
  assert.equal(n.overallPlanner.hidden,true);
});
test('web demo updates aggregate planner when simulating attendance',()=>{
  const {nodes:n}=fixture('index.html',true);
  assert.equal(n.total.textContent,'153');
  assert.match(n.overallAdvice.textContent,/Can miss 7 classes/);
  assert.match(n.erpAdvice.textContent,/Estimated max to miss: 11 lectures/);
  n.markAbsent.click();
  assert.equal(n.total.textContent,'154');
  assert.match(n.overallAdvice.textContent,/Can miss 6 classes/);
  assert.match(n.erpAdvice.textContent,/Estimated max to miss: 10 lectures/);
  n.sync.click();
  assert.match(n.overallAdvice.textContent,/Can miss 7 classes/);
});

test('ERP and raw planner visibly differ when a fixed adjustment is inferred',()=>{
  const {nodes:n,run}=fixture('popup.html');
  run(`Dashboard.render({erpOverall:77,erpTableTotals:{present:70,absent:30,total:100},subjects:[{code:'TEST',name:'Test course',total:100,present:70,absent:30}]})`);
  assert.equal(n.erpPlanner.hidden,false);
  assert.match(n.erpAdvice.textContent,/Estimated max to miss: 2 lectures/);
  assert.match(n.erpBasis.textContent,/77 \/ 100 \(\+7 credits\)/);
  assert.match(n.erpBasis.textContent,/This estimate is not official eligibility advice/);
  assert.match(n.overallAdvice.textContent,/Attend next 20 classes/);
  run('Dashboard.reset()');
  assert.equal(n.erpPlanner.hidden,true);
});
