package com.trainingmonitorsystem.scheda;

/* ════ TMS Scheda (APK) — plugin nativo «TmsFile» ════
   Fa dal lato Android le poche cose che dentro un'app non funzionano come nel browser:
   · il tasto INDIETRO del telefono: chiede alla pagina (window.tmsIndietro) di risalire di un
     livello; se la pagina è già al menu, Android fa quello che fa di solito (chiude l'app);
   · info(): la versione di Android e dell'app (la bilancia ne ha bisogno: fino ad Android 11
     Android pretende la posizione accesa per cercare dispositivi Bluetooth);
   · condividi() (12/12/2026, nato per la prova del battito, poi tolta): un file di testo da mandare a chi serve: lo
     salva nei Download del telefono (da Android 10) e apre la finestra «Condividi» di Android (window.tmsCondividi).
   Dal 17/11/2026 la scheda non arriva più come file («Apri con», «Condividi») e il rientro per il
   coach non si salva più: PC e telefono si scambiano tutto dalla cartella condivisa (TmsCartella).
   Il sorgente vero sta in app-android/nativo/: scripts/patch-android.js lo copia nel progetto
   Android generato. */

import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "TmsFile")
public class TmsFilePlugin extends Plugin {

    private OnBackPressedCallback indietro;

    @Override
    public void load() {
        indietro = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                tastoIndietro();
            }
        };
        getActivity().getOnBackPressedDispatcher().addCallback(getActivity(), indietro);
    }

    /* ── tasto indietro: decide la pagina ── */
    private void tastoIndietro() {
        String js = "(function(){try{return !!(window.tmsIndietro&&window.tmsIndietro());}catch(e){return false;}})()";
        getBridge().getWebView().evaluateJavascript(js, valore -> {
            if (!"true".equals(valore)) {
                /* la pagina è al livello più alto: comportamento normale di Android */
                indietro.setEnabled(false);
                getActivity().getOnBackPressedDispatcher().onBackPressed();
                indietro.setEnabled(true);
            }
        });
    }

    /* ── informazioni per la pagina: versione di Android e dell'app ── */
    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("sdk", Build.VERSION.SDK_INT);
        try {
            PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            r.put("versione", pi.versionName);
        } catch (Exception e) {
            r.put("versione", "");
        }
        call.resolve(r);
    }

    /* ── un file di testo da condividere: nei Download (Android 10+) e nella finestra «Condividi» ── */
    @PluginMethod
    public void condividi(PluginCall call) {
        String nome = String.valueOf(call.getString("nome", "TMS.txt")).replaceAll("[^A-Za-z0-9._-]", "_");
        if (!nome.endsWith(".txt")) nome += ".txt";
        byte[] dati = String.valueOf(call.getString("testo", "")).getBytes(StandardCharsets.UTF_8);
        String salvato = "";
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.MediaColumns.DISPLAY_NAME, nome);
                cv.put(MediaStore.MediaColumns.MIME_TYPE, "text/plain");
                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri u = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (u != null) {
                    try (OutputStream o = getContext().getContentResolver().openOutputStream(u)) { if (o != null) o.write(dati); }
                    salvato = Environment.DIRECTORY_DOWNLOADS + "/" + nome;
                }
            } catch (Exception e) { salvato = ""; }
        }
        try {
            File dir = new File(getContext().getCacheDir(), "condivisi");
            if (!dir.isDirectory() && !dir.mkdirs()) throw new Exception("cartella non creata");
            File f = new File(dir, nome);
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(dati); }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_STREAM, uri);
            i.putExtra(Intent.EXTRA_SUBJECT, nome);
            i.setClipData(ClipData.newRawUri(nome, uri));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent scelta = Intent.createChooser(i, call.getString("titolo", nome));
            scelta.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(scelta);
            JSObject r = new JSObject(); r.put("salvato", salvato); r.put("condiviso", true);
            call.resolve(r);
        } catch (Exception e) {
            if (!salvato.isEmpty()) { JSObject r = new JSObject(); r.put("salvato", salvato); r.put("condiviso", false); call.resolve(r); }
            else call.reject("file non condiviso: " + e.getMessage());
        }
    }
}
