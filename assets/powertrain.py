# Optional asset preparation only. Run from the project root with NumPy and SciPy.
# Source: https://muted.io/performance-cars/ (CC0, preview montage)
# ffmpeg -i https://muted.io/sounds/2020-11-14-performance-cars-pack-preview/performance-cars-pack-preview.mp3 -ar 32000 -ac 1 checks/car.wav
# Process the CC0 field recordings in Performance Cars by muted.io
import numpy as np, wave, json
from scipy import signal
sr=32000
raw=np.frombuffer(wave.open('checks/car.wav').readframes(3000000),dtype='<i2')/32768
bank=[];meta=[]
def band(x,lo,hi):
 return signal.sosfiltfilt(signal.butter(3,[lo,hi],fs=sr,btype='bandpass',output='sos'),x)
def save(x,hz):
 x=x-np.mean(x)
 x=np.tanh(x/np.std(x)*.38)
 x=x*.235/np.std(x)
 meta.append([hz,len(x)])
 bank.append(x)
def loop(a,b,pitches,hz,lo=50,hi=10800):
 x=band(raw[round(a*sr):round(b*sr)],lo,hi)
 phase=np.cumsum(np.interp(np.linspace(0,1,len(x)),np.linspace(0,1,len(pitches)),pitches))/sr
 # Compress uneven volume then remove the pitch ramp and blend over integer cycles.
 lev=np.sqrt(abs(signal.fftconvolve(x*x,np.hanning(3500)/1750,'same')))
 x=x/np.maximum(np.mean(lev)*.62,lev)
 cycles=2*int(phase[-1]*.78/2)
 n=round(cycles*sr/hz)
 y=np.interp(np.arange(int(n*phase[-1]/cycles))*cycles/n,phase,x)
 fade=len(y)-n
 k=np.linspace(0,1,fade)
 y[:fade]=y[n:]*np.cos(k*np.pi/2)+y[:fade]*np.sin(k*np.pi/2)
 x=y[:n]
 # Tame isolated transients and swells in the moving field recordings.
 # Process a wrapped copy to preserve the splice.
 bins=np.fft.rfftfreq(n,1/sr)
 spec=np.fft.rfft(x)
 low=0
 x=np.zeros(n)
 for f in [100,165,245,370,560,850,1400,2100,3400,5400,8500,16000]:
  curve=1/(1+(bins/f)**12)
  b=np.fft.irfft(spec*(curve-low),n)
  low=curve
  avg=np.hanning(2400);avg/=avg.sum()
  amp=np.sqrt(np.maximum(1e-8,signal.fftconvolve(np.tile(b,3)**2,avg,mode='same')[n:n*2]))
  med=np.median(amp)
  b*= (med/np.maximum(amp,med*.49))**.97
  x+=b
 save(x,cycles*sr/n)
loop(.08,1.46,[69,69],62,42)
loop(10.52,11.85,[58,59,59,60,58,58,59],58,43)
loop(12.86,14.04,[92,85,81,78,74,70],80,51)
loop(44.67,45.9,[108,110,115,119,129,135,136],116,72)
loop(34.51,35.28,[132,140,149,159,165,164],146,88)
loop(31.56,32.41,[165,163,177,193,211,231],186,100)
loop(47.84,48.71,[206,222,233,242,241],232,87)
loop(32.27,33.2,[214,232,251,264,268,280,290],268,148)
loop(22.59,23.44,[264,285,308,317,316,314,310],312,180)
loop(46.71,46.99,[1115,1123,1135],1120,675,6100)
# Single backfire
x=band(raw[int(31.28*sr):int(31.53*sr)],80,7000)

save(x*signal.windows.tukey(len(x),.3),0)
with wave.open('assets/powertrain.wav','wb') as w:
 w.setparams((1,2,sr,0,'NONE','NONE'))
 w.writeframes((np.clip(np.hstack(bank),-1,1)*32767).astype('<i2').tobytes())
open('assets/powertrain.json','w').write(json.dumps(meta))
print(meta)
