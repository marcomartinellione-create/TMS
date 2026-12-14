package com.trainingmonitorsystem.scheda;

/* NOTIFICHE DELLE ALTRE APP SUL BRACCIALE (15/12/2026, Marco: «le notifiche dalle altre app sceglie la persona»).
   Android passa a questo servizio le notifiche del telefono SOLO se la persona lo consente (Impostazioni › Accesso alle
   notifiche): il TMS non le legge né le salva, guarda soltanto da quale app arrivano. Se l'app è fra quelle scelte (e
   l'interruttore è acceso) il bracciale vibra una volta: il compito passa al servizio del «sempre collegato»
   (TmsSedutaService.vibraNotifica), che lo fa fare alla pagina col canale cifrato. Niente vibrazione per: le notifiche
   fisse (musica, navigatore, download), i riassunti dei gruppi, quelle del TMS stesso, con «Non disturbare» acceso, e
   più di una ogni 15 secondi per la stessa app (una chat che aggiorna la stessa notifica non fa vibrare dieci volte).
   Scelte in SharedPreferences «tms_notifiche»: attivo (boolean), app (insieme dei nomi dei pacchetti). */

import android.app.Notification;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class TmsNotificheService extends NotificationListenerService {

    static final String PREF = "tms_notifiche";
    static final long OGNI_APP = 15000L;
    private static final HashMap<String, Long> ULTIME = new HashMap<>();

    static SharedPreferences pref(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE); }

    static boolean attivo(Context c) { return pref(c).getBoolean("attivo", false); }

    static List<String> scelte(Context c) {
        List<String> l = new ArrayList<>(pref(c).getStringSet("app", new HashSet<String>()));
        Collections.sort(l);
        return l;
    }

    static void salva(Context c, boolean attivo, Set<String> app) {
        pref(c).edit().putBoolean("attivo", attivo).putStringSet("app", new HashSet<>(app)).apply();
    }

    /* la persona ha dato al TMS l'accesso alle notifiche? */
    static boolean permesso(Context c) {
        try { return androidx.core.app.NotificationManagerCompat.getEnabledListenerPackages(c).contains(c.getPackageName()); }
        catch (Exception e) { return false; }
    }

    /* le app del telefono che si aprono dal menu (nome e pacchetto), in ordine di nome; il TMS escluso */
    static JSONArray elencoApp(Context c) {
        JSONArray a = new JSONArray();
        try {
            PackageManager pm = c.getPackageManager();
            Intent i = new Intent(Intent.ACTION_MAIN); i.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> l = pm.queryIntentActivities(i, 0);
            HashMap<String, String> nomi = new HashMap<>();
            for (ResolveInfo r : l) {
                String pkg = r.activityInfo != null ? r.activityInfo.packageName : null;
                if (pkg == null || pkg.equals(c.getPackageName()) || nomi.containsKey(pkg)) continue;
                CharSequence n = r.loadLabel(pm);
                nomi.put(pkg, n != null ? n.toString() : pkg);
            }
            List<String> pk = new ArrayList<>(nomi.keySet());
            Collections.sort(pk, (x, y) -> nomi.get(x).compareToIgnoreCase(nomi.get(y)));
            for (String pkg : pk) { JSONObject o = new JSONObject(); o.put("pkg", pkg); o.put("nome", nomi.get(pkg)); a.put(o); }
        } catch (Exception e) { }
        return a;
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (sbn == null) return;
            String pkg = sbn.getPackageName();
            if (pkg == null || pkg.equals(getPackageName()) || sbn.isOngoing()) return;
            Notification n = sbn.getNotification();
            if (n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0 || (n.flags & Notification.FLAG_FOREGROUND_SERVICE) != 0) return;
            if (!attivo(this) || !pref(this).getStringSet("app", new HashSet<String>()).contains(pkg)) return;
            if (getCurrentInterruptionFilter() > NotificationListenerService.INTERRUPTION_FILTER_ALL) return;   /* «Non disturbare» */
            long ora = System.currentTimeMillis();
            synchronized (ULTIME) { Long u = ULTIME.get(pkg); if (u != null && ora - u < OGNI_APP) return; ULTIME.put(pkg, ora); }
            TmsSedutaService s = TmsSedutaService.istanza;
            if (s != null) s.vibraNotifica();
        } catch (Exception e) { }
    }
}
