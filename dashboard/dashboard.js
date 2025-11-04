const apiInput = document.getElementById('api');
const saveBtn = document.getElementById('save');
const refreshBtn = document.getElementById('refresh');
const clearBtn = document.getElementById('clear');
const logsArea = document.getElementById('logs');
const tokenInput = document.getElementById('token');
const status = document.getElementById('status');

const KEY = 'SYNEX_BOT_API';
apiInput.value = localStorage.getItem(KEY) || '';

saveBtn.onclick = () => { localStorage.setItem(KEY, apiInput.value.trim()); status.textContent = 'Saved'; };
refreshBtn.onclick = async () => {
  const base = localStorage.getItem(KEY); if(!base){ alert('Set API base first'); return; }
  status.textContent = 'Loading...';
  try {
    const res = await fetch(base + '/api/logs'); const data = await res.json();
    logsArea.value = JSON.stringify(data, null, 2);
    status.textContent = 'Loaded';
  } catch (e) { status.textContent = 'Error: ' + e.message; }
};
clearBtn.onclick = async () => {
  const base = localStorage.getItem(KEY); if(!base){ alert('Set API base first'); return; }
  const token = tokenInput.value.trim(); if(!token){ alert('Enter token'); return; }
  status.textContent = 'Clearing...';
  try {
    const res = await fetch(base + '/api/clearlogs', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ token }) });
    const data = await res.json();
    if (res.ok) { status.textContent = 'Cleared'; logsArea.value=''; }
    else status.textContent = 'Error: ' + (data.error||JSON.stringify(data));
  } catch (e) { status.textContent = 'Network error: ' + e.message; }
};
