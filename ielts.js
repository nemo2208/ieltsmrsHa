// ielts.js
// NOTE: This file runs in the browser. For production, do NOT embed your OpenAI key in client code.
// Instead, call a serverless function that holds the key.

const inputEl = document.getElementById('ielts-input');
const btnEval = document.getElementById('btn-eval');
const outEl = document.getElementById('ielts-output');
const resultSection = document.getElementById('ielts-result');
const saveBtn = document.getElementById('btn-save');
const clearHistoryBtn = document.getElementById('btn-clear-history');
const historyList = document.getElementById('history-list');
const apiKeyInput = document.getElementById('openai-key');

function humanTime(ts){ return (new Date(ts)).toLocaleString(); }

function loadHistory(){
  const h = JSON.parse(localStorage.getItem('ielts_history_v1') || '[]');
  if(!h.length){ historyList.innerHTML = "<i>Chưa có lịch sử.</i>"; return; }
  historyList.innerHTML = h.map(it => `
    <div class="hist-item">
      <strong>${it.mode.toUpperCase()}</strong> • ${humanTime(it.time)}<br>
      <b>Your:</b> ${escapeHtml(it.input).slice(0,600)}<br>
      <details><summary>AI feedback</summary><div style="margin-top:8px">${escapeHtml(it.output).replace(/\n/g,'<br>')}</div></details>
    </div>
  `).join('');
}

function escapeHtml(s){ if(!s) return ''; return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

loadHistory();

btnEval.addEventListener('click', async ()=>{
  const txt = inputEl.value.trim();
  if(!txt) return alert('Nhập nội dung trước khi đánh giá.');
  const mode = document.querySelector('input[name="mode"]:checked').value;
  const key = apiKeyInput.value.trim();
  if(!key) {
    if(!confirm('Bạn chưa nhập OpenAI API key. Tiếp tục sẽ KHÔNG hoạt động. Bạn muốn tiếp tục thử?')) return;
  }

  outEl.innerHTML = '<em>Đang xử lý…</em>'; resultSection.classList.remove('hidden');

  // Build prompt
  let prompt;
  if(mode === 'speaking'){
    prompt = `You are an IELTS examiner. Evaluate the speaking response below. Give a band score (0-9) and explain strengths and weaknesses in bullet points. Provide 5 short suggestions to improve.\n\nResponse:\n${txt}`;
  } else {
    prompt = `You are an IELTS writing examiner. Evaluate the writing response below. Provide a band score (0-9), list grammar/lexical corrections, and give 5 concrete suggestions to improve. Also provide a short corrected version (concise).\n\nResponse:\n${txt}`;
  }

  try {
    // Client-side call to OpenAI (not secure). Replace with server-side endpoint in production.
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'Authorization': `Bearer ${key}`
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 900,
        temperature: 0.2
      })
    });

    if(!resp.ok){
      const errText = await resp.text();
      outEl.innerHTML = `<b>Error:</b> ${resp.status} ${escapeHtml(errText)}`;
      return;
    }

    const data = await resp.json();
    const text = data?.choices?.[0]?.message?.content || JSON.stringify(data);
    outEl.innerHTML = text.replace(/\n/g,'<br>');
    // attach to window for save
    window._latest_ielts = { mode, input: txt, output: text, time: Date.now() };

  } catch(err){
    console.error(err);
    outEl.innerHTML = 'Lỗi khi gọi API: ' + err.message;
  }
});

saveBtn.addEventListener('click', ()=>{
  if(!window._latest_ielts){ alert('Không có kết quả để lưu.'); return; }
  const h = JSON.parse(localStorage.getItem('ielts_history_v1') || '[]');
  h.unshift(window._latest_ielts);
  localStorage.setItem('ielts_history_v1', JSON.stringify(h.slice(0,200)));
  loadHistory();
  alert('Đã lưu vào lịch sử.');
});

clearHistoryBtn.addEventListener('click', ()=>{
  if(!confirm('Xóa toàn bộ lịch sử?')) return;
  localStorage.removeItem('ielts_history_v1');
  loadHistory();
});
