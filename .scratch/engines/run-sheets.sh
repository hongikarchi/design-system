# width look, three engines side by side then the comparison
for e in chrome firefox webkit; do node .scratch/engines/sheet.mjs $e $1 $2 & done; wait
node .scratch/engines/pix.mjs $1 $2 firefox 30; node .scratch/engines/pix.mjs $1 $2 webkit 30
