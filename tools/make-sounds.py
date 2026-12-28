"""Turns the source recordings into evenly loud loops and single calls for assets/sound: python tools/make-sounds.py <folder of recordings>
A source is found by its name with any ending, and what has no source in the folder is left as it is.

Each loop is its own length plus a repeat of its first second, so the game can loop inside it with no gap.
Where the recordings come from: assets/sound/CREDITS.md. Needs ffmpeg and numpy."""
import glob, subprocess, sys
import numpy as np

RATE, JOIN, EXTRA = 44100, 3.0, 1.0
# name: source, start, length in seconds, cleaning
LOOPS = {
    'birds': ('birds', 2, 118, 'highpass=f=1500:p=2,highpass=f=1300:p=2,bandreject=f=5700:width_type=h:w=500'),
    'stream': ('stream', 8, 62, 'highpass=f=130,treble=g=-9:f=3200,lowpass=f=8000'),
    'wind': ('wind', 0, 14.6, 'highpass=f=45,lowpass=f=5000'),
    'rain': ('rain', 40, 48, 'highpass=f=140,treble=g=-8:f=3200,lowpass=f=8000'),
    'fire': ('fireplace', 0.4, 24.6, 'highpass=f=60,treble=g=-9:f=3500,lowpass=f=8500'),
    'needles': ('670307', 20, 43, 'highpass=f=160,lowpass=f=9000'),
    'leaves': ('452317', 1, 38, 'highpass=f=350,lowpass=f=11000'),
    'ridge': ('759918', 60, 40, 'highpass=f=90:p=2,lowpass=f=6000'),
    'plane_idle': ('322321', 40, 16, 'highpass=f=30,lowpass=f=5000'),
}
# Heard once: name: source, start, length, fade in, fade out, cleaning
CALLS = {
    'howl_1': ('500646', 1.2, 22.5, 0.3, 2.5, 'highpass=f=220:p=2'),
    'howl_2': ('nps_wolf', 0.15, 8.1, 0.06, 2.5, 'highpass=f=240:p=2,highpass=f=240:p=2,afftdn=nr=12:nf=-35'),
    'wolves_1': ('158780', 1.3, 31, 0.6, 3, 'highpass=f=260:p=2,highpass=f=260:p=2'),
    'wolves_2': ('651193', 34, 38, 2.5, 5, 'highpass=f=300:p=2,highpass=f=300:p=2,afftdn=nr=10:nf=-45'),
    'ice_1': ('737896', 22.7, 5.8, 0.02, 2.5, 'highpass=f=35'),
    'ice_2': ('737896', 43.7, 8.4, 0.05, 2, 'highpass=f=35'),
    'ice_3': ('613571', 117.2, 6, 0.05, 2, 'highpass=f=35'),
    'ice_4': ('737896', 52.2, 5.5, 0.05, 2.5, 'highpass=f=35'),
    'plane_in': ('523375', 6, 14, 1.2, 5, 'highpass=f=50'),
    'plane_out': ('437760', 8.5, 46, 0.6, 12, 'highpass=f=45'),
}
def read(source, start, length, clean, channels):
    files = glob.glob(f'{sys.argv[1]}/{source}.*')
    if not files: return None
    raw = subprocess.run(['ffmpeg', '-v', 'fatal', '-i', files[0], '-af', clean, '-ac', str(channels), '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, channels)[int(start * RATE):int((start + length) * RATE)].copy()

for name, (source, start, length, begin, end, clean) in CALLS.items():
    a = read(source, start, length, clean, 1)
    if a is None: continue
    n, m = int(begin * RATE), int(end * RATE); a[:n] *= np.linspace(0, 1, n)[:, None] ** 2; a[-m:] *= np.linspace(1, 0, m)[:, None] ** 2
    e = np.sqrt(np.convolve(a[:, 0] ** 2, np.ones(RATE // 5) / (RATE // 5), 'same')).max()          # evened by the loudest fifth of a second
    a *= 0.3 / e; a = np.tanh(a / 0.9) * 0.9
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '64k', f'assets/sound/{name}.mp3'], input=a.astype(np.float32).tobytes(), check=True)
    print(name, f'{len(a) / RATE:.1f} s, peak {abs(a).max():.2f}, average {20 * np.log10(np.sqrt((a ** 2).mean())):.0f} dB')

for name, (source, start, length, clean) in LOOPS.items():
    a = read(source, start, length, clean, 2)
    if a is None: continue
    n = int(JOIN * RATE); t = np.linspace(0, np.pi / 2, n)[:, None]
    a[:n] = a[:n] * np.sin(t) + a[-n:] * np.cos(t); a = a[:-n]                      # the end melts into the start
    a *= 0.06 / np.sqrt((a ** 2).mean()); a = np.tanh(a / 0.7) * 0.7
    b = np.concatenate([a, a[:int(EXTRA * RATE)]])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-b:a', '96k', f'assets/sound/{name}.mp3'], input=b.astype(np.float32).tobytes(), check=True)
    print(name, f'loop {len(a) / RATE:.4f} s, peak {abs(b).max():.2f}')
