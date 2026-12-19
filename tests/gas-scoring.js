// ทดสอบตรรกะคะแนน + DRS BOOST ใน gas/Code.gs (รัน: node tests/gas-scoring.js)
const fs=require('fs');const path=require('path');const src=fs.readFileSync(path.join(__dirname,'..','gas','Code.gs'),'utf8');
const ctx=new Function(src+'; return {scorePrediction_, drsInfo_};')();
const A={p1:'verstappen',p2:'norris',p3:'leclerc',p4:'piastri',p5:'hamilton',p6:'russell',fl:'leclerc'};
let bad=0;const t=(n,v,e)=>{if(v!==e)bad++;console.log((v===e?'OK ':'FAIL ')+n+' got '+v+' exp '+e);};process.on('exit',()=>{if(bad)process.exitCode=1;});
t('exact4+gs+fl',ctx.scorePrediction_(['Max Verstappen','Lando Norris','Charles Leclerc','Oscar Piastri'],'Charles Leclerc',A,false,true).score,23);
t('max p2 when picked p1',ctx.scorePrediction_(['Lando Norris','x','y','z'],'',A,false,true).score,2);
t('off by 2 = 0',ctx.scorePrediction_(['Charles Leclerc','x','y','z'],'',A,false,true).score,0);
t('ham p4->p5',ctx.scorePrediction_(['a','b','c','Lewis Hamilton'],'',A,false,true).score,2);
t('drs x2 p1-4 only',ctx.scorePrediction_(['Max Verstappen','Charles Leclerc','Lando Norris','a'],'Charles Leclerc',A,false,true,true).score,(4+2+2)*2+2);
t('drs gs not doubled',ctx.scorePrediction_(['Max Verstappen','Lando Norris','Charles Leclerc','Oscar Piastri'],'Charles Leclerc',A,false,true,true).score,16*2+5+2);
t('sprint max',ctx.scorePrediction_(['Max Verstappen','Lando Norris','Charles Leclerc','Oscar Piastri'],'',A,true,true,true).score,10);
t('legacy',ctx.scorePrediction_(['Max Verstappen','Lando Norris','x','y'],'Charles Leclerc',A,false,false,true).score,5);
// drsInfo
const R=[['id','name','type','dl','st']];
for(let i=1;i<=24;i++){R.push(['R'+String(i).padStart(2,'0')+'-MAIN','GP'+i,'Main',new Date(2027,2,i*7),'OPEN']); if(i%6==0) R.push(['R'+String(i).padStart(2,'0')+'-SPRINT','S'+i,'Sprint',new Date(2027,2,i*7-1),'OPEN']);}
const P=[[0,'Joe','R05-MAIN','','','','','','','DRS']];
let i=ctx.drsInfo_(R,P,'R08-MAIN','joe'); t('half1 used elsewhere avail',i.available,false); t('half',i.half,1); t('range',i.from+'-'+i.to,'1-12'); t('left',i.cardsLeft,1);
i=ctx.drsInfo_(R,P,'R05-MAIN','Joe'); t('same race active',i.active&&i.available,true);
i=ctx.drsInfo_(R,P,'R13-MAIN','Joe'); t('half2 avail',i.available+' '+i.half+' '+i.from+'-'+i.to,'true 2 13-24'); t('left h2',i.cardsLeft,1);
i=ctx.drsInfo_(R,[],'R13-MAIN','Joe'); t('first half expired left',i.cardsLeft,1);
i=ctx.drsInfo_(R,[],'R02-MAIN','Joe'); t('fresh left',i.cardsLeft,2);
i=ctx.drsInfo_(R,[],'R06-SPRINT','Joe'); t('sprint not allowed',i.allowed,false);
// ฤดูกาลดูจากชีต Races ทั้งชีต: เลื่อนเวลาปิดรับ R01 ไปปี 2026 (เช่น ตอนเทส) ยังใช้ DRS ได้ ครึ่งฤดูกาลยังเรียงตามรอบ
const Rm=R.map(r=>r.slice()); Rm[1][3]=new Date(2026,11,19);
i=ctx.drsInfo_(Rm,[],'R01-MAIN','Joe'); t('moved deadline still 2027',i.allowed+' '+i.half+' '+i.from+'-'+i.to,'true 1 1-12');
i=ctx.drsInfo_(Rm,[],'R13-MAIN','Joe'); t('moved deadline: half 2 unchanged',i.half+' '+i.from+'-'+i.to,'2 13-24');
const R26=R.map((r,k)=>k?[r[0],r[1],r[2],new Date(2026,2,k*7),r[4]]:r);
i=ctx.drsInfo_(R26,[],'R01-MAIN','Joe'); t('2026 sheet not allowed',i.allowed,false);
