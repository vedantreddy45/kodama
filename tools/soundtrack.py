"""Build the 30-second film mix. Requires NumPy."""
import sys
import wave
import numpy as np

rate = 48000
count = rate * 30
out = np.zeros((count, 2))
t = np.arange(count) / rate
rng = np.random.default_rng(3352)
rand = rng.uniform


def noise(lo, hi, width, n):
    hz = np.fft.rfftfreq(n, 1/rate)
    mask = np.minimum(np.clip((hz-lo)/width, 0, 1), np.clip((hi-hz)/width, 0, 1))
    a = np.fft.irfft(np.fft.rfft(rng.standard_normal(n))*mask, n=n)
    return a / a.std()


def put(at, wave, pan=0):
    i = round(at*rate)
    if i >= count:
        return
    wave = wave[:count-i]
    out[i:i+len(wave)] += wave[:, None]*np.sqrt([.5-.5*pan, .5+.5*pan])


def call(at, duration, f0, f1, amp, pan, speed=0, tremolo=0):
    x = t[:round(duration*rate)]
    u = x / duration
    hz = f0 + (f1-f0)*np.sin(u*1.9) + tremolo*np.sin(2*np.pi*speed*x)
    signal = np.sin(2*np.pi*np.cumsum(hz)/rate)*np.sin(np.pi*u)**1.35
    put(at, amp*signal, pan)
    put(at+.167, amp*.16*signal, -pan*.6)


# Breezes and fine water in the canopy rise and fall separately.
for pan in [-.88,.88]:
    for lo, hi, w, level in [(60, 520, 135, .018), (650, 2800, 680, .008),
                               (3100, 8800, 1850, .0045)]:
        envelope = np.interp(t, np.linspace(0, 30, 32), rand(.45, 1.2, 32))
        put(0, level*noise(lo, hi, w, count)*envelope, pan)
for i in range(265):
    f = rand(650, 2400)
    call(rand(.1,30), rand(.018,.067), f, f*1.5, rand(.001,.011), rand(-1,1))

for at, pan, f in [(1.1,-.72,2150), (3.55,.62,2460), (10.22,.54,1910),
                   (14.12,-.76,2320), (7.68,-.51,2160), (18.1,.81,2180), (24.37,-.63,1760), (27.32,-.68,1680)]:
    call(at,.24,f,f*1.32,.046,pan,11,28)
    call(at+.285,.37,f*1.23,f*.83,.032,pan,14,41)
    call(at+.58,.18,f*1.1,f*.93,.017,pan,19,43)

# A bronze bell carries up the valley. Slightly split partials create beating.
for f, gain, tau in [(98,.075,4.4),(196,.169,3.8),(197.1,.06,3.4),
                     (397,.084,2.7),(564,.051,2.2),(832,.02,1.7),(1247,.014,.73)]:
    x = t[:rate*16]
    strike = np.sin(2*np.pi*f*x)*gain*np.exp(-x/tau)*(1-np.exp(-x/.031))
    put(2.04,strike,-.24)
    put(17.38,strike*.69,.27)
    put(26.65,strike*.4,-.49)
    for i in range(23):
        d = rand(.1,1.83)
        put(2.04+d,strike*.143*np.exp(-d*1.7),rand(-.91,.91))

for at, pan in [(4.73,-.59),(8.44,-.55),(12.71,.44)]:
    for f in (784,1175,1569):
        x = t[:rate*4]
        put(at,np.sin(2*np.pi*f*x)*.016*np.exp(-x/.82)*(1-np.exp(-x/.07)),pan)

out *= (np.minimum(1,t/.52)*np.clip((30-t)/1.6,0,1))[:,None]
out *= .84/np.max(np.abs(out))
with wave.open(sys.argv[1], 'wb') as wav:
    wav.setparams((2,2,rate,count,'NONE','not compressed'))
    wav.writeframes((out*32767).astype('<i2').tobytes())
