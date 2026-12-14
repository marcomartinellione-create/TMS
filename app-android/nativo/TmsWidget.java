package com.trainingmonitorsystem.scheda;

/* ════ TMS Scheda — WIDGET DELLA GIORNATA sulla schermata Home, VARIANTE B ════
   27/11/2026, Marco: «creiamo un widget per il telefono dove sintetizza la giornata: battito, passi, calorie, sonno».
   12/12/2026, Marco (scelta la B fra tre proposte): «facciamo la b ma usiamo come contatore delle settimane il manubrio
   dorato come è adesso dentro l'app, e togli l'ora dell'ultimo aggiornamento sotto ai battiti».
   · IN TESTA: «Oggi». ALL'ESTREMA DESTRA il manubrio della serie di costanza (gli stessi sei disegni dell'app, uno per
     tappa 1·4·13·26·52: tms_w_man_0…5) e, sotto, il numero di settimane di fila; la prossima tappa no (Marco: «non importa
     vederlo»).
   · BATTITO grande a sinistra: il cuore nel colore della zona (50/60/70/80/90 % del massimo, come nell'app), «bpm» e il
     battito a riposo. Niente ora: un battito più vecchio di 3 ore non si mostra (torna «—»).
   · ANELLI al centro, un unico bitmap: PASSI fuori (contro il traguardo; arancio sotto il 70 %, ocra fino al 99 %, verde
     raggiunto), CALORIE in mezzo (contro la giornata tipica, nelle quattro parti della Salute: metabolismo, vita quotidiana,
     movimento, digestione), SONNO dentro (le ore della notte finita oggi contro 8 ore, nelle fasi profondo, REM, leggero).
     Accanto i loro numeri, con l'icona nel colore del proprio anello; col sonno il punteggio del bracciale.
   · IN FONDO (solo nel widget alto): «aggiornato alle».
   I numeri li prepara la PAGINA (widgetDati in web/index.html) e arrivano con TmsSeduta.widget (pagina dell'app) o
   TmsServizio.widget (pagina invisibile del servizio, ogni 30 minuti ad app chiusa); il servizio del «sempre collegato»
   aggiorna da sé il battito, al più una volta al minuto. Tutto resta sul telefono (SharedPreferences «tms_widget»).
   Passato il giorno, passi, calorie e sonno tornano «—» finché la pagina non manda quelli nuovi.
   Toccandolo si apre l'app sulla Salute (azione WIDGET: MainActivity → TmsSedutaPlugin.daWidget).
   Layout e risorse li scrive scripts/patch-android.js (layout tms_widget e tms_widget_basso, icone tms_w_*). */

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Build;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

public class TmsWidget extends AppWidgetProvider {

    static final String PREF = "tms_widget";
    static final String AZIONE = "com.trainingmonitorsystem.scheda.WIDGET";
    /* colori del widget (14/12/2026, Marco: «i colori delle varie fasce sono troppo pastello marroni, fai colori vivaci e
       vividi, ma non troppo sparati»): passi in verde, calorie nei caldi (ambra, arancio, rosso, prugna), sonno nei freddi
       (indaco, viola, azzurro), zone del battito dal grigio azzurro al rosso. Solo il widget: i colori dell'app restano i suoi;
       la traccia degli anelli, il fondo e il manubrio d'oro della serie restano quelli dell'app. */
    static final int CARTA_3 = 0xFFEDE4D2;
    static final int PROFONDO = 0xFF3B4CCA, REM = 0xFF9B4DDB, LEGGERO = 0xFF2F9BEF;
    static final int PASSI = 0xFF22A45D;
    static final int K_BAS = 0xFFFFB300, K_VIT = 0xFFFF7A00, K_MOV = 0xFFE8384F, K_DIG = 0xFFB23A8F;
    static final int[] ZONE = {0xFF1E9BD7, 0xFF1E9BD7, 0xFF22A45D, 0xFFFF7A00, 0xFFE5383B};
    static final double[] SOGLIE = {0.5, 0.6, 0.7, 0.8, 0.9};
    static final int SONNO_OBI = 480;   /* 8 ore */
    /* la serie: numero e pallini in oro scuro (--oro-2 dell'app), a zero nel grigio carta (--ink-4) */
    static final int ORO_SCURO = 0xFFB8860B, INK_4 = 0xFFA08D6E;
    private static long ultimoBattito = 0;

    static SharedPreferences pref(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE); }

    /* la pagina manda i numeri del giorno */
    static void salva(Context c, String json) {
        if (c == null || json == null) return;
        try { new JSONObject(json); } catch (Exception e) { return; }
        pref(c).edit().putString("dati", json).apply();
        aggiorna(c);
    }

    /* il servizio manda il battito (al più una volta al minuto) */
    static void battito(Context c, int bpm) {
        long ora = System.currentTimeMillis();
        if (c == null || bpm < 25 || bpm > 250 || ora - ultimoBattito < 60000) return;
        ultimoBattito = ora;
        pref(c).edit().putInt("bpm", bpm).putLong("bpmT", ora).apply();
        aggiorna(c);
    }

    static void aggiorna(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            int[] ids = m.getAppWidgetIds(new ComponentName(c, TmsWidget.class));
            if (ids == null || ids.length == 0) return;
            for (int id : ids) m.updateAppWidget(id, vista(c, m, id));
        } catch (Exception e) { }
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) { try { m.updateAppWidget(id, vista(c, m, id)); } catch (Exception e) { } }
    }

    /* il widget ridimensionato: si ridisegna (alto o basso) */
    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
        try { m.updateAppWidget(id, vista(c, m, id)); } catch (Exception e) { }
    }

    private static int id(Context c, String tipo, String nome) { return c.getResources().getIdentifier(nome, tipo, c.getPackageName()); }

    static String oggi() {
        Calendar k = Calendar.getInstance();
        return String.format(Locale.ROOT, "%04d-%02d-%02d", k.get(Calendar.YEAR), k.get(Calendar.MONTH) + 1, k.get(Calendar.DAY_OF_MONTH));
    }
    static String ora(long ms) {
        Calendar k = Calendar.getInstance(); k.setTimeInMillis(ms);
        return String.format(Locale.ROOT, "%02d:%02d", k.get(Calendar.HOUR_OF_DAY), k.get(Calendar.MINUTE));
    }
    /* 8.000 alla maniera dell'app (in inglese 8,000) */
    static String numero(long n, boolean en) {
        String s = String.format(Locale.ROOT, "%,d", n);
        return en ? s : s.replace(',', '.');
    }
    static String durata(int min) { return (min / 60) + " h " + String.format(Locale.ROOT, "%02d", min % 60); }

    static RemoteViews vista(Context c, AppWidgetManager m, int wid) {
        /* misure vere del widget (dp): in verticale la larghezza è la minima e l'altezza la massima */
        int wDp = 320, hDp = 185;
        try {
            Bundle o = m.getAppWidgetOptions(wid);
            if (o != null) { wDp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, wDp); hDp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, hDp); }
        } catch (Exception e) { }
        if (wDp < 150) wDp = 320;
        if (hDp < 60) hDp = 185;
        boolean basso = hDp < 170;
        RemoteViews v = new RemoteViews(c.getPackageName(), id(c, "layout", basso ? "tms_widget_basso" : "tms_widget"));
        float dens = c.getResources().getDisplayMetrics().density;
        /* A MISURA (12/12/2026, dalla foto del widget sul telefono di Marco, largo: fra i numeri e il manubrio restava un
           buco). Testi, cuore e manubrio crescono o calano con il widget (sc); gli anelli prendono quello che resta in
           larghezza, tolti battito, numeri, manubrio e margini (stimati, coi caratteri più grandi se il telefono li ha
           ingranditi), e non più dell'altezza libera. Nel layout battito e manubrio stanno ai lati e due spazi uguali si
           dividono quello che avanza. Le misure delle viste si cambiano da Android 12 (setViewLayoutWidth/Height); prima
           restano quelle del layout, e cambiano solo i testi. Misure provate nell'anteprima (TMS/widget-anteprima.html). */
        float sc = Math.max(0.85f, Math.min(1.4f, Math.min(wDp / 360f, hDp / (basso ? 110f : 185f))));
        float fsc = Math.max(1f, c.getResources().getConfiguration().fontScale);
        float altri = sc * ((basso ? 132 : 147) * fsc + (basso ? 61 : 68)) + (basso ? 28 : 26) + (basso ? 22 : 28);
        float alto = basso ? hDp - 46 : hDp - (56 + 20 * sc);
        int anelloDp = Math.round(Math.max(56, Math.min(160, Math.min(alto, wDp - altri))));
        if (Build.VERSION.SDK_INT < 31) anelloDp = basso ? 70 : 80;
        misura(v, c, "tms_w_anelli", anelloDp);
        misura(v, c, "tms_w_man", Math.round((basso ? 38 : 44) * sc));
        misura(v, c, "tms_w_cuore_i", Math.round((basso ? 15 : 19) * sc));
        for (String r : new String[]{"tms_w_passi_i", "tms_w_kcal_i", "tms_w_sonno_i"}) misura(v, c, r, Math.round((basso ? 13 : 15) * sc));
        testo(v, c, "tms_w_titolo", (basso ? 13 : 15) * sc);
        testo(v, c, "tms_w_bpm", (basso ? 24 : 32) * sc);
        testo(v, c, "tms_w_bpm_u", (basso ? 10 : 11) * sc);
        testo(v, c, "tms_w_bpm_r", (basso ? 10 : 11) * sc);
        for (String r : new String[]{"tms_w_passi", "tms_w_kcal", "tms_w_sonno"}) { testo(v, c, r, (basso ? 14 : 15) * sc); testo(v, c, r + "_u", 10 * sc); }
        testo(v, c, "tms_w_serie", (basso ? 15 : 18) * sc);

        JSONObject d = new JSONObject();
        try { d = new JSONObject(pref(c).getString("dati", "{}")); } catch (Exception e) { }
        JSONObject L = d.optJSONObject("L"); if (L == null) L = new JSONObject();
        boolean en = "steps".equals(L.optString("passi"));
        boolean diOggi = oggi().equals(d.optString("g"));

        /* ── BATTITO: il più recente fra quello della pagina e quello del servizio; senza ora, al massimo di 3 ore fa ── */
        int bpm = d.optInt("bpm", 0); long bpmT = d.optLong("bpmT", 0);
        SharedPreferences p = pref(c);
        if (p.getLong("bpmT", 0) > bpmT) { bpm = p.getInt("bpm", 0); bpmT = p.getLong("bpmT", 0); }
        boolean bpmOk = bpm > 0 && System.currentTimeMillis() - bpmT < 3 * 3600000L;
        int rip = d.optInt("fcRip", 0), max = d.optInt("fcMax", 0);
        v.setTextViewText(id(c, "id", "tms_w_bpm"), bpmOk ? String.valueOf(bpm) : "—");
        v.setTextViewText(id(c, "id", "tms_w_bpm_u"), "bpm");
        v.setTextViewText(id(c, "id", "tms_w_bpm_r"), rip > 0 ? L.optString("riposo", "a riposo") + " " + rip : "");
        int colB = ZONE[0];
        if (bpmOk && max > 0) { double q = (double) bpm / max; int z = -1; for (int i = 0; i < 5; i++) if (q >= SOGLIE[i]) z = i; colB = z >= 0 ? ZONE[z] : ZONE[0]; }
        v.setInt(id(c, "id", "tms_w_cuore_i"), "setColorFilter", colB);

        /* ── PASSI contro il traguardo ── */
        long passi = diOggi && !d.isNull("passi") ? d.optLong("passi", -1) : -1;
        int obi = d.optInt("obi", 8000); if (obi < 1000) obi = 8000;
        double fP = passi >= 0 ? (double) passi / obi : 0;
        int colP = PASSI;
        v.setTextViewText(id(c, "id", "tms_w_passi"), passi >= 0 ? numero(passi, en) : "—");
        v.setTextViewText(id(c, "id", "tms_w_passi_u"), "/ " + numero(obi, en));
        v.setInt(id(c, "id", "tms_w_passi_i"), "setColorFilter", colP);

        /* ── CALORIE contro la giornata tipica, divise nelle quattro parti ── */
        long kcal = diOggi && !d.isNull("kcal") ? d.optLong("kcal", -1) : -1;
        long tip = d.optLong("tipica", 0);
        JSONArray kp = diOggi ? d.optJSONArray("kp") : null;
        v.setTextViewText(id(c, "id", "tms_w_kcal"), kcal >= 0 ? numero(kcal, en) : "—");
        /* bracciale non portato oggi (14/12/2026): niente calorie, lo dice al posto della stima */
        boolean kcalNo = diOggi && kcal < 0 && d.optBoolean("kcalNo", false);
        v.setTextViewText(id(c, "id", "tms_w_kcal_u"), kcalNo ? L.optString("nonInd", en ? "not worn" : "non indossato") : tip > 0 ? "/ " + numero(tip, en) : "kcal · " + L.optString("stima", "stima"));
        v.setInt(id(c, "id", "tms_w_kcal_i"), "setColorFilter", K_MOV);
        double[] fK = new double[0]; int[] colK = {K_MOV};
        if (kcal > 0) {
            double rif = tip > 0 ? tip : kcal;
            if (kp != null && kp.length() >= 4) { fK = new double[4]; colK = new int[]{K_BAS, K_VIT, K_MOV, K_DIG}; for (int i = 0; i < 4; i++) fK[i] = Math.max(0, kp.optDouble(i, 0)) / rif; }
            else fK = new double[]{kcal / rif};
        }

        /* ── SONNO: ore dormite contro 8 ore, divise nelle fasi; il punteggio del bracciale accanto ── */
        JSONObject s = diOggi ? d.optJSONObject("sonno") : null;
        int[] fasi = new int[4]; int punt = -1, min = 0;
        if (s != null) {
            JSONArray f = s.optJSONArray("f");
            for (int i = 0; f != null && i < 4 && i < f.length(); i++) fasi[i] = Math.max(0, f.optInt(i, 0));
            punt = s.isNull("p") ? -1 : s.optInt("p", -1);
            min = s.optInt("min", 0);
        }
        v.setTextViewText(id(c, "id", "tms_w_sonno"), min > 0 ? durata(min) : "—");
        v.setTextViewText(id(c, "id", "tms_w_sonno_u"), punt >= 0 ? "· " + punt : "");
        v.setInt(id(c, "id", "tms_w_sonno_i"), "setColorFilter", LEGGERO);
        double[] fS; int[] colS;
        int sotto = fasi[0] + fasi[1] + fasi[2];
        if (sotto > 0) { fS = new double[]{(double) fasi[0] / SONNO_OBI, (double) fasi[1] / SONNO_OBI, (double) fasi[2] / SONNO_OBI}; colS = new int[]{PROFONDO, REM, LEGGERO}; }
        else { fS = min > 0 ? new double[]{(double) min / SONNO_OBI} : new double[0]; colS = new int[]{LEGGERO}; }

        /* ── gli ANELLI: passi fuori, calorie in mezzo, sonno dentro ── */
        int lato = Math.max(60, Math.round(anelloDp * dens));
        v.setImageViewBitmap(id(c, "id", "tms_w_anelli"), anelli(lato,
            new double[][]{passi >= 0 ? new double[]{fP} : new double[0], fK, fS}, new int[][]{{colP}, colK, colS}));

        /* ── la SERIE di costanza: il manubrio della tappa (come nell'app) e, sotto, le settimane di fila ── */
        JSONObject se = d.optJSONObject("serie");
        int sn = se != null ? se.optInt("n", 0) : 0, tier = se != null ? se.optInt("tier", 0) : 0;
        int man = id(c, "drawable", "tms_w_man_" + Math.max(0, Math.min(5, tier)));
        if (man != 0) v.setImageViewResource(id(c, "id", "tms_w_man"), man);
        v.setTextViewText(id(c, "id", "tms_w_serie"), String.valueOf(Math.max(0, sn)));
        v.setTextColor(id(c, "id", "tms_w_serie"), sn >= 1 ? ORO_SCURO : INK_4);

        long t = d.optLong("t", 0);
        v.setTextViewText(id(c, "id", "tms_w_agg"), t > 0 ? L.optString("agg", "aggiornato alle") + " " + ora(t) : "TMS Scheda");
        v.setTextViewText(id(c, "id", "tms_w_titolo"), L.optString("oggi", "Oggi"));

        /* tocco: l'app, sulla Salute */
        Intent apri = new Intent(c, MainActivity.class).setAction(AZIONE);
        apri.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_NEW_TASK);
        int pf = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        v.setOnClickPendingIntent(id(c, "id", "tms_w_radice"), PendingIntent.getActivity(c, 11, apri, pf));
        return v;
    }

    /* misura di una vista quadrata (dp), da Android 12; e grandezza di un testo (sp) */
    private static void misura(RemoteViews v, Context c, String nome, int dp) {
        if (Build.VERSION.SDK_INT < 31) return;
        try { int i = id(c, "id", nome); v.setViewLayoutWidth(i, dp, android.util.TypedValue.COMPLEX_UNIT_DIP); v.setViewLayoutHeight(i, dp, android.util.TypedValue.COMPLEX_UNIT_DIP); } catch (Exception e) { }
    }
    private static void testo(RemoteViews v, Context c, String nome, float sp) {
        try { v.setTextViewTextSize(id(c, "id", nome), android.util.TypedValue.COMPLEX_UNIT_SP, sp); } catch (Exception e) { }
    }

    /* i tre anelli concentrici (come la barra di prima, ma in tondo): fondo color carta, poi i pezzi (frazioni del
       traguardo) uno dopo l'altro dall'alto in senso orario, coi loro colori; oltre il traguardo l'anello resta pieno.
       I due capi del pieno sono tondi. */
    static Bitmap anelli(int S, double[][] parti, int[][] colori) {
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas k = new Canvas(b);
        Paint a = new Paint(Paint.ANTI_ALIAS_FLAG);
        a.setStyle(Paint.Style.STROKE);
        float sp = S * 0.095f, passo = sp * 1.32f, c0 = S / 2f;
        a.setStrokeWidth(sp);
        for (int n = 0; n < parti.length; n++) {
            float r = c0 - sp / 2f - 1 - n * passo;
            if (r <= sp / 2f) break;
            RectF o = new RectF(c0 - r, c0 - r, c0 + r, c0 + r);
            a.setStrokeCap(Paint.Cap.BUTT); a.setColor(CARTA_3); k.drawCircle(c0, c0, r, a);
            double tot = 0; for (double x : parti[n]) tot += Math.max(0, x);
            if (tot <= 0) continue;
            double scala = tot > 1 ? 1 / tot : 1;
            float pieno = (float) (360 * Math.min(1, tot)), ang = -90;
            int primo = -1, ultimo = -1;
            for (int i = 0; i < parti[n].length; i++) {
                if (!(parti[n][i] > 0)) continue;
                float w = (float) (360 * parti[n][i] * scala);
                if (ang + w > -90 + pieno) w = -90 + pieno - ang;
                if (w <= 0) continue;
                a.setColor(colori[n][Math.min(i, colori[n].length - 1)]);
                k.drawArc(o, ang, w + (i < parti[n].length - 1 ? 0.6f : 0), false, a);
                if (primo < 0) primo = i; ultimo = i; ang += w;
            }
            if (primo < 0 || pieno >= 359.5f) continue;
            /* i capi tondi: un puntino all'inizio e alla fine del pieno, del colore del pezzo che tocca */
            a.setStyle(Paint.Style.FILL);
            a.setColor(colori[n][Math.min(primo, colori[n].length - 1)]); k.drawCircle(c0, c0 - r, sp / 2f, a);
            double fine = Math.toRadians(-90 + pieno);
            a.setColor(colori[n][Math.min(ultimo, colori[n].length - 1)]); k.drawCircle(c0 + (float) (r * Math.cos(fine)), c0 + (float) (r * Math.sin(fine)), sp / 2f, a);
            a.setStyle(Paint.Style.STROKE);
        }
        return b;
    }
}
