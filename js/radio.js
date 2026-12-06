// Pit Wall Radio: แชท AI Race Engineer
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

// ==========================================
// 🔴 PIT WALL RADIO LOGIC (FRONT-END TELEMETRY)
// ==========================================

// เปิด/ปิด หน้าต่างวิทยุ
function togglePitWall() {
  const modal = document.getElementById('pitWallModal');
  if (modal) modal.classList.toggle('hidden');
}
// ป้องกัน Error เวลา showTab() พยายามซ่อนวิทยุ
function closeTeamRadio() {
  const modal = document.getElementById('pitWallModal');
  if (modal && !modal.classList.contains('hidden')) {
    modal.classList.add('hidden');
  }
}
// กดปุ่ม Enter เพื่อส่ง
function handleChatEnter(event) {
  if (event.key === 'Enter') {
    event.preventDefault();
    sendRadioMessage();
  }
}

// ฟังก์ชันไฮไลท์คำสำคัญ (P1, P2, Fastest Lap) ให้เป็นสี Cyan แนวนักซิ่ง
function formatTelemetryText(text) {
  return text.replace(/\b(P[1-5]|Fastest Lap|Undercut|Safety Car)\b/gi, '<span class="telemetry-cyan">$&</span>');
}

// ระบบบันทึกประวัติการแชท
let radioChatHistory = [];

// ส่งข้อความไปหา AI
function sendRadioMessage() {
  const inputEl = document.getElementById('chatInput');
  const message = inputEl.value.trim();
  
  // บรรทัดนี้แหละครับที่มักจะทำให้เกิด Error ถอยหลุดออกจากฟังก์ชัน
  if (!message) return; 

  const chatBox = document.getElementById('chatBox');
  const safeUserMsg = escapeHtml(message);

  // 1. เพิ่มข้อความของผู้เล่น (User) ฝั่งขวา
  chatBox.insertAdjacentHTML('beforeend', `
    <div class="msg-wrapper user">
      <div class="msg-bubble">${safeUserMsg}</div>
    </div>
  `);
  inputEl.value = "";
  chatBox.scrollTop = chatBox.scrollHeight;

  // 2. ขึ้นแอนิเมชันคลื่นวิทยุ (รอ AI คิด) ฝั่งซ้าย
  const waveId = 'wave-' + Date.now();
  chatBox.insertAdjacentHTML('beforeend', `
    <div class="msg-wrapper ai" id="${waveId}">
      <div class="msg-bubble">
        <div class="radio-wave">
          <div class="wave-bar"></div><div class="wave-bar"></div>
          <div class="wave-bar"></div><div class="wave-bar"></div>
        </div>
      </div>
    </div>
  `);
  chatBox.scrollTop = chatBox.scrollHeight;

  // 3. เตรียมข้อมูลผู้เล่นและสนามจริง ส่งไป Backend
  const player = localStorage.getItem('f1_player_name') || 'Driver';
  const rSel = document.getElementById('selRace');
  let currentRace = "สนามถัดไป";
  if (rSel && rSel.selectedIndex > 0) {
    currentRace = rSel.options[rSel.selectedIndex].text.replace(/🟢|🔴|🏁|⚡/g, '').trim();
  }

  const clientData = {
    playerName: player,
    raceName: currentRace,
    message: message,
    chatHistory: radioChatHistory.slice(-4) 
  };

  // 4. เรียกใช้ฟังก์ชัน callGAS สำหรับ GitHub Pages
  callGAS("askRaceEngineer", clientData)
    .then(function(response) {
      const waveEl = document.getElementById(waveId);
      if (waveEl) waveEl.remove();
      
      let finalMsg = response.message || response.msg || "ไม่มีการตอบกลับ";
      radioChatHistory.push({ role: "user", content: message });
      radioChatHistory.push({ role: "assistant", content: finalMsg });

      const formattedText = formatTelemetryText(escapeHtml(finalMsg)).replace(/\n/g, '<br>');
      
      chatBox.insertAdjacentHTML('beforeend', `
        <div class="msg-wrapper ai">
          <div class="msg-bubble">${formattedText}</div>
        </div>
      `);
      chatBox.scrollTop = chatBox.scrollHeight;
    })
    .catch(function(error) {
      const waveEl = document.getElementById(waveId);
      if (waveEl) waveEl.remove();
      
      chatBox.insertAdjacentHTML('beforeend', `
        <div class="msg-wrapper ai">
          <div class="msg-bubble" style="border-left-color: #ff9800;">⚠️ สัญญาณขาดหาย: ${escapeHtml(error.toString())}</div>
        </div>
      `);
      chatBox.scrollTop = chatBox.scrollHeight;
    });
}
// ฟังก์ชันส่งข้อความด่วน (Quick Prompt) เข้า Pit Wall Radio
function sendQuickRadioPrompt(promptText) {
  const inputEl = document.getElementById('chatInput');
  if (!inputEl) return;
  inputEl.value = promptText;
  sendRadioMessage(); // สั่งให้ส่งข้อความเข้าแชททันที
}
