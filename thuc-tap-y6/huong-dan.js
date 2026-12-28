/* Trang hướng dẫn ngày đầu cho sinh viên Y6. Chỉ quản trị viên soạn, dùng chung cho mọi đợt.
   Chỗ trong ngoặc vuông là phần khoa cần điền, chỉ quản trị viên thấy bản mẫu. */
(function () {
  'use strict';

  const SAMPLE = [
    {title: 'Chào mừng các em đến Khoa Cấp cứu', body:
      'Đây là khoa có nhiều trẻ bệnh nặng và công việc thay đổi rất nhanh. Các em đọc hết trang này trước ngày đầu tiên, chỗ nào chưa rõ thì hỏi lại bác sĩ phụ trách.'},
    {title: 'Trước ngày đầu tiên', body:
      '- Đăng nhập trang này bằng mã và mật khẩu được cấp, rồi đổi mật khẩu.\n- Mở thử mục Điểm danh trên điện thoại và cho phép dùng máy ảnh.\n- Xem mục Lịch học và trực để biết ngày trình bệnh án, chuyên đề, thi và đêm trực của mình.\n- Chuẩn bị: áo blouse, bảng tên, ống nghe, [vật dụng khác khoa yêu cầu].'},
    {title: 'Ngày đầu tiên', body:
      '- Có mặt lúc 7g tại [địa điểm tập trung].\n- Gặp [tên người đón sinh viên], số điện thoại [số điện thoại].\n- Để đồ cá nhân tại [chỗ để đồ], gửi xe tại [chỗ gửi xe].\n- Đi một vòng khoa để biết khu phân loại bệnh, khu hồi sức, khu theo dõi và lối thoát hiểm.'},
    {title: 'Giờ giấc', body:
      '- Thứ Hai đến thứ Sáu, từ 7g đến 16g tại khoa, trừ khi có lịch trình bệnh án, chuyên đề hoặc thi.\n- Trực đêm theo lịch, từ [giờ bắt đầu] đến [giờ kết thúc].\n- Xin nghỉ hoặc đổi trực: báo [người nhận báo] trước [thời hạn báo].'},
    {title: 'Mỗi ngày trên trang này', body:
      '- Buổi sáng quét mã QR tại khoa để điểm danh.\n- Làm xong một chỉ tiêu dưới giám sát thì mở Sổ chỉ tiêu, bấm Duyệt chỉ tiêu và đưa máy cho bác sĩ hoặc điều dưỡng ký ngay lúc đó.\n- Không ký thay, không nhờ người khác điểm danh hộ.'},
    {title: 'Khi tiếp xúc với bệnh nhi và gia đình', body:
      '- Giới thiệu mình là sinh viên và xin phép trước khi khám.\n- Rửa tay trước và sau mỗi lần khám.\n- Chỉ làm thủ thuật khi có bác sĩ hoặc điều dưỡng giám sát trực tiếp.\n- Không tự ý cho thuốc, không tự giải thích tiên lượng cho gia đình.\n- Thấy trẻ có dấu hiệu nặng thì gọi nhân viên của khoa ngay.\n- Không chụp ảnh, quay phim hoặc đăng thông tin bệnh nhi lên mạng.'},
    {title: 'Khi có sự cố', body:
      '- Bị kim đâm hoặc máu, dịch văng vào mắt, miệng: báo ngay [người nhận báo] và làm theo [quy trình của bệnh viện].\n- Không đăng nhập được hoặc quét mã không được: báo bác sĩ phụ trách để được ghi điểm danh.\n- Việc cần báo gấp: gọi [số điện thoại trực của khoa].'}
  ];

  function text(c, body, marks) {
    const inline = t => marks ? c.esc(t).replace(/\[[^\]]*\]/g, m => '<mark>' + m + '</mark>') : c.esc(t);
    let html = '', list = [];
    const flush = () => { if (list.length) html += '<ul>' + list.map(t => '<li>' + inline(t) + '</li>').join('') + '</ul>'; list = []; };
    for (const line of body.split('\n').map(t => t.trim())) {
      if (line.startsWith('- ')) { list.push(line.slice(2)); continue; }
      flush();
      if (line) html += '<p>' + inline(line) + '</p>';
    }
    flush();
    return html;
  }

  function render(c) {
    const admin = c.role === 'admin', saved = Array.isArray(c.guide) ? c.guide : null;
    const items = saved || (admin ? SAMPLE : []);
    const canEdit = admin && c.guide !== undefined;
    c.el.innerHTML = '<div class="stack" id="guide"><div class="between"><h2>Hướng dẫn cho sinh viên</h2><div class="row no-print">' +
      (items.length ? '<button type="button" data-print>In</button>' : '') + (canEdit ? '<button type="button" class="primary" data-edit>' + 'Sửa hướng dẫn' + '</button>' : '') + '</div></div>' +
      (admin && !saved ? '<p class="note warn no-print">Đây là bản mẫu, sinh viên chưa thấy. Chỗ tô vàng là phần khoa cần điền. Bấm “Sửa hướng dẫn” rồi lưu thì sinh viên mới xem được.</p>' : '') +
      (items.map(s => '<section class="panel guide-item"><h3>' + c.esc(s.title) + '</h3>' + text(c, s.body, admin) + '</section>').join('') ||
        '<p class="panel">Khoa chưa đăng hướng dẫn.</p>') + '</div>';
    const root = c.el.querySelector('#guide');
    if (items.length) root.querySelector('[data-print]').onclick = () => window.print();
    if (canEdit) root.querySelector('[data-edit]').onclick = () => edit(c, root, items);
  }

  function edit(c, root, items) {
    const field = s => '<fieldset class="stack" data-item><label>Tiêu đề<input data-title maxlength="120" value="' + c.esc(s.title) + '"></label>' +
      '<label>Nội dung<textarea data-body maxlength="4000" rows="' + Math.min(12, s.body.split('\n').length + 3) + '">' + c.esc(s.body) + '</textarea></label>' +
      '<div><button type="button" class="small danger" data-remove-item>Xóa mục này</button></div></fieldset>';
    root.innerHTML = '<form class="panel stack"><h2>Soạn hướng dẫn</h2><p class="muted">Dòng bắt đầu bằng dấu gạch ngang và một khoảng trắng sẽ thành gạch đầu dòng. Dùng chung cho mọi đợt.</p>' +
      '<div class="stack" data-items>' + items.map(field).join('') + '</div><div><button type="button" data-add-item>+ Thêm mục</button></div>' +
      '<p class="note warn" role="alert" hidden></p><div class="row"><button class="primary">Lưu cho sinh viên xem</button><button type="button" data-cancel>Hủy</button></div></form>';
    const form = root.querySelector('form'), box = form.querySelector('[data-items]'), error = form.querySelector('[role=alert]');
    const warn = t => { error.textContent = t; error.hidden = !t; };
    form.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-cancel')) return render(c);
      if (b.hasAttribute('data-remove-item')) b.closest('[data-item]').remove();
      if (b.hasAttribute('data-add-item')) {
        if (box.children.length >= 20) return warn('Tối đa 20 mục.');
        box.insertAdjacentHTML('beforeend', field({title: '', body: ''}));
        box.lastElementChild.querySelector('input').focus();
      }
    };
    form.onsubmit = e => {
      e.preventDefault();
      const guide = [...box.children].map(n => ({title: n.querySelector('[data-title]').value.trim(), body: n.querySelector('[data-body]').value.trim()}));
      if (!guide.length) return warn('Cần ít nhất một mục.');
      if (guide.some(s => !s.title || !s.body)) return warn('Mỗi mục cần có tiêu đề và nội dung.');
      const left = guide.map(s => s.title + ' ' + s.body).join(' ').match(/\[[^\]]*\]/g);
      if (left && !confirm('Còn ' + left.length + ' chỗ trong ngoặc vuông chưa điền, ví dụ ' + left[0] + '. Vẫn lưu cho sinh viên xem?')) return;
      warn('');
      c.run(async () => {
        // Giữ nguyên phần đang soạn nếu máy chủ chưa nhận.
        try { await c.api('guide', {guide}); }
        catch (err) { return warn(err.message); }
        await c.refresh('Đã lưu hướng dẫn cho sinh viên.');
      });
    };
  }

  window.Y6HuongDan = {render};
})();
