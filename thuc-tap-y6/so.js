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
  // Với máy chủ cũ, giữ nguyên những lựa chọn được chấp nhận khi ghi nhật ký.
  const categories = c => Array.isArray(c.diseases) ? c.diseases :
    Object.entries(topic).map(([id, name]) => ({id, name, target: 0, active: true}));
  const activeTopics = c => Object.fromEntries(categories(c).filter(d => d.active).map(d => [d.id, d.name]));
  function subjectName(c, l) {
    if (l.key === 'short') return shortage[l.topic];
    const d = categories(c).find(d => d.id === l.topic);
    return d ? d.name + (d.active ? '' : ' · Đã ẩn') : 'Mặt bệnh trước đây';
  }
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
    const byDisease = Object.create(null);
    const shifts = new Map(c.shifts.filter(x => !x.huy && x.sv.includes(sv) &&
      (c.role !== 'bs' || x.bs === c.uid) && (c.role !== 'sv' || sv === c.uid)).map(x => [x.id, x]));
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
        if (l.key === 'kham') {
          m.count++;
          byDisease[l.topic] = (byDisease[l.topic] || 0) + 1;
        }
        if (l.key === 'trinh') m.presented++;
      }
    }
    const mornings = Array.from(byId.values()).sort((a, b) => b.shift.ngay.localeCompare(a.shift.ngay));
    for (const m of mornings) m.missing = Math.max(0, base.kham - m.count);
    const days = mornings.length;
    targets.kham *= days;
    targets.trinh *= days;
    return {actual, pending, revised, observed, simulated, targets, days, mornings, byDisease};
  }

  function studentPicker(c, svs, sv) {
    if (c.role === 'sv') return '';
    return '<label>Sinh viên<select id="soSv">' + svs.map(m => '<option value="' + c.esc(m.uid) + '"' +
      (m.uid === sv ? ' selected' : '') + '>' + c.esc(m.ten + ' · ' + m.ma + ' · Nhóm ' + m.nhom +
        (m.active === false ? ' · Đã ngừng' : '')) + '</option>').join('') + '</select></label>';
  }
  const canSetDiseases = c => c.role === 'admin' && !c.dot.dong && Array.isArray(c.diseases);
  function diseaseField(c, disease) {
    const {id, name, target, active} = disease;
    const used = c.logs.some(l => l.key !== 'short' && l.topic === id);
    return '<div class="so-disease-field" data-disease="' + c.esc(id) + '">' +
      '<label>Mặt bệnh<input data-name required type="text" value="' + c.esc(name) +
      '" maxlength="60" placeholder="Tên mặt bệnh" autocomplete="off"></label>' +
      '<label>Ca mỗi đợt<input data-target required type="number" inputmode="numeric" min="0" max="999" step="1" value="' +
      c.esc(target) + '"></label><label><input data-active type="checkbox"' + (active ? ' checked' : '') + '>Hiện</label>' +
      (used ? '<span class="muted">Đã ghi sổ</span>' :
        '<button type="button" class="small danger" data-remove-disease>Xóa</button>') + '</div>';
  }
  function diseaseEditor(c) {
    if (!canSetDiseases(c)) return '';
    return '<form hidden id="soDiseaseForm" class="stack panel"><div class="between"><h3>Định mức theo mặt bệnh</h3>' +
      '<button type="button" data-cancel-edit>Đóng</button></div>' +
      '<p class="muted">Đặt 0 để chỉ theo dõi. Bỏ chọn “Hiện” để ngừng cho ghi mới và giữ nhật ký cũ. ' +
      'Tên mới cũng áp dụng cho nhật ký đã ghi. Không nhập thông tin nhận diện bệnh nhi.</p>' +
      '<div data-fields></div><div class="between"><button type="button" id="soAddDisease">+ Thêm mặt bệnh</button>' +
      '<small>Áp dụng cho toàn đợt</small></div><p class="note warn" role="alert" hidden></p>' +
      '<div class="row"><button class="primary" type="submit">Lưu định mức</button>' +
      '<button type="button" data-cancel-edit>Hủy</button></div></form>';
  }
  function matrixView(c, svs, sv, group, page) {
    const list = categories(c).filter(d => d.active).sort((a, b) => Number(b.target > 0) - Number(a.target > 0));
    const canEdit = canSetDiseases(c);
    const groups = [...new Set(svs.map(m => m.nhom))].sort();
    const members = svs.filter(m => m.nhom === group);
    const pageSize = window.matchMedia?.('(max-width: 440px)').matches ? 3 : 4;
    const pages = Math.ceil(list.length / pageSize);
    page = Math.max(0, Math.min(page, pages - 1));
    const cols = list.slice(page * pageSize, (page + 1) * pageSize);
    const filters = groups.length < 2 ? '' : '<div class="so-groups" role="group" aria-label="Nhóm học">' +
      groups.map(g => '<button type="button" class="small" data-group="' + c.esc(g) + '" aria-pressed="' +
        (g === group) + '">Nhóm ' + c.esc(g) + '</button>').join('') + '</div>';
    const headers = cols.map(d => {
      const text = c.esc(d.name) + '<small>' + (d.target ? c.esc(d.target) + ' ca' : 'Theo dõi') + '</small>';
      return '<th scope="col">' + (canEdit ? '<button type="button" data-edit-goal="' + c.esc(d.id) +
        '" aria-label="Sửa định mức ' + c.esc(d.name) + '">' + text + '</button>' : text) + '</th>';
    }).join('');
    const rows = members.map(m => {
      const counts = stats(c, m.uid).byDisease;
      const student = c.esc(m.ten) + '<small>Nhóm ' + c.esc(m.nhom) + ' · Tổ ' + c.esc(m.to) + '</small>';
      return '<tr><th scope="row">' + (c.role === 'sv' ? student : '<button type="button" data-so-student="' +
        c.esc(m.uid) + '" aria-pressed="' + (m.uid === sv) + '">' + student + '</button>') +
        '</th>' + cols.map(d => {
          const n = counts[d.id] || 0, goal = d.target;
          const mark = !goal ? '' : n >= goal ? ' goal-done' : n ? ' goal-start' : '';
          return '<td><span class="so-amount' + mark + '">' + n + (goal ? '/' + c.esc(goal) : '') +
            (goal && n >= goal ? '<span aria-label="Đạt"> ✓</span>' : '') + '</span></td>';
        }).join('') + '</tr>';
    }).join('');
    const pager = pages <= 1 ? '' : '<div class="row so-pages">' +
      '<button class="small" type="button" data-group-page="' + (page - 1) + '" aria-label="Mặt bệnh trước"' +
      (page ? '' : ' disabled') + '>‹</button><span>' + (page + 1) + ' / ' + pages + '</span>' +
      '<button class="small" type="button" data-group-page="' + (page + 1) + '" aria-label="Mặt bệnh sau"' +
      (page + 1 === pages ? ' disabled' : '') + '>›</button></div>';
    return '<div class="between">' + filters + pager + '</div>' +
      '<div class="scroll"><table class="so-matrix" aria-label="Lượt khám đã duyệt theo mặt bệnh">' +
      '<thead><tr><th scope="col">Sinh viên</th>' + headers + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function matrixSection(c, svs, sv) {
    const editor = diseaseEditor(c);
    if (!sv && !editor) return '';
    const group = svs.find(m => m.uid === sv)?.nhom;
    return '<section class="panel stack so-diseases"><div class="between"><div><h2>Chỉ tiêu theo mặt bệnh</h2>' +
      '<p class="muted">Lượt khám sáng đã duyệt / mục tiêu mỗi sinh viên trong đợt.' +
      (c.role === 'bs' ? ' Chỉ tính các ca bạn hướng dẫn.' : '') + '</p></div>' +
      (editor ? '<button type="button" class="primary" id="soEditDiseases" aria-controls="soDiseaseForm" aria-expanded="false">Sửa định mức</button>' : '') +
      '</div>' + editor + (sv ? '<div id="soMatrix" class="stack" aria-live="polite">' +
      matrixView(c, svs, sv, group, 0) + '</div>' : '') + '</section>';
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
    const setup = matrixSection(c, svs, sv) + configForm(c);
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
    const archived = categories(c).filter(d => !d.active && info.byDisease[d.id]);
    return setup + '<section class="panel stack" id="soDetails"><div class="row between"><h2>Sổ chỉ tiêu</h2>' + studentPicker(c, svs, sv) +
      '</div><div class="muted">' + info.days + ' buổi sáng đã xếp · ' + c.esc(base.kham) + ' trẻ và ' +
      c.esc(base.trinh) + ' ca trình bày mỗi sáng.' + (c.role === 'bs' ? ' Chỉ hiển thị các ca được phân công.' : '') + '</div>' +
      '<div class="note">Chỉ tính mục đã duyệt. Lượt quan sát ghi riêng. Mô phỏng không thay lượt khám trẻ.</div>' +
      (archived.length ? '<div class="muted">Lượt khám thuộc mặt bệnh đã ẩn · ' + archived.map(d =>
        c.esc(d.name) + ' (' + info.byDisease[d.id] + ')').join(', ') + '</div>' : '') +
      '<div>' + summary + '</div></section>' +
      '<section class="panel"><h3>Đối chiếu từng sáng</h3>' + (mornings.map(m =>
        '<div class="list-row"><div class="grow"><strong>' + c.esc(shiftName(c, m.shift)) + '</strong><div class="muted">' +
        'Khám ' + m.count + '/' + c.esc(base.kham) + ' · Trình bày ' + m.presented + '/' + c.esc(base.trinh) +
        (m.waiting ? ' · ' + m.waiting + ' lượt khám chờ duyệt' : '') + (m.short ? ' · Đã xác nhận lý do thiếu' : '') +
        '</div></div><button type="button" class="small" data-so-shift="' + c.esc(m.shift.id) + '">Xem nhật ký</button></div>'
      ).join('') || '<p class="muted">Chưa đến buổi khám đầu tiên.</p>') + '</section>';
  }

  function bindMatrix(c, panel, svs, sv, save) {
    const matrix = panel.querySelector('#soMatrix'), form = panel.querySelector('#soDiseaseForm');
    const edit = panel.querySelector('#soEditDiseases');
    const group = svs.find(m => m.uid === sv)?.nhom;
    if (matrix) matrix.onclick = event => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.dataset.soStudent) {
        c.go('targets', null, b.dataset.soStudent);
        c.el.querySelector('#soDetails')?.scrollIntoView({block: 'start'});
        return;
      }
      if (b.dataset.editGoal) return openEditor(b.dataset.editGoal);
      if (b.dataset.group && group !== b.dataset.group) {
        const member = svs.find(m => m.nhom === b.dataset.group);
        if (member) c.go('targets', null, member.uid);
        return;
      }
      if (b.dataset.groupPage) matrix.innerHTML = matrixView(c, svs, sv, group, Number(b.dataset.groupPage));
    };
    if (!form) return;
    const fields = form.querySelector('[data-fields]'), error = form.querySelector('[role=alert]');
    const rows = () => [...fields.querySelectorAll('[data-disease]')];
    function warn(text, element) {
      error.textContent = text;
      error.hidden = false;
      (element || error).scrollIntoView({block: 'nearest'});
      element?.focus();
    }
    function openEditor(id) {
      fields.innerHTML = categories(c).map(d => diseaseField(c, d)).join('');
      edit.setAttribute('aria-expanded', 'true');
      form.hidden = false;
      error.hidden = true;
      if (matrix) matrix.hidden = true;
      const row = rows().find(n => n.dataset.disease === id);
      if (row) row.querySelector('[data-target]').focus();
      else form.scrollIntoView({block:'start'});
    }
    function cancel() {
      edit.setAttribute('aria-expanded', 'false');
      form.hidden = true;
      fields.replaceChildren();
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
      if (b.id === 'soAddDisease') {
        if (rows().length >= 50) return warn('Tối đa 50 mặt bệnh, kể cả mục đã ẩn.');
        const id = 'd_' + (window.crypto.randomUUID ? window.crypto.randomUUID() :
          Array.from(window.crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join(''));
        fields.insertAdjacentHTML('beforeend', diseaseField(c, {id, name: '', target: 0, active: true}));
        fields.lastElementChild.querySelector('[data-name]').focus();
        error.hidden = true;
      }
    };
    form.onsubmit = e => {
      e.preventDefault();
      const diseases = [], names = new Set();
      for (const row of rows()) {
        const input = row.querySelector('[data-name]');
        const name = input.value.trim().replace(/\s+/g, ' '), key = name.toLowerCase();
        if (!name) return warn('Nhập tên cho từng mặt bệnh.', input);
        if (names.has(key)) return warn('Tên mặt bệnh bị trùng, kể cả trong các mục đã ẩn.', input);
        names.add(key);
        diseases.push({id: row.dataset.disease, name, target: row.querySelector('[data-target]').valueAsNumber,
          active: row.querySelector('[data-active]').checked});
      }
      if (!diseases.some(d => d.active)) return warn('Giữ ít nhất một mặt bệnh đang hiện để sinh viên ghi sổ.');
      error.hidden = true;
      save('targets', {targets: {}, diseases, previous_diseases: c.diseases}, 'Đã lưu định mức theo mặt bệnh.');
    };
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
    form.querySelector('[data-topic]').textContent = short ? 'Lý do thiếu' : 'Mặt bệnh';
    form.elements.topic.innerHTML = '<option value="">Chọn một mục</option>' +
      options(c, short ? shortage : activeTopics(c), original && original.topic);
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
    return '<form class="stack soReview" data-id="' + c.esc(l.id) + '">' +
      '<label>Phản hồi<select name="result">' +
      (canApprove ? '<optgroup label="Duyệt">' + options(c, good, l.key === 'short' ? 'bu' : 'dat') + '</optgroup>' : '') +
      '<optgroup label="Trả sinh viên">' + options(c, fix, '') + '</optgroup></select></label>' +
      '<div class="so-actions">' + (canApprove ? '<button type="button" data-intent>Cần bổ sung</button>' : '') +
      '<button type="submit" class="primary">' + (canApprove ? 'Duyệt' : 'Yêu cầu bổ sung') + '</button></div></form>';
  }
  function record(c, l, i, maySubmit, mayReview) {
    const short = l.key === 'short';
    const subject = subjectName(c, l);
    const badge = l.status === 'approved' ? ' good' : (l.status === 'revise' ? ' warn' : '');
    const action = maySubmit && l.status === 'revise' ? entryForm(c, [], l) :
      (mayReview && l.status === 'pending' ? '<button type="button" class="small" data-so-review="' +
        c.esc(l.id) + '">Xem để duyệt</button>' : '');
    return '<article class="list-row"><div class="grow stack">' +
      '<div class="row between"><strong>' + i + '. ' + c.esc(label(l.key)) +
      '</strong><span class="pill' + badge + '">' + c.esc(status[l.status]) + '</span></div>' +
      '<div>' + c.esc(subject) + (short ? '' : ' · ' + c.esc(mode[l.mode])) +
      (l.feedback ? '<div class="muted">Phản hồi · ' + c.esc(feedback[l.feedback]) + '</div>' : '') + '</div>' +
      action + '</div></article>';
  }
  function rounds(c, panel, svs, shifts, sv, shift, save) {
    const host = panel.querySelector('#soRounds');
    if (!host || !['admin', 'bs'].includes(c.role) || c.dot.dong) return;
    const people = new Map(svs.map(m => [m.uid, m])), sessions = new Map(shifts.map(x => [x.id, x]));
    const all = c.logs.filter(l => people.has(l.sv) && sessions.get(l.shift)?.sv.includes(l.sv))
      .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || '') || a.id.localeCompare(b.id));
    const pending = all.filter(l => l.status === 'pending');
    if (!pending.length) {
      host.innerHTML = '<section class="panel between"><div><h2>Sổ tay đi buồng</h2><p class="muted">' +
        (shifts.length ? 'Hiện không có nhật ký chờ duyệt.' : 'Chưa đến buổi học đầu tiên.') +
        '</p></div><button type="button" class="small">Xem lịch</button></section>';
      host.querySelector('button').onclick = () => c.go('schedule');
      return;
    }
    const scoped = c.shiftId || c.student;
    const withinScope = l => !scoped || (l.sv === sv && l.shift === shift?.id);
    const items = pending.filter(withinScope);
    const count = all.filter(withinScope).length;
    const showAll = scoped && items.length < pending.length ?
      '<button type="button" class="small" data-all>Xem tất cả (' + pending.length + ')</button>' : '';
    let position = 0;
    function draw() {
      const l = items[position];
      if (!l) {
        host.innerHTML = '<div class="panel between"><span>Không có mục chờ duyệt trong buổi đã chọn.</span>' + showAll + '</div>';
        return;
      }
      const x = sessions.get(l.shift), m = people.get(l.sv);
      const attendance = c.attendance.find(a => a.sv === l.sv && a.shift === x.id);
      const absent = attendance && ['absent', 'excused'].includes(attendance.status);
      const warning = absent ? 'Đã ghi vắng. Chỉ có thể yêu cầu bổ sung trước khi đối soát điểm danh.' :
        !attendance || attendance.status === 'scanned' ? 'Điểm danh chưa chốt. Duyệt nhật ký không xác nhận chuyên cần.' : '';
      const initials = m.ten.trim().split(/\s+/).slice(-2).map(v => v[0]).join('').toUpperCase();
      host.innerHTML = '<section class="panel stack so-round"><div class="between"><h2>Sổ tay đi buồng</h2>' +
        '<span class="pill">' + items.length + ' chờ duyệt</span></div>' +
        '<div class="row"><small>Đã xử lý ' + (count - items.length) + ' / ' + count +
        (scoped ? ' · Buổi đã chọn' : ' · Các ca phụ trách') + '</small><progress class="grow" aria-label="Số mục đã xử lý" max="' +
        count + '" value="' + (count - items.length) + '"></progress></div>' +
        '<div class="so-round-content"><div class="stack"><div class="row"><span aria-hidden="true" class="so-face">' +
        c.esc(initials) + '</span><div class="grow"><h3>' + c.esc(m.ten) + '</h3><small>' + c.esc(m.ma) +
        ' · Nhóm ' + c.esc(m.nhom) + ' · Tổ ' + c.esc(m.to) + '</small></div></div>' +
        '<div><strong>' + c.esc(label(l.key)) + '</strong><div>' + c.esc(subjectName(c, l)) + '</div>' +
        (l.key === 'short' ? '' : '<small>' + c.esc(mode[l.mode]) + '</small>') + '</div><div>' +
        '<div class="muted">' + c.esc(shiftName(c, x)) + '</div><div class="muted">Hướng dẫn · ' + c.esc(c.name(x.bs)) + '</div></div>' +
        (warning ? '<div class="note warn">' + warning + '</div>' : '') + '</div>' +
        '<div class="stack">' + reviewForm(c, l, !absent) +
        '<div class="between"><button type="button" class="small" data-direction="-1"' +
        (items.length === 1 ? ' disabled' : '') + '>‹ Trước</button><strong>' + (position + 1) + ' / ' + items.length +
        '</strong><button type="button" class="small" data-direction="1"' + (items.length === 1 ? ' disabled' : '') +
        '>Sau ›</button></div></div></div><div class="row">' +
        (!scoped ? '<button type="button" class="small" data-round-detail>Xem buổi</button>' : '') +
        (x.ngay === c.today ? '<button type="button" class="small" data-round-qr>Điểm danh</button>' : '') +
        showAll + '</div></section>';
      const form = host.querySelector('.soReview'), select = form.elements.result;
      const intent = form.querySelector('[data-intent]'), submit = form.querySelector('[type=submit]');
      const revise = () => ['xemlai', 'bosung', 'chua_lam'].includes(select.value);
      select.onchange = () => {
        submit.textContent = revise() ? 'Yêu cầu bổ sung' : 'Duyệt';
        if (intent) intent.textContent = revise() ? 'Quay lại' : 'Cần bổ sung';
      };
      if (intent) intent.onclick = () => {
        select.value = revise() ? (l.key === 'short' ? 'bu' : 'dat') : 'bosung';
        select.onchange();
        select.focus();
      };
      form.onsubmit = e => {
        e.preventDefault();
        const fix = revise();
        save('review', {id: l.id, version: l.version, status: fix ? 'revise' : 'approved',
          feedback: select.value}, fix ? 'Đã trả sinh viên bổ sung.' : 'Đã xác nhận hoạt động.');
      };
    }
    host.onclick = event => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-all')) return c.go('log');
      const l = items[position];
      if (b.hasAttribute('data-round-detail')) return c.go('log', l.shift, l.sv);
      if (b.hasAttribute('data-round-qr')) return c.go('attendance', l.shift);
      if (b.dataset.direction) {
        position = (position + Number(b.dataset.direction) + items.length) % items.length;
        draw();
        host.querySelector('[data-direction="' + b.dataset.direction + '"]').focus({preventScroll:true});
      }
    };
    panel.querySelectorAll('[data-so-review]').forEach(b => {
      b.onclick = () => {
        const index = items.findIndex(l => l.id === b.dataset.soReview);
        if (index < 0) return;
        position = index;
        draw();
        host.scrollIntoView({block: 'start'});
      };
    });
    draw();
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
    const showRound = !me && !c.dot.dong;
    const collapseDetails = showRound && !c.shiftId && !c.student && c.logs.some(l => l.status === 'pending');
    const render = details => (showRound ? '<div id="soRounds" aria-live="polite"></div>' : '') +
      (collapseDetails ? '<details class="panel"><summary>Tra cứu nhật ký theo sinh viên và buổi</summary>' +
        '<div class="stack">' + details + '</div></details>' : details);
    let html = '<section class="panel stack"><div class="row between"><h2>Nhật ký thực tập</h2>' +
      (sv ? '<button class="small" type="button" id="soXem">Xem chỉ tiêu</button>' : '') + '</div>' +
      '<div class="grid2">' + studentPicker(c, svs, sv) + choose + '</div></section>' + queue(c, svs, shifts);
    if (!shift) return render(html);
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
      (records.map((l, i) => record(c, l, i + 1, me && canSubmit, canReview)).join('') ||
      '<p class="muted">Chưa ghi hoạt động trong buổi này.</p>') + '</section>';
    return render(html);
  }

  let last = {};
  function render(c, tab) {
    const staff = c.role !== 'sv';
    const prev = last.uid === c.uid && last.dot === c.dot.id && last.today === c.today ? last : {};
    const shifts = c.shifts.filter(x => !x.huy && x.ngay <= c.today &&
      (c.role === 'admin' || (staff ? x.bs === c.uid : x.sv.includes(c.uid))))
      .sort((a, b) => b.ngay.localeCompare(a.ngay) || a.tu.localeCompare(b.tu));
    const svs = c.members.filter(m => m.role === 'sv' && (staff || m.uid === c.uid) &&
      (c.role !== 'bs' || c.shifts.some(x => !x.huy && x.bs === c.uid && x.sv.includes(m.uid))));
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
    if (tab === 'targets') bindMatrix(c, panel, svs, sv, save);
    const configForm = find('#soConfig');
    if (configForm) {
      find('#soDefaults').onclick = () => keys.forEach(k => { configForm.elements[k].value = defaults[k]; });
      configForm.onsubmit = e => {
        e.preventDefault();
        const targets = Object.fromEntries(keys.map(k => [k, configForm.elements[k].valueAsNumber]));
        save('targets', {targets, previous_targets: c.targets}, 'Đã lưu chỉ tiêu của đợt.');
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
    if (tab === 'log') rounds(c, panel, svs, shifts, sv, shift, save);
  }

  window.Y6So = {render, labels, defaults, stats};
})();
