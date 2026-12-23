'use strict';
const $ = id => document.getElementById(id);
const STORAGE_KEY = 'abesAttendance';
const ATTENDANCE_PATH = 'https://erp.abes.ac.in/ERP/Dashboard/Student/Attendance/';

chrome.storage.local.get(STORAGE_KEY).then(saved => {
  if(saved[STORAGE_KEY]) {
    Dashboard.render(saved[STORAGE_KEY]);
    Dashboard.showMessage('Showing saved attendance. Open My Attendance and Sync Now to refresh.', 'ok');
  }
}).catch(()=>Dashboard.showMessage('Saved attendance could not be read. Sync again.', 'err'));

$('sync').addEventListener('click',async()=>{
  $('sync').disabled=true; $('sync').textContent='Syncing…';
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.url?.startsWith(ATTENDANCE_PATH)) throw new Error('Open My Attendance in ABES ERP first.');
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:scrapeERP});
    if(!result?.subjects?.length) throw new Error(result?.error || 'Attendance rows were not found.');
    for(const subject of result.subjects) subject.history=Attendance.normalizeHistory(subject.history);
    result.syncedAt=Date.now();
    await chrome.storage.local.set({[STORAGE_KEY]:result});
    Dashboard.render(result);
    Dashboard.showMessage('Synced '+result.subjects.length+' subjects'+(result.historyCount?' + '+result.historyCount+' attendance records':'')+'.','ok');
  }catch(e){Dashboard.showMessage(e?.message||String(e),'err');}
  finally{$('sync').disabled=false;$('sync').textContent='Sync Now';}
});

$('clearData').addEventListener('click',async()=>{
  if(!confirm('Clear attendance saved by this extension on this browser?'))return;
  try{await chrome.storage.local.remove(STORAGE_KEY);Dashboard.reset();Dashboard.showMessage('Saved attendance cleared. Open My Attendance to sync again.','ok');}
  catch{Dashboard.showMessage('Saved attendance could not be cleared. Try again.','err');}
});
