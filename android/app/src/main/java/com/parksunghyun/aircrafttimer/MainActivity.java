package com.parksunghyun.aircrafttimer;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // capacitor.config.json backgroundColor is the light page colour; use the light/dark resource so a dark device shows no light flash.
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
