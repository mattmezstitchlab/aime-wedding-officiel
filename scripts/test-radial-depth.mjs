// Exécuter après npm ci : node scripts/test-radial-depth.mjs
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const compiled=await build({entryPoints:['src/components/dial/radialDepthModel.ts'],bundle:true,format:'esm',platform:'node',write:false});
const {buildDepthNodes,tableOf,tableLabel,phaseTools}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const guest=(id,name,table,group='Famille')=>({id,name,workspace_slug:'test',table_number:table,group_name:group,attendance:'confirmed',plus_one:false,role:'Invité'});
const data={mode:'wedding',phases:[{id:1,t:931,title:'Dîner',d:90,fixed:false,share:false},{id:2,t:1320,title:'Bal',d:90,fixed:false,share:false}],
 contacts:[guest(1,'Sophie',1),guest(2,'Camille',1),guest(3,'Gabriel',2,'Amis'),guest(4,'Sans table',0)],budget:[{id:1,category:'Fleurs',label:'Bouquet',planned:100}],vendors:[],tasks:[],media:[],arrivals:new Set()};
const path=[{kind:'phase',id:1},{kind:'tool',index:2}];
const nodes=(p)=>buildDepthNodes('jour',p,data);
assert.equal(buildDepthNodes('bureau',[],data).length,12);
assert.equal(nodes([])[0].label,'15:31');
assert.equal(nodes([]).length,2);
assert.ok(phaseTools('Dîner').includes(2));assert.notDeepEqual(phaseTools('Dîner'),phaseTools('Bal'));
assert.deepEqual(nodes(path).map(n=>n.name),['Sans placement','Table 1','Table 2']);
assert.deepEqual(nodes([...path,{kind:'table',number:1}]).map(n=>n.name),['Camille','Sophie']);
assert.deepEqual(nodes([...path,{kind:'table',number:2}]).map(n=>n.name),['Gabriel']);
const fiche=[...path,{kind:'table',number:1},{kind:'guest',id:1}];
assert.equal(nodes(fiche).find(n=>n.name==='Sophie').selected,true);assert.equal(nodes(fiche).length,2);
data.arrivals.add(1);assert.equal(nodes(fiche).find(n=>n.name==='Sophie').arrived,true);
// Déplacement : la relation est recalculée depuis la même donnée maître.
data.contacts.find(c=>c.id===1).table_number=2;
assert.deepEqual(nodes([...path,{kind:'table',number:1}]).map(n=>n.name),['Camille']);
assert.deepEqual(nodes([...path,{kind:'table',number:2}]).map(n=>n.name),['Gabriel','Sophie']);
assert.deepEqual(nodes(fiche).map(n=>n.name),['Gabriel','Sophie']);
assert.equal(tableOf(data.contacts[3]),0);
assert.equal(tableLabel(0,'wedding'),'Sans placement');
assert.equal(nodes([{kind:'tool',index:3},{kind:'budgetCategory',name:'Fleurs'}])[0].name,'Bouquet');
assert.equal(nodes([{kind:'tool',index:1},{kind:'group',name:'Amis'}])[0].name,'Gabriel');
data.phases=[];assert.equal(nodes([]).length,0);
data.contacts=Array.from({length:26},(_,i)=>guest(i+1,'Invité '+i,1));
assert.equal(nodes([...path,{kind:'table',number:1}]).length,26);
console.log('OK: 12 instruments, heures exactes, relations table/invité, déplacement, arrivée locale, catégories et collections >12 sans troncature.');

// Playlist : ordre réel, titres filtrés par phase, niveau sélectionné stable.
data.phases=[{id:1,t:931,title:'Dîner',d:90,fixed:false,share:false},{id:2,t:1320,title:'Bal',d:90,fixed:false,share:false}];
data.music=[{id:'a',title:'A',artist:'',seconds:120,phase:'Dîner',cover:0},{id:'b',title:'B',artist:'',seconds:180,phase:'Bal',cover:1},{id:'c',title:'C',artist:'',seconds:90,phase:'Dîner',cover:2}];
const musicPath=[{kind:'tool',index:8}];
assert.deepEqual(nodes(musicPath).map(n=>n.name),['A','B','C']);
const dinnerMusic=[{kind:'phase',id:1},...musicPath];
assert.deepEqual(nodes(dinnerMusic).map(n=>n.name),['A','C']);
assert.equal(nodes([...dinnerMusic,{kind:'track',id:'c'}]).find(n=>n.name==='C').selected,true);
assert.deepEqual(nodes([{kind:'phase',id:2},...musicPath]).map(n=>n.name),['B']);
console.log('OK: playlist ordonnée, pochette associée, contexte Jour J et sélection.');
