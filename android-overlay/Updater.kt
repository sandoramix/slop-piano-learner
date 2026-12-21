package __PACKAGE__

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.JavascriptInterface
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream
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

    /** The APK for this release. Kept between runs, so an interrupted update doesn't start over. */
    private fun apkFor(url: String): File {
        val tag = url.removePrefix(allowedPrefix).substringBefore('/').replace(Regex("[^A-Za-z0-9._-]"), "_")
        return File(File(act.cacheDir, "updates").apply { mkdirs() }, "update-$tag.apk")
    }

    @JavascriptInterface
    fun cached(url: String): Boolean = url.startsWith(allowedPrefix) && apkFor(url).exists()

    @JavascriptInterface
    fun install(url: String) {
        if (!url.startsWith(allowedPrefix)) { error("refusing to download from $url"); return }
        if (busy) return
        busy = true
        Thread {
            try {
                val file = apkFor(url)
                if (!file.exists()) download(url, file)
                emit("window.__updateProgress&&window.__updateProgress(100)")
                openInstaller(file)
            } catch (e: Exception) {
                error(e.message ?: e.toString())
            } finally {
                busy = false
            }
        }.start()
    }

    /** Downloads into a .part file, continuing where an earlier attempt stopped. */
    private fun download(url: String, file: File) {
        val part = File(file.path + ".part")
        file.parentFile?.listFiles()?.forEach { if (it != part) it.delete() }   // older releases
        var have = if (part.exists()) part.length() else 0L
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 15000
        c.readTimeout = 30000
        if (have > 0) c.setRequestProperty("Range", "bytes=$have-")
        val code = c.responseCode
        if (code == 416) { part.delete(); throw IllegalStateException("stale partial download, tap Update again") }
        if (code != 200 && code != 206) throw IllegalStateException("download failed (HTTP $code)")
        if (code == 200) have = 0L                                              // server ignored the Range
        val total = if (c.contentLengthLong > 0) have + c.contentLengthLong else -1L
        var done = have
        var lastPct = -1
        c.inputStream.use { input ->
            FileOutputStream(part, code == 206).use { out ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n < 0) break
                    out.write(buf, 0, n)
                    done += n
                    if (total > 0) {
                        val pct = (done * 100 / total).toInt().coerceAtMost(99)
                        if (pct != lastPct) { lastPct = pct; emit("window.__updateProgress&&window.__updateProgress($pct)") }
                    }
                }
            }
        }
        if (total > 0 && done < total) throw IllegalStateException("connection lost, tap Update to resume")
        if (!part.renameTo(file)) throw IllegalStateException("could not save the download")
    }

    private fun openInstaller(file: File) {
        act.runOnUiThread {
            if (Build.VERSION.SDK_INT >= 26 && !act.packageManager.canRequestPackageInstalls()) {
                error("allow \"Install unknown apps\" for Piano Practice, then tap Install")
                act.startActivity(
                    Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${act.packageName}"))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
                return@runOnUiThread
            }
            val uri = FileProvider.getUriForFile(act, "${act.packageName}.updates", file)
            // ignored by Android when the app is in the background; the page keeps an Install button for that
            act.startActivity(
                Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }
    }

    private fun error(msg: String) {
        emit("window.__updateError&&window.__updateError(${org.json.JSONObject.quote(msg)})")
    }
}
