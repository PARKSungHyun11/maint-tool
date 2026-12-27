package com.parksunghyun.aircrafttimer;

import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.Display;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    /** Tablets and unfolded foldables rotate, like iPad; phones stay portrait. Android 16 already does this by itself. */
    private void allowRotation(Configuration config) {
        setRequestedOrientation(config.smallestScreenWidthDp >= 600 || largeDisplay()
            ? ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
    }

    /** The display itself: a portrait app on a large landscape screen gets a narrow strip, so its window looks like a phone. */
    private boolean largeDisplay() {
        Display.Mode mode = getWindowManager().getDefaultDisplay().getMode();
        int small = Math.min(mode.getPhysicalWidth(), mode.getPhysicalHeight()), large = Math.max(mode.getPhysicalWidth(), mode.getPhysicalHeight());
        // The shape matters too: a phone set to a lower resolution reports more dp than its window has.
        return large < small * 1.78f && small / getResources().getDisplayMetrics().density >= 600;
    }

    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        allowRotation(config); // folding and unfolding
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Reopened after Android ended the process: the old icon-shortcut choice must not override the last tab.
        if (savedInstanceState != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) getIntent().setData(null);
        super.onCreate(savedInstanceState);
        allowRotation(getResources().getConfiguration());
        // capacitor.config.json backgroundColor is the light page colour; use the light/dark resource so a dark device shows no light flash.
        // The layout uses fixed cells (keypad, dates, tabs); the system font size scaled text past them
        // (tab names cut to "NEF·M…", date hyphens over the year). Match iOS, whose web view ignores it too.
        bridge.getWebView().getSettings().setTextZoom(100);
        bridge.getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.page_background));
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            private boolean checkedCache;

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (checkedCache || !url.startsWith("https://localhost/")) return;
                checkedCache = true;
                // Older native builds registered the PWA worker, hiding updated bundled files.
                view.evaluateJavascript("(async()=>{if(!('serviceWorker' in navigator))return;"
                    + "const registrations=await navigator.serviceWorker.getRegistrations();"
                    + "const active=Boolean(navigator.serviceWorker.controller);"
                    + "await Promise.all(registrations.filter(r=>new URL(r.scope).origin===location.origin).map(r=>r.unregister()));"
                    + "if('caches' in window)await Promise.all((await caches.keys()).filter(k=>k.startsWith('maint-shell-')||/^maint-v[1-5](?:-|$)/.test(k)).map(k=>caches.delete(k)));"
                    + "if(active)location.reload();})().catch(()=>{})", null);
            }
        });
    }
}
