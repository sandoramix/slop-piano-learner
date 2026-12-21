package __PACKAGE__

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Base64
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Records the phone's microphone and hands 16-bit mono PCM chunks to the WebView (same path as AudioCaptureService). */
class MicCapture(private val rate: Int) {
    @Volatile private var running = false

    @SuppressLint("MissingPermission")
    private fun build(source: Int, bufBytes: Int): AudioRecord? = try {
        val r = AudioRecord(source, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, bufBytes)
        if (r.state == AudioRecord.STATE_INITIALIZED) r else { r.release(); null }
    } catch (e: Exception) { null }

    fun start() {
        val chunk = rate / 25
        val minBuf = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val buf = maxOf(minBuf, chunk * 2 * 4)
        // UNPROCESSED skips the phone's gain control and noise filtering, which smear piano notes
        val rec = build(MediaRecorder.AudioSource.UNPROCESSED, buf) ?: build(MediaRecorder.AudioSource.MIC, buf)
        if (rec == null) { AudioCaptureService.listener?.onError("could not open the microphone"); return }
        try { rec.startRecording() } catch (e: Exception) {
            rec.release(); AudioCaptureService.listener?.onError(e.message ?: "could not start the microphone"); return
        }
        running = true
        AudioCaptureService.listener?.onReady()
        Thread {
            val shorts = ShortArray(chunk)
            val bytes = ByteArray(chunk * 2)
            try {
                while (running) {
                    val n = rec.read(shorts, 0, chunk)
                    if (n < 0) break
                    if (n == 0) continue
                    ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().put(shorts, 0, n)
                    AudioCaptureService.listener?.onChunk(Base64.encodeToString(bytes, 0, n * 2, Base64.NO_WRAP))
                }
            } catch (_: Exception) {
            } finally {
                try { rec.stop() } catch (_: Exception) {}
                rec.release()
            }
        }.also { it.isDaemon = true; it.start() }
    }

    fun stop() { running = false }
}
