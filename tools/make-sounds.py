"""Turns the source recordings into evenly loud loops for assets/sound: python tools/make-sounds.py <folder of .ogg recordings>

Each loop is its own length plus a repeat of its first second, so the game can loop inside it with no gap.
Where the recordings come from: assets/sound/CREDITS.md. Needs ffmpeg and numpy."""
import subprocess, sys
import numpy as np

RATE, JOIN, EXTRA = 44100, 3.0, 1.0
# name: source, start, length in seconds, cleaning
LOOPS = {
    'birds': ('birds', 2, 118, 'highpass=f=1500:p=2,highpass=f=1300:p=2,bandreject=f=5700:width_type=h:w=500'),
    'stream': ('stream', 8, 62, 'highpass=f=130,treble=g=-9:f=3200,lowpass=f=8000'),
    'wind': ('wind', 0, 14.6, 'highpass=f=45,lowpass=f=5000'),
    'rain': ('rain', 40, 48, 'highpass=f=140,treble=g=-8:f=3200,lowpass=f=8000'),
    'fire': ('fireplace', 0.4, 24.6, 'highpass=f=60,treble=g=-9:f=3500,lowpass=f=8500'),
}
for name, (source, start, length, clean) in LOOPS.items():
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{sys.argv[1]}/{source}.ogg', '-af', clean, '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).reshape(-1, 2)[int(start * RATE):int((start + length) * RATE)].copy()
    n = int(JOIN * RATE); t = np.linspace(0, np.pi / 2, n)[:, None]
    a[:n] = a[:n] * np.sin(t) + a[-n:] * np.cos(t); a = a[:-n]                      # the end melts into the start
    a *= 0.06 / np.sqrt((a ** 2).mean()); a = np.tanh(a / 0.7) * 0.7
    b = np.concatenate([a, a[:int(EXTRA * RATE)]])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-b:a', '96k', f'assets/sound/{name}.mp3'], input=b.astype(np.float32).tobytes(), check=True)
    print(name, f'loop {len(a) / RATE:.4f} s, peak {abs(b).max():.2f}')
