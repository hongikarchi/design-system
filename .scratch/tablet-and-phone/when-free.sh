# Runs a command once the PC has 4 GB free and its CPU is under 85 %; gives up after 100 s (exit 75), having run nothing.
for i in $(seq 1 12); do
  now=$(powershell -NoProfile -c '$o=Get-CimInstance Win32_OperatingSystem; "{0} {1}" -f [math]::Floor($o.FreePhysicalMemory/1MB*10), [math]::Round((Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average)' | tr -d '\r')
  mem=${now% *}; cpu=${now#* }
  if [ "$mem" -ge 40 ] && [ "$cpu" -lt 85 ]; then exec "$@"; fi
  sleep 5
done
echo "busy: $mem tenths of a GB free, CPU $cpu %; not run"; exit 75
