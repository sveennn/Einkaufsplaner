package ch.einkaufsplaner.app;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;

import javax.net.ssl.HttpsURLConnection;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class ShopCatalog {
    private static final String LIDL = "sortiment.lidl.ch";
    private static final String COOP = "www.coop.ch";
    private static final String MIGROS = "migipedia.migros.ch";
    private static final String MIGROS_IMAGES = "image.migros.ch";
    private static final int PAGES = 3;
    private static final int MAX_BYTES = 3_000_000;
    private static final Pattern VARIABLE = Pattern.compile(
        "(?i)\\b(?:ca\\.?|ungefähr|circa|tagespreis|variabel|per\\s+kg|pro\\s+kg)\\b");
    private static final Pattern RESTRICTION = Pattern.compile(
        "(?i)\\b(?:lidl plus|mit (?:der |deiner )?karte|supercard|coupon|cumulus|ab\\s+\\d+\\s*(?:stück|stk\\.?|pack)|mindestens\\s+\\d+|\\d\\s*für\\s*\\d)\\b");
    private static final Pattern MIGROS_PRODUCT = Pattern.compile("\\{\"id\":\"[0-9]+\",\"name\":");

    JSONObject search(int shop, String term, boolean extended) throws JSONException {
        JSONArray products = new JSONArray();
        String status = "ok";
        String source = shop == 0 ? "Lidl Sortiment" : shop == 1 ? "Coop Online" : "Migros Migipedia";
        try {
            String query = URLEncoder.encode(term, "UTF-8").replace("+", "%20");
            if (shop == 0) searchLidl(query, products, extended);
            else if (shop == 1) searchCoop(query, products, extended);
            else if (shop == 2) searchMigros(query, products, extended);
            else status = "error";
        } catch (HttpFailure failure) {
            status = failure.code == 429 ? "limited"
                : failure.code == 403 || failure.code == 401 ? "blocked" : "error";
        } catch (IOException failure) {
            status = "network";
        } catch (InterruptedException cancelled) {
            Thread.currentThread().interrupt();
            status = "cancelled";
        } catch (Exception failure) {
            status = "error";
        }
        return new JSONObject().put("rows", products).put("status", status).put("source", source);
    }

    private void searchLidl(String query, JSONArray rows, boolean extended)
        throws IOException, JSONException, InterruptedException {
        URL url = new URL("https://" + LIDL + "/de/catalogsearch/result/?q=" + query);
        Set<String> pages = new HashSet<>();
        for (int p = 0; p < (extended ? PAGES : 1); p++) {
            if (!pages.add(url.toString())) break;
            Document doc = html(url);
            Elements cards = doc.select(".product-item-info");
            if (p == 0 && cards.isEmpty() && doc.selectFirst("form#search_mini_form") == null) {
                throw new JSONException("Lidl search markup");
            }
            for (Element card : cards) {
                Element link = card.selectFirst("a.product-item-link");
                Element name = card.selectFirst(".product-item-name");
                Element price = card.selectFirst(".pricefield__price[itemprop=price]");
                if (link == null || name == null || price == null) continue;
                String sourceUrl = link.absUrl("href");
                if (!isShopLink(sourceUrl)) continue;
                String size = selectedText(card, ".pricefield__footer").split("\\|", 2)[0]
                    .replaceFirst("(?i)^pro\\s+", "").trim();
                String detail = selectedText(card, ".product-item-description");
                String badge = selectedText(card, ".pricefield__badges");
                if (!selectedText(card, ".pricefield__price-currency").equals("CHF")) continue;
                if (card.selectFirst(".pricefield__badge--lidl-plus") != null
                    || RESTRICTION.matcher(badge + " " + size).find()) continue;
                String key = sourceUrl.replaceFirst("^.*/catalog/product/view/id/(\\d+)/.*$", "$1");
                if (key.equals(sourceUrl)) key = sourceUrl.replaceFirst("^.*/([^/]+)/?$", "$1");
                String image = cardImage(card, ".product-item-photo img", LIDL, "/media/catalog/product/");
                add(rows, key, name.text(), size, price.attr("content"), sourceUrl, image, detail, "",
                    VARIABLE.matcher(size).find() || size.isEmpty(), false, card.selectFirst(".pricefield__old-price") != null);
            }
            Element next = doc.selectFirst(".pages-item-next a[href]");
            if (next == null) break;
            url = new URL(next.absUrl("href"));
            if (!isHttpsHost(url, LIDL) || !url.getPath().startsWith("/de/")) break;
        }
    }

    private void searchCoop(String query, JSONArray rows, boolean extended)
        throws IOException, JSONException, InterruptedException {
        for (int p = 0; p < (extended ? PAGES : 1); p++) {
            URL url = new URL("https://" + COOP + "/rest/v2/coopathome/products/search/" + query
                + "?currentPage=" + p + "&pageSize=24&query=availableOnline:false&language=de");
            JSONObject result = new JSONObject(download(url, "application/json").value);
            JSONArray products = result.getJSONArray("products");
            for (int i = 0; i < products.length(); i++) {
                JSONObject item = products.getJSONObject(i);
                boolean weighed = item.optString("salesUnit").equals("KGM");
                JSONObject price = item.optJSONObject(weighed ? "basePrice" : "price");
                String code = item.optString("code");
                if (!code.matches("[0-9]{4,18}") || price == null || !price.optString("currencyIso").equals("CHF")
                    || !item.optBoolean("available") || (!weighed && item.optBoolean("variableAmount"))
                    || item.optBoolean("onlyOnlinePromotion") || item.optBoolean("multipackActive")) continue;
                JSONArray conditions = item.optJSONArray("conditionalPromotionCodes");
                if (conditions != null && conditions.length() > 0) continue;
                String size = weighed ? (item.optString("baseCapacity") + " " + item.optString("basePriceUnit")).trim()
                    : (item.optString("content") + " " + item.optString("contentUnit")).trim();
                if (weighed && !size.matches("\\d+(?:[.,]\\d+)? (?:g|kg)")) continue;
                if (size.isEmpty() && item.optString("salesUnit").equals("PCE")) size = "1 Stück";
                String title = item.optString("title");
                String category = item.optString("categoryPathForTracking");
                add(rows, code, title, size, price.optString("value"), coopLink(category, title, code),
                    coopImage(item), item.optString("originText"), category, false, weighed, item.optBoolean("hasPromotion"));
            }
            JSONObject page = result.optJSONObject("pagination");
            if (page == null || p + 1 >= page.optInt("totalPages")) break;
        }
    }

    private static String coopLink(String category, String title, String code) {
        String slug = Normalizer.normalize(title.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
            .replaceAll("\\p{M}+", "").replace("ß", "ss").replaceAll("[^a-z0-9]+", "-")
            .replaceAll("^-|-$", "");
        String path = category.matches("[a-z0-9-]+(?:/[a-z0-9-]+)*") && !slug.isEmpty()
            ? category + "/" + slug + "/" : "";
        return "https://" + COOP + "/de/" + path + "p/" + code;
    }

    private void searchMigros(String query, JSONArray rows, boolean extended)
        throws IOException, JSONException, InterruptedException {
        String base = "https://" + MIGROS + "/de/suche?term=" + query;
        for (int p = 0; p < (extended ? 2 : 1); p++) {
            Document doc = html(new URL(base + (p == 1 ? "&sort=price-asc" : "")));
            Elements cards = doc.select("[data-testid=product-list] a[href]");
            if (p == 0 && cards.isEmpty() && doc.selectFirst("input[name=global-search-input]") == null) {
                throw new JSONException("Migros search markup");
            }
            Map<String, JSONObject> prices = migrosPriceDetails(doc);
            for (Element card : cards) {
                Element title = card.selectFirst("[role=article] p");
                Element price = card.selectFirst("[role=article] label");
                if (title == null || price == null || !isShopLink(card.absUrl("href"))) continue;
                Element sizeNode = title.nextElementSibling();
                String size = sizeNode == null ? "" : sizeNode.text();
                String badge = selectedText(card, "[data-testid=product-badges]");
                String href = card.absUrl("href");
                JSONObject detail = prices.get(href.substring(href.lastIndexOf('/') + 1));
                boolean weighed = detail != null && detail.optString("unit").matches("g|kg");
                if (detail != null && (detail.optBoolean("dailyPrice")
                    || (!weighed && detail.optBoolean("varyingQuantity")))) continue;
                if (weighed) size = detail.optString("quantity") + " " + detail.optString("unit");
                if (RESTRICTION.matcher(badge + " " + price.text()).find() || badge.contains("+")) continue;
                String image = cardImage(card, "picture img", MIGROS_IMAGES, "/d/");
                add(rows, href, title.text(), size, price.text(), href, image, "", "",
                    (!weighed && VARIABLE.matcher(size).find()) || size.isEmpty(), weighed, badge.contains("%"));
            }
            if (cards.isEmpty()) break;
        }
    }

    // The public results page includes product details alongside its visible cards.
    // The sales unit distinguishes a price per kg from the price of a 1 kg pack.
    private static Map<String, JSONObject> migrosPriceDetails(Document doc) {
        Map<String, JSONObject> prices = new HashMap<>();
        String prefix = "self.__next_f.push(";
        for (Element script : doc.select("script")) {
            String data = script.data().trim();
            if (!data.startsWith(prefix + "[1,") || !data.endsWith(")")) continue;
            try {
                String payload = new JSONArray(data.substring(prefix.length(), data.length() - 1)).getString(1);
                Matcher match = MIGROS_PRODUCT.matcher(payload);
                while (match.find()) {
                    try {
                        JSONObject product = (JSONObject) new JSONTokener(payload.substring(match.start())).nextValue();
                        JSONObject slugs = product.optJSONObject("localizedSlugs");
                        JSONObject price = product.optJSONObject("price");
                        if (slugs != null && price != null && price.optString("currency").equals("CHF")) {
                            prices.put(slugs.optString("de"), price);
                        }
                    } catch (JSONException malformedProduct) {
                        // A streamed fragment can end before the object closes.
                    }
                }
            } catch (JSONException malformedFragment) {
                // The visible card remains the price source for fixed packs.
            }
        }
        return prices;
    }

    private static String selectedText(Element element, String selector) {
        Element match = element.selectFirst(selector);
        return match == null ? "" : match.text();
    }

    private static String cardImage(Element card, String selector, String host, String path) {
        for (Element image : card.select(selector)) {
            for (String attribute : new String[] { "data-lazy", "data-src", "src" }) {
                String url = productImage(image.absUrl(attribute), host, path);
                if (!url.isEmpty()) return url;
            }
        }
        return "";
    }

    private static String coopImage(JSONObject product) {
        JSONArray images = product.optJSONArray("images");
        if (images == null) return "";
        String fallback = "";
        for (int i = 0; i < images.length(); i++) {
            JSONObject image = images.optJSONObject(i);
            if (image == null) continue;
            String value = image.optString("url");
            if (value.startsWith("/img/produkte/")) value = "https://" + COOP + value;
            String url = productImage(value, COOP, "/img/produkte/");
            if (url.isEmpty()) continue;
            if (image.optString("usedFor").equals("small")) return url;
            if (fallback.isEmpty()) fallback = url;
        }
        return fallback;
    }

    private static String productImage(String raw, String host, String path) {
        try {
            URL url = new URL(raw);
            if (isHttpsHost(url, host) && url.getPath().startsWith(path) && url.getRef() == null) return raw;
        } catch (IOException malformed) {
            return "";
        }
        return "";
    }

    private static void add(JSONArray rows, String id, String name, String size, String price, String url,
                            String image, String detail, String category, boolean variable, boolean weighed, boolean promotion)
                            throws JSONException {
        if (name.isEmpty() || variable) return;
        int cents;
        try {
            String clean = price.trim().replace(',', '.').replace('–', '-');
            if (clean.matches("-\\.[0-9]{2}")) clean = "0" + clean.substring(1);
            if (clean.matches("[0-9]+\\.-")) clean = clean.replace("-", "00");
            if (!clean.matches("[0-9]{1,5}(?:\\.[0-9]{1,2})?")) return;
            cents = new BigDecimal(clean).movePointRight(2).intValueExact();
        } catch (ArithmeticException | NumberFormatException invalid) {
            return;
        }
        if (cents <= 0) return;
        rows.put(new JSONObject().put("id", id).put("name", shorten(name, 180))
            .put("size", shorten(size, 80)).put("cents", cents).put("url", url).put("image", image)
            .put("detail", shorten(detail, 150)).put("category", shorten(category, 200))
            .put("weighed", weighed).put("promotion", promotion).put("at", System.currentTimeMillis()));
    }

    private static String shorten(String value, int max) {
        return value.substring(0, Math.min(value.length(), max));
    }

    private static boolean isHttpsHost(URL url, String host) {
        return url.getProtocol().equals("https") && url.getHost().equals(host)
            && url.getUserInfo() == null && (url.getPort() == -1 || url.getPort() == 443);
    }

    static boolean isShopLink(String link) {
        try {
            URL url = new URL(link);
            return isHttpsHost(url, LIDL) || isHttpsHost(url, COOP)
                || isHttpsHost(url, MIGROS) || isHttpsHost(url, "www.migros.ch");
        } catch (IOException invalid) {
            return false;
        }
    }

    private Document html(URL url) throws IOException, InterruptedException {
        Response response = download(url, "text/html");
        return Jsoup.parse(response.value, response.url.toString());
    }

    private long lastRequest = 0;

    private Response download(URL start, String accept) throws IOException, InterruptedException {
        URL url = start;
        for (int redirect = 0; redirect <= 3; redirect++) {
            if (!isHttpsHost(url, start.getHost())) throw new IOException("Invalid redirect");
            long pause = lastRequest + 350 - System.nanoTime() / 1_000_000;
            if (pause > 0) Thread.sleep(pause);
            if (Thread.interrupted()) throw new InterruptedException();
            lastRequest = System.nanoTime() / 1_000_000;
            HttpsURLConnection connection = (HttpsURLConnection) url.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(6500);
            connection.setReadTimeout(6500);
            connection.setRequestProperty("Accept", accept);
            connection.setRequestProperty("Accept-Language", "de-CH,de;q=0.9");
            connection.setRequestProperty("User-Agent", "Einkaufsplaner/1.0");
            try {
                int code = connection.getResponseCode();
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    String location = connection.getHeaderField("Location");
                    if (location == null) throw new HttpFailure(code);
                    url = new URL(url, location);
                    continue;
                }
                if (code != 200) throw new HttpFailure(code);
                try (InputStream stream = connection.getInputStream();
                     ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
                    byte[] bytes = new byte[8192];
                    for (int count; (count = stream.read(bytes)) != -1;) {
                        if (Thread.interrupted()) throw new InterruptedException();
                        if (buffer.size() + count > MAX_BYTES) throw new IOException("Oversized document");
                        buffer.write(bytes, 0, count);
                    }
                    return new Response(url, buffer.toString(StandardCharsets.UTF_8.name()));
                }
            } finally {
                connection.disconnect();
            }
        }
        throw new IOException("Too many redirects");
    }

    private static final class Response {
        final URL url;
        final String value;

        Response(URL url, String value) {
            this.url = url;
            this.value = value;
        }
    }

    private static final class HttpFailure extends IOException {
        final int code;

        HttpFailure(int code) {
            this.code = code;
        }
    }
}
