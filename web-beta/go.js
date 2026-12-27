// join.html / install.html: one link = one Google screen. Opens it at once; the button is only seen if the browser blocks that.
(() => {
  const ua = navigator.userAgent, install = /install/.test(location.pathname), $ = id => document.getElementById(id);
  const go = (text, label, url, auto) => { $("text").textContent = text; $("open").textContent = label; $("open").href = url; if (auto) location.replace(url); };
  if (/iphone|ipad|ipod/i.test(ua)) return go("Android 전용 테스트입니다. iPhone은 App Store에서 바로 받을 수 있어요.", "App Store 열기", "https://apps.apple.com/app/id6844499552");
  if (!/android/i.test(ua)) return go("Android 휴대폰에서 이 링크를 열어 주세요.", "PC에서 계속", target());
  // Chrome already has the phone's Google account; chat apps and Samsung Internet usually do not, and Google may refuse sign-in there.
  const other = /KAKAOTALK|NAVER\(|DaumApps|Instagram|FBAN|FBAV|\bLine\/|; wv\)|SamsungBrowser/i.test(ua), url = target();
  go(install ? "‘테스터 되기’를 누른 뒤 Google Play에서 설치하세요." : "‘그룹 참여’를 눌러 주세요.", install ? "앱 설치 화면 열기" : "그룹 가입 화면 열기",
    other ? `intent://${url.slice(8)}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end` : url, true);
  function target() {
    return "https://accounts.google.com/AccountChooser?continue=" + encodeURIComponent(install
      ? "https://play.google.com/apps/testing/com.parksunghyun.aircrafttimer" : "https://groups.google.com/g/aircraft-timer-testers");
  }
})();
