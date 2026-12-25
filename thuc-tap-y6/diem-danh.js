/* Điểm danh Y6. Camera chỉ đọc khung hình trong bộ nhớ của thiết bị.
   Mã chứa đúng định danh ca và mã ngắn của máy chủ, không chứa danh sách. */
(function () {
  'use strict';
  const labels = {
    scanned: 'Chờ đối chiếu', present: 'Có mặt', late: 'Đi muộn',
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

  function qrImage(shift, code) {
    if (!window.qrcode) return 'Không tải được ảnh QR. Sinh viên có thể nhập mã bên dưới.';
    const qr = window.qrcode(0, 'M');
    qr.addData('Y6:' + shift + ':' + code);
    qr.make();
    return qr.createSvgTag({scalable: true, cellSize: 6, margin: 24, alt: 'Mã QR điểm danh'});
  }

  function render(ctx) {
    cleanup();
    const {el, esc, role, uid, dot, today, name, date, api, refresh, notify} = ctx;
    const student = role === 'sv';
    const shifts = ctx.shifts.filter(s => !s.huy && (student ? s.sv.includes(uid) : role === 'admin' || s.bs === uid))
      .sort((a, b) => (a.ngay + a.tu).localeCompare(b.ngay + b.tu));
    if (!shifts.length) {
      el.innerHTML = '<section class="panel stack"><h2>Điểm danh</h2><p>Chưa có buổi học hoặc ca trực được phân công.</p></section>';
      return;
    }
    const prev = last.uid === uid && last.dot === dot.id && last.today === today && last.id;
    const shift = shifts.find(s => s.id === ctx.shiftId) || shifts.find(s => s.id === prev) ||
      shifts.find(s => s.ngay === today) || shifts.find(s => s.ngay > today) || shifts[shifts.length - 1];
    const id = shift.id, active = !dot.dong && shift.ngay === today;
    last = {uid, dot: dot.id, today, id};
    const records = new Map(ctx.attendance.map(a => [a.shift + '/' + a.sv, a]));
    const record = (s, user) => records.get(s.id + '/' + user);
    const list = s => student ? [uid] : s.sv;
    const opt = (v, label, sel) => '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(label) + '</option>';
    const type = s => s.loai === 'sang' ? 'Buổi sáng' : 'Trực học';
    const title = s => date(s.ngay) + ' · ' + type(s) + ' ' + s.tu.slice(0, 5) + '–' + s.den.slice(0, 5);
    const cls = a => !a || a.status === 'scanned' || a.status === 'absent' ? ' warn' : a.status === 'excused' ? '' : ' good';
    const badge = (s, a) => '<span class="pill' + cls(a) + '">' +
      (a ? esc(labels[a.status]) : s.ngay > today ? 'Sắp tới' : 'Chưa ghi nhận') + '</span>';
    const clock = t => new Date(t).toLocaleTimeString('vi-VN', {timeZone:'Asia/Ho_Chi_Minh', hour:'2-digit', minute:'2-digit'});
    const details = a => a ? '<div class="muted">' + [a.scanned_at && ('Quét lúc ' + clock(a.scanned_at)), a.reason]
      .filter(Boolean).map(esc).join(' · ') + '</div>' : '';
    const $ = sel => el.querySelector(sel);
    const stats = (all, user) => {
      const sum = {total: 0, present: 0, late: 0, absent: 0, excused: 0, pending: 0};
      all.forEach(s => {
        if (s.ngay > today || (user && !s.sv.includes(user))) return;
        (user ? [user] : list(s)).forEach(k => {
          const a = record(s, k);
          sum.total++;
          sum[a && a.status !== 'scanned' ? a.status : 'pending']++;
        });
      });
      return sum;
    };
    const summary = val => (val.present + val.late) + '/' + val.total + ' có mặt (muộn ' + val.late + ') · ' +
      val.absent + ' vắng · ' + val.excused + ' có phép · ' + val.pending + ' chưa chốt';
    const my = record(shift, uid);
    const isCurrent = user => ctx.members.some(m => m.uid === user && m.active !== false);
    const actions = student
      ? '<div class="row">' + badge(shift, my) + details(my) + '</div>' +
        (my && my.status === 'scanned' ? '<p>Đã nhận mã. Bác sĩ sẽ đối chiếu và xác nhận chuyên cần.</p>' : '')
      : (shift.ngay <= today ? '<p>' + summary(stats([shift])) + '</p>' : '');
    const tools = student
      ? '<div class="row"><button type="button" id="qr-camera" class="primary">Quét QR bằng camera</button>' +
        '<button type="button" id="qr-off" hidden>Dừng camera</button></div>' +
        '<video id="qr-video" playsinline muted hidden style="width:min(100%,380px);max-height:42vh;border-radius:12px;background:#111"></video>' +
        '<p class="muted">Chỉ hướng camera vào mã của bác sĩ. Ảnh không được lưu hoặc gửi đi.</p>' +
        '<form id="qr-manual" class="row"><label class="grow">Hoặc nhập mã 8 ký tự' +
        '<input name="code" required minlength="8" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Mã của ca này"></label>' +
        '<button type="submit">Gửi mã</button></form>'
      : '<div class="row"><button type="button" class="primary" id="qr-open">Mở mã QR</button>' +
        '<button type="button" id="qr-stop">Đóng phiên QR</button></div>' +
        '<p class="muted">Mã tự đổi mỗi phút khi đang hiển thị. Mở mã mới sẽ thay mã trước của ca này. Đối chiếu sinh viên có mặt trước khi chốt.</p>';
    function attendee(user) {
      const a = record(shift, user);
      const edit = !dot.dong && shift.ngay <= today && isCurrent(user);
      const locked = a && a.status !== 'scanned';
      const required = !a || locked;
      const initial = !a ? '' : locked ? a.status : 'present';
      return '<div class="list-row"><div class="grow"><b>' + esc(name(user)) + '</b>' + details(a) + '</div>' + badge(shift, a) +
        (edit ? '<button type="button" data-edit="' + esc(user) + '" class="small" aria-expanded="false">' +
          (locked ? 'Điều chỉnh' : 'Đối chiếu') + '</button>' : '') + '</div>' +
        (edit ? '<form class="note stack" data-person="' + esc(user) + '" hidden><div class="grid2">' +
          '<label>Kết quả<select name="status" required>' + opt('', 'Chọn kết quả', !initial) +
          Object.keys(labels).filter(k => k !== 'scanned').map(k => opt(k, labels[k], k === initial)).join('') +
          '</select></label><label>Lý do' + (required ? ' (bắt buộc)' : '') + '<select name="reason"' + (required ? ' required' : '') + '>' +
          opt('', required ? 'Chọn lý do' : 'Đã đối chiếu mã', true) + reasons.map(r => opt(r, r)).join('') +
          '</select></label></div><div class="row"><button class="primary" type="submit">Lưu kết quả</button>' +
          '<button type="button" data-cancel>Hủy</button></div></form>' : '');
    }
    function totals() {
      const recent = shifts.filter(s => s.ngay <= today);
      if (!recent.length) return '';
      const people = [...new Set(recent.flatMap(list))];
      const morning = recent.filter(s => s.loai === 'sang'), duty = recent.filter(s => s.loai === 'truc');
      const tally = v => v.total ? (v.present + v.late) + '/' + v.total : '—';
      const intro = '<section class="panel stack"><h3>Chuyên cần đến ' + esc(date(today)) + '</h3>' +
        '<p class="muted">Số buổi có mặt kể cả đi muộn trên số buổi được phân, đã loại ca hủy. Chưa chốt gồm cả lượt đang chờ đối chiếu. Không tự tính điểm.</p>';
      if (student) return intro + [morning, duty].filter(arr => arr.length).map(arr =>
        '<div><h4>' + type(arr[0]) + '</h4><p>' + summary(stats(arr, uid)) + '</p></div>').join('') + '</section>';
      return intro + '<div class="scroll"><table style="min-width:610px;overflow-wrap:normal"><thead><tr><th>Sinh viên</th>' +
        '<th>Buổi sáng</th><th>Trực học</th><th>Muộn</th><th>Vắng</th><th>Có phép</th><th>Chưa chốt</th></tr></thead><tbody>' +
        people.map(k => {
          const t = stats(recent, k);
          return '<tr><td style="min-width:120px;overflow-wrap:anywhere">' + esc(name(k)) + '</td>' +
            [tally(stats(morning, k)), tally(stats(duty, k)), t.late, t.absent, t.excused, t.pending].map(v => '<td>' + v + '</td>').join('') + '</tr>';
        }).join('') + '</tbody></table></div></section>';
    }
    const editQR = active && (!student || !my);
    el.innerHTML = '<div class="stack"><section class="panel stack"><div class="row between"><h2>Điểm danh</h2>' +
      '<button type="button" class="small" id="qr-load">Cập nhật danh sách</button></div>' +
      '<label>Buổi học hoặc ca trực<select id="qr-shift">' +
        shifts.map(s => opt(s.id, title(s) + ' · ' + name(s.bs), s.id === id)).join('') +
      '</select></label><p class="muted">Phụ trách · ' + esc(name(shift.bs)) + '</p>' + actions + (editQR ? tools : (active ? '' : '<p class="muted">' +
      (dot.dong ? 'Đợt đã khóa.' : 'Chỉ mở và quét QR vào đúng ngày được phân công.') + '</p>')) +
      '<div id="qr-msg" role="status" hidden></div></section>' +
      (student ? '' : '<section class="panel"><h3>Danh sách ca · ' + shift.sv.length + ' sinh viên</h3>' +
       shift.sv.map(attendee).join('') + '</section>') + totals() + '</div>';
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
          say('Đã dừng đổi mã. Mã cũ sẽ hết hạn sau tối đa 60 giây.', true);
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
        await api(action, {shift: id, ...extras});
        if (!closed) await refresh(msg);
      } catch (err) {
        if (!closed) { say(err.message, true); notify(err.message, true); }
      } finally { if (!closed) lock(false); }
    }
    $('#qr-load').onclick = () => { stopCamera(); refresh('Đã cập nhật điểm danh.'); };
    $('#qr-shift').onchange = ev => {
      last.id = ev.target.value;
      render({...ctx, shiftId: last.id});
    };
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
          send('attend', {sv: button.dataset.edit, status: form.elements.status.value, reason: form.elements.reason.value}, 'Đã lưu điểm danh.');
        };
      });
    }
    if (!editQR) return;
    if (!student) {
      async function openCode() {
        if (closed || busy || document.hidden) return;
        clearInterval(qrTimer);
        lock(true);
        say('Đang mở mã cho ca đã chọn…');
        const oldBoard = dialog;
        const start = Date.now();
        try {
          const result = await api('open', {shift:id});
          if (closed || document.hidden || dialog !== oldBoard) return;
          if (!/^[0-9A-F]{8}$/.test(result.code) || !Number.isFinite(Date.parse(result.expires))) throw new Error('Mã điểm danh chưa hợp lệ. Hãy mở lại phiên.');
          const exp = Date.parse(result.expires);
          // Nếu đồng hồ máy lệch lớn, đếm từ lúc gửi. Máy chủ luôn kiểm tra hạn thực.
          const deadline = Math.abs(exp - start - 60000) > 10000 ? start + 60000 : exp;
          const pic = qrImage(id, result.code);
          if (!dialog) {
            dialog = document.createElement('dialog');
            dialog.setAttribute('aria-label','Điểm danh bằng mã QR');
            dialog.style.cssText = 'position:fixed;inset:0;max-width:100%;max-height:100%;width:100%;height:100%;margin:0;padding:18px;background:var(--trang);color:var(--chu);border:0;text-align:center';
            dialog.innerHTML = '<div style="display:grid;justify-items:center;gap:12px"><h2>Điểm danh Y6</h2><b>' + esc(title(shift)) +
              '</b><div id="qr-image" style="width:min(75vw,46vh,450px)"></div><b id="qr-digits" style="font:700 2rem monospace;letter-spacing:.12em"></b>' +
              '<div id="qr-time"></div><button type="button" class="primary">Đóng mã và cập nhật danh sách</button></div>';
            el.appendChild(dialog);
            const finish = ev => {
              ev.preventDefault();
              if (busy) return;
              closeBoard(); send('stop', {}, 'Đã đóng phiên QR.');
            };
            dialog.oncancel = finish;
            dialog.querySelector('button').onclick = finish;
            dialog.showModal();
          }
          say('');
          $('#qr-image').innerHTML = pic;
          $('#qr-digits').textContent = result.code;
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
          say(err.message + ' Mã cũ tự hết hạn trong tối đa 60 giây.', true);
        } finally { if (!closed) lock(false); }
      }
      $('#qr-open').onclick = openCode;
      $('#qr-stop').onclick = () => send('stop', {}, 'Đã đóng phiên QR.');
      return;
    }

    function scan(code) {
      if (!/^[0-9A-F]{8}$/.test(code)) return say('Nhập đúng 8 ký tự của mã đang hiển thị.', true);
      send('scan', {code}, 'Đã ghi nhận mã, chờ bác sĩ đối chiếu.');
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
      say('Hãy cho phép dùng camera để đọc mã của buổi này.');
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
                if (parts.length !== 3 || parts[0] !== 'Y6' || parts[1] !== id) {
                  say('Mã không thuộc buổi đã chọn. Kiểm tra lại buổi và quét mã mới.', true);
                  return;
                }
                scan(parts[2]);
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
