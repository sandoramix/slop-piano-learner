package __PACKAGE__

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.JavascriptInterface
import androidx.core.content.FileProvider
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/** Lets the page ask for the installed version and install a newer APK downloaded from the GitHub release. */
class UpdateFileProvider : FileProvider()

class Updater(private val act: Activity, private val emit: (String) -> Unit) {
    private val allowedPrefix = "https://github.com/__REPO__/releases/download/"
    @Volatile private var busy = false

    @JavascriptInterface
    fun version(): String = try {
        act.packageManager.getPackageInfo(act.packageName, 0).versionName ?: "0"
    } catch (e: Exception) { "0" }

    @JavascriptInterface
    fun install(url: String) {
        if (!url.startsWith(allowedPrefix)) { error("refusing to download from $url"); return }
        if (busy) return
        if (Build.VERSION.SDK_INT >= 26 && !act.packageManager.canRequestPackageInstalls()) {
            error("allow \"Install unknown apps\" for Piano Practice, then tap Update again")
            act.runOnUiThread {
                act.startActivity(
                    Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${act.packageName}"))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            }
            return
        }
        busy = true
        Thread {
            try {
                val dir = File(act.cacheDir, "updates").apply { mkdirs() }
                val file = File(dir, "update.apk")
                val c = URL(url).openConnection() as HttpURLConnection
                c.connectTimeout = 15000
                c.readTimeout = 30000
                if (c.responseCode != 200) throw IllegalStateException("download failed (HTTP ${c.responseCode})")
                val total = c.contentLengthLong
                var done = 0L
                var lastPct = -1
                c.inputStream.use { input ->
                    file.outputStream().use { out ->
                        val buf = ByteArray(64 * 1024)
                        while (true) {
                            val n = input.read(buf)
                            if (n < 0) break
                            out.write(buf, 0, n)
                            done += n
                            if (total > 0) {
                                val pct = (done * 100 / total).toInt()
                                if (pct != lastPct) { lastPct = pct; emit("window.__updateProgress&&window.__updateProgress($pct)") }
                            }
                        }
                    }
                }
                val uri = FileProvider.getUriForFile(act, "${act.packageName}.updates", file)
                val i = Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                act.runOnUiThread { act.startActivity(i) }
                emit("window.__updateProgress&&window.__updateProgress(100)")
            } catch (e: Exception) {
                error(e.message ?: e.toString())
            } finally {
                busy = false
            }
        }.start()
    }

    private fun error(msg: String) {
        emit("window.__updateError&&window.__updateError(${org.json.JSONObject.quote(msg)})")
    }
}
