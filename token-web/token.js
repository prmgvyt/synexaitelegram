const genBtn = document.getElementById('gen');
const out = document.getElementById('out');
const baseInput = document.getElementById('base');
genBtn.addEventListener('click', async () => {
  const pw = document.getElementById('pw').value;
  const base = baseInput.value.trim();
  if (!pw) return alert('Enter password');
  if (!base) return alert('Set Bot API base (e.g. https://your-bot.onrender.com)');
  out.textContent = 'Generating...';
  try {
    const res = await fetch(base + '/api/gentoken', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({password: pw})
    });
    const data = await res.json();
    if (res.ok) out.textContent = 'Token: ' + data.token + '\nValid for 10 minutes';
    else out.textContent = 'Error: ' + (data.error || JSON.stringify(data));
  } catch (e) {
    out.textContent = 'Network error: ' + e.message;
  }
});
