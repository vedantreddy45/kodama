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


# The bell trail. An original G, A-flat, C, D, E-flat melody.
# Each phrase answers the previous one at a different point on the path.
pi = np.pi


def pitch(note):
    return 440 * 2**((note-69)/12)


def string(at, note, strength, pan):
    x = t[:rate*5]
    f = pitch(note)
    # A small initial pitch kick, a stiff string and a bridge reflection.
    phase = 2*pi*f*(x+.00065*(1-np.exp(-x/.054)))
    sound = np.zeros_like(x)
    pick = rand(.13, .22)
    for k in range(1, 13):
        partial = k*np.sqrt(1+.00018*k*k)
        decay = np.exp(-x*(.92+.32*k+.019*k*k))
        sound += np.sin(phase*partial)*decay*np.sin(pi*pick*k)/k**1.2
    sound += .07*noise(1100,5900,800,len(x))*np.exp(-x*115)
    sound *= (1-np.exp(-x/.003))*strength
    put(at,sound,pan)
    put(at+.036,sound*.19,-pan)
    put(at+.257,sound*.097,-pan*.8)


def flute(at, note, length, weight, scoop=0):
    x = t[:round(rate*length)]
    # Portamento at the onset and vibrato that develops as the note opens.
    hz = pitch(note)*2**((scoop*np.exp(-x/.057)-.23*np.exp(-x/.12))/12)
    hz *= 1+.0048*np.sin(2*pi*(4.65*x+.19*x*x))*(1-np.exp(-x/.45))
    phase = 2*pi*np.cumsum(hz)/rate
    envelope = (1-np.exp(-x/.064))*np.clip((length-x)/.24,0,1)**1.6
    envelope *= .91+.09*np.sin(2*pi*x*1.74)
    voice = np.sin(phase)+.26*np.sin(2*phase+.4)+.125*np.sin(3*phase+.6)
    voice += .042*np.sin(4*phase)+.022*np.sin(5*phase+.7)
    voice += noise(720,4100,610,len(x))*(.024+.058*np.exp(-x/.12))
    put(at, voice*envelope*weight,.14)


for at, note, gain in [
    (.13,43,.32),(.31,50,.23),(.68,55,.28),(1.48,56,.16),(1.82,55,.19),
    (3.12,50,.18),(4.13,48,.24),(4.53,55,.18),(5.75,50,.21),(6.51,51,.16),
    (7.21,50,.17),(8.29,43,.27),(8.54,55,.17),(9.64,60,.13),(10.51,55,.17),
    (11.84,48,.26),(12.2,55,.18),(12.53,60,.21),(13.39,62,.17),(14.1,63,.11),
    (14.45,62,.19),(15.32,60,.16),(16.29,55,.18),(17.37,38,.32),(17.48,50,.24),
    (18.51,55,.16),(19.24,56,.17),(19.89,60,.17),(20.54,62,.19),(21.12,63,.13),
    (21.45,62,.21),(22.03,55,.20),(22.65,50,.22),(23.29,48,.22),(23.94,55,.16),
    (24.62,60,.18),(25.43,56,.14),(26.62,43,.31),(26.78,50,.21),(27.07,55,.18),
    (28.02,67,.086)
]:
    string(at,note,gain,rand(-.53,-.15))

for phrase in [
    (2.66,62,1.39,.103,-2),(3.87,63,.5,.085),(4.21,62,1.15,.095,1),
    (5.26,60,.84,.08),(5.94,55,1.89,.082,1),
    (8.99,55,.85,.077),(9.67,56,.69,.075,-1),(10.19,60,1.62,.098,-2),
    (11.71,62,1.58,.092),(13.83,60,1.37,.082),(15.05,55,1.63,.079),
    (17.94,62,1.87,.105,-2),(19.67,63,.88,.089),(20.41,67,1.55,.087,-1),
    (21.83,63,.82,.086),(22.54,62,1.49,.1,1),(23.89,60,1.32,.089),
    (25.08,56,1.15,.072),(26.12,55,2.37,.077,1)
]:
    flute(*phrase)

# Muted drum strokes enter under the climb.
for at,gain in [(12.71,.085),(17.38,.16),(19.93,.10),(21.37,.14),(22.63,.10),
                (23.93,.14),(24.61,.065),(25.41,.10),(26.65,.155)]:
    x=t[:rate*2]
    phase=2*pi*(73.4*x+.92*(1-np.exp(-x/.022)))
    drum=np.sin(phase)+.49*np.sin(phase*1.49)+.28*np.sin(phase*2.16)
    put(at,gain*drum*np.exp(-x*3.8)*(1-np.exp(-x/.005)),.08)

# A bronze bell carries up the valley. Slightly split partials create beating.
for f, gain, tau in [(98,.075,4.4),(196,.169,3.8),(197.1,.06,3.4),
                     (397,.084,2.7),(564,.051,2.2),(832,.02,1.7),(1247,.014,.73)]:
    x = t[:rate*16]
    strike = np.sin(2*np.pi*f*x)*gain*np.exp(-x/tau)*(1-np.exp(-x/.031))
    put(2.04,strike*.58,-.24)
    put(17.38,strike*.69,.27)
    put(26.65,strike*.4,-.49)
    for i in range(23):
        d = rand(.1,1.83)
        put(2.04+d,strike*.083*np.exp(-d*1.7),rand(-.91,.91))

for at, pan in [(4.73,-.59),(8.44,-.55),(12.71,.44)]:
    for f in (784,1175,1569):
        x = t[:rate*4]
        put(at,np.sin(2*np.pi*f*x)*.016*np.exp(-x/.82)*(1-np.exp(-x/.07)),pan)

# Diffuse reflections only follow musical notes. No continuous noise bed.
dry=out.copy()
for delay in np.linspace(.04,1.97,46):
    n=round((delay+rand(-.013,.013))*rate)
    out[n:] += dry[:-n,::-1]*rand(.038,.094)*np.exp(-delay*1.88)

out *= (np.minimum(1,t/.125)*np.clip((30-t)/1.6,0,1))[:,None]
out *= .84/np.max(np.abs(out))
with wave.open(sys.argv[1], 'wb') as wav:
    wav.setparams((2,2,rate,count,'NONE','not compressed'))
    wav.writeframes((out*32767).astype('<i2').tobytes())
