package ch.einkaufsplaner.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.AtomicFile;
import android.util.LruCache;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import javax.net.ssl.HttpsURLConnection;

public final class MainActivity extends Activity {
    private static final String HOST = "einkaufsplaner.local";
    private static final String ORIGIN = "https://" + HOST;
    private static final int MAX_IMAGE_BYTES = 2 * 1024 * 1024;
    private static final int MAX_IMAGE_DIMENSION = 4096;
    private static final int MAX_IMAGE_PIXELS = 10_000_000;
    private static final int IMAGE_CACHE_BYTES = 8 * 1024 * 1024;
    private static final long IMAGE_CACHE_MS = 30 * 60 * 1000;
    private static final int IMAGE_TIMEOUT_MS = 4000;
    private static final int IMAGE_DEADLINE_MS = 9000;
    private final ExecutorService[] workers = new ExecutorService[3];
    private final ShopCatalog[] catalogs = new ShopCatalog[3];
    private final Future<?>[] active = new Future<?>[3];
    private final LruCache<String, ProductImage> images = new LruCache<String, ProductImage>(IMAGE_CACHE_BYTES) {
        @Override
        protected int sizeOf(String key, ProductImage image) {
            return image.data.length + 2 * key.length() + 128;
        }
    };
    private WebView web;
    private AtomicFile state;
    private long generation;

    @Override
    public void onCreate(Bundle saved) {
        super.onCreate(saved);
        int background = Color.rgb(17, 15, 24);
        getWindow().setStatusBarColor(background);
        getWindow().setNavigationBarColor(background);
        state = new AtomicFile(new File(getFilesDir(), "shopping-list.json"));
        for (int i = 0; i < workers.length; i++) {
            workers[i] = Executors.newSingleThreadExecutor();
            catalogs[i] = new ShopCatalog();
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(background);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        web = new WebView(this);
        web.setBackgroundColor(background);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.addJavascriptInterface(new Phone(), "Phone");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().equals(ORIGIN + "/index.html");
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && HOST.equals(uri.getEncodedAuthority())
                    && "/product-image".equals(uri.getEncodedPath()) && !request.isForMainFrame()
                    && "GET".equals(request.getMethod())) {
                    return productImage(uri.getQueryParameter("url"));
                }
                String url = uri.toString();
                String file = url.startsWith(ORIGIN + "/") ? url.substring(ORIGIN.length() + 1) : "";
                String type;
                switch (file) {
                    case "index.html": type = "text/html"; break;
                    case "style.css": type = "text/css"; break;
                    case "model.js":
                    case "app.js": type = "application/javascript"; break;
                    default: return missing();
                }
                try {
                    return new WebResourceResponse(type, "UTF-8", getAssets().open(file));
                } catch (IOException unavailable) {
                    return missing();
                }
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        root.requestApplyInsets();
        web.loadUrl(ORIGIN + "/index.html");
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null,
            new ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse productImage(String link) {
        if (link == null || link.length() > 2048) return missing();
        try {
            URI uri = new URI(link);
            if (!isProductImage(uri)) return missing();
            ProductImage image = images.get(link);
            if (image == null || SystemClock.elapsedRealtime() - image.loadedAt > IMAGE_CACHE_MS) {
                image = downloadImage(uri);
                if (image == null) return missing();
                images.put(link, image);
            }
            return new WebResourceResponse(image.contentType, null, 200, "OK",
                Collections.singletonMap("X-Content-Type-Options", "nosniff"),
                new ByteArrayInputStream(image.data));
        } catch (IOException | URISyntaxException | IllegalArgumentException invalid) {
            return missing();
        }
    }

    private static boolean isProductImage(URI uri) {
        if (uri.toString().length() > 2048 || !"https".equals(uri.getScheme())
            || uri.getUserInfo() != null || uri.getFragment() != null
            || (uri.getPort() != -1 && uri.getPort() != 443)) return false;
        String path = uri.getPath();
        if (path == null || path.contains("//") || path.contains("/.") || path.contains("\\") || path.contains("%")) {
            return false;
        }
        String host = uri.getHost();
        return ("sortiment.lidl.ch".equals(host) && path.startsWith("/media/catalog/product/"))
            || ("www.coop.ch".equals(host) && path.startsWith("/img/produkte/"))
            || ("image.migros.ch".equals(host) && path.startsWith("/d/"));
    }

    private static ProductImage downloadImage(URI uri) throws IOException, URISyntaxException {
        long deadline = SystemClock.elapsedRealtime() + IMAGE_DEADLINE_MS;
        for (int redirect = 0; redirect <= 2; redirect++) {
            int timeout = (int) Math.min(IMAGE_TIMEOUT_MS, deadline - SystemClock.elapsedRealtime());
            if (timeout <= 0) return null;
            HttpsURLConnection connection = (HttpsURLConnection) uri.toURL().openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(timeout);
            connection.setReadTimeout(timeout);
            connection.setRequestProperty("Accept", "image/jpeg,image/png,image/webp");
            connection.setRequestProperty("User-Agent", "Einkaufsplaner");
            try {
                int code = connection.getResponseCode();
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    String location = connection.getHeaderField("Location");
                    if (location == null || location.length() > 2048) return null;
                    URI next = uri.resolve(new URI(location));
                    if (!uri.getHost().equals(next.getHost()) || !isProductImage(next)) return null;
                    uri = next;
                    continue;
                }
                if (code != 200 || connection.getContentLength() > MAX_IMAGE_BYTES) return null;
                try (InputStream stream = connection.getInputStream();
                     ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
                    byte[] chunk = new byte[8192];
                    for (int count; (count = stream.read(chunk)) != -1;) {
                        if (SystemClock.elapsedRealtime() > deadline || buffer.size() + count > MAX_IMAGE_BYTES) return null;
                        buffer.write(chunk, 0, count);
                    }
                    return rasterImage(buffer.toByteArray());
                }
            } finally {
                connection.disconnect();
            }
        }
        return null;
    }

    private static ProductImage rasterImage(byte[] data) {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(data, 0, data.length, bounds);
        if (bounds.outWidth <= 0 || bounds.outWidth > MAX_IMAGE_DIMENSION
            || bounds.outHeight <= 0 || bounds.outHeight > MAX_IMAGE_DIMENSION
            || bounds.outWidth * bounds.outHeight > MAX_IMAGE_PIXELS) return null;
        String mime = bounds.outMimeType;
        return "image/jpeg".equals(mime) || "image/png".equals(mime) || "image/webp".equals(mime)
            ? new ProductImage(data, mime) : null;
    }

    private static final class ProductImage {
        final byte[] data;
        final String contentType;
        final long loadedAt = SystemClock.elapsedRealtime();

        ProductImage(byte[] data, String contentType) {
            this.data = data;
            this.contentType = contentType;
        }
    }

    @Override
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript("window.handleAndroidBack && window.handleAndroidBack()", result -> {
            if (!"true".equals(result)) finish();
        });
    }

    private void cancel() {
        generation++;
        for (int i = 0; i < active.length; i++) {
            if (active[i] != null) active[i].cancel(true);
            active[i] = null;
        }
    }

    @Override
    protected void onDestroy() {
        cancel();
        for (ExecutorService worker : workers) worker.shutdownNow();
        images.evictAll();
        if (web != null) {
            web.removeJavascriptInterface("Phone");
            ((ViewGroup) web.getParent()).removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    private final class Phone {
        @JavascriptInterface
        public String load() {
            synchronized (state) {
                try {
                    return new String(state.readFully(), StandardCharsets.UTF_8);
                } catch (IOException unavailable) {
                    return "";
                }
            }
        }

        @JavascriptInterface
        public boolean save(String value) {
            synchronized (state) {
                FileOutputStream stream = null;
                try {
                    stream = state.startWrite();
                    stream.write(value.getBytes(StandardCharsets.UTF_8));
                    state.finishWrite(stream);
                    return true;
                } catch (IOException unavailable) {
                    if (stream != null) state.failWrite(stream);
                    return false;
                }
            }
        }

        @JavascriptInterface
        public void fetch(int shop, String query, boolean extended, String ticket) {
            if (shop < 0 || shop >= workers.length || query == null || query.trim().length() < 2
                || query.length() > 100 || ticket == null || !ticket.matches("[0-9]+")) return;
            runOnUiThread(() -> {
                if (web == null) return;
                long current = generation;
                active[shop] = workers[shop].submit(() -> {
                    String response;
                    try {
                        response = catalogs[shop].search(shop, query, extended).toString();
                    } catch (JSONException impossible) {
                        response = "{\"status\":\"error\",\"rows\":[]}";
                    }
                    String json = JSONObject.quote(response);
                    runOnUiThread(() -> {
                        if (web != null && current == generation) {
                            active[shop] = null;
                            web.evaluateJavascript("window.shopResult(" + ticket + ",JSON.parse(" + json + "))", null);
                        }
                    });
                });
            });
        }

        @JavascriptInterface
        public void cancelSearch() {
            runOnUiThread(() -> { if (web != null) cancel(); });
        }

        @JavascriptInterface
        public void open(String link) {
            if (link == null || !ShopCatalog.isShopLink(link)) return;
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(link)));
                } catch (ActivityNotFoundException unavailable) {
                    Toast.makeText(MainActivity.this, "Kein Browser verfügbar.", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void keepAwake(boolean enabled) {
            runOnUiThread(() -> { if (web != null) web.setKeepScreenOn(enabled); });
        }
    }
}
