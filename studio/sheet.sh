#!/bin/bash
# studio/sheet.sh out.png cols width in1.png in2.png ...   -> contact sheet of same-size pictures
out=$1; cols=$2; w=$3; shift 3; rows=$(( ($# + cols - 1) / cols ))
cat "$@" | ffmpeg -v error -y -f image2pipe -c:v png -i - -vf "scale=$((w/cols)):-2,tile=${cols}x${rows}:nb_frames=$#" -frames:v 1 "$out"
