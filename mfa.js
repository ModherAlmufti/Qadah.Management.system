/* قدّاح: التحقق بخطوتين (TOTP)
   QadahMFA.ensure(sb,{offer})  بعد الدخول: يطلب الرمز إذا للحساب عامل مفعّل،
                                ويعرض التسجيل (مع "لاحقاً") إذا offer=true. يرجع false عند الإلغاء.
   QadahMFA.manage(sb)          إضافة جهاز احتياطي أو حذف جهاز.
   هذا الملف لا يفرض شيئاً على قاعدة البيانات. */
(function () {
  var pending = null;

  function node(tag, props, kids) {
    var n = document.createElement(tag);
    for (var k in (props || {})) n[k] = props[k];
    (kids || []).forEach(function (c) { if (c) n.append(c); });
    return n;
  }
  function button(text, primary, onclick) {
    var b = node('button', { type: 'button', textContent: text, onclick: onclick });
    b.style.cssText = 'font:inherit;font-weight:700;border-radius:10px;padding:10px 14px;cursor:pointer;border:1px solid #01183a;' +
      (primary ? 'background:#01183a;color:#fff' : 'background:#fff;color:#01183a');
    return b;
  }
  function dialog(title) {
    var back = node('div', { id: 'qmfa' });
    back.dir = 'rtl';
    back.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(1,24,58,.75);display:flex;align-items:center;justify-content:center;padding:16px';
    var box = node('div');
    box.style.cssText = 'background:#fffdfa;color:#24303c;border-radius:16px;padding:22px;width:100%;max-width:380px;max-height:92vh;overflow:auto;font-family:Tajawal,system-ui,sans-serif;text-align:center';
    var body = node('div'), msg = node('p');
    msg.style.cssText = 'color:#b23b34;font-weight:700;min-height:20px;margin:8px 0';
    box.append(node('h2', { textContent: title }), body, msg);
    back.append(box);
    document.body.append(back);
    return { body: body, error: function (t) { msg.textContent = t || ''; }, close: function () { back.remove(); } };
  }
  function codeInput(onEnter) {
    var i = node('input', { type: 'text', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 6, placeholder: '000000' });
    i.dir = 'ltr';
    i.style.cssText = 'font-size:22px;letter-spacing:6px;text-align:center;width:100%;box-sizing:border-box;padding:10px;border:1px solid #ccc;border-radius:10px;margin:10px 0';
    i.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } };
    return i;
  }
  function row(kids) {
    var r = node('div', {}, kids);
    r.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap';
    return r;
  }
  async function factors(sb) {
    var r = await sb.auth.mfa.listFactors();
    if (r.error) throw r.error;
    return (r.data.all || []).filter(function (f) { return f.factor_type === 'totp'; });
  }

  // يتحقق من رمز لعامل معيّن، ويعيد true عند النجاح
  async function verify(sb, ui, factorId, input, btn) {
    var code = input.value.replace(/\s/g, '');
    if (!/^\d{6}$/.test(code)) { ui.error('اكتب الرمز المكوّن من 6 أرقام'); return false; }
    btn.disabled = true; ui.error('');
    var r;
    try { r = await sb.auth.mfa.challengeAndVerify({ factorId: factorId, code: code }); }
    catch (e) { r = { error: e }; }
    btn.disabled = false;
    if (r.error) { ui.error('الرمز غير صحيح أو انتهت صلاحيته. جرّب الرمز الجديد.'); input.value = ''; input.focus(); return false; }
    return true;
  }

  function challenge(sb, list) {
    return new Promise(function (done) {
      var ui = dialog('رمز التحقق');
      var pick = node('select');
      list.forEach(function (f) { pick.append(node('option', { value: f.id, textContent: f.friendly_name || 'جهاز' })); });
      pick.style.cssText = 'width:100%;padding:8px;border-radius:10px';
      if (list.length < 2) pick.style.display = 'none';
      var go = async function () { if (await verify(sb, ui, pick.value, input, ok)) { ui.close(); done(true); } };
      var input = codeInput(go), ok = button('تأكيد', true, go);
      ui.body.append(node('p', { textContent: 'افتح تطبيق المصادقة واكتب رمز قدّاح.' }), pick, input,
        row([ok, button('خروج', false, function () { ui.close(); done(false); })]));
      input.focus();
    });
  }

  async function enroll(sb, skipText) {
    var ui = dialog('تفعيل التحقق بخطوتين');
    var factorId = null;
    try {
      // محاولات سابقة لم تكتمل
      for (var f of await factors(sb)) if (f.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: f.id });
    } catch (e) {}
    return new Promise(function (done) {
      var later = button(skipText, false, async function () {
        if (factorId) { try { await sb.auth.mfa.unenroll({ factorId: factorId }); } catch (e) {} }
        ui.close(); done(false);
      });
      var name = node('input', { type: 'text', maxLength: 30, placeholder: 'اسم الجهاز، مثلاً: هاتفي' });
      name.style.cssText = 'width:100%;box-sizing:border-box;padding:10px;border:1px solid #ccc;border-radius:10px;margin-bottom:10px';
      var start = button('إظهار رمز QR', true, async function () {
        start.disabled = true; ui.error('');
        var r = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'Qadah',
          friendlyName: name.value.trim() || ('جهاز ' + new Date().toISOString().slice(0, 19)) });
        if (r.error) { start.disabled = false; ui.error(r.error.message); return; }
        factorId = r.data.id;
        var qr = node('img', { src: r.data.totp.qr_code, alt: 'QR' });
        qr.style.cssText = 'width:200px;height:200px;background:#fff';
        var secret = node('code', { textContent: r.data.totp.secret });
        secret.dir = 'ltr'; secret.style.cssText = 'display:block;word-break:break-all;user-select:all;margin:6px 0';
        var go = async function () { if (await verify(sb, ui, factorId, input, ok)) { ui.close(); done(true); } };
        var input = codeInput(go), ok = button('تأكيد', true, go);
        ui.body.replaceChildren(node('p', { textContent: 'امسح الرمز بتطبيق المصادقة، ثم اكتب الأرقام الستة.' }), qr,
          node('p', { textContent: 'أو أدخل هذا المفتاح يدوياً (لا ترسله لأحد):' }), secret, input, row([ok, later]));
        input.focus();
      });
      ui.body.append(node('p', { textContent: 'تحتاج تطبيقاً مثل Google Authenticator أو Microsoft Authenticator.' }), name, row([start, later]));
    });
  }

  async function run(sb, opts) {
    var r = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (r.error) throw r.error;
    if (r.data.currentLevel === 'aal2') return true;
    if (r.data.nextLevel === 'aal2') {
      var list = (await factors(sb)).filter(function (f) { return f.status === 'verified'; });
      return challenge(sb, list);
    }
    if (opts.require) return enroll(sb, 'خروج');   // إلزامي للأدمن والمحرر
    if (opts.offer) await enroll(sb, 'لاحقاً');
    return true;
  }

  window.QadahMFA = {
    ensure: function (sb, opts) {
      if (!pending) pending = run(sb, opts || {})
        .catch(function (e) { console.error(e); alert('تعذّر فحص التحقق بخطوتين. أعد المحاولة.'); return false; })
        .finally(function () { pending = null; });
      return pending;
    },
    manage: async function (sb) {
      if (!(await this.ensure(sb))) return;
      var ui = dialog('التحقق بخطوتين');
      var list;
      try { list = (await factors(sb)).filter(function (f) { return f.status === 'verified'; }); }
      catch (e) { ui.error(e.message); list = []; }
      ui.body.append(node('p', { textContent: list.length ? 'الأجهزة المفعّلة:' : 'غير مفعّل على هذا الحساب.' }));
      list.forEach(function (f) {
        var del = button('حذف', false, async function () {
          if (!confirm('حذف هذا الجهاز من التحقق بخطوتين؟')) return;
          var r = await sb.auth.mfa.unenroll({ factorId: f.id });
          if (r.error) { ui.error(r.error.message); return; }
          await sb.auth.refreshSession();
          ui.close();
        });
        ui.body.append(row([node('b', { textContent: f.friendly_name || 'جهاز' }), del]));
      });
      var add = button(list.length ? 'إضافة جهاز احتياطي' : 'تفعيل', true, async function () { ui.close(); await enroll(sb, 'إلغاء'); });
      var r = row([add, button('إغلاق', false, ui.close)]);
      r.style.marginTop = '12px';
      ui.body.append(r);
    }
  };
})();
