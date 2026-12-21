package __PACKAGE__

import android.Manifest
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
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

    override fun onCreate(savedInstanceState: Bundle?) {
        val bars = SystemBarStyle.dark(Color.TRANSPARENT)
        enableEdgeToEdge(statusBarStyle = bars, navigationBarStyle = bars)
        super.onCreate(savedInstanceState)
        // Pad the page away from the status bar, navigation bar, camera cutout and keyboard here:
        // the WebView's own CSS safe-area values are not reliable across Android versions.
        val root = findViewById<android.view.View>(android.R.id.content)
        root.setBackgroundColor(Color.parseColor("#12141c"))
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val i = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            v.setPadding(i.left, i.top, i.right, i.bottom)
            WindowInsetsCompat.CONSUMED
        }
        applySystemBars()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        applySystemBars()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applySystemBars()
    }

    /** A phone held sideways has little height, so hide the system bars there (swipe to peek). */
    private fun applySystemBars() {
        val c = resources.configuration
        val phoneSideways = c.orientation == Configuration.ORIENTATION_LANDSCAPE && c.smallestScreenWidthDp < 600
        val ctl = WindowCompat.getInsetsController(window, window.decorView)
        ctl.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (phoneSideways) ctl.hide(WindowInsetsCompat.Type.systemBars()) else ctl.show(WindowInsetsCompat.Type.systemBars())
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

        /** true: keep the app sideways. false: follow the phone's rotation. */
        @JavascriptInterface
        fun setLandscape(on: Boolean) {
            runOnUiThread {
                requestedOrientation = if (on) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                    else ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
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
