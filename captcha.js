/* قدّاح: حماية الدخول بـ CAPTCHA (Cloudflare Turnstile).
   لا يفعل أي شيء ما دام SITE_KEY فارغاً، فيمكن رفعه قبل تفعيل الخيار في Supabase.
   مفتاح الموقع (Site key) ليس سراً، أما المفتاح السري فيوضع في لوحة Supabase فقط. */
(function () {
  'use strict';

  var SITE_KEY = '0x4AAAAAAGbpINwvgiTOdb6K';   // ضع هنا مفتاح الموقع من Cloudflare Turnstile عند التفعيل
  var SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

  var token = null, widgetId = null, loading = null;

  function enabled() { return !!SITE_KEY; }

  function load() {
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      if (window.turnstile) return resolve();
      var s = document.createElement('script');
      s.src = SRC; s.async = true; s.defer = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { loading = null; reject(new Error('captcha script failed')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  // يرسم الأداة داخل العنصر. ترجع true عند النجاح.
  function mount(el) {
    if (!enabled() || !el) return Promise.resolve(false);
    return load().then(function () {
      if (widgetId !== null) { try { window.turnstile.remove(widgetId); } catch (e) {} widgetId = null; }
      token = null;
      widgetId = window.turnstile.render(el, {
        sitekey: SITE_KEY,
        language: 'en',
        appearance: 'interaction-only',
        callback: function (t) { token = t; },
        'expired-callback': function () { token = null; },
        'error-callback': function () { token = null; }
      });
      return true;
    }).catch(function () { return false; });
  }

  // الرمز صالح لاستخدام واحد، فنعيد ضبط الأداة بعد كل محاولة
  function reset() {
    token = null;
    if (widgetId !== null && window.turnstile) { try { window.turnstile.reset(widgetId); } catch (e) {} }
  }

  function get() { return enabled() ? (token || undefined) : undefined; }

  window.QadahCaptcha = {
    enabled: enabled,
    mount: mount,
    reset: reset,
    token: get,
    // true عندما يكون CAPTCHA مفعّلاً ولم يكتمل التحقق بعد
    missing: function () { return enabled() && !token; },
    MESSAGE: 'أكمل خطوة التحقق أولاً ثم أعد المحاولة.',
    // يرسم الأداة داخل عنصر بهذا المعرّف متى توفر في الصفحة
    autoMount: function (id) {
      function go() { mount(document.getElementById(id)); }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    },
    // ترجمة خطأ التحقق القادم من Supabase
    isCaptchaError: function (msg) { return /captcha/i.test(String(msg || '')); }
  };
  // الخطاف الذي يتوقعه auth.js في المتجر
  window.qadahCaptchaToken = get;
  window.qadahCaptchaReset = reset;
})();
