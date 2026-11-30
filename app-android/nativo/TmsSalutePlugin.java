package com.trainingmonitorsystem.scheda;

/* ════ TMS Scheda (APK 1.12.0) — plugin «TmsSalute»: LETTURA DA HEALTH CONNECT ════
   30/11/2026, Marco: «strutturiamola in modo che si possa collegare con la maggior parte dei dispositivi in commercio»;
   scelta sua: sì a Health Connect per i dispositivi che non si collegano direttamente (Samsung, Garmin, Fitbit/Pixel,
   Oura, Whoop, Withings, Polar, Mi Fitness…): la loro app scrive in Health Connect, il TMS legge da lì.
   · Solo Android 14 e successivi (API 34), dove Health Connect è nel sistema: si usa l'API del sistema
     (android.health.connect, a richiami), senza la libreria Jetpack (che vorrebbe Kotlin e un compileSdk più alto).
     Sotto Android 14 disponibile() risponde {ok:false, motivo:'android'} e la pagina lo spiega.
   · SOLO LETTURA: battito, passi, sonno con le fasi, HRV (RMSSD), SpO2, respirazione, battito a riposo. Il TMS non
     scrive niente in Health Connect. Permessi in AndroidManifest (scripts/patch-android.js) con l'activity-alias
     VIEW_PERMISSION_USAGE che Android 14 vuole per mostrare la richiesta.
   · leggi({da, a}) torna i record grezzi con l'app che li ha scritti (pacchetto): la pagina (hcUnisci in
     web/index.html) sceglie una sola fonte per tipo e li mette nel formato dei campioni del bracciale.
   Sorgente in app-android/nativo/, copiato nel progetto Android da scripts/patch-android.js. */

import android.annotation.TargetApi;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.HeartRateRecord;
import android.health.connect.datatypes.HeartRateVariabilityRmssdRecord;
import android.health.connect.datatypes.OxygenSaturationRecord;
import android.health.connect.datatypes.Record;
import android.health.connect.datatypes.RespiratoryRateRecord;
import android.health.connect.datatypes.RestingHeartRateRecord;
import android.health.connect.datatypes.SleepSessionRecord;
import android.health.connect.datatypes.StepsRecord;
import android.os.Build;
import android.os.OutcomeReceiver;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "TmsSalute", permissions = {
    @Permission(alias = "salute", strings = {
        "android.permission.health.READ_HEART_RATE", "android.permission.health.READ_STEPS", "android.permission.health.READ_SLEEP",
        "android.permission.health.READ_HEART_RATE_VARIABILITY", "android.permission.health.READ_OXYGEN_SATURATION",
        "android.permission.health.READ_RESPIRATORY_RATE", "android.permission.health.READ_RESTING_HEART_RATE" })
})
public class TmsSalutePlugin extends Plugin {

    /* [nome per la pagina, permesso] */
    static final String[][] PERMESSI = {
        {"battito", "android.permission.health.READ_HEART_RATE"}, {"passi", "android.permission.health.READ_STEPS"},
        {"sonno", "android.permission.health.READ_SLEEP"}, {"hrv", "android.permission.health.READ_HEART_RATE_VARIABILITY"},
        {"spo2", "android.permission.health.READ_OXYGEN_SATURATION"}, {"resp", "android.permission.health.READ_RESPIRATORY_RATE"},
        {"rip", "android.permission.health.READ_RESTING_HEART_RATE"} };

    private JSObject stato() {
        JSObject r = new JSObject();
        r.put("sdk", Build.VERSION.SDK_INT);
        if (Build.VERSION.SDK_INT < 34) { r.put("ok", false); r.put("motivo", "android"); return r; }
        boolean c = false;
        try { c = Lettura.manager(getContext()) != null; } catch (Throwable t) { }
        r.put("ok", c);
        if (!c) r.put("motivo", "assente");
        JSObject p = new JSObject();
        for (String[] x : PERMESSI) p.put(x[0], getContext().checkSelfPermission(x[1]) == PackageManager.PERMISSION_GRANTED);
        r.put("permessi", p);
        return r;
    }

    @PluginMethod
    public void disponibile(PluginCall call) { call.resolve(stato()); }

    /* la richiesta dei permessi: Android 14 mostra la schermata di Health Connect */
    @PluginMethod
    public void permessi(PluginCall call) {
        if (Build.VERSION.SDK_INT < 34) { call.resolve(stato()); return; }
        requestPermissionForAlias("salute", call, "permessiCb");
    }

    @PermissionCallback
    private void permessiCb(PluginCall call) { call.resolve(stato()); }

    /* i permessi del TMS dentro Health Connect (per toglierli o rimetterli) */
    @PluginMethod
    public void apri(PluginCall call) {
        if (Build.VERSION.SDK_INT < 34) { call.resolve(stato()); return; }
        try {
            Intent i = new Intent(HealthConnectManager.ACTION_MANAGE_HEALTH_PERMISSIONS).putExtra(Intent.EXTRA_PACKAGE_NAME, getContext().getPackageName());
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception e) {
            try {
                /* la pagina principale di Health Connect (la costante non è pubblica nell'SDK 34: si usa il nome dell'azione) */
                Intent h = new Intent("android.health.connect.action.HEALTH_HOME_SETTINGS"); h.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(h);
            } catch (Exception e2) { }
        }
        call.resolve(stato());
    }

    /* i record fra da e a (millisecondi), con l'app che li ha scritti; un tipo senza permesso resta vuoto */
    @PluginMethod
    public void leggi(final PluginCall call) {
        if (Build.VERSION.SDK_INT < 34) { call.resolve(stato()); return; }
        Double d1 = call.getDouble("da", 0.0), d2 = call.getDouble("a", (double) System.currentTimeMillis());
        final long da = d1 == null ? 0L : d1.longValue(), a = d2 == null ? System.currentTimeMillis() : d2.longValue();
        final Context ctx = getContext();
        new Thread(() -> {
            try { call.resolve(Lettura.leggi(ctx, da, a)); }
            catch (Throwable t) {
                JSObject r = new JSObject(); r.put("ok", false); r.put("motivo", "lettura"); r.put("errore", String.valueOf(t));
                call.resolve(r);
            }
        }, "tms-health-connect").start();
    }

    /* la lettura vera, solo da Android 14 */
    @TargetApi(34)
    static final class Lettura {
        static HealthConnectManager manager(Context c) { return c.getSystemService(HealthConnectManager.class); }

        private static String origine(Record x) {
            try { return x.getMetadata().getDataOrigin().getPackageName(); } catch (Exception e) { return ""; }
        }

        private static JSONArray riga(Object... v) { JSONArray a = new JSONArray(); for (Object o : v) a.put(o); return a; }

        /* tutte le pagine di un tipo; i richiami arrivano su un altro filo, questo aspetta */
        @SuppressWarnings("unchecked")
        private static <T extends Record> List<T> tutti(HealthConnectManager m, ExecutorService cb, Class<T> c, long da, long a) throws Exception {
            List<T> out = new ArrayList<>();
            long token = -1; int giri = 0;
            do {
                ReadRecordsRequestUsingFilters.Builder<T> b = new ReadRecordsRequestUsingFilters.Builder<>(c)
                    .setTimeRangeFilter(new TimeInstantRangeFilter.Builder().setStartTime(Instant.ofEpochMilli(da)).setEndTime(Instant.ofEpochMilli(a)).build())
                    .setPageSize(5000);
                if (token != -1) b.setPageToken(token);
                final CountDownLatch fatto = new CountDownLatch(1);
                final Object[] esito = new Object[2];
                m.readRecords(b.build(), cb, new OutcomeReceiver<ReadRecordsResponse<T>, HealthConnectException>() {
                    @Override public void onResult(ReadRecordsResponse<T> r) { esito[0] = r; fatto.countDown(); }
                    @Override public void onError(HealthConnectException e) { esito[1] = e; fatto.countDown(); }
                });
                if (!fatto.await(30, TimeUnit.SECONDS)) throw new Exception("Health Connect non risponde");
                if (esito[1] != null) throw (Exception) esito[1];
                ReadRecordsResponse<T> r = (ReadRecordsResponse<T>) esito[0];
                out.addAll(r.getRecords());
                token = r.getNextPageToken();
            } while (token != -1 && ++giri < 40);
            return out;
        }

        static JSObject leggi(Context ctx, long da, long a) throws Exception {
            HealthConnectManager m = manager(ctx);
            JSObject r = new JSObject();
            if (m == null) { r.put("ok", false); r.put("motivo", "assente"); return r; }
            ExecutorService cb = Executors.newSingleThreadExecutor();
            JSObject errori = new JSObject();
            try {
                JSArray fc = new JSArray();
                try { for (HeartRateRecord x : tutti(m, cb, HeartRateRecord.class, da, a)) { String o = origine(x);
                    for (HeartRateRecord.HeartRateSample s : x.getSamples()) fc.put(riga(s.getTime().toEpochMilli(), s.getBeatsPerMinute(), o)); } }
                catch (Exception e) { errori.put("fc", String.valueOf(e)); }
                r.put("fc", fc);
                JSArray passi = new JSArray();
                try { for (StepsRecord x : tutti(m, cb, StepsRecord.class, da - 86400000L, a))
                    passi.put(riga(x.getStartTime().toEpochMilli(), x.getEndTime().toEpochMilli(), x.getCount(), origine(x))); }
                catch (Exception e) { errori.put("passi", String.valueOf(e)); }
                r.put("passi", passi);
                JSArray sonno = new JSArray();
                try { for (SleepSessionRecord x : tutti(m, cb, SleepSessionRecord.class, da - 86400000L, a)) {
                    JSONArray st = new JSONArray();
                    for (SleepSessionRecord.Stage s : x.getStages()) st.put(riga(s.getStartTime().toEpochMilli(), s.getEndTime().toEpochMilli(), s.getType()));
                    sonno.put(riga(x.getStartTime().toEpochMilli(), x.getEndTime().toEpochMilli(), st, origine(x))); } }
                catch (Exception e) { errori.put("sonno", String.valueOf(e)); }
                r.put("sonno", sonno);
                JSArray hrv = new JSArray();
                try { for (HeartRateVariabilityRmssdRecord x : tutti(m, cb, HeartRateVariabilityRmssdRecord.class, da, a))
                    hrv.put(riga(x.getTime().toEpochMilli(), x.getHeartRateVariabilityMillis(), origine(x))); }
                catch (Exception e) { errori.put("hrv", String.valueOf(e)); }
                r.put("hrv", hrv);
                JSArray spo2 = new JSArray();
                try { for (OxygenSaturationRecord x : tutti(m, cb, OxygenSaturationRecord.class, da, a))
                    spo2.put(riga(x.getTime().toEpochMilli(), x.getPercentage().getValue(), origine(x))); }
                catch (Exception e) { errori.put("spo2", String.valueOf(e)); }
                r.put("spo2", spo2);
                JSArray resp = new JSArray();
                try { for (RespiratoryRateRecord x : tutti(m, cb, RespiratoryRateRecord.class, da, a))
                    resp.put(riga(x.getTime().toEpochMilli(), x.getRate(), origine(x))); }
                catch (Exception e) { errori.put("resp", String.valueOf(e)); }
                r.put("resp", resp);
                JSArray rip = new JSArray();
                try { for (RestingHeartRateRecord x : tutti(m, cb, RestingHeartRateRecord.class, da, a))
                    rip.put(riga(x.getTime().toEpochMilli(), x.getBeatsPerMinute(), origine(x))); }
                catch (Exception e) { errori.put("rip", String.valueOf(e)); }
                r.put("rip", rip);
            } finally { cb.shutdown(); }
            r.put("ok", true);
            if (errori.length() > 0) r.put("errori", errori);
            return r;
        }
    }
}
