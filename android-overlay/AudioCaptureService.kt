package __PACKAGE__

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Process
import android.util.Base64
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * Records what other apps are playing (Android 10+ AudioPlaybackCapture) and hands
 * 16-bit mono PCM chunks to the WebView. The app's own sound is excluded.
 */
class AudioCaptureService : Service() {
    interface Listener {
        fun onReady()
        fun onChunk(b64: String)
        fun onError(msg: String)
        fun onStopped()
    }

    companion object {
        @Volatile var listener: Listener? = null
        private const val CHANNEL = "audio_capture"
        private const val NOTIF_ID = 42
        private const val EXTRA_CODE = "code"
        private const val EXTRA_DATA = "data"
        private const val EXTRA_RATE = "rate"

        fun start(ctx: Context, code: Int, data: Intent, rate: Int) {
            val i = Intent(ctx, AudioCaptureService::class.java)
                .putExtra(EXTRA_CODE, code).putExtra(EXTRA_DATA, data).putExtra(EXTRA_RATE, rate)
            ctx.startForegroundService(i)
        }

        fun stop(ctx: Context) {
            ctx.stopService(Intent(ctx, AudioCaptureService::class.java))
        }
    }

    @Volatile private var running = false
    private var projection: MediaProjection? = null
    private var worker: Thread? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null) { stopSelf(); return START_NOT_STICKY }
        goForeground()
        val code = intent.getIntExtra(EXTRA_CODE, 0)
        val rate = intent.getIntExtra(EXTRA_RATE, 48000)
        @Suppress("DEPRECATION")
        val data: Intent? = if (Build.VERSION.SDK_INT >= 33)
            intent.getParcelableExtra(EXTRA_DATA, Intent::class.java) else intent.getParcelableExtra(EXTRA_DATA)
        if (data == null) { fail("no screen-capture grant"); return START_NOT_STICKY }
        try {
            begin(code, data, rate)
        } catch (e: Exception) {
            fail(e.message ?: e.toString())
        }
        return START_NOT_STICKY
    }

    private fun goForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Listening to phone audio", NotificationManager.IMPORTANCE_LOW))
        val icon = if (applicationInfo.icon != 0) applicationInfo.icon else android.R.drawable.ic_media_play
        val n = Notification.Builder(this, CHANNEL)
            .setContentTitle("Piano Practice")
            .setContentText("Listening to phone audio")
            .setSmallIcon(icon)
            .setOngoing(true)
            .build()
        startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
    }

    private fun begin(code: Int, data: Intent, rate: Int) {
        val mpm = getSystemService(MediaProjectionManager::class.java)
        val proj: MediaProjection = mpm.getMediaProjection(code, data)
            ?: throw IllegalStateException("screen-capture grant was rejected")
        // Android 14 requires a callback to be registered before capturing
        proj.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() { stopSelf() }
        }, Handler(Looper.getMainLooper()))
        projection = proj

        val cfg = AudioPlaybackCaptureConfiguration.Builder(proj)
            .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
            .addMatchingUsage(AudioAttributes.USAGE_GAME)
            .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
            .excludeUid(Process.myUid())
            .build()
        val fmt = AudioFormat.Builder()
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(rate)
            .setChannelMask(AudioFormat.CHANNEL_IN_MONO)
            .build()
        val chunk = rate / 25                                   // 40 ms per message
        val minBuf = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val rec = AudioRecord.Builder()
            .setAudioPlaybackCaptureConfig(cfg)
            .setAudioFormat(fmt)
            .setBufferSizeInBytes(maxOf(minBuf, chunk * 2 * 4))
            .build()
        if (rec.state != AudioRecord.STATE_INITIALIZED) {
            rec.release()
            throw IllegalStateException("could not start audio capture")
        }
        rec.startRecording()
        running = true
        listener?.onReady()

        worker = Thread {
            val shorts = ShortArray(chunk)
            val bytes = ByteArray(chunk * 2)
            try {
                while (running) {
                    val n = rec.read(shorts, 0, chunk)
                    if (n < 0) break
                    if (n == 0) continue
                    ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().put(shorts, 0, n)
                    listener?.onChunk(Base64.encodeToString(bytes, 0, n * 2, Base64.NO_WRAP))
                }
            } catch (_: Exception) {
            } finally {
                try { rec.stop() } catch (_: Exception) {}
                rec.release()
            }
        }.also { it.isDaemon = true; it.start() }
    }

    private fun fail(msg: String) {
        listener?.onError(msg)
        stopSelf()
    }

    override fun onDestroy() {
        val wasRunning = running
        running = false
        try { projection?.stop() } catch (_: Exception) {}
        projection = null
        if (wasRunning) listener?.onStopped()
        super.onDestroy()
    }
}
