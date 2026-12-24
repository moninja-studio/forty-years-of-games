#!/usr/bin/env bash
# يطلّع فيديو الانترو من الفيديو المجسّم الأصلي (عند المدير، ما هو في المستودع).
#   scripts/intro-video.sh moninja-3d.mp4
# يقص آخره الواقف (5.9 ثانية)، ويركّب صوت الاسم على لحظة طلوعه: «MoNinja» عند 3.15 و«Studio» عند 4.4.
# المؤثرات تنزل تحت الكلام، والكل على مستوى ضربات اللعبة (حول 20- LUFS). وصورة النوم من نفس الفيديو، عند 1.3 (ASLEEP).
set -euo pipefail
[ -f "${1:-}" ] || { echo "وين الفيديو الأصلي؟"; exit 1; }
movie=$(realpath "$1") # قبل ما ننتقل: المسار من مكان اللي شغّله
cd "$(dirname "$0")/.."

ffmpeg -v error -y -i "$movie" -i scripts/sounds/voice/moninja-studio.flac -filter_complex "
  [1:a]aresample=48000,volume=2.1,asplit[p][q];
  [p]atrim=0:0.82,afade=t=out:st=0.78:d=0.04,adelay=3150:all=1,aformat=channel_layouts=stereo[moninja];
  [q]atrim=0.88:1.8,asetpts=PTS-STARTPTS,afade=t=in:d=0.01,adelay=4400:all=1,aformat=channel_layouts=stereo[studio];
  [0:a]volume='if(between(t,3.1,3.95),0.38,if(between(t,4.35,5.35),0.6,0.85))':eval=frame[bed];
  [bed][moninja][studio]amix=inputs=3:normalize=0:duration=first,alimiter=limit=0.85,afade=t=out:st=5.6:d=0.3,volume=-7.3dB[a]" \
  -map 0:v -map '[a]' -t 5.9 -vf scale=720:1280 -c:v libx264 -preset slow -crf 25 -profile:v high -pix_fmt yuv420p \
  -c:a aac -b:a 128k -movflags +faststart public/intro.mp4
# JPEG يحسب الألوان بمعادلة غير الفيديو: بدون التحويل يطلع الأحمر أغمق وتبان النقلة
ffmpeg -v error -y -ss 1.3 -i public/intro.mp4 -frames:v 1 -q:v 6 \
  -vf scale=in_color_matrix=bt709:out_color_matrix=bt601:out_range=pc,format=yuvj420p assets/intro-asleep.jpg
