/* Qadah dashboard: الدول المسموحة لأرقام الزبائن (جدول phone_countries). المدير فقط (والقاعدة تفرض ذلك).
   QadahCountries.mount(el, sb);  QadahCountries.refresh(); */
(function () {
  'use strict';
  var sb, root, rows = [], busy = false;
  var BLOCKED = ['98', '963', '53', '850']; // لا تدعمها منصة واتساب للأعمال

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(q) { return root.querySelector(q); }
  function msg(t, bad) { var m = $('.cn-msg'); m.textContent = t || ''; m.style.color = bad ? '#b3261e' : '#1b6e3a'; }

  function box(r, field) {
    var off = r.iso === 'IQ' || (field === 'whatsapp_code' && BLOCKED.indexOf(r.dial) > -1);
    return '<input type="checkbox" data-iso="' + esc(r.iso) + '" data-f="' + field + '"' +
      (r[field] ? ' checked' : '') + (off ? ' disabled' : '') + '>';
  }
  function render() {
    $('.cn-list').innerHTML = '<table><thead><tr><th>الدولة</th><th>المفتاح</th><th>قبول الرقم</th><th>رمز واتساب</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td>' + esc(r.name_ar) + '</td><td dir="ltr">+' + esc(r.dial) + '</td><td>' + box(r, 'accept') + '</td><td>' +
          box(r, 'whatsapp_code') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  async function refresh() {
    var r = await sb.from('phone_countries').select('*').order('sort_order').order('name_ar');
    if (r.error) { msg('تعذّر تحميل الدول: ' + r.error.message, true); return; }
    rows = r.data; render();
  }
  async function toggle(el) {
    var row = rows.filter(function (x) { return x.iso === el.dataset.iso; })[0];
    if (!row || busy) { render(); return; }
    var patch = {}; patch[el.dataset.f] = el.checked;
    if (el.dataset.f === 'whatsapp_code' && el.checked) patch.accept = true;
    if (el.dataset.f === 'accept' && !el.checked) patch.whatsapp_code = false;
    busy = true;
    var r = await sb.from('phone_countries').update(patch).eq('iso', row.iso).select();
    busy = false;
    if (r.error || !r.data.length) { msg('لم يُحفظ: ' + (r.error ? r.error.message : 'لا توجد صلاحية'), true); }
    else msg('تم الحفظ: ' + row.name_ar);
    await refresh();
  }
  async function add(e) {
    e.preventDefault();
    var name = $('.cn-name').value.trim(), iso = $('.cn-iso').value.trim().toUpperCase(),
        dial = $('.cn-dial').value.replace(/[^0-9]/g, '').replace(/^00/, '');
    if (name.length < 2 || !/^[A-Z]{2}$/.test(iso) || !/^[1-9][0-9]{0,3}$/.test(dial)) {
      msg('اكتب اسم الدولة ورمزها بحرفين (مثل FR) ومفتاحها (مثل 33)', true); return;
    }
    var r = await sb.from('phone_countries').insert({ iso: iso, name_ar: name, dial: dial, accept: true, whatsapp_code: false });
    if (r.error) { msg(r.error.code === '23505' ? 'الدولة أو المفتاح موجود مسبقاً' : 'لم يُحفظ: ' + r.error.message, true); return; }
    e.target.reset(); msg('تمت الإضافة: ' + name + '. فعّل رمز واتساب إذا أردت.'); await refresh();
  }
  function mount(el, client) {
    sb = client; root = el;
    root.innerHTML = '<p class="hint">"قبول الرقم" يسمح بحفظه في حساب الزبون. "رمز واتساب" يسمح بالدخول بالهاتف، وكل رمز له كلفة تختلف حسب الدولة.</p>' +
      '<form class="toolbar cn-add" style="gap:8px;flex-wrap:wrap"><input class="cn-name" placeholder="اسم الدولة">' +
      '<input class="cn-iso" dir="ltr" maxlength="2" placeholder="FR" style="width:70px">' +
      '<input class="cn-dial" dir="ltr" maxlength="6" placeholder="+33" style="width:90px">' +
      '<button class="btn btn-primary" type="submit">+ إضافة دولة</button></form>' +
      '<div class="hint cn-msg" style="font-weight:700"></div><div class="tablewrap cn-list"></div>';
    $('.cn-add').addEventListener('submit', add);
    root.addEventListener('change', function (e) { if (e.target.dataset && e.target.dataset.iso) toggle(e.target); });
    refresh();
  }
  window.QadahCountries = { mount: mount, refresh: refresh };
})();
