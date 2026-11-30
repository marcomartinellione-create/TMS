package com.trainingmonitorsystem.scheda;

import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.app.RemoteAction;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.util.Rational;

import java.util.ArrayList;
import java.util.List;

import com.getcapacitor.BridgeActivity;

/* TMS Scheda (APK): l'attività di Capacitor + i plugin «TmsFile» (tasto indietro, informazioni),
   «TmsCartella» (aggiornamento dell'APK) e «TmsSeduta» (servizio della seduta, finestra mobile, batteria).
   FINESTRA MOBILE (Picture-in-Picture, come YouTube; richiesta di Marco del 27/11/2026): con una seduta o una
   registrazione aperta (la pagina lo dice con TmsSeduta.pip), uscendo dall'app col tasto Home o col gesto
   l'attività entra da sola nella finestra mobile: da Android 12 con setAutoEnterEnabled, prima con
   onUserLeaveHint. La pagina riceve l'evento «pip» e mostra la vista compatta (battito, esercizio, recupero,
   tempo). Senza seduta aperta l'app si chiude come sempre; se il telefono non ha il PiP, resta la notifica.
   COMANDI della finestra mobile (1.12.0, 30/11/2026, Marco: «esercizio attuale, battito, tempo e comandi (stop timer
   etc.)»): la finestrella non si tocca, quindi i comandi sono i pulsanti di sistema del PiP (RemoteAction, al massimo
   quanti ne ammette il telefono, di solito 3). La pagina dice quali (TmsSeduta.pip {attivo, azioni:[{id, titolo}]});
   il tocco arriva qui come broadcast privato (AZIONE_PIP, ricevitore registrato non esportato) e va alla pagina con
   l'evento «pipAzione» del plugin. Icone tms_pip_* scritte da scripts/patch-android.js.
   WIDGET DELLA GIORNATA (1.10.0): toccandolo l'app si apre con l'azione TmsWidget.AZIONE; qui (anche all'avvio:
   BridgeActivity.load passa l'intent d'avvio a onNewIntent) lo si dice al plugin, che porta la pagina alla Salute.
   Sorgente in app-android/nativo/, copiato nel progetto Android da scripts/patch-android.js. */
public class MainActivity extends BridgeActivity {

    static final String AZIONE_PIP = "com.trainingmonitorsystem.scheda.PIP";
    private boolean pipVoluto = false;
    private final List<String[]> pipAzioni = new ArrayList<>();   /* [id, titolo] dalla pagina */
    private BroadcastReceiver pipRicevitore = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TmsFilePlugin.class);
        registerPlugin(TmsCartellaPlugin.class);   /* aggiornamento dell'APK */
        registerPlugin(TmsSedutaPlugin.class);     /* seduta in primo piano, finestra mobile, batteria */
        registerPlugin(TmsSalutePlugin.class);     /* Health Connect, solo lettura (1.12.0) */
        super.onCreate(savedInstanceState);
        /* i pulsanti della finestra mobile: broadcast solo da questa app */
        pipRicevitore = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                String a = i != null ? i.getStringExtra("azione") : null;
                if (a != null) TmsSedutaPlugin.pipAzione(a);
            }
        };
        try {
            IntentFilter f = new IntentFilter(AZIONE_PIP);
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(pipRicevitore, f, Context.RECEIVER_NOT_EXPORTED);
            else registerReceiver(pipRicevitore, f);
        } catch (Exception e) { pipRicevitore = null; }
    }

    @Override
    public void onDestroy() {
        if (pipRicevitore != null) { try { unregisterReceiver(pipRicevitore); } catch (Exception e) { } pipRicevitore = null; }
        super.onDestroy();
    }

    /* l'icona di ogni comando: avvia e riprendi ▶, pausa ⏸, +15 s ＋, ferma ■ */
    private static String icona(String id) {
        if ("pausa".equals(id)) return "tms_pip_pausa";
        if ("piu".equals(id)) return "tms_pip_piu";
        if ("stop".equals(id)) return "tms_pip_stop";
        return "tms_pip_play";
    }

    private List<RemoteAction> azioni() {
        List<RemoteAction> l = new ArrayList<>();
        if (Build.VERSION.SDK_INT < 26) return l;
        int max = 3;
        try { max = getMaxNumPictureInPictureActions(); } catch (Exception e) { }
        for (int k = 0; k < pipAzioni.size() && k < max; k++) {
            String id = pipAzioni.get(k)[0], titolo = pipAzioni.get(k)[1];
            int ic = getResources().getIdentifier(icona(id), "drawable", getPackageName());
            if (ic == 0) continue;
            Intent i = new Intent(AZIONE_PIP).setPackage(getPackageName()).putExtra("azione", id);
            PendingIntent pi = PendingIntent.getBroadcast(this, 200 + k, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            l.add(new RemoteAction(Icon.createWithResource(this, ic), titolo, titolo, pi));
        }
        return l;
    }

    static boolean pipSupportato(Context c) {
        return Build.VERSION.SDK_INT >= 26 && c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE);
    }

    private PictureInPictureParams parametri(boolean auto) {
        PictureInPictureParams.Builder b = new PictureInPictureParams.Builder().setAspectRatio(new Rational(3, 2)).setActions(azioni());
        if (Build.VERSION.SDK_INT >= 31) b.setAutoEnterEnabled(auto).setSeamlessResizeEnabled(false);
        return b.build();
    }

    /* la pagina dice se c'è una seduta aperta e quali pulsanti servono (TmsSeduta.pip) */
    void impostaPip(boolean attivo, List<String[]> azioni) {
        pipVoluto = attivo;
        pipAzioni.clear(); if (azioni != null) pipAzioni.addAll(azioni);
        if (!pipSupportato(this)) return;
        try { setPictureInPictureParams(parametri(attivo)); } catch (Exception e) { }
    }

    /* fino ad Android 11: si entra nella finestra mobile quando l'utente esce dall'app */
    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (pipVoluto && pipSupportato(this) && Build.VERSION.SDK_INT < 31) {
            try { enterPictureInPictureMode(parametri(false)); } catch (Exception e) { }
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent != null && TmsWidget.AZIONE.equals(intent.getAction())) {
            TmsSedutaPlugin.daWidget();
            intent.setAction(Intent.ACTION_MAIN);   /* una volta sola: non di nuovo se l'attività si ricrea */
        }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean inPip, Configuration nuova) {
        super.onPictureInPictureModeChanged(inPip, nuova);
        TmsSedutaPlugin.pipCambiato(inPip);
    }
}
