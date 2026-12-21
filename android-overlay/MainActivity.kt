package __PACKAGE__

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.result.contract.ActivityResultContracts
import org.json.JSONObject

class MainActivity : TauriActivity() {
    private var web: WebView? = null
    private var pendingRate = 48000
    private var pendingMic = false
    private var mic: MicCapture? = null

    private val micPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        when {
            !ok -> fail("microphone permission denied. Tap Retry, or allow it in Settings → Apps → Piano Practice → Permissions")
            pendingMic -> beginMic()
            else -> askProjection()
        }
    }

    private val projectionLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val data: Intent? = r.data
        if (r.resultCode == RESULT_OK && data != null) {
            AudioCaptureService.start(this, r.resultCode, data, pendingRate)
        } else {
            fail("screen-capture permission denied (choose \"Entire screen\" and allow)")
        }
    }

    override fun onWebViewCreate(webView: WebView) {
        super.onWebViewCreate(webView)
        web = webView
        AudioCaptureService.listener = object : AudioCaptureService.Listener {
            override fun onReady() = js("window.__nativeAudioReady&&window.__nativeAudioReady()")
            override fun onChunk(b64: String) = js("window.__nativeAudio&&window.__nativeAudio('$b64')")
            override fun onError(msg: String) =
                js("window.__nativeAudioError&&window.__nativeAudioError(${JSONObject.quote(msg)})")
            override fun onStopped() = js("window.__nativeAudioStopped&&window.__nativeAudioStopped()")
        }
        webView.addJavascriptInterface(Bridge(), "AndroidAudio")
        webView.addJavascriptInterface(Updater(this) { code -> js(code) }, "AndroidApp")
    }

    override fun onDestroy() {
        mic?.stop()
        if (isFinishing) AudioCaptureService.stop(this)
        super.onDestroy()
    }

    private fun beginMic() {
        mic?.stop()
        mic = MicCapture(pendingRate).also { it.start() }
    }

    private fun js(code: String) {
        web?.post { web?.evaluateJavascript(code, null) }
    }

    private fun fail(msg: String) = js("window.__nativeAudioError&&window.__nativeAudioError(${JSONObject.quote(msg)})")

    private fun askProjection() {
        val mpm = getSystemService(MediaProjectionManager::class.java)
        projectionLauncher.launch(mpm.createScreenCaptureIntent())
    }

    inner class Bridge {
        @JavascriptInterface
        fun available(): Boolean = Build.VERSION.SDK_INT >= 29

        /** Capture what other apps play. */
        @JavascriptInterface
        fun start(rate: Int) = begin(rate, false)

        /** Capture the phone's microphone. */
        @JavascriptInterface
        fun startMic(rate: Int) = begin(rate, true)

        private fun begin(rate: Int, forMic: Boolean) {
            runOnUiThread {
                pendingRate = rate
                pendingMic = forMic
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    if (forMic) beginMic() else askProjection()
                } else micPermission.launch(Manifest.permission.RECORD_AUDIO)
            }
        }

        @JavascriptInterface
        fun stop() {
            runOnUiThread {
                mic?.stop(); mic = null
                AudioCaptureService.stop(this@MainActivity)
            }
        }
    }
}
