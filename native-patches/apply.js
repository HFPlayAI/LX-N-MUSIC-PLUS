const fs = require('node:fs')
const path = require('node:path')

const repoRoot = path.join(__dirname, '..')
const trackPlayerRoot = path.join(
  repoRoot,
  'node_modules',
  'react-native-track-player',
  'android',
  'src',
  'main',
  'java',
  'com',
  'guichaguri',
  'trackplayer',
)

const patchFile = (relativePath, replacements) => {
  const filePath = path.join(trackPlayerRoot, relativePath)
  if (!fs.existsSync(filePath)) return
  let source = fs.readFileSync(filePath, 'utf8')
  let changed = false
  for (const [before, after] of replacements) {
    if (source.includes(after)) continue
    if (!source.includes(before)) {
      throw new Error(`Patch target not found in ${relativePath}`)
    }
    source = source.replace(before, after)
    changed = true
  }
  if (changed) {
    fs.writeFileSync(filePath, source)
    console.log(`patched ${path.relative(repoRoot, filePath)}`)
  }
}

const processorRoot = path.join(
  __dirname,
  'react-native-track-player',
  'android',
  'src',
  'main',
  'java',
  'com',
  'guichaguri',
  'trackplayer',
  'service',
  'player',
)
const processorTarget = path.join(trackPlayerRoot, 'service', 'player')
for (const name of fs.readdirSync(processorRoot)) {
  const from = path.join(processorRoot, name)
  const to = path.join(processorTarget, name)
  if (!fs.existsSync(path.dirname(to))) continue
  const source = fs.readFileSync(from)
  if (!fs.existsSync(to) || !fs.readFileSync(to).equals(source)) {
    fs.writeFileSync(to, source)
    console.log(`patched ${path.relative(repoRoot, to)}`)
  }
}

patchFile('service/MusicManager.java', [[
  '        DefaultRenderersFactory renderersFactory = new DefaultRenderersFactory(service);',
  `        // Sound effects run in the decoder pipeline before speed/pitch handling.
        DefaultRenderersFactory renderersFactory = new DefaultRenderersFactory(service) {
            @Override
            protected androidx.media3.exoplayer.audio.AudioSink buildAudioSink(Context context, boolean enableFloatOutput, boolean enableAudioTrackPlaybackParams) {
                return new androidx.media3.exoplayer.audio.DefaultAudioSink.Builder(context)
                        .setEnableFloatOutput(enableFloatOutput)
                        .setEnableAudioTrackPlaybackParams(enableAudioTrackPlaybackParams)
                        .setAudioProcessors(new androidx.media3.common.audio.AudioProcessor[]{
                                com.guichaguri.trackplayer.service.player.EqualizerAudioProcessor.INSTANCE,
                                com.guichaguri.trackplayer.service.player.ConvolutionAudioProcessor.INSTANCE,
                                com.guichaguri.trackplayer.service.player.PannerAudioProcessor.INSTANCE,
                        })
                        .build();
            }
        };`,
]])

patchFile('service/player/ExoPlayback.java', [[
  '    public int getState() {',
  `    public void setPitch(float pitch) {
        player.setPlaybackParameters(new PlaybackParameters(player.getPlaybackParameters().speed, pitch));
    }

    public void setAudioOffload(boolean enabled) {
        androidx.media3.common.TrackSelectionParameters params = player.getTrackSelectionParameters();
        int mode = enabled
                ? androidx.media3.common.TrackSelectionParameters.AudioOffloadPreferences.AUDIO_OFFLOAD_MODE_ENABLED
                : androidx.media3.common.TrackSelectionParameters.AudioOffloadPreferences.AUDIO_OFFLOAD_MODE_DISABLED;
        if (params.audioOffloadPreferences.audioOffloadMode == mode) return;
        player.setTrackSelectionParameters(params.buildUpon()
                .setAudioOffloadPreferences(params.audioOffloadPreferences.buildUpon().setAudioOffloadMode(mode).build())
                .build());
    }

    public int getState() {`,
]])

patchFile('module/MusicModule.java', [[
  `    @ReactMethod
    public void getRate(final Promise callback) {`,
  `    @ReactMethod
    public void setPitch(final float pitch, final Promise callback) {
        waitForConnection(() -> {
            binder.getPlayback().setPitch(pitch);
            callback.resolve(null);
        });
    }

    @ReactMethod
    public void setAudioOffload(final boolean enabled, final Promise callback) {
        waitForConnection(() -> {
            binder.getPlayback().setAudioOffload(enabled);
            callback.resolve(null);
        });
    }

    @ReactMethod
    public void setConvolution(final String fileName, final double mainGain, final double sendGain, final Promise callback) {
        com.guichaguri.trackplayer.service.player.ConvolutionAudioProcessor.INSTANCE.setConvolution(
                getReactApplicationContext().getAssets(), fileName, (float) mainGain, (float) sendGain);
        callback.resolve(null);
    }

    @ReactMethod
    public void setEqualizer(final ReadableArray gains, final Promise callback) {
        float[] values = new float[gains.size()];
        for (int i = 0; i < values.length; i++) values[i] = (float) gains.getDouble(i);
        com.guichaguri.trackplayer.service.player.EqualizerAudioProcessor.INSTANCE.setGains(values);
        callback.resolve(null);
    }

    @ReactMethod
    public void setPanner(final boolean enabled, final double soundR, final double speed, final Promise callback) {
        com.guichaguri.trackplayer.service.player.PannerAudioProcessor.INSTANCE.setPanner(enabled, (float) soundR, (float) speed);
        callback.resolve(null);
    }

    @ReactMethod
    public void getRate(final Promise callback) {`,
]])
