/* قدّاح: نافذة "كلمة المرور وجلساتي"
   - تغيير كلمة المرور مع طلب كلمة المرور الحالية (updateUser + current_password)
   - بعد التغيير ينهي كل الجلسات القديمة (signOut بنطاق global)
   - زر "الخروج من كل الأجهزة"
   تُستخدم في اللوحة وبوابة المورّد: QadahAccount.open({ sb }) */
(function () {
  'use strict';

  var CSS = '' +
    '.qa-ov{position:fixed;inset:0;background:rgba(10,20,50,.45);z-index:400;display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.qa-box{background:#fffdf9;border-radius:16px;max-width:420px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.25);font-family:inherit;direction:rtl;overflow:hidden}' +
    '.qa-head{padding:16px 20px;border-bottom:1px solid #eee3d6;font-weight:700;font-size:17px;color:#0b1a3b}' +
    '.qa-body{padding:16px 20px}' +
    '.qa-body label{display:block;font-size:13px;margin:10px 0 4px;color:#5b5348}' +
    '.qa-body input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #d9cfc2;border-radius:10px;font:inherit;background:#fff}' +
    '.qa-msg{min-height:20px;margin-top:10px;font-size:13px;color:#a33}' +
    '.qa-msg.ok{color:#2a6b3a}' +
    '.qa-foot{padding:12px 20px 16px;display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between}' +
    '.qa-btn{border:1px solid #d9cfc2;background:#fff;color:#0b1a3b;border-radius:10px;padding:9px 14px;font:inherit;cursor:pointer}' +
    '.qa-btn.pri{background:#0b1a3b;color:#fff;border-color:#0b1a3b}' +
    '.qa-btn:disabled{opacity:.55;cursor:not-allowed}' +
    '.qa-link{background:none;border:0;color:#7a6d5e;text-decoration:underline;font:inherit;cursor:pointer;padding:6px 0}';

  function addCss() {
    if (document.getElementById('qa-css')) return;
    var st = document.createElement('style'); st.id = 'qa-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }
  function mk(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }

  // يحوّل أخطاء Supabase إلى عربي مفهوم
  function arErr(m) {
    m = String(m || '');
    if (/current.?password/i.test(m)) return 'كلمة المرور الحالية غير صحيحة.';
    if (/different from the old|same_password|should be different/i.test(m)) return 'كلمة المرور الجديدة يجب أن تختلف عن الحالية.';
    if (/pwned|leaked|compromised|weak|characters|password should/i.test(m)) return 'كلمة المرور الجديدة ضعيفة أو معروفة. اختر كلمة أقوى (12 حرفاً على الأقل، حروف وأرقام).';
    if (/reauth|nonce/i.test(m)) return 'انتهت جلستك. سجّل الخروج ثم ادخل من جديد وحاول مرة ثانية.';
    if (/rate.?limit|too many/i.test(m)) return 'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.';
    return m || 'تعذّر تغيير كلمة المرور.';
  }

  function checkNew(p, cur) {
    if (p.length < 12) return 'كلمة المرور لازم تكون 12 حرفاً على الأقل.';
    if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'لازم تحتوي على حرف إنجليزي ورقم واحد على الأقل.';
    if (p === cur) return 'كلمة المرور الجديدة يجب أن تختلف عن الحالية.';
    return '';
  }

  function open(opts) {
    var sb = opts && opts.sb;
    if (!sb) return;
    addCss();
    if (document.getElementById('qa-ov')) return;

    var ov = mk('div', { id: 'qa-ov', class: 'qa-ov' });
    var box = mk('div', { class: 'qa-box', role: 'dialog', 'aria-label': 'كلمة المرور' });
    box.appendChild(mk('div', { class: 'qa-head' }, 'كلمة المرور وجلساتي'));

    var body = mk('div', { class: 'qa-body' });
    var fCur = mk('input', { type: 'password', autocomplete: 'current-password', id: 'qa-cur' });
    var fNew = mk('input', { type: 'password', autocomplete: 'new-password', id: 'qa-new', placeholder: '12 حرفاً على الأقل، حروف إنجليزية وأرقام' });
    var fNew2 = mk('input', { type: 'password', autocomplete: 'new-password', id: 'qa-new2' });
    body.appendChild(mk('label', { for: 'qa-cur' }, 'كلمة المرور الحالية'));  body.appendChild(fCur);
    body.appendChild(mk('label', { for: 'qa-new' }, 'كلمة المرور الجديدة'));  body.appendChild(fNew);
    body.appendChild(mk('label', { for: 'qa-new2' }, 'تأكيد كلمة المرور الجديدة')); body.appendChild(fNew2);
    var msg = mk('div', { class: 'qa-msg', 'aria-live': 'polite' });
    body.appendChild(msg);
    box.appendChild(body);

    var foot = mk('div', { class: 'qa-foot' });
    var save = mk('button', { type: 'button', class: 'qa-btn pri' }, 'حفظ كلمة المرور');
    var close = mk('button', { type: 'button', class: 'qa-btn' }, 'إغلاق');
    var all = mk('button', { type: 'button', class: 'qa-link' }, 'تسجيل الخروج من كل الأجهزة');
    foot.appendChild(save); foot.appendChild(close); foot.appendChild(all);
    box.appendChild(foot);
    ov.appendChild(box); document.body.appendChild(ov);
    fCur.focus();

    function say(t, ok) { msg.textContent = t; msg.className = 'qa-msg' + (ok ? ' ok' : ''); }
    function done() { if (ov.parentNode) ov.parentNode.removeChild(ov); }
    close.onclick = done;
    ov.addEventListener('click', function (e) { if (e.target === ov) done(); });

    async function endAllSessions(text) {
      say(text, true);
      try { await sb.auth.signOut({ scope: 'global' }); } catch (e) {}
      setTimeout(function () { location.reload(); }, 1600);
    }

    all.onclick = async function () {
      if (!window.confirm('سيُسجَّل خروجك من كل الأجهزة والمتصفحات، بما فيها هذا. هل تريد المتابعة؟')) return;
      save.disabled = all.disabled = true;
      await endAllSessions('جارٍ تسجيل الخروج من كل الأجهزة...');
    };

    save.onclick = async function () {
      var cur = fCur.value, p1 = fNew.value, p2 = fNew2.value;
      if (!cur) return say('اكتب كلمة المرور الحالية.');
      var bad = checkNew(p1, cur); if (bad) return say(bad);
      if (p1 !== p2) return say('كلمتا المرور الجديدتان غير متطابقتين.');
      save.disabled = true; say('جارٍ الحفظ...', true);
      var res = await sb.auth.updateUser({ password: p1, current_password: cur });
      if (res.error) { save.disabled = false; return say(arErr(res.error.message)); }
      // الجلسات القديمة (refresh و access) تبقى صالحة بعد التغيير، فننهيها كلها
      await endAllSessions('تم تغيير كلمة المرور. سجّل الدخول من جديد بكلمتك الجديدة.');
    };

    ov.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') done();
      if (e.key === 'Enter' && e.target && e.target.id === 'qa-new2') save.onclick();
    });
  }

  window.QadahAccount = { open: open, _arErr: arErr, _checkNew: checkNew };
})();
