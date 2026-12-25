import {execFileSync} from 'node:child_process'
import {strict as assert} from 'node:assert'
import {copyFileSync} from 'node:fs'

function probe(path){
  return JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
    'format=duration,size:stream=codec_name,width,height,avg_frame_rate,codec_type','-of','json',path],{encoding:'utf8'}))
}
const convert=(...args)=>execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y',...args],{stdio:'inherit'})
const raw='checks/drive.webm',final='checks/serra-preview.mp4'
const length=Number(probe(raw).format.duration)||24.15
convert('-i',raw,'-vf',`fps=30,fade=t=in:st=0:d=0.35,fade=t=out:st=${(length-.96).toFixed(2)}:d=0.86,format=yuv420p`,
  '-af',`afade=t=in:st=0:d=0.4,afade=t=out:st=${(length-1.82).toFixed(2)}:d=1.75`,
  '-c:v','libx264','-crf','19','-preset','fast','-c:a','aac','-b:a','192k','-movflags','+faststart',final)
const report=probe(final)
assert.ok(report.streams.some(s=>s.codec_name==='aac'))
assert.ok(report.streams.some(s=>s.codec_name==='h264'&&s.width===1280&&s.height===720))
assert.ok(+report.format.duration>23&&+report.format.duration<28)
convert('-i',final,'-vf','fps=1/3,scale=448:-2,tile=2x4','-frames:v','1','-q:v','2','checks/video.jpg')
copyFileSync(final,'SERRA.mp4')
convert('-i',final,'-vn','-c:a','libmp3lame','-b:a','192k','SERRA-audio.mp3')
const audio=probe('SERRA-audio.mp3')
assert.ok(audio.streams[0].codec_name==='mp3'&&Math.abs(+audio.format.duration-report.format.duration)<.15)
console.log(report)
