window.petAPI.on('chat:delta',d=>{if(pendingEl){pendingEl.textContent+=d;list.scrollTop=list.scrollHeight;}});
let pendingEl=null;
const list=document.querySelector('#messages'),input=document.querySelector('#input'),form=document.querySelector('#form');let messages=[];
function bubble(role,text){const el=document.createElement('div');el.className=`message ${role}`;el.textContent=text;list.appendChild(el);list.scrollTop=list.scrollHeight;}
window.petAPI.on('chat:history',h=>{messages=h||[];list.innerHTML='';messages.forEach(m=>bubble(m.role,m.content));});
form.addEventListener('submit',async e=>{e.preventDefault();const text=input.value.trim();if(!text)return;input.value='';messages.push({role:'user',content:text});bubble('user',text);const pending=document.createElement('div');pending.className='message assistant';pending.textContent='';pendingEl=pending;list.appendChild(pending);list.scrollTop=list.scrollHeight;try{const persona=await window.petAPI.persona(),answer=await window.petAPI.chat([{role:'system',content:persona},...messages.slice(-20)]);pendingEl=null;pending.remove();messages.push({role:'assistant',content:answer});bubble('assistant',answer);}catch(err){pending.textContent=`没连上呢：${err.message}`;}});
document.querySelector('#clear').onclick=async()=>{await window.petAPI.clearHistory();messages=[];list.innerHTML='';};

