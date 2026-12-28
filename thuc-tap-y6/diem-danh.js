/* Điểm danh Y6. Camera chỉ đọc khung hình trong bộ nhớ của thiết bị.
   Mỗi ngày một buổi chung cho cả đợt. Mã QR chỉ chứa mã ngắn của máy chủ, không chứa danh sách. */
(function () {
  'use strict';
  const labels = {
    scanned: 'Đã quét', present: 'Có mặt', late: 'Đi muộn',
    absent: 'Vắng', excused: 'Vắng có phép'
  };
  const reasons = [
    'Lỗi mạng, đã đối chiếu tại chỗ', 'Lỗi thiết bị, đã đối chiếu tại chỗ',
    'Đã xác nhận tại buổi học', 'Đã đối chiếu sổ điểm danh',
    'Đi muộn đã xác minh', 'Vắng sau khi đối chiếu', 'Đã duyệt nghỉ phép',
    'Điều chỉnh sau đối soát'
  ];
  let dispose = null, last = {};
  function cleanup() {
    if (dispose) dispose();
    dispose = null;
  }

  function qrImage(code) {
    if (!window.qrcode) return 'Không tải được ảnh QR. Sinh viên có thể nhập mã bên dưới.';
    const qr = window.qrcode(0, 'M');
    qr.addData('Y6:' + code);
    qr.make();
    return qr.createSvgTag({scalable: true, cellSize: 6, margin: 24, alt: 'Mã QR điểm danh'});
  }

  function render(ctx) {
    cleanup();
    const {el, esc, role, uid, dot, today, name, date, api, refresh, notify} = ctx;
    const student = role === 'sv', admin = role === 'admin';
    const shifts = ctx.shifts.filter(s => !s.huy && s.ngay <= today &&
      (student ? s.sv.includes(uid) : admin || s.bs === uid))
      .sort((a, b) => (b.ngay + b.tu).localeCompare(a.ngay + a.tu));
    const now = shifts.find(s => s.chung && s.ngay === today);
    const inTerm = !dot.dong && today >= dot.tu && today <= dot.den;
    const prev = last.uid === uid && last.dot === dot.id && last.today === today && last.id;
    const shift = shifts.find(s => s.id === ctx.shiftId) || shifts.find(s => s.id === prev) || now || shifts[0];
    last = {uid, dot: dot.id, today, id: shift && shift.id};
    const records = new Map(ctx.attendance.map(a => [a.shift + '/' + a.sv, a]));
    const record = (s, user) => s && records.get(s.id + '/' + user);
    const opt = (v, label, sel) => '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(label) + '</option>';
    const day = d => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(d + 'T00:00:00Z').getUTCDay()] + ' · ' + date(d);
    // Ca lập từ bản trước ghi kèm giờ và bác sĩ để phân biệt với buổi chung.
    const title = s => day(s.ngay) + (s.chung ? '' : ' · ' + s.tu + '–' + s.den + ' · ' + name(s.bs));
    const clock = t => new Date(t).toLocaleTimeString('vi-VN', {timeZone:'Asia/Ho_Chi_Minh', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
    const cls = a => !a || a.status === 'scanned' || a.status === 'absent' ? ' warn' : a.status === 'excused' ? '' : ' good';
    const badge = a => '<span class="pill' + cls(a) + '">' + (a ? esc(labels[a.status]) : 'Chưa quét') + '</span>';
    const time = a => a && a.scanned_at ? '<b class="scan-time">' + clock(a.scanned_at) + '</b>' : '<b class="scan-time">–</b>';
    const $ = sel => el.querySelector(sel);
    const scannedCount = s => s.sv.filter(k => record(s, k)?.scanned_at).length;
    const my = record(now, uid);
    const isCurrent = user => ctx.members.some(m => m.uid === user && m.active !== false);
    const studentTools = my ? '<p class="note">Bạn đã điểm danh hôm nay' + (my.scanned_at ? ' lúc <b>' + clock(my.scanned_at) + '</b>' : ' · ' + esc(labels[my.status])) + '.</p>' :
      '<div class="row"><button type="button" id="qr-camera" class="primary">Quét QR bằng camera</button>' +
      '<button type="button" id="qr-off" hidden>Dừng camera</button></div>' +
      '<video id="qr-video" playsinline muted hidden style="width:min(100%,380px);max-height:42vh;border-radius:12px;background:#111"></video>' +
      '<p class="muted">Chỉ hướng camera vào mã của bác sĩ. Ảnh không được lưu hoặc gửi đi.</p>' +
      '<form id="qr-manual" class="row"><label class="grow">Hoặc nhập mã 8 ký tự' +
      '<input name="code" required minlength="8" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Mã đang hiển thị"></label>' +
      '<button type="submit">Gửi mã</button></form>';
    const adminTools = '<p>' + (now ? 'Đã quét <b>' + scannedCount(now) + ' / ' + now.sv.length + '</b> sinh viên.' : 'Chưa mở mã hôm nay.') + '</p>' +
      '<div class="row"><button type="button" class="primary" id="qr-open">Mở mã QR</button></div>' +
      '<p class="muted">Một mã chung cho cả đợt, tự đổi mỗi 20 giây khi đang hiển thị.</p>';
    function attendee(user) {
      const a = record(shift, user);
      const edit = !student && !dot.dong && isCurrent(user);
      const required = !a || a.status !== 'scanned';
      const initial = !a ? '' : a.status === 'scanned' ? 'present' : a.status;
      return '<div class="list-row">' + time(a) + '<div class="grow"><b>' + esc(name(user)) + '</b>' +
        (a && a.reason ? '<div class="muted">' + esc(a.reason) + '</div>' : '') + '</div>' + badge(a) +
        (edit ? '<button type="button" data-edit="' + esc(user) + '" class="small" aria-expanded="false">Sửa</button>' : '') + '</div>' +
        (edit ? '<form class="note stack" data-person="' + esc(user) + '" hidden><div class="grid2">' +
          '<label>Kết quả<select name="status" required>' + opt('', 'Chọn kết quả', !initial) +
          Object.keys(labels).filter(k => k !== 'scanned').map(k => opt(k, labels[k], k === initial)).join('') +
          '</select></label><label>Lý do' + (required ? ' (bắt buộc)' : '') + '<select name="reason"' + (required ? ' required' : '') + '>' +
          opt('', required ? 'Chọn lý do' : 'Đã đối chiếu mã', true) + reasons.map(r => opt(r, r)).join('') +
          '</select></label></div><div class="row"><button class="primary" type="submit">Lưu kết quả</button>' +
          '<button type="button" data-cancel>Hủy</button></div></form>' : '');
    }
    // Em quét sớm đứng trước, em chưa quét ở cuối danh sách.
    const order = s => [...s.sv].sort((a, b) => (record(s, a)?.scanned_at || '9').localeCompare(record(s, b)?.scanned_at || '9') || name(a).localeCompare(name(b), 'vi'));
    const dayList = () => '<section class="panel"><label>Ngày điểm danh<select id="qr-shift">' +
      shifts.map(s => opt(s.id, (s === now ? 'Hôm nay · ' : '') + title(s), s === shift)).join('') + '</select></label>' +
      '<h3>Giờ quét mã · ' + scannedCount(shift) + ' / ' + shift.sv.length + ' sinh viên</h3>' + order(shift).map(attendee).join('') + '</section>';
    const mine = () => '<section class="panel"><h3>Các ngày đã điểm danh</h3>' + shifts.map(s => {
      const a = record(s, uid);
      return '<div class="list-row">' + time(a) + '<div class="grow">' + esc(title(s)) + '</div>' + badge(a) + '</div>';
    }).join('') + '</section>';
    function totals() {
      const people = [...new Set(shifts.flatMap(s => s.sv))].sort((a, b) => name(a).localeCompare(name(b), 'vi'));
      const count = (k, st) => shifts.filter(s => s.sv.includes(k) && (record(s, k)?.status || 'none') === st).length;
      return '<details class="panel"><summary>Tổng hợp đến ' + esc(date(today)) + '</summary><div class="scroll"><table style="min-width:520px;overflow-wrap:normal"><thead><tr><th>Sinh viên</th>' +
        '<th>Có mặt</th><th>Muộn</th><th>Vắng</th><th>Có phép</th><th>Chưa quét</th></tr></thead><tbody>' +
        people.map(k => '<tr><td style="min-width:120px;overflow-wrap:anywhere">' + esc(name(k)) + '</td>' +
          ['present', 'late', 'absent', 'excused', 'none'].map(st => '<td>' + count(k, st) + '</td>').join('') + '</tr>').join('') +
        '</tbody></table></div></details>';
    }
    const editQR = inTerm && (admin || (student && !my));
    el.innerHTML = '<div class="stack"><section class="panel stack"><div class="row between"><h2>Điểm danh buổi sáng</h2>' +
      '<button type="button" class="small" id="qr-load">Cập nhật danh sách</button></div><div class="muted">' + esc(day(today)) + '</div>' +
      (!inTerm ? '<p class="muted">' + (dot.dong ? 'Đợt đã khóa.' : 'Hôm nay nằm ngoài đợt thực tập.') + '</p>' :
        admin ? adminTools : student ? studentTools : '<p class="muted">Quản trị viên mở mã điểm danh chung cho cả đợt.</p>') +
      '<div id="qr-msg" role="status" hidden></div></section>' +
      (!shifts.length ? '' : student ? mine() : dayList() + totals()) + '</div>';
    let closed = false, busy = false, video = $('#qr-video'), stream = null;
    let frameTimer, qrTimer, dialog, cameraRun = 0;
    const say = (text, error = false) => {
      if (closed) return;
      const m = $('#qr-msg');
      m.hidden = !text; m.className = error ? 'note warn' : 'note'; m.textContent = text;
    };
    function stopCamera() {
      cameraRun++;
      clearTimeout(frameTimer);
      if (stream) stream.getTracks().forEach(t => t.stop());
      stream = null;
      if (video) {
        video.srcObject = null; video.hidden = true;
        if ($('#qr-camera')) { $('#qr-camera').hidden = false; $('#qr-off').hidden = true; }
      }
    }
    function closeBoard() {
      clearInterval(qrTimer);
      if (dialog) {
        if (dialog.open) dialog.close();
        dialog.remove(); dialog = null;
      }
    }
    function onHidden() {
      if (document.hidden) {
        stopCamera();
        if (dialog) {
          closeBoard();
          say('Đã dừng đổi mã. Mã cũ sẽ hết hạn sau tối đa 30 giây.', true);
        }
      }
    }
    dispose = () => {
      closed = true;
      stopCamera(); closeBoard();
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', cleanup);
    };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', cleanup);
    function lock(on) {
      busy = on;
      el.querySelectorAll('input,button,select').forEach(b => { b.disabled = on; });
    }
    async function send(action, extras, msg) {
      if (busy || closed) return;
      stopCamera();
      lock(true); say('');
      try {
        await api(action, extras);
        if (!closed) await refresh(msg);
      } catch (err) {
        if (!closed) { say(err.message, true); notify(err.message, true); }
      } finally { if (!closed) lock(false); }
    }
    $('#qr-load').onclick = () => { stopCamera(); refresh('Đã cập nhật điểm danh.'); };
    if ($('#qr-shift')) $('#qr-shift').onchange = ev => render({...ctx, shiftId: ev.target.value});
    if (!student) {
      el.querySelectorAll('[data-edit]').forEach(button => {
        const form = button.parentElement.nextElementSibling;
        const toggle = () => {
          form.hidden = !form.hidden;
          button.setAttribute('aria-expanded', String(!form.hidden));
          if (!form.hidden) form.elements.status.focus();
        };
        button.onclick = toggle;
        form.querySelector('[data-cancel]').onclick = toggle;
        form.onsubmit = e => {
          e.preventDefault();
          send('attend', {shift: shift.id, sv: button.dataset.edit, status: form.elements.status.value, reason: form.elements.reason.value}, 'Đã lưu điểm danh.');
        };
      });
    }
    if (!editQR) return;
    if (!student) {
      async function openCode() {
        if (closed || busy || document.hidden) return;
        clearInterval(qrTimer);
        lock(true);
        say('Đang mở mã…');
        const oldBoard = dialog;
        const start = Date.now();
        try {
          const result = await api('open', {});
          if (closed || document.hidden || dialog !== oldBoard) return;
          if (!/^[0-9A-F]{8}$/.test(result.code) || !Number.isFinite(Date.parse(result.expires))) throw new Error('Mã điểm danh chưa hợp lệ. Hãy mở lại phiên.');
          const exp = Date.parse(result.expires);
          // Nếu đồng hồ máy lệch lớn, đếm từ lúc gửi. Máy chủ luôn kiểm tra hạn thực.
          const deadline = Math.abs(exp - start - 20000) > 3000 ? start + 20000 : exp;
          const pic = qrImage(result.code);
          if (!dialog) {
            dialog = document.createElement('dialog');
            dialog.setAttribute('aria-label','Điểm danh bằng mã QR');
            dialog.style.cssText = 'position:fixed;inset:0;max-width:100%;max-height:100%;width:100%;height:100%;margin:0;padding:18px;background:var(--trang);color:var(--chu);border:0;text-align:center';
            dialog.innerHTML = '<div style="display:grid;justify-items:center;gap:12px"><h2>Điểm danh Y6</h2><b>' + esc(day(today)) +
              '</b><div id="qr-image" style="width:min(75vw,46vh,450px)"></div><b id="qr-digits" style="font:700 2rem monospace;letter-spacing:.12em"></b>' +
              '<div id="qr-time"></div><b id="qr-count"></b><button type="button" class="primary">Đóng mã và cập nhật danh sách</button></div>';
            el.appendChild(dialog);
            const finish = ev => {
              ev.preventDefault();
              if (busy) return;
              last = {}; // Về danh sách hôm nay.
              closeBoard(); send('stop', {}, 'Đã đóng phiên QR.');
            };
            dialog.oncancel = finish;
            dialog.querySelector('button').onclick = finish;
            dialog.showModal();
          }
          say('');
          $('#qr-image').innerHTML = pic;
          $('#qr-digits').textContent = result.code;
          $('#qr-count').textContent = 'Đã quét ' + result.scanned + ' / ' + result.total;
          const tick = () => {
            const secs = Math.ceil((deadline - Date.now()) / 1000);
            if (secs > 0) {
              $('#qr-time').textContent = 'Đổi mã sau ' + secs + ' giây';
            } else {
              clearInterval(qrTimer);
              $('#qr-image').replaceChildren(); $('#qr-digits').textContent = '';
              $('#qr-time').textContent = 'Đang đổi mã…';
              openCode();
            }
          };
          qrTimer = setInterval(tick, 500);
          $('#qr-time').textContent = 'Đổi mã sau ' + Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + ' giây';
        } catch (err) {
          closeBoard();
          say(err.message + ' Mã cũ tự hết hạn trong tối đa 30 giây.', true);
        } finally { if (!closed) lock(false); }
      }
      $('#qr-open').onclick = openCode;
      return;
    }

    function scan(code) {
      if (!/^[0-9A-F]{8}$/.test(code)) return say('Nhập đúng 8 ký tự của mã đang hiển thị.', true);
      send('scan', {code}, 'Đã điểm danh.');
    }
    $('#qr-manual').onsubmit = e => {
      e.preventDefault();
      scan(e.currentTarget.elements.code.value.replace(/\s/g, '').toUpperCase());
    };
    $('#qr-off').onclick = () => { stopCamera(); say(''); };
    $('#qr-camera').onclick = async () => {
      const attempt = ++cameraRun;
      if (!navigator.mediaDevices?.getUserMedia || !window.jsQR) {
        say('Trình duyệt chưa hỗ trợ quét QR. Hãy nhập mã 8 ký tự.', true);
        return;
      }
      $('#qr-camera').hidden = true; $('#qr-off').hidden = false;
      say('Hãy cho phép dùng camera để đọc mã.');
      try {
        const camera = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal:'environment'}}});
        if (attempt !== cameraRun || closed) { camera.getTracks().forEach(t => t.stop()); return; }
        stream = camera; video.srcObject = camera; video.hidden = false;
        await video.play();
        if (attempt !== cameraRun || closed) return;
        say('Đưa mã QR vào khung hình.');
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', {willReadFrequently: true});
        function read() {
          if (attempt !== cameraRun || closed) return;
          try {
            if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
              const scale = Math.min(1, 680 / Math.max(video.videoWidth, video.videoHeight));
              canvas.width = Math.round(video.videoWidth * scale);
              canvas.height = Math.round(video.videoHeight * scale);
              context.drawImage(video, 0, 0, canvas.width, canvas.height);
              const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
              const qr = window.jsQR(pixels.data, canvas.width, canvas.height, {inversionAttempts:'dontInvert'});
              if (qr) {
                const parts = qr.data.split(':');
                stopCamera();
                if (parts.length !== 2 || parts[0] !== 'Y6') {
                  say('Đây không phải mã điểm danh. Hãy quét mã trên màn hình của bác sĩ.', true);
                  return;
                }
                scan(parts[1]);
                return;
              }
            }
            frameTimer = setTimeout(read, 200);
          } catch (_) {
            stopCamera(); say('Không đọc được hình ảnh. Hãy thử nhập mã 8 ký tự.', true);
          }
        }
        read();
      } catch (_) {
        if (attempt === cameraRun && !closed) {
          stopCamera(); say('Không mở được camera. Hãy cho phép camera hoặc nhập mã 8 ký tự.', true);
        }
      }
    };
  }
  window.Y6QR = {render, cleanup};
})();
