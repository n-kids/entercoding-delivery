package __PACKAGE__;

// WEB_OVERLAY_SHELL_V1
// 미니창 "창틀"만 담당하는 네이티브 코드입니다.
// 창 안의 화면(배지, 품목, 버튼)은 GitHub Pages 의 overlay.html 이 그리므로
// 미니창 디자인·기능 수정은 APK 재설치 없이 웹 업로드만으로 반영됩니다.
// overlay.html 을 불러오지 못하면 기존 네이티브 미니창(fallback)으로 자동 전환합니다.

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentCallbacks;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.PixelFormat;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.WindowMetrics;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONObject;

public class WebOverlayController {
    public static final int SHELL_VERSION = 2;
    private static final String TAG = "NkWebOverlay";
    private static final String OVERLAY_URL = "https://n-kids.github.io/entercoding-delivery/overlay.html";
    private static final String LOCAL_OVERLAY_URL = "file:///android_asset/public/overlay.html";
    private static final String PREFS = "web_overlay_prefs";
    private static final long READY_TIMEOUT_MS = 8000L;
    private static final long LOCAL_READY_TIMEOUT_MS = 4000L;
    private static final long FAIL_COOLDOWN_MS = 30000L;

    private final Activity activity;
    private final Context appContext;
    private final WebView mainWebView;
    private final Runnable fallback;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final WindowManager windowManager;

    private WebView view;
    private WindowManager.LayoutParams lp;
    private volatile boolean showing = false;
    private volatile boolean ready = false;
    private volatile boolean failed = false;
    private volatile boolean usingLocalFallback = false;
    private volatile String pendingPayload = "{}";
    private volatile String naviUrl = "";
    private volatile String webNaviUrl = "";
    private volatile String pageVersion = "";
    private volatile long lastFailAt = 0L;
    private boolean callbacksRegistered = false;

    private final ComponentCallbacks configCallbacks = new ComponentCallbacks() {
        @Override
        public void onConfigurationChanged(Configuration newConfig) {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    if (lp != null) {
                        clamp();
                        relayout();
                    }
                }
            });
        }

        @Override
        public void onLowMemory() {}
    };

    // drag
    private volatile boolean dragArmed = false;
    private boolean dragMoved = false;
    private float downRawX, downRawY;
    private int downX, downY;

    private final Runnable readyTimeout = new Runnable() {
        @Override
        public void run() {
            if (!ready) {
                if (!usingLocalFallback) {
                    tryLocalFallback("응답 없음 (" + READY_TIMEOUT_MS + "ms)");
                } else {
                    fail("overlay.html 응답 없음 (" + LOCAL_READY_TIMEOUT_MS + "ms)");
                }
            }
        }
    };

    public WebOverlayController(Activity activity, WebView mainWebView, Runnable fallback) {
        this.activity = activity;
        this.appContext = activity.getApplicationContext();
        this.mainWebView = mainWebView;
        this.fallback = fallback;
        this.windowManager = (WindowManager) appContext.getSystemService(Context.WINDOW_SERVICE);
    }

    // ------------------------------------------------------------ public API
    public boolean isUsable() {
        return !failed || (System.currentTimeMillis() - lastFailAt >= FAIL_COOLDOWN_MS);
    }
    public boolean isShowing() { return showing; }
    public String getPageVersion() { return pageVersion; }

    /** 메인 스레드에서 호출 */
    public void show(String payload) {
        if (failed) {
            if (System.currentTimeMillis() - lastFailAt < FAIL_COOLDOWN_MS) return;
            failed = false;
        }
        setPayload(payload);
        if (!showing) {
            ensureView();
            if (usingLocalFallback && isNetworkConnected()) {
                reloadFromServer();
            } else if (view != null) {
                try {
                    view.getSettings().setCacheMode(isNetworkConnected() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);
                } catch (Exception ignored) {}
            }
            try {
                windowManager.addView(view, lp);
                showing = true;
                Log.d(TAG, "show (ready=" + ready + ")");
            } catch (Exception e) {
                fail("addView 실패: " + e);
                return;
            }
        }
        if (ready) render();
    }

    public void update(String payload) {
        setPayload(payload);
        if (showing && ready) render();
    }

    public void hide() {
        handler.removeCallbacks(readyTimeout);
        if (showing && view != null) {
            try { windowManager.removeView(view); } catch (Exception e) { Log.w(TAG, "removeView", e); }
        }
        showing = false;
    }

    public void reloadFromServer() {
        handler.post(new Runnable() {
            @Override
            public void run() {
                failed = false;
                if (view == null) return;
                if (!isNetworkConnected()) {
                    Log.d(TAG, "오프라인 상태라 미니창 새로고침 건너뜀");
                    return;
                }
                final Runnable doReload = new Runnable() {
                    @Override
                    public void run() {
                        if (view == null) return;
                        try {
                            view.getSettings().setCacheMode(WebSettings.LOAD_DEFAULT);
                        } catch (Exception ignored) {}
                        ready = false;
                        usingLocalFallback = false;
                        handler.removeCallbacks(readyTimeout);
                        handler.postDelayed(readyTimeout, READY_TIMEOUT_MS);
                        view.loadUrl(OVERLAY_URL + "?shell=" + SHELL_VERSION + "&nk_upd=" + System.currentTimeMillis());
                        Log.d(TAG, "미니창 서버 새로고침 시작");
                    }
                };
                if (ready && showing) {
                    try {
                        view.evaluateJavascript("(window.__nkCanReloadOverlay ? window.__nkCanReloadOverlay() : true)", value -> {
                            if ("false".equals(value)) {
                                Log.d(TAG, "미니창 메뉴/홀드 조작 중이라 새로고침 보류");
                                return;
                            }
                            doReload.run();
                        });
                        return;
                    } catch (Exception ignored) {}
                }
                doReload.run();
            }
        });
    }

    public void setCollapsed(boolean collapsed) {
        if (showing && ready) eval("window.nkSetCollapsed && window.nkSetCollapsed(" + collapsed + ");");
    }

    public void snapEdge(final String side) {
        handler.post(new Runnable() {
            @Override
            public void run() {
                if (lp == null) return;
                int leftX = dp(4);
                int rightX = Math.max(0, screenW() - lp.width - dp(4));
                if ("left".equalsIgnoreCase(side)) {
                    lp.x = leftX;
                } else if ("right".equalsIgnoreCase(side)) {
                    lp.x = rightX;
                } else {
                    boolean currentlyRight = (lp.x + lp.width / 2) > (screenW() / 2);
                    lp.x = currentlyRight ? leftX : rightX;
                }
                clamp();
                relayout();
                prefs().edit().putInt("x", lp.x).putInt("y", lp.y).apply();
            }
        });
    }

    public void destroy() {
        handler.removeCallbacksAndMessages(null);
        hide();
        if (callbacksRegistered) {
            try { appContext.unregisterComponentCallbacks(configCallbacks); } catch (Exception ignored) {}
            callbacksRegistered = false;
        }
        if (view != null) {
            try { view.removeJavascriptInterface("OverlayHost"); } catch (Exception ignored) {}
            try { view.loadUrl("about:blank"); } catch (Exception ignored) {}
            try { view.destroy(); } catch (Exception ignored) {}
            view = null;
        }
        ready = false;
        usingLocalFallback = false;
    }

    // ------------------------------------------------------------ internals
    private int dp(float v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, appContext.getResources().getDisplayMetrics());
    }
    private int screenW() { return appContext.getResources().getDisplayMetrics().widthPixels; }
    private int screenH() { return appContext.getResources().getDisplayMetrics().heightPixels; }
    private int verticalInsets() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && windowManager != null) {
                WindowMetrics metrics = windowManager.getCurrentWindowMetrics();
                Insets insets = metrics.getWindowInsets().getInsetsIgnoringVisibility(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                return Math.max(dp(48), insets.top + insets.bottom);
            }
        } catch (Exception ignored) {}
        return dp(48);
    }
    private SharedPreferences prefs() { return appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    private void setPayload(String payload) {
        pendingPayload = payload != null && payload.length() > 0 ? payload : "{}";
        try {
            JSONObject o = new JSONObject(pendingPayload);
            naviUrl = o.optString("naviUrl", "");
            webNaviUrl = o.optString("webNaviUrl", "");
        } catch (Exception e) {
            Log.w(TAG, "payload JSON 오류", e);
            pendingPayload = "{}";
        }
    }

    private void render() {
        eval("window.nkRender && window.nkRender(JSON.parse(" + JSONObject.quote(pendingPayload) + "));");
    }

    private void eval(final String js) {
        handler.post(new Runnable() {
            @Override
            public void run() {
                if (view != null) view.evaluateJavascript(js, null);
            }
        });
    }

    private void evalMain(final String js) {
        handler.post(new Runnable() {
            @Override
            public void run() {
                if (mainWebView != null) mainWebView.evaluateJavascript(js, null);
            }
        });
    }

    private boolean isNetworkConnected() {
        try {
            ConnectivityManager cm = (ConnectivityManager) appContext.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Network network = cm.getActiveNetwork();
                if (network == null) return false;
                NetworkCapabilities caps = cm.getNetworkCapabilities(network);
                return caps != null
                    && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                    && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
            }
            @SuppressWarnings("deprecation")
            NetworkInfo info = cm.getActiveNetworkInfo();
            return info != null && info.isConnected();
        } catch (Exception ignored) {
            return false;
        }
    }

    private void fail(String reason) {
        if (failed) return;
        failed = true;
        lastFailAt = System.currentTimeMillis();
        handler.removeCallbacks(readyTimeout);
        Log.w(TAG, "웹 미니창 사용 불가 → 기존 네이티브 미니창으로 전환: " + reason);
        handler.post(new Runnable() {
            @Override
            public void run() {
                boolean wasShowing = showing;
                destroy();
                if (wasShowing && fallback != null) fallback.run();
            }
        });
    }

    private void tryLocalFallback(String reason) {
        if (usingLocalFallback || failed || view == null) return;
        usingLocalFallback = true;
        Log.w(TAG, "원격 overlay.html 로드 실패 → 내장 자산으로 전환: " + reason);
        handler.removeCallbacks(readyTimeout);
        handler.postDelayed(readyTimeout, LOCAL_READY_TIMEOUT_MS);
        view.loadUrl(LOCAL_OVERLAY_URL + "?shell=" + SHELL_VERSION);
    }

    private void ensureView() {
        if (view != null) return;
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;
        lp = new WindowManager.LayoutParams(
            dp(208), dp(120), type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = prefs().getInt("x", screenW() - dp(208) - dp(4));
        lp.y = prefs().getInt("y", (int) (screenH() * 0.42f));
        clamp();

        view = new WebView(appContext);
        view.setBackgroundColor(Color.TRANSPARENT);
        view.setVerticalScrollBarEnabled(false);
        view.setHorizontalScrollBarEnabled(false);
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setTextZoom(100);
        s.setCacheMode(isNetworkConnected() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);
        view.addJavascriptInterface(new Bridge(), "OverlayHost");
        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                String url = req != null && req.getUrl() != null ? req.getUrl().toString() : "";
                if (url.startsWith(OVERLAY_URL) || url.startsWith(LOCAL_OVERLAY_URL) || "about:blank".equals(url)) {
                    return false;
                }
                Log.w(TAG, "허용되지 않은 오버레이 URL 차단: " + url);
                return true;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req != null && req.isForMainFrame() && !ready) {
                    final String reason = err != null ? err.getErrorCode() + " " + err.getDescription() : "";
                    if (!usingLocalFallback) {
                        handler.post(new Runnable() {
                            @Override
                            public void run() { tryLocalFallback(reason); }
                        });
                    } else {
                        fail("로드 오류 " + reason);
                    }
                }
            }

            @Override
            public void onReceivedHttpError(WebView v, WebResourceRequest req, WebResourceResponse errRes) {
                if (req != null && req.isForMainFrame() && !ready && errRes != null && errRes.getStatusCode() >= 400) {
                    final String reason = "HTTP " + errRes.getStatusCode();
                    if (!usingLocalFallback) {
                        handler.post(new Runnable() {
                            @Override
                            public void run() { tryLocalFallback(reason); }
                        });
                    } else {
                        fail("HTTP 오류 " + reason);
                    }
                }
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                Log.w(TAG, "오버레이 렌더러 종료 감지 → 안전 재생성");
                final boolean wasShowing = showing;
                final String savedPayload = pendingPayload;
                handler.post(new Runnable() {
                    @Override
                    public void run() {
                        destroy();
                        if (wasShowing && isUsable()) {
                            show(savedPayload);
                        } else if (wasShowing && fallback != null) {
                            fallback.run();
                        }
                    }
                });
                return true;
            }
        });
        view.setOnTouchListener(new View.OnTouchListener() {
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                return handleTouch(v, e);
            }
        });
        if (!callbacksRegistered) {
            try {
                appContext.registerComponentCallbacks(configCallbacks);
                callbacksRegistered = true;
            } catch (Exception ignored) {}
        }
        ready = false;
        usingLocalFallback = false;
        handler.removeCallbacks(readyTimeout);
        handler.postDelayed(readyTimeout, READY_TIMEOUT_MS);
        view.loadUrl(OVERLAY_URL + "?shell=" + SHELL_VERSION);
    }

    private void clamp() {
        if (lp == null) return;
        int maxX = Math.max(0, screenW() - lp.width);
        int maxY = Math.max(dp(24), screenH() - lp.height - dp(24));
        lp.x = Math.max(0, Math.min(lp.x, maxX));
        lp.y = Math.max(dp(24), Math.min(lp.y, maxY));
    }

    private void relayout() {
        if (showing && view != null) {
            try { windowManager.updateViewLayout(view, lp); } catch (Exception e) { Log.w(TAG, "updateViewLayout", e); }
        }
    }

    private boolean handleTouch(View v, MotionEvent e) {
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                dragArmed = false;
                dragMoved = false;
                downRawX = e.getRawX();
                downRawY = e.getRawY();
                downX = lp.x;
                downY = lp.y;
                return false;
            case MotionEvent.ACTION_MOVE:
                if (!dragArmed) return false;
                float dx = e.getRawX() - downRawX;
                float dy = e.getRawY() - downRawY;
                if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) dragMoved = true;
                if (dragMoved) {
                    lp.x = downX + (int) dx;
                    lp.y = downY + (int) dy;
                    clamp();
                    relayout();
                    return true;
                }
                return false;
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                boolean moved = dragArmed && dragMoved;
                dragArmed = false;
                if (moved) {
                    // 가장자리에 붙여서 지도를 덜 가리게
                    if (lp.x + lp.width / 2 > screenW() / 2) lp.x = screenW() - lp.width - dp(4);
                    else lp.x = dp(4);
                    clamp();
                    relayout();
                    prefs().edit().putInt("x", lp.x).putInt("y", lp.y).apply();
                    // 드래그 후 손을 뗄 때 버튼이 눌리지 않도록 WebView 에는 취소로 전달
                    MotionEvent cancel = MotionEvent.obtain(e);
                    cancel.setAction(MotionEvent.ACTION_CANCEL);
                    v.onTouchEvent(cancel);
                    cancel.recycle();
                    return true;
                }
                return false;
        }
        return false;
    }

    private static boolean isAllowedNaviUri(String rawUrl) {
        if (rawUrl == null || rawUrl.length() == 0) return false;
        try {
            Uri u = Uri.parse(rawUrl);
            String scheme = u.getScheme();
            if (scheme == null) return false;
            String s = scheme.toLowerCase();
            if ("nmap".equals(s) || "kakaomap".equals(s) || "tmap".equals(s) || "geo".equals(s)) {
                return true;
            }
            if ("https".equals(s) || "http".equals(s)) {
                String host = u.getHost();
                if (host == null) return false;
                String h = host.toLowerCase();
                return "map.naver.com".equals(h) || "m.map.naver.com".equals(h) || "naver.me".equals(h)
                    || "map.kakao.com".equals(h) || "m.map.kakao.com".equals(h) || "kko.to".equals(h) || "kko.kakao.com".equals(h)
                    || "apis.openapi.sk.com".equals(h) || "tmap.life".equals(h) || "www.tmap.co.kr".equals(h);
            }
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    private static String detectNaviApp(String url) {
        if (url == null) return "naver";
        String low = url.toLowerCase();
        if (low.startsWith("kakaomap:") || low.contains("map.kakao.com") || low.contains("kko.to") || low.contains("kko.kakao.com")) return "kakao";
        if (low.startsWith("tmap:") || low.contains("tmap.life") || low.contains("tmap.co.kr") || low.contains("apis.openapi.sk.com")) return "tmap";
        return "naver";
    }

    private static String packageForNaviScheme(String scheme) {
        if ("nmap".equals(scheme)) return "com.nhn.android.nmap";
        if ("kakaomap".equals(scheme)) return "net.daum.android.map";
        if ("tmap".equals(scheme)) return "com.skt.tmap.ku";
        return null;
    }

    private void launchUrlPair(String primaryUrl, String fallbackUrl) {
        try {
            if (isAllowedNaviUri(primaryUrl)) {
                Uri uri = Uri.parse(primaryUrl);
                Intent i = new Intent(Intent.ACTION_VIEW, uri);
                String pkg = packageForNaviScheme(uri.getScheme() != null ? uri.getScheme().toLowerCase() : "");
                if (pkg != null) i.setPackage(pkg);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                appContext.startActivity(i);
                return;
            }
        } catch (Exception e) {
            Log.w(TAG, "내비 앱 실행 실패, 대체 주소로 전환", e);
        }
        try {
            if (isAllowedNaviUri(fallbackUrl)) {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(fallbackUrl));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                appContext.startActivity(i);
            }
        } catch (Exception e) {
            Log.w(TAG, "웹 지도 실행 실패", e);
        }
    }

    private void launchNavi() {
        launchUrlPair(naviUrl, webNaviUrl);
    }

    private static boolean isAllowedMainFn(String fn) {
        return fn != null && fn.matches("onNativeOverlay[A-Za-z]{1,40}");
    }

    // overlay.html 에서 window.OverlayHost.* 로 호출
    private class Bridge {
        @JavascriptInterface
        public int getShellVersion() { return SHELL_VERSION; }

        @JavascriptInterface
        public void ready(final String version) {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    ready = true;
                    pageVersion = version != null ? version : "";
                    handler.removeCallbacks(readyTimeout);
                    if (view != null) {
                        try {
                            view.getSettings().setCacheMode(isNetworkConnected() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);
                        } catch (Exception ignored) {}
                    }
                    Log.d(TAG, "overlay.html ready v=" + pageVersion + (usingLocalFallback ? " (local)" : ""));
                    if (showing) render();
                }
            });
        }

        /** 창 크기를 웹 화면이 정함 → 크기·배치 변경도 웹 수정만으로 가능 */
        @JavascriptInterface
        public void setSize(final int wDp, final int hDp) {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    if (lp == null) return;
                    int maxH = Math.max(dp(120), screenH() - verticalInsets());
                    int w = dp(Math.max(80, Math.min(wDp, 360)));
                    int h = Math.min(maxH, dp(Math.max(24, Math.min(hDp, 640))));
                    if (w == lp.width && h == lp.height) return;
                    boolean rightEdge = lp.x + lp.width >= screenW() - dp(16);
                    if (rightEdge) lp.x = screenW() - w - dp(4);
                    lp.width = w;
                    lp.height = h;
                    clamp();
                    relayout();
                }
            });
        }

        @JavascriptInterface
        public void snapEdge(final String side) {
            WebOverlayController.this.snapEdge(side);
        }

        /** 드래그 손잡이(pointerdown)에서 호출 */
        @JavascriptInterface
        public void beginDrag() { dragArmed = true; }

        /** 메인 앱 화면의 window.onNativeOverlay* 함수 호출 (허용된 이름만, 타입 안전 JSON 직렬화) */
        @JavascriptInterface
        public void callMain(String fn, String jsonArg) {
            if (!isAllowedMainFn(fn)) { Log.w(TAG, "허용되지 않은 호출: " + fn); return; }
            String arg = "";
            if (jsonArg != null && jsonArg.length() > 0) {
                try {
                    new JSONArray("[" + jsonArg + "]").get(0);
                    arg = "JSON.parse(" + JSONObject.quote(jsonArg) + ")";
                } catch (Exception e) {
                    Log.w(TAG, "callMain 인자 오류: " + jsonArg);
                    return;
                }
            }
            evalMain("window." + fn + " && window." + fn + "(" + arg + ");");
        }

        @JavascriptInterface
        public void startNavi() {
            evalMain("window.onNativeOverlayStartNavi && window.onNativeOverlayStartNavi(false, 'naver');");
            handler.post(new Runnable() {
                @Override
                public void run() { launchNavi(); }
            });
        }

        @JavascriptInterface
        public void launchNaviUrl(final String appUrl, final String webUrl) {
            final String appHint = detectNaviApp(appUrl != null && !appUrl.isEmpty() ? appUrl : webUrl);
            evalMain("window.onNativeOverlayStartNavi && window.onNativeOverlayStartNavi(false, " + JSONObject.quote(appHint) + ");");
            handler.post(new Runnable() {
                @Override
                public void run() { launchUrlPair(appUrl, webUrl); }
            });
        }

        @JavascriptInterface
        public void callPhone(final String rawPhone) {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    String cleaned = rawPhone != null ? rawPhone.replaceAll("[^0-9+*#,]", "") : "";
                    if (cleaned.isEmpty()) return;
                    try {
                        Intent i = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + cleaned));
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        appContext.startActivity(i);
                    } catch (Exception e) {
                        Log.w(TAG, "전화 걸기 실패", e);
                    }
                }
            });
        }

        @JavascriptInterface
        public void sendSms(final String rawPhone, final String body) {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    String cleaned = rawPhone != null ? rawPhone.replaceAll("[^0-9+*#,]", "") : "";
                    if (cleaned.isEmpty()) return;
                    try {
                        Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + cleaned));
                        if (body != null && body.length() > 0) i.putExtra("sms_body", body);
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        appContext.startActivity(i);
                    } catch (Exception e) {
                        Log.w(TAG, "문자 앱 열기 실패", e);
                    }
                }
            });
        }

        @JavascriptInterface
        public void copyText(final String text) {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    if (text == null || text.isEmpty()) return;
                    try {
                        ClipboardManager cm = (ClipboardManager) appContext.getSystemService(Context.CLIPBOARD_SERVICE);
                        if (cm != null) {
                            cm.setPrimaryClip(ClipData.newPlainText("entercoding", text));
                            Toast.makeText(appContext, "주소가 복사되었습니다.", Toast.LENGTH_SHORT).show();
                        }
                    } catch (Exception e) {
                        Log.w(TAG, "클립보드 복사 실패", e);
                    }
                }
            });
        }

        @JavascriptInterface
        public void openApp() {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    Intent i = new Intent(appContext, activity.getClass());
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                    appContext.startActivity(i);
                    evalMain("window.onNativeOverlayOpenApp && window.onNativeOverlayOpenApp({silent:false});");
                }
            });
        }

        @JavascriptInterface
        public void close() {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    hide();
                    evalMain("window.onNativeOverlayClosed && window.onNativeOverlayClosed();");
                }
            });
        }

        @JavascriptInterface
        public void log(String msg) { Log.d(TAG, "page: " + msg); }
    }
}
