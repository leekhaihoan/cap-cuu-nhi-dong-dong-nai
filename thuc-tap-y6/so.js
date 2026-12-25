/* Nhật ký và sổ chỉ tiêu Y6. Biểu mẫu chỉ nhận lựa chọn có sẵn,
   không thu tên, mã hồ sơ, hình ảnh hoặc thông tin tự do về trẻ. */
(function () {
  'use strict';

  const ten = [
    'Khám trẻ có giám sát', 'Trình bày ca ngắn', 'Nhận diện dấu hiệu nguy hiểm',
    'Sinh hiệu và SpO₂', 'Khám hô hấp', 'Tưới máu và mất nước',
    'Tri giác và thần kinh', 'Giao tiếp với gia đình', 'Bàn giao ca',
    'An toàn tính liều', 'Hồi sức cơ bản nhi', 'Tình huống cấp cứu',
    'Bệnh án học tập', 'Quan sát trực tiếp (Mini-CEX)'
  ];
  const donVi = ['trẻ', 'ca', 'lượt', 'lượt', 'lượt', 'lượt', 'lượt', 'lượt',
    'lượt', 'bài', 'lượt', 'buổi', 'bài', 'lần'];
  const defaults = Object.freeze({kham: 3, trinh: 1, nguy: 6, spo2: 5, hohap: 5,
    tuoi: 4, than: 3, gd: 3, giao: 4, lieu: 5, hs: 2, mp: 4, ba: 2, cex: 2});
  const keys = Object.keys(defaults);
  const labels = Object.freeze(Object.fromEntries(keys.map((k, i) => [k, ten[i]])));
  const topic = {hohap: 'Hô hấp', tuanhoan: 'Tuần hoàn', matnuoc: 'Mất nước',
    trigiac: 'Tri giác và thần kinh', sot: 'Sốt', chanthuong: 'Chấn thương', khac: 'Khác'};
  const shortage = {thieu: 'Thiếu ca phù hợp', tuchoi: 'Trẻ hoặc gia đình từ chối',
    quatai: 'Ưu tiên chăm sóc, khoa quá tải', thieu_bs: 'Thiếu người giám sát'};
  const feedback = {dat: 'Đã đối chiếu', tot: 'Thực hiện tốt', bu: 'Cần bố trí bù',
    xemlai: 'Chọn lại chủ đề hoặc hình thức', bosung: 'Cần bổ sung khi trao đổi với bác sĩ',
    chua_lam: 'Cần thực hiện lại dưới giám sát'};
  const mode = {real: 'Thực hiện có giám sát', sim: 'Mô phỏng', observe: 'Chỉ quan sát'};
  const status = {pending: 'Chờ duyệt', approved: 'Đã duyệt', revise: 'Cần bổ sung'};
  const daily = k => k === 'kham' || k === 'trinh';
  const config = c => Object.assign({}, defaults, c.targets);
  const label = k => k === 'short' ? 'Báo thiếu lượt khám' : labels[k];
  const options = (c, obj, val) => Object.entries(obj).map(([k, t]) =>
    '<option value="' + c.esc(k) + '"' + (k === val ? ' selected' : '') + '>' + c.esc(t) + '</option>').join('');
  const shiftName = (c, x) => (x.loai === 'sang' ? 'Sáng' : 'Trực') + ' ' + c.date(x.ngay) +
    ' · ' + x.tu.slice(0, 5) + '–' + x.den.slice(0, 5);
  const unit = (k, i) => donVi[i] + (daily(k) ? ' mỗi sáng' : ' mỗi đợt');
  function allowed(k) {
    if (['kham', 'short'].includes(k)) return ['real'];
    if (['lieu', 'hs', 'mp'].includes(k)) return ['sim'];
    return ['nguy', 'tuoi', 'than'].includes(k) ? ['real', 'sim', 'observe'] : ['real', 'observe'];
  }

  // Số lượt được tính độc lập với điểm danh. Mỗi lượt đã duyệt chỉ cộng một lần.
  // Giữ kết quả từng sáng để lượt vượt mục tiêu hôm khác không che mất buổi thiếu.
  function stats(c, sv) {
    const base = config(c), targets = {...base};
    const zero = () => Object.fromEntries(keys.map(k => [k, 0]));
    const actual = zero(), pending = zero(), observed = zero(), simulated = zero(), revised = zero();
    const shifts = new Map(c.shifts.filter(x => !x.huy && x.sv.includes(sv)).map(x => [x.id, x]));
    const byId = new Map();
    for (const x of shifts.values()) {
      if (x.loai === 'sang') byId.set(x.id, {shift: x, count: 0, waiting: 0, short: false, missing: base.kham, presented: 0});
    }
    for (const l of c.logs) {
      if (l.sv !== sv || !shifts.has(l.shift)) continue;
      const m = byId.get(l.shift);
      if (l.key === 'short') {
        if (m && l.status === 'approved') m.short = true;
        continue;
      }
      if (!keys.includes(l.key)) continue;
      if (l.status === 'pending') {
        pending[l.key]++;
        if (m && l.key === 'kham') m.waiting++;
      } else if (l.status === 'revise') revised[l.key]++;
      else if (l.status === 'approved') {
        if (l.mode === 'observe') { observed[l.key]++; continue; }
        if (daily(l.key) && !m) continue;
        if (!allowed(l.key).includes(l.mode)) continue;
        actual[l.key]++;
        if (l.mode === 'sim') simulated[l.key]++;
        if (l.key === 'kham') m.count++;
        if (l.key === 'trinh') m.presented++;
      }
    }
    const mornings = Array.from(byId.values()).sort((a, b) => b.shift.ngay.localeCompare(a.shift.ngay));
    for (const m of mornings) m.missing = Math.max(0, base.kham - m.count);
    const days = mornings.length;
    targets.kham *= days;
    targets.trinh *= days;
    return {actual, pending, revised, observed, simulated, targets, days, mornings};
  }

  function studentPicker(c, svs, sv) {
    if (c.role === 'sv') return '';
    return '<label>Sinh viên<select id="soSv">' + svs.map(m => '<option value="' + c.esc(m.uid) + '"' +
      (m.uid === sv ? ' selected' : '') + '>' + c.esc(m.ten + ' · ' + m.ma + ' · Nhóm ' + m.nhom +
        (m.active === false ? ' · Đã ngừng' : '')) + '</option>').join('') + '</select></label>';
  }
  function configForm(c) {
    if (c.role !== 'admin' || c.dot.dong) return '';
    const base = config(c);
    return '<details class="panel"><summary><strong>Điều chỉnh chỉ tiêu của đợt</strong></summary>' +
      '<form id="soConfig" class="stack"><p class="note">Hai chỉ tiêu đầu tính theo mỗi sáng lâm sàng. ' +
      'Các mục còn lại tính theo cả đợt, nhập 0 nếu chưa yêu cầu. Thay đổi áp dụng cho tất cả sinh viên của đợt.</p>' +
      '<div class="grid2">' + keys.map((k, i) => '<label>' + labels[k] + ' · ' + unit(k, i) +
        '<input type="number" inputmode="numeric" name="' + k + '" min="' + (daily(k) ? 1 : 0) +
        '" max="999" required value="' + c.esc(base[k]) + '"></label>').join('') + '</div>' +
      '<div class="row"><button type="submit" class="primary">Lưu chỉ tiêu</button>' +
      '<button type="button" id="soDefaults">Điền mức đề xuất</button><button type="reset">Hoàn tác</button></div></form></details>';
  }
  function targetsView(c, svs, sv) {
    const setup = configForm(c);
    if (!sv) return setup + '<p class="panel">Chưa có sinh viên trong phạm vi phụ trách.</p>';
    const info = stats(c, sv), base = config(c);
    const summary = keys.map((k, i) => {
      const n = info.actual[k], goal = info.targets[k];
      const brief = [];
      if (info.simulated[k]) brief.push(info.simulated[k] + ' mô phỏng đã tính');
      if (info.observed[k]) brief.push(info.observed[k] + ' chỉ quan sát');
      if (info.pending[k]) brief.push(info.pending[k] + ' chờ duyệt');
      if (info.revised[k]) brief.push(info.revised[k] + ' cần bổ sung');
      return '<div class="list-row"><div class="grow"><strong>' + labels[k] +
        '</strong><div class="muted">' + c.esc(base[k]) + ' ' + unit(k, i) + (brief.length ? ' · ' + brief.join(' · ') : '') +
        '</div></div><span class="pill' + (goal && n >= goal ? ' good' : '') + '">' +
        n + ' / ' + (goal || (daily(k) ? 'Chưa xếp lịch' : 'Không yêu cầu')) + '</span></div>';
    }).join('');
    const mornings = info.mornings.filter(m => m.shift.ngay <= c.today);
    return '<section class="panel stack"><div class="row between"><h2>Sổ chỉ tiêu</h2>' + studentPicker(c, svs, sv) +
      '</div><div class="muted">' + info.days + ' buổi sáng đã xếp · ' + c.esc(base.kham) + ' trẻ và ' +
      c.esc(base.trinh) + ' ca trình bày mỗi sáng.' + (c.role === 'bs' ? ' Chỉ hiển thị các ca được phân công.' : '') + '</div>' +
      '<div class="note">Chỉ tính mục đã duyệt. Lượt quan sát ghi riêng. Mô phỏng không thay lượt khám trẻ.</div>' +
      '<div>' + summary + '</div></section>' + setup +
      '<section class="panel"><h3>Đối chiếu từng sáng</h3>' + (mornings.map(m =>
        '<div class="list-row"><div class="grow"><strong>' + c.esc(shiftName(c, m.shift)) + '</strong><div class="muted">' +
        'Khám ' + m.count + '/' + c.esc(base.kham) + ' · Trình bày ' + m.presented + '/' + c.esc(base.trinh) +
        (m.waiting ? ' · ' + m.waiting + ' lượt khám chờ duyệt' : '') + (m.short ? ' · Đã xác nhận lý do thiếu' : '') +
        '</div></div><button type="button" class="small" data-so-shift="' + c.esc(m.shift.id) + '">Xem nhật ký</button></div>'
      ).join('') || '<p class="muted">Chưa đến buổi khám đầu tiên.</p>') + '</section>';
  }

  function entryForm(c, available, l) {
    const current = l ? l.key : available[0];
    if (!current) return '';
    return '<form class="stack soEntry"' + (l ? ' data-id="' + c.esc(l.id) + '"' : '') + '>' +
      (l ? '<input type="hidden" name="key" value="' + c.esc(current) + '">' :
        '<label>Hoạt động<select name="key">' +
        options(c, Object.fromEntries(available.map(k => [k, label(k)])), current) + '</select></label>') +
      '<div class="grid2"><label><span data-topic></span><select required name="topic"></select></label>' +
      '<label data-mode>Hình thức<select required name="mode"></select></label></div>' +
      '<div class="muted" data-help></div><label class="row"><input type="checkbox" required>' +
      '<span class="grow" data-confirm></span></label>' +
      '<div class="row"><button class="primary" type="submit">' + (l ? 'Gửi lại để duyệt' : 'Gửi bác sĩ duyệt') + '</button></div></form>';
  }
  function setActivity(c, form, original) {
    const k = form.elements.key.value, short = k === 'short';
    const modes = allowed(k), choices = Object.fromEntries(modes.map(v => [v, mode[v]]));
    form.querySelector('[data-topic]').textContent = short ? 'Lý do thiếu' : 'Chủ đề';
    form.elements.topic.innerHTML = '<option value="">Chọn một mục</option>' +
      options(c, short ? shortage : topic, original && original.topic);
    form.elements.mode.innerHTML = options(c, choices, original && original.mode);
    form.querySelector('[data-mode]').hidden = short;
    form.querySelector('[type="checkbox"]').checked = false;
    form.querySelector('[data-confirm]').textContent = k === 'kham' ?
      'Tôi đã khám trẻ này dưới giám sát và chưa ghi lượt khám cho trẻ này trong buổi.' :
      (short ? 'Tôi đã trao đổi lý do thiếu với bác sĩ.' : 'Tôi đã tham gia hoạt động này và chưa ghi trùng.');
    const help = {
      kham: 'Mỗi trẻ một lượt. Chỉ khám khi được phân công và cho phép. Dừng ngay khi cần ưu tiên chăm sóc.',
      short: 'Ghi nhận lý do để bác sĩ bố trí bù. Mục này không cộng số lượt khám hoặc thay điểm danh.',
      ba: 'Chỉ ghi số bài đã hoàn thành theo quy trình của khoa. Không gửi nội dung hay tệp bệnh án.',
      lieu: 'Chỉ dùng bài tập giả định theo tài liệu của khoa.',
      hs: 'Ghi lượt thực hành trên mô hình.',
      cex: 'Ghi sau khi bác sĩ đã trực tiếp quan sát và góp ý.',
      mp: 'Mỗi buổi mô phỏng ghi một lần.',
      giao: 'Mỗi buổi ghi một lần khi đã bàn giao.'
    };
    form.querySelector('[data-help]').textContent = help[k] || 'Nếu chỉ quan sát, chọn “Chỉ quan sát”. Lượt này được theo dõi riêng.';
  }

  function reviewForm(c, l, canApprove) {
    const good = {dat: feedback.dat, tot: feedback.tot};
    if (l.key === 'short') good.bu = feedback.bu;
    const fix = {xemlai: feedback.xemlai, bosung: feedback.bosung, chua_lam: feedback.chua_lam};
    return '<form class="row soReview" data-id="' + c.esc(l.id) + '">' +
      '<label class="grow">Kết quả đối chiếu<select name="result">' +
      (canApprove ? '<optgroup label="Duyệt">' + options(c, good, l.key === 'short' ? 'bu' : 'dat') + '</optgroup>' : '') +
      '<optgroup label="Trả sinh viên">' + options(c, fix, '') + '</optgroup></select></label>' +
      '<button type="submit" class="primary">' + (canApprove ? 'Duyệt mục này' : 'Yêu cầu bổ sung') + '</button></form>';
  }
  function record(c, l, i, maySubmit, mayReview, mayApprove) {
    const short = l.key === 'short';
    const subject = (short ? shortage : topic)[l.topic];
    const badge = l.status === 'approved' ? ' good' : (l.status === 'revise' ? ' warn' : '');
    const action = maySubmit && l.status === 'revise' ? entryForm(c, [], l) :
      (mayReview && l.status === 'pending' ? reviewForm(c, l, mayApprove) : '');
    return '<article class="list-row"><div class="grow stack">' +
      '<div class="row between"><strong>' + i + '. ' + c.esc(label(l.key)) +
      '</strong><span class="pill' + badge + '">' + c.esc(status[l.status]) + '</span></div>' +
      '<div>' + c.esc(subject) + (short ? '' : ' · ' + c.esc(mode[l.mode])) +
      (l.feedback ? '<div class="muted">Phản hồi · ' + c.esc(feedback[l.feedback]) + '</div>' : '') + '</div>' +
      action + '</div></article>';
  }
  function queue(c, svs, shifts) {
    const needed = c.role === 'sv' ? 'revise' : 'pending';
    const groups = new Map();
    for (const l of c.logs) {
      if (l.status !== needed) continue;
      const x = shifts.find(x => x.id === l.shift);
      if (!x || !svs.some(m => m.uid === l.sv)) continue;
      const id = l.sv + '/' + l.shift;
      if (!groups.has(id)) groups.set(id, {uid: l.sv, x, n: 0});
      groups.get(id).n++;
    }
    if (!groups.size) return '';
    const list = Array.from(groups.values()).sort((a, b) => a.x.ngay.localeCompare(b.x.ngay));
    return '<details class="panel"><summary><strong>' + (needed === 'revise' ? 'Cần bổ sung' : 'Đang chờ duyệt') +
      ' · ' + list.reduce((n, g) => n + g.n, 0) + ' mục</strong></summary>' +
      list.map(g => '<div class="list-row"><div class="grow"><strong>' + c.esc(c.name(g.uid)) +
        '</strong><div class="muted">' + c.esc(shiftName(c, g.x)) + ' · ' + g.n + ' mục</div></div>' +
        '<button class="small" type="button" data-so-shift="' + c.esc(g.x.id) + '" data-sv="' + c.esc(g.uid) +
        '">Xem buổi</button></div>').join('') + '</details>';
  }
  function logView(c, svs, sv, shifts, shift) {
    const me = c.role === 'sv';
    const mine = shifts.filter(x => x.sv.includes(sv));
    const choose = !mine.length ? '<p class="muted">Chưa có buổi học đến ngày ghi sổ.</p>' :
      '<label>Buổi học<select id="soCa">' + mine.map(x => '<option value="' + c.esc(x.id) + '"' +
        (x.id === shift.id ? ' selected' : '') + '>' + c.esc(shiftName(c, x)) + '</option>').join('') + '</select></label>';
    let html = '<section class="panel stack"><div class="row between"><h2>Nhật ký thực tập</h2>' +
      (sv ? '<button class="small" type="button" id="soXem">Xem chỉ tiêu</button>' : '') + '</div>' +
      '<div class="grid2">' + studentPicker(c, svs, sv) + choose + '</div></section>' + queue(c, svs, shifts);
    if (!shift) return html;
    const records = c.logs.filter(l => l.sv === sv && l.shift === shift.id);
    const attendance = c.attendance.find(a => a.sv === sv && a.shift === shift.id);
    const absent = attendance && ['absent', 'excused'].includes(attendance.status);
    const active = svs.some(m => m.uid === sv && m.active !== false);
    const canSubmit = !c.dot.dong && !absent && active;
    const canReview = !c.dot.dong && (c.role === 'admin' || (c.role === 'bs' && shift.bs === c.uid));
    const morning = shift.loai === 'sang', base = config(c);
    const examined = records.filter(l => l.key === 'kham' && l.status === 'approved').length;
    const waiting = records.filter(l => l.key === 'kham' && l.status === 'pending').length;
    const summary = morning ? '<div class="row"><strong>Đã duyệt ' + examined + '/' + c.esc(base.kham) +
      ' lượt khám</strong>' + (waiting ? '<span class="pill">' + waiting + ' chờ duyệt</span>' : '') +
      (examined < base.kham ? '<span class="pill warn">Còn ' + (base.kham - examined) + ' chưa xác nhận</span>' : '') +
      '</div>' : '';
    const warning = absent ? 'Đã ghi vắng. Vui lòng đối chiếu điểm danh trước khi gửi hoặc duyệt.' :
      (!attendance || attendance.status === 'scanned' ? 'Điểm danh chưa được bác sĩ chốt. Nhật ký và chuyên cần được xác nhận riêng.' : '');
    html += '<section class="panel stack"><div class="muted">Hướng dẫn · ' + c.esc(c.name(shift.bs)) +
      '</div>' + summary + (warning ? '<div class="note warn">' + warning + '</div>' : '') +
      (c.dot.dong ? '<div class="note">Đợt đã khóa sổ.</div>' : '') + '</section>';
    if (me && canSubmit) {
      const available = [...keys, 'short'].filter(k => {
        if ((daily(k) || k === 'short') && !morning) return false;
        if (k !== 'short' && !base[k]) return false;
        if (k === 'short' && examined + waiting >= base.kham) return false;
        if (['short', 'mp', 'giao', 'cex'].includes(k) && records.some(l => l.key === k)) return false;
        return true;
      });
      if (available.length) html += '<section class="panel stack"><h3>Ghi hoạt động</h3>' +
        '<div class="muted">Chỉ chọn thông tin học tập. Không ghi tên hay mã bệnh nhi.</div>' +
        entryForm(c, available) + '</section>';
    }
    html += '<section class="panel"><h3>Các mục trong buổi · ' + records.length + '</h3>' +
      (records.map((l, i) => record(c, l, i + 1, me && canSubmit, canReview, !absent)).join('') ||
      '<p class="muted">Chưa ghi hoạt động trong buổi này.</p>') + '</section>';
    return html;
  }

  let last = {};
  function render(c, tab) {
    const staff = c.role !== 'sv';
    const prev = last.uid === c.uid && last.dot === c.dot.id && last.today === c.today ? last : {};
    const shifts = c.shifts.filter(x => !x.huy && x.ngay <= c.today &&
      (c.role === 'admin' || (staff ? x.bs === c.uid : x.sv.includes(c.uid))))
      .sort((a, b) => b.ngay.localeCompare(a.ngay) || a.tu.localeCompare(b.tu));
    const svs = c.members.filter(m => m.role === 'sv' && (staff || m.uid === c.uid));
    const chosen = shifts.find(x => x.id === c.shiftId);
    const preferred = [c.student, prev.sv, ...(chosen ? chosen.sv : [])];
    const selected = preferred.find(id => svs.some(m => m.uid === id) && (!chosen || chosen.sv.includes(id)));
    const sv = staff ? selected || (svs[0] && svs[0].uid) : c.uid;
    const mine = shifts.filter(s => s.sv.includes(sv));
    const shift = mine.find(x => x.id === c.shiftId) || mine.find(x => x.id === prev.id) || mine[0];
    last = {uid: c.uid, dot: c.dot.id, today: c.today, sv, id: shift && shift.id};
    c.el.innerHTML = '<div class="stack" id="so">' + (tab === 'targets' ?
      targetsView(c, svs, sv) : logView(c, svs, sv, shifts, shift)) + '</div>';
    const panel = c.el.querySelector('#so'), find = selector => panel.querySelector(selector);
    if (find('#soSv')) find('#soSv').onchange = e => c.go(tab, null, e.target.value);
    if (find('#soCa')) find('#soCa').onchange = e => c.go('log', e.target.value, sv);
    if (find('#soXem')) find('#soXem').onclick = () => c.go('targets', null, sv);
    panel.querySelectorAll('[data-so-shift]').forEach(b => {
      b.onclick = () => c.go('log', b.dataset.soShift, b.dataset.sv || sv);
    });

    // Không mở lại nút ghi sau khi máy chủ đã nhận, kể cả khi việc tải lại bị gián đoạn.
    async function save(action, data, text) {
      if (c.dot.dong || panel.hasAttribute('aria-busy')) return;
      panel.setAttribute('aria-busy', 'true');
      const controls = panel.querySelectorAll('button, input, select');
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
    const configForm = find('#soConfig');
    if (configForm) {
      find('#soDefaults').onclick = () => keys.forEach(k => { configForm.elements[k].value = defaults[k]; });
      configForm.onsubmit = e => {
        e.preventDefault();
        const targets = Object.fromEntries(keys.map(k => [k, configForm.elements[k].valueAsNumber]));
        save('targets', {targets}, 'Đã lưu chỉ tiêu của đợt.');
      };
    }
    panel.querySelectorAll('.soEntry').forEach(form => {
      const l = c.logs.find(x => x.id === form.dataset.id);
      const fields = form.elements;
      setActivity(c, form, l);
      if (!l) fields.key.onchange = () => setActivity(c, form);
      // Giữ nguyên mã nếu bấm gửi lại sau lỗi mạng.
      const requestId = window.crypto && window.crypto.randomUUID && window.crypto.randomUUID();
      form.onsubmit = e => {
        e.preventDefault();
        const data = {shift: shift.id, key: fields.key.value, topic: fields.topic.value, mode: fields.mode.value};
        if (l) Object.assign(data, {id: l.id, version: l.version});
        else if (requestId) data.request_id = requestId;
        save('log', data, 'Đã gửi bác sĩ duyệt.');
      };
    });
    panel.querySelectorAll('.soReview').forEach(form => {
      const l = c.logs.find(x => x.id === form.dataset.id);
      const revise = () => ['xemlai', 'bosung', 'chua_lam'].includes(form.elements.result.value);
      form.elements.result.onchange = () => {
        form.querySelector('button').textContent = revise() ? 'Yêu cầu bổ sung' : 'Duyệt mục này';
      };
      form.onsubmit = e => {
        e.preventDefault();
        const fix = revise();
        save('review', {id: l.id, version: l.version, status: fix ? 'revise' : 'approved',
          feedback: form.elements.result.value}, fix ? 'Đã trả sinh viên bổ sung.' : 'Đã xác nhận hoạt động.');
      };
    });
  }

  window.Y6So = {render, labels, defaults, stats};
})();
