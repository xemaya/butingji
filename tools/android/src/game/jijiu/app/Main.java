package game.jijiu.app;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** 只做一件事：把包里的网页游戏全屏横着放出来。游戏逻辑都在 assets/www，不写在这里。 */
public class Main extends Activity {
  // 谷歌专门留给“包内网页”用的域名，不会真的连出去
  static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
  static final Map<String, String> MIME = new HashMap<>();
  static {
    String[] m = { "html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json", "webp", "image/webp", "png", "image/png", "jpg", "image/jpeg", "svg", "image/svg+xml", "woff2", "font/woff2", "mp3", "audio/mpeg" };
    for (int i = 0; i < m.length; i += 2) MIME.put(m[i], m[i + 1]);
  }
  WebView web;
  long backAt;
  String inset = "0,0,0,0";

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    try { open(); } catch (RuntimeException e) { // 手机里没有系统网页组件，或正在更新
      Toast.makeText(this, "打不开系统网页组件，请更新 Android System WebView 后再试", Toast.LENGTH_LONG).show();
      finish();
    }
  }

  void open() {
    web = new WebView(this);
    web.setBackgroundColor(Color.rgb(12, 20, 19));
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    web.setHapticFeedbackEnabled(false);
    web.setOnLongClickListener(v -> true); // 长按是游戏动作，不要弹选字菜单
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true); // 成绩和开关存在这里
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100); // 不跟系统字号走，免得撑破界面
    s.setUseWideViewPort(true);
    s.setLoadWithOverviewMode(true);
    s.setSupportZoom(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    boolean preview = getPackageName().equals("game.jijiu.eight");
    WebView.setWebContentsDebuggingEnabled(false);
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage msg) {
        String line = msg.message();
        if (preview && line != null && line.startsWith("JH_FRAME ") && line.length() < 380) {
          android.util.Log.i("JHFrame", line.substring(9));
          return true;
        }
        return super.onConsoleMessage(msg);
      }
    });
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
        return HOST.equals(q.getUrl().getHost()) ? asset(q.getUrl().getPath()) : null;
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
        return !HOST.equals(q.getUrl().getHost()); // 不往外跳
      }
      @Override public void onPageFinished(WebView v, String u) { tell(); }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { // 显存不够被系统杀掉时，重开一次，不闪退
        web = null; recreate(); return true;
      }
    });
    web.setOnApplyWindowInsetsListener((v, i) -> { cut(i); return i; });
    setContentView(web);
    full();
    boolean lab = preview && getIntent().getBooleanExtra("sampleGameFrames", false);
    if (lab) {
      try (InputStream ignored = getAssets().open("www/lab.html")) { web.loadUrl("https://" + HOST + "/lab.html?bench"); return; }
      catch (IOException ignored) { /* No test runner in the playable build. */ }
    }
    web.loadUrl(HOME);
  }

  WebResourceResponse asset(String path) {
    if (path == null || path.equals("/")) path = "/index.html";
    Map<String, String> h = new HashMap<>();
    try {
      InputStream in = getAssets().open("www" + path);
      h.put("Content-Length", String.valueOf(in.available())); // 加载进度要用
      h.put("Cache-Control", "no-cache");
      String t = MIME.get(path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT));
      if (t == null) t = "application/octet-stream";
      boolean txt = t.startsWith("text/") || t.equals("application/json");
      return new WebResourceResponse(t, txt ? "utf-8" : null, 200, "OK", h, in);
    } catch (IOException e) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }
  }

  /** 挖孔屏的边距，换成网页的像素告诉游戏 */
  void cut(WindowInsets i) {
    if (Build.VERSION.SDK_INT < 28) return;
    DisplayCutout c = i.getDisplayCutout();
    float d = getResources().getDisplayMetrics().density;
    inset = c == null ? "0,0,0,0" : Math.round(c.getSafeInsetTop() / d) + "," + Math.round(c.getSafeInsetRight() / d) + "," + Math.round(c.getSafeInsetBottom() / d) + "," + Math.round(c.getSafeInsetLeft() / d);
    tell();
  }
  void tell() { if (web != null) web.evaluateJavascript("window.APP&&APP.inset(" + inset + ")", null); }

  @SuppressWarnings("deprecation")
  void full() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController c = getWindow().getDecorView().getWindowInsetsController();
      if (c == null) return;
      c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      c.hide(WindowInsets.Type.systemBars());
    } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
      | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) full(); }
  @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
  @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
  @Override protected void onDestroy() { if (web != null) { web.destroy(); web = null; } super.onDestroy(); }

  /** 返回键先交给游戏：开修时是暂停，选关页是回主界面。游戏不用时，连按两次才退出 */
  @SuppressWarnings("deprecation")
  @Override public void onBackPressed() {
    if (web == null) { finish(); return; }
    web.evaluateJavascript("!!(window.APP&&APP.back())", r -> {
      if ("true".equals(r)) return;
      long t = System.currentTimeMillis();
      if (t - backAt < 2000) finish(); else { backAt = t; Toast.makeText(this, "再按一次退出", Toast.LENGTH_SHORT).show(); }
    });
  }
}
