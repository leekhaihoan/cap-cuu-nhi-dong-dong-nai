/* Sổ chỉ tiêu Y6. Người hướng dẫn ký ngay trên máy của sinh viên, quản trị viên và sinh viên xem cả sổ trên phiếu A4.
   Không thu tên, mã hồ sơ, hình ảnh hoặc thông tin về trẻ. */
(function () {
  'use strict';

  const categories = c => c.diseases || [];
  const signs = c => c.signs || [];
  // Chỉ tiêu chia hai mục. Mục không ghi gì là bắt buộc, kể cả các chỉ tiêu tạo từ bản trước.
  const KINDS = [{bonus: false, title: 'Chỉ tiêu bắt buộc'}, {bonus: true, title: 'Chỉ tiêu cộng điểm'}];
  const split = list => KINDS.map(k => ({...k, list: list.filter(d => Boolean(d.bonus) === k.bonus)})).filter(k => k.list.length);
  const so = n => Number(n).toLocaleString('vi-VN', {maximumFractionDigits: 2});
  const when = t => new Date(t).toLocaleString('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit',
    year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).replace(/^(\S+) (\S+)$/, '$2 $1');
  const newId = () => window.crypto.randomUUID ? window.crypto.randomUUID() :
    '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, n =>
      (n ^ window.crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> n / 4).toString(16));

  // Lượt đã duyệt qua nhật ký của bản trước vẫn được tính cùng chữ ký.
  function oldCounts(c, sv) {
    const by = Object.create(null), shifts = new Set(c.shifts.filter(x => !x.huy).map(x => x.id));
    for (const l of c.logs) {
      if (l.sv === sv && l.key === 'kham' && l.status === 'approved' && shifts.has(l.shift)) by[l.topic] = (by[l.topic] || 0) + 1;
    }
    return by;
  }
  function counts(c, sv) {
    const by = oldCounts(c, sv);
    for (const l of signs(c)) if (l.sv === sv) by[l.topic] = (by[l.topic] || 0) + 1;
    return by;
  }

  function studentPicker(c, svs, sv) {
    if (c.role === 'sv') return '';
    return '<label>Sinh viên<select id="soSv">' + svs.map(m => '<option value="' + c.esc(m.uid) + '"' +
      (m.uid === sv ? ' selected' : '') + '>' + c.esc(m.ten + ' · ' + m.ma +
        (m.active === false ? ' · Đã ngừng' : '')) + '</option>').join('') + '</select></label>';
  }
  const canSetDiseases = c => c.role === 'admin' && !c.dot.dong && Array.isArray(c.diseases);
  function diseaseField(c, disease) {
    const {id, name, target, active} = disease;
    const used = [...signs(c), ...c.logs.filter(l => l.key !== 'short')].some(l => l.topic === id);
    return '<div class="so-disease-field" data-disease="' + c.esc(id) + '">' +
      '<label>Tên chỉ tiêu<input data-name required type="text" value="' + c.esc(name) +
      '" maxlength="120" placeholder="Nhập tên chỉ tiêu" autocomplete="off"></label>' +
      '<label>Số lượng<input data-target required type="number" inputmode="numeric" min="0" max="999" step="1" value="' +
      c.esc(target) + '"></label><label class="so-points">Điểm mỗi lượt<input data-points type="number" inputmode="decimal" min="0" max="100" step="0.01" value="' +
      c.esc(disease.points || '') + '" placeholder="0"></label><label>Mục<select data-kind>' + KINDS.map(k => '<option value="' + (k.bonus ? 'bonus' : '') + '"' +
      (Boolean(disease.bonus) === k.bonus ? ' selected' : '') + '>' + (k.bonus ? 'Cộng điểm' : 'Bắt buộc') + '</option>').join('') +
      '</select></label><label><input data-active type="checkbox"' + (active ? ' checked' : '') + '>Hiện</label>' +
      (used ? '<span class="muted">Đã ghi sổ</span>' :
        '<button type="button" class="small danger" data-remove-disease>Xóa</button>') + '</div>';
  }
  function diseaseEditor(c) {
    if (!canSetDiseases(c)) return '';
    return '<form hidden id="soDiseaseForm" class="stack panel"><div class="row so-close">' +
      '<button type="button" data-cancel-edit>Đóng</button></div>' +
      '<p class="muted">Số lượng 0 nghĩa là chỉ theo dõi. Bỏ chọn “Hiện” để ẩn chỉ tiêu mà vẫn giữ phần đã ghi. Mỗi lượt cộng điểm được ký sẽ cộng đúng số điểm ghi ở ô “Điểm mỗi lượt”.</p>' +
      KINDS.map(k => '<section class="so-kind' + (k.bonus ? ' bonus' : '') + '"><h3>' + k.title + '</h3><div data-fields="' + (k.bonus ? 'bonus' : '') + '"></div>' +
        '<button type="button" id="' + (k.bonus ? 'soAddBonus' : 'soAddDisease') + '">+ Thêm chỉ tiêu ' + (k.bonus ? 'cộng điểm' : 'bắt buộc') + '</button></section>').join('') +
      '<small>Áp dụng cho toàn đợt</small><p class="note warn" role="alert" hidden></p>' +
      '<div class="row"><button class="primary" type="submit">Lưu</button>' +
      '<button type="button" data-cancel-edit>Hủy</button></div></form>';
  }
  // Một bảng chung cho cả đợt, mỗi chỉ tiêu đang hiện là một cột.
  function matrixView(c, svs, sv) {
    const groups = split(categories(c).filter(d => d.active).sort((a, b) => Number(b.target > 0) - Number(a.target > 0)));
    const cols = groups.flatMap(g => g.list), scored = cols.some(d => d.points);
    const canEdit = canSetDiseases(c);
    const headers = cols.map(d => {
      const text = c.esc(d.name) + '<small>' + (d.target ? 'Số lượng ' + c.esc(d.target) : 'Theo dõi') + '</small>' +
        (d.points ? '<small>' + so(d.points) + ' điểm/lượt</small>' : '');
      return '<th scope="col">' + (canEdit ? '<button type="button" data-edit-goal="' + c.esc(d.id) +
        '" aria-label="Sửa chỉ tiêu ' + c.esc(d.name) + '">' + text + '</button>' : text) + '</th>';
    }).join('') + (scored ? '<th scope="col">Tổng điểm cộng</th>' : '');
    const rows = svs.map(m => {
      const by = counts(c, m.uid);
      return '<tr><th scope="row" class="so-name"><button type="button" data-so-student="' + c.esc(m.uid) + '" aria-pressed="' + (m.uid === sv) + '">' +
        c.esc(m.ten) + '</button></th>' + cols.map(d => {
          const n = by[d.id] || 0, goal = d.target;
          const mark = !goal ? '' : n >= goal ? ' goal-done' : n ? ' goal-start' : '';
          return '<td><span class="so-amount' + mark + '">' + n + (goal ? '/' + c.esc(goal) : '') +
            (goal && n >= goal ? '<span aria-label="Đạt"> ✓</span>' : '') + '</span></td>';
        }).join('') + (scored ? '<td class="so-sum">' + so(reached(c, m.uid).points) + '</td>' : '') + '</tr>';
    }).join('');
    return '<div class="scroll"><table class="so-matrix" style="--cols:' + (cols.length + (scored ? 1 : 0)) + '" aria-label="Chỉ tiêu của từng sinh viên">' +
      '<thead><tr><th scope="col" rowspan="2" class="so-name">Sinh viên</th>' + groups.map(g => '<th scope="colgroup" colspan="' + (g.list.length + (g.bonus && scored ? 1 : 0)) +
        '"><span class="so-kind-head' + (g.bonus ? ' bonus' : '') + '">' + g.title + '</span></th>').join('') + '</tr><tr>' + headers + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function matrixSection(c, svs, sv) {
    const editor = diseaseEditor(c), list = categories(c).filter(d => d.active);
    // Sinh viên chỉ có một mình trong bảng nên xem dạng danh sách bên dưới.
    if (c.role === 'sv' || (!sv && !editor)) return '';
    return '<section class="panel stack so-diseases"><div class="between"><div><h2>Bảng chỉ tiêu</h2>' +
      '<p class="muted">Số đã xác nhận trên số lượng cần đạt của mỗi sinh viên trong đợt.</p></div>' +
      (editor ? '<button type="button" class="primary" id="soEditDiseases" aria-controls="soDiseaseForm" aria-expanded="false">Tạo chỉ tiêu</button>' : '') +
      '</div>' + editor + (!list.length ? '<p class="muted" id="soMatrix">Chưa có chỉ tiêu nào.' + (editor ? ' Bấm “Tạo chỉ tiêu” để thêm.' : '') + '</p>' :
      sv ? '<div id="soMatrix" class="stack" aria-live="polite">' + matrixView(c, svs, sv) + '</div>' : '') + '</section>';
  }
  // Số chỉ tiêu bắt buộc đã đạt đủ. Cộng điểm đếm riêng theo lượt và theo điểm.
  function reached(c, sv) {
    const active = categories(c).filter(d => d.active), goals = active.filter(d => d.target && !d.bonus);
    const extra = active.filter(d => d.bonus), by = counts(c, sv);
    const bonus = extra.reduce((n, d) => n + (by[d.id] || 0), 0);
    const points = Math.round(extra.reduce((n, d) => n + (by[d.id] || 0) * (d.points || 0), 0) * 100) / 100;
    return {done: goals.filter(d => (by[d.id] || 0) >= d.target).length, total: goals.length, points,
      bonusText: !extra.length ? '' : extra.some(d => d.points) ? so(points) + ' điểm (' + bonus + ' lượt)' : bonus + ' lượt'};
  }
  function targetsView(c, svs, sv) {
    const old = Array.isArray(c.signs) ? '' : '<p class="note warn">Máy chủ chưa được nâng cấp để nhận chữ ký.</p>';
    const setup = old + matrixSection(c, svs, sv);
    if (!sv) return setup + '<p class="panel">Chưa có sinh viên trong đợt.</p>';
    const by = counts(c, sv), list = categories(c).filter(d => d.active || by[d.id]);
    const staff = c.role !== 'sv', canSign = !staff && !old && !c.dot.dong && c.today >= c.dot.tu;
    return setup + '<section class="panel stack" id="soDetails"><div class="row between"><h2>Sổ chỉ tiêu</h2>' +
      studentPicker(c, svs, sv) + (c.role !== 'bs' && !old ? '<button type="button"' + (staff ? ' class="primary"' : '') + ' id="soSheet">Xem phiếu chỉ tiêu</button>' : '') + '</div>' +
      (canSign && list.length ? '<p class="muted">Làm xong chỉ tiêu nào, bấm “Duyệt chỉ tiêu” rồi đưa máy cho bác sĩ hoặc điều dưỡng ký.</p>' : '') +
      (split(list).map(g => '<div class="so-kind' + (g.bonus ? ' bonus' : '') + '"><h3>' + g.title + '</h3>' + g.list.map(d => {
        const n = by[d.id] || 0, full = d.target && n >= d.target;
        const last = signs(c).filter(l => l.sv === sv && l.topic === d.id).at(-1);
        return '<div class="list-row so-goal"><div class="grow"><strong>' + c.esc(d.name) + '</strong><div class="muted"><b' +
          (full ? ' class="done">✓ ' : '>') + n + (d.target ? ' / ' + c.esc(d.target) : ' lượt') + '</b>' + (d.points ? ' · ' + so(d.points) + ' điểm/lượt' : '') + (d.active ? '' : ' · Đã ẩn') +
          (last ? ' · ' + c.esc(last.nguoi) + ' ký ' + when(last.luc) : '') + '</div></div>' +
          (canSign && d.active && !full ? '<button type="button" class="primary" data-sign="' + c.esc(d.id) + '">Duyệt chỉ tiêu</button>' :
            full ? '<span class="pill good">Đã đủ</span>' : '') + '</div>';
      }).join('') + '</div>').join('') || '<p class="muted">Bác sĩ chưa tạo chỉ tiêu cho đợt này.</p>') + '</section>';
  }

  function bindMatrix(c, panel, svs, sv, save) {
    const matrix = panel.querySelector('#soMatrix'), form = panel.querySelector('#soDiseaseForm');
    const edit = panel.querySelector('#soEditDiseases');
    if (matrix) matrix.onclick = event => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.dataset.soStudent) {
        c.go('targets', null, b.dataset.soStudent);
        c.el.querySelector('#soDetails')?.scrollIntoView({block: 'start'});
        return;
      }
      if (b.dataset.editGoal) openEditor(b.dataset.editGoal);
    };
    if (!form) return;
    const fields = bonus => form.querySelector('[data-fields="' + (bonus ? 'bonus' : '') + '"]'), error = form.querySelector('[role=alert]');
    const rows = () => [...form.querySelectorAll('[data-disease]')];
    function warn(text, element) {
      error.textContent = text;
      error.hidden = false;
      (element || error).scrollIntoView({block: 'nearest'});
      element?.focus();
    }
    function addRow(bonus) {
      const id = 'd_' + (window.crypto.randomUUID ? window.crypto.randomUUID() :
        Array.from(window.crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join(''));
      fields(bonus).insertAdjacentHTML('beforeend', diseaseField(c, {id, name: '', target: '', active: true, bonus}));
      fields(bonus).lastElementChild.querySelector('[data-name]').focus();
    }
    function openEditor(id) {
      for (const k of KINDS) fields(k.bonus).innerHTML = categories(c).filter(d => Boolean(d.bonus) === k.bonus).map(d => diseaseField(c, d)).join('');
      edit.setAttribute('aria-expanded', 'true');
      form.hidden = false;
      error.hidden = true;
      if (matrix) matrix.hidden = true;
      if (!rows().length) addRow(false);
      const row = rows().find(n => n.dataset.disease === id);
      if (row) row.querySelector('[data-target]').focus();
      else {
        form.scrollIntoView({block:'start'});
        if (!c.diseases.length) rows()[0].querySelector('[data-name]').focus({preventScroll:true});
      }
    }
    function cancel() {
      edit.setAttribute('aria-expanded', 'false');
      form.hidden = true;
      for (const k of KINDS) fields(k.bonus).replaceChildren();
      if (matrix) matrix.hidden = false;
      edit.focus();
    }
    edit.onclick = () => form.hidden ? openEditor() : cancel();
    form.onclick = event => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-cancel-edit')) return cancel();
      if (b.hasAttribute('data-remove-disease')) {
        b.closest('[data-disease]').remove();
        error.hidden = true;
      }
      if (b.id === 'soAddDisease' || b.id === 'soAddBonus') {
        if (rows().length >= 50) return warn('Tối đa 50 chỉ tiêu, kể cả mục đã ẩn.');
        addRow(b.id === 'soAddBonus');
        error.hidden = true;
      }
    };
    // Đổi mục thì dòng chuyển xuống đúng phần của nó.
    form.onchange = event => {
      if (!event.target.matches('[data-kind]')) return;
      fields(event.target.value).append(event.target.closest('[data-disease]'));
      event.target.focus();
    };
    form.onsubmit = e => {
      e.preventDefault();
      const diseases = [], names = new Set();
      for (const row of rows()) {
        const input = row.querySelector('[data-name]');
        const name = input.value.trim().replace(/\s+/g, ' '), key = name.toLowerCase();
        if (!name) return warn('Nhập tên cho từng chỉ tiêu.', input);
        if (names.has(key)) return warn('Tên chỉ tiêu bị trùng, kể cả trong các mục đã ẩn.', input);
        names.add(key);
        diseases.push({id: row.dataset.disease, name, target: row.querySelector('[data-target]').valueAsNumber,
          active: row.querySelector('[data-active]').checked, bonus: Boolean(row.querySelector('[data-kind]').value),
          points: Number(row.querySelector('[data-points]').value) || 0});
      }
      error.hidden = true;
      save('targets', {targets: {}, diseases, previous_diseases: c.diseases}, 'Đã lưu chỉ tiêu.');
    };
  }

  // Đưa nét ký về khung 0–1000, giữ đúng tỷ lệ, bỏ phần trống xung quanh.
  function normalize(strokes) {
    const xs = strokes.flatMap(s => s.map(p => p[0])), ys = strokes.flatMap(s => s.map(p => p[1]));
    const x0 = Math.min(...xs), y0 = Math.min(...ys), k = 1000 / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 1);
    return strokes.map(s => s.flatMap(p => [Math.round((p[0] - x0) * k), Math.round((p[1] - y0) * k)]));
  }
  function signature(net) {
    let w = 1, h = 1;
    const d = net.map(s => {
      let path = '';
      for (let i = 0; i < s.length; i += 2) {
        const x = Number(s[i]), y = Number(s[i + 1]);
        w = Math.max(w, x); h = Math.max(h, y);
        path += (i ? 'L' : 'M') + x + ' ' + y;
      }
      return s.length === 2 ? path + 'h1' : path;
    }).join('');
    return '<svg viewBox="-20 -20 ' + (w + 40) + ' ' + (h + 40) + '" aria-hidden="true"><path class="sig-path" d="' + d + '"/></svg>';
  }

  // Bảng ký phủ kín màn hình điện thoại của sinh viên.
  function openPad(c, panel, id) {
    const goal = categories(c).find(d => d.id === id), n = counts(c, c.uid)[id] || 0;
    const names = [...new Set(signs(c).map(l => l.nguoi).reverse())].slice(0, 8);
    const requestId = newId(), strokes = [], box = document.createElement('dialog');
    box.className = 'sign-box';
    box.setAttribute('aria-labelledby', 'signTitle');
    box.innerHTML = '<div><h2 id="signTitle" tabindex="-1" autofocus>' + c.esc(goal.name) + '</h2><p class="muted">Sinh viên ' + c.esc(c.name(c.uid)) +
      ' · Lượt ' + (n + 1) + (goal.target ? ' / ' + c.esc(goal.target) : '') + '</p></div>' +
      '<label>Họ tên người ký<input name="nguoi" maxlength="80" autocomplete="off" placeholder="Ví dụ: BS Nguyễn Văn A"></label>' +
      (names.length ? '<div class="sign-picks">' + names.map(t => '<button type="button" class="small" data-pick="' + c.esc(t) + '">' + c.esc(t) + '</button>').join('') + '</div>' : '') +
      '<div class="sign-pad"><canvas aria-label="Khung ký tên"></canvas><span>Bác sĩ hoặc điều dưỡng ký vào đây</span></div>' +
      '<p class="note warn" role="alert" hidden></p>' +
      '<div class="sign-actions"><button type="button" data-close>Hủy</button><button type="button" data-clear>Ký lại</button>' +
      '<button type="button" class="primary" data-ok>Xác nhận</button></div>';
    panel.append(box);
    const find = q => box.querySelector(q), canvas = find('canvas'), pen = canvas.getContext('2d');
    const error = find('[role=alert]'), input = find('input');
    let current = null, sending = false;
    const warn = text => { error.textContent = text || ''; error.hidden = !text; };
    function draw() {
      const ratio = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      pen.scale(ratio, ratio);
      pen.lineWidth = 2.6; pen.lineCap = pen.lineJoin = 'round'; pen.strokeStyle = '#12307c';
      for (const s of strokes) line(s, 0);
      find('.sign-pad span').hidden = strokes.length > 0;
    }
    function line(s, from) {
      pen.beginPath();
      pen.moveTo(...s[from]);
      if (s.length - from === 1) pen.lineTo(s[from][0] + .1, s[from][1]);
      for (let i = from + 1; i < s.length; i++) pen.lineTo(...s[i]);
      pen.stroke();
    }
    const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.onpointerdown = e => {
      if (sending || current || e.button) return;
      e.preventDefault();
      input.blur();
      canvas.setPointerCapture(e.pointerId);
      current = {id: e.pointerId, points: [at(e)]};
      strokes.push(current.points);
      find('.sign-pad span').hidden = true;
      warn('');
      line(current.points, 0);
    };
    canvas.onpointermove = e => {
      if (current?.id !== e.pointerId) return;
      const s = current.points, from = s.length - 1, moves = e.getCoalescedEvents?.() || [];
      for (const m of moves.length ? moves : [e]) {
        const p = at(m), q = s.at(-1);
        if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 2.5) s.push(p);
      }
      if (s.length - 1 > from) line(s, from);
    };
    canvas.onpointerup = canvas.onpointercancel = e => { if (current?.id === e.pointerId) current = null; };
    const resize = new ResizeObserver(draw);
    const close = () => { if (!sending) box.close(); };
    box.onclose = () => { resize.disconnect(); box.remove(); };
    box.oncancel = e => { if (sending) e.preventDefault(); };
    find('[data-close]').onclick = close;
    find('[data-clear]').onclick = () => { strokes.length = 0; warn(''); draw(); };
    box.querySelectorAll('[data-pick]').forEach(b => { b.onclick = () => { input.value = b.dataset.pick; warn(''); }; });
    find('[data-ok]').onclick = async () => {
      const nguoi = input.value.trim().replace(/\s+/g, ' '), all = strokes.flat();
      if (nguoi.length < 2) { warn('Ghi họ tên người ký.'); return input.focus(); }
      const size = i => Math.max(...all.map(p => p[i])) - Math.min(...all.map(p => p[i]));
      if (all.length < 6 || Math.max(size(0), size(1)) < 40) return warn('Chưa có chữ ký hoặc chữ ký quá nhỏ.');
      const net = normalize(strokes);
      if (JSON.stringify(net).length > 18000) return warn('Chữ ký quá nhiều nét. Hãy bấm Ký lại.');
      const controls = box.querySelectorAll('button, input');
      sending = true; warn('');
      controls.forEach(b => { b.disabled = true; });
      try {
        await c.api('sign', {topic: id, nguoi, net, request_id: requestId});
        sending = false;
        box.close();
        await c.refresh('Đã ghi nhận chữ ký.');
      } catch (e) {
        // Giữ nguyên nét ký để bấm gửi lại.
        sending = false;
        controls.forEach(b => { b.disabled = false; });
        warn(e.message);
      }
    };
    box.showModal();
    resize.observe(canvas);
  }

  let reopen = null;
  // Cả sổ của một sinh viên trên một tờ A4, thu nhỏ dần nếu nhiều chữ ký.
  async function openSheet(c, svs, sv) {
    const panel = c.el.querySelector('#so'), i = svs.findIndex(m => m.uid === sv), m = svs[i];
    panel.innerHTML = '<p role="status" class="muted">Đang tải chữ ký…</p>';
    // Sinh viên xem phiếu của mình, chỉ có tên và giờ ký, không có nét ký để tránh bị chép lại.
    const own = c.role === 'sv';
    let list;
    try { list = own ? signs(c).filter(l => l.sv === sv) : await c.api('signatures', {sv}); }
    catch (e) {
      if (!panel.isConnected) return;
      c.go('targets', null, sv);
      return c.notify(e.message, true);
    }
    if (!panel.isConnected) return;
    const by = counts(c, sv), old = oldCounts(c, sv), done = reached(c, sv);
    const rows = split(categories(c).filter(d => d.active || by[d.id])).map(g => '<tr class="a4-kind' + (g.bonus ? ' bonus' : '') + '"><td colspan="4">' +
      'AB'[g.bonus ? 1 : 0] + '. ' + g.title + '</td></tr>' + g.list.map((d, k) => {
      const mine = list.filter(l => l.topic === d.id);
      return '<tr><td>' + (k + 1) + '</td><td>' + c.esc(d.name) + (d.points ? '<br><small>' + so(d.points) + ' điểm mỗi lượt</small>' : '') + '</td><td>' + (by[d.id] || 0) + (d.target ? ' / ' + c.esc(d.target) : '') +
        '</td><td><div class="a4-sigs">' + mine.map(l => own ? '<div class="sig"><span class="signed">✓ Đã ký</span>' + c.esc(l.nguoi) + '<br>' + when(l.luc) + '</div>' : '<button type="button" class="sig" data-sig="' + c.esc(l.id) + '" aria-label="Xem chữ ký của ' +
          c.esc(l.nguoi) + '">' + signature(l.net) + c.esc(l.nguoi) + '<br>' + when(l.luc) + '</button>').join('') + '</div>' +
        (old[d.id] ? '<small>' + old[d.id] + ' lượt đã duyệt qua nhật ký trước đây</small>' : '') + '</td></tr>';
    }).join('')).join('');
    // Khổ giấy A4 chỉ áp dụng khi tờ này đang mở, không đổi cách in lịch.
    panel.innerHTML = '<style>@page{size:A4;margin:0}</style><div class="between a4-tools"><button type="button" data-back>‹ Quay lại</button><div class="row">' +
      (own ? '' : '<button type="button" data-to="' + (i - 1) + '"' + (i ? '' : ' disabled') + '>‹ Em trước</button><button type="button" data-to="' + (i + 1) + '"' +
      (i + 1 < svs.length ? '' : ' disabled') + '>Em sau ›</button>') + '<button type="button" class="primary" data-print>In</button></div></div>' +
      (own ? '' : '<p class="muted a4-tools">Bấm vào một chữ ký để xem lớn.</p>') +
      '<div class="a4-wrap"><article class="a4-sheet"><header><div>Bệnh viện Nhi Đồng Đồng Nai<br>Khoa Cấp cứu</div><div>' + c.esc(c.dot.ten) + '<br>' +
      c.date(c.dot.tu) + ' – ' + c.date(c.dot.den) + '</div></header><h2>PHIẾU CHỈ TIÊU THỰC TẬP Y6</h2><div class="a4-info"><div>Sinh viên: <b>' + c.esc(m.ten) +
      '</b></div><div>Mã: ' + c.esc(m.ma) + '</div><div>Bắt buộc đã đạt: <b>' + done.done + ' / ' + done.total + '</b></div>' +
      (done.bonusText ? '<div>Cộng điểm: <b>' + done.bonusText + '</b></div>' : '') + '</div><table><colgroup><col style="width:7%"><col style="width:28%"><col style="width:10%"><col></colgroup>' +
      '<thead><tr><th>STT</th><th>Chỉ tiêu</th><th>Đạt</th><th>Chữ ký xác nhận</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="4">Chưa có chỉ tiêu.</td></tr>') + '</tbody></table></article></div><dialog class="cell-box"></dialog>';
    const sheet = panel.querySelector('.a4-sheet'), wrap = sheet.parentElement, box = panel.querySelector('dialog');
    const page = 297 / 210 * sheet.offsetWidth;
    for (let k = 1; sheet.offsetHeight > page + 1 && k > .6;) sheet.style.setProperty('--k', k = Math.round((k - .05) * 100) / 100);
    const width = sheet.offsetWidth;
    const fit = () => { sheet.style.zoom = Math.min(1, wrap.clientWidth / width); };
    fit();
    new ResizeObserver(fit).observe(wrap);
    panel.querySelector('[data-back]').onclick = () => c.go('targets', null, sv);
    panel.querySelector('[data-print]').onclick = () => window.print();
    panel.querySelectorAll('[data-to]').forEach(b => { b.onclick = () => openSheet(c, svs, svs[Number(b.dataset.to)].uid); });
    sheet.onclick = e => {
      const l = list.find(x => x.id === e.target.closest('[data-sig]')?.dataset.sig);
      if (!l) return;
      const name = categories(c).find(d => d.id === l.topic)?.name || '';
      box.innerHTML = '<div class="stack sig-big"><h3>' + c.esc(l.nguoi) + '</h3><p class="muted">' + c.esc(name) + '<br>' + when(l.luc) + '</p>' +
        signature(l.net) + '<div class="between">' + (c.dot.dong ? '' : '<button type="button" class="danger" data-void>Hủy chữ ký này</button>') +
        '<button type="button" data-close>Đóng</button></div></div>';
      box.querySelector('[data-close]').onclick = () => box.close();
      if (!c.dot.dong) box.querySelector('[data-void]').onclick = () => {
        if (!confirm('Hủy chữ ký của ' + l.nguoi + '? Lượt này sẽ không còn được tính.')) return;
        box.close();
        c.run(async () => {
          await c.api('unsign', {id: l.id});
          reopen = sv;
          await c.refresh('Đã hủy chữ ký.');
        });
      };
      box.showModal();
    };
  }

  let last = {};
  function render(c) {
    const staff = c.role !== 'sv';
    const prev = last.uid === c.uid && last.dot === c.dot.id ? last : {};
    const svs = c.members.filter(m => m.role === 'sv' && (staff || m.uid === c.uid));
    const sv = staff ? [c.student, prev.sv, svs[0]?.uid].find(id => svs.some(m => m.uid === id)) : c.uid;
    last = {uid: c.uid, dot: c.dot.id, sv};
    c.el.innerHTML = '<div class="stack" id="so">' + targetsView(c, svs, sv) + '</div>';
    const panel = c.el.querySelector('#so'), find = selector => panel.querySelector(selector);
    if (find('#soSv')) find('#soSv').onchange = e => c.go('targets', null, e.target.value);
    if (find('#soSheet')) find('#soSheet').onclick = () => openSheet(c, svs, sv);
    panel.querySelectorAll('[data-sign]').forEach(b => { b.onclick = () => openPad(c, panel, b.dataset.sign); });

    // Không mở lại nút ghi sau khi máy chủ đã nhận, kể cả khi việc tải lại bị gián đoạn.
    async function save(action, data, text) {
      if (c.dot.dong || panel.hasAttribute('aria-busy')) return;
      panel.setAttribute('aria-busy', 'true');
      const controls = panel.querySelectorAll('button:enabled, input:enabled, select:enabled');
      controls.forEach(n => { n.disabled = true; });
      let sent = false;
      try {
        await c.api(action, data);
        sent = true;
        if (panel.isConnected) await c.refresh(text);
      } catch (e) {
        if (!panel.isConnected) return;
        if (!sent) {
          panel.removeAttribute('aria-busy');
          controls.forEach(n => { n.disabled = false; });
        }
        c.notify(sent ? 'Đã lưu. Bấm Cập nhật để xem kết quả mới.' : e.message, true);
      }
    }
    bindMatrix(c, panel, svs, sv, save);
    if (reopen) {
      const id = reopen;
      reopen = null;
      if (c.role === 'admin' && svs.some(m => m.uid === id)) openSheet(c, svs, id);
    }
  }

  window.Y6So = {render, reached};
})();
