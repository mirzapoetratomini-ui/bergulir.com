import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Cloud, CloudRain, CloudSun, Droplets, MapPin, Sun, Wind } from 'lucide-react';
import type { WeatherCity } from '../types';
import { api } from '../lib/api';

interface SultengPulseBarProps {
  onFilterRegion: (slug: string) => void;
}

function WeatherIcon({ code, className = 'w-4 h-4' }: { code: number; className?: string }) {
  if (code === 0) return <Sun className={`${className} text-amber-500`} />;
  if (code <= 2) return <CloudSun className={`${className} text-sky-500`} />;
  if (code >= 51) return <CloudRain className={`${className} text-sky-600`} />;
  return <Cloud className={`${className} text-neutral-400`} />;
}

export function SultengPulseBar({ onFilterRegion }: SultengPulseBarProps) {
  const [cities, setCities] = useState<WeatherCity[]>([]);
  const [selectedId, setSelectedId] = useState<string>('ampana');
  const [expanded, setExpanded] = useState(false);
  const [witaTime, setWitaTime] = useState('');

  useEffect(() => {
    api
      .getSultengWeather()
      .then((res) => setCities(res.cities || []))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const updateClock = () => {
      try {
        const formatted = new Intl.DateTimeFormat('id-ID', {
          timeZone: 'Asia/Makassar',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date());
        setWitaTime(`${formatted} WITA`);
      } catch {
        setWitaTime('');
      }
    };
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
  }, []);

  if (cities.length === 0) return null;

  const activeCity = cities.find((c) => c.id === selectedId) || cities[0];

  return (
    <div className="border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E1015]">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 py-1.5 md:py-2 text-xs">
          <div className="flex items-center gap-3 overflow-x-auto min-w-0 no-scrollbar">
            <span className="inline-flex items-center gap-1 font-semibold text-[#111318] dark:text-white whitespace-nowrap shrink-0">
              <MapPin className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>Sulteng</span>
            </span>
            <span className="hidden sm:inline text-neutral-300 dark:text-neutral-700" aria-hidden="true">|</span>
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
              {cities.map((city) => (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(city.id);
                    setExpanded(true);
                  }}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeCity.id === city.id
                      ? 'font-semibold text-[#0284C7] dark:text-sky-400'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                  }`}
                >
                  <WeatherIcon code={city.weatherCode} className="w-3.5 h-3.5" />
                  <span>{city.name}</span>
                  <span className="font-mono tabular-nums">{city.temperature}°C</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {witaTime && (
              <span className="hidden md:inline font-mono text-[11px] font-medium text-neutral-600 dark:text-neutral-300 tabular-nums whitespace-nowrap">
                {witaTime}
              </span>
            )}
            <button
              type="button"
              onClick={() => setExpanded((p) => !p)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 hover:text-[#0284C7] cursor-pointer whitespace-nowrap"
              aria-expanded={expanded}
            >
              <span className="hidden sm:inline">Info Cuaca</span>
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {expanded && (
          <div className="py-4 border-t border-neutral-100 dark:border-neutral-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {cities.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => {
                  const regionSlugMap: Record<string, string> = {
                    ampana: 'tojo-una-una',
                    palu: 'kota-palu',
                    poso: 'poso',
                    luwuk: 'banggai',
                    morowali: 'morowali',
                  };
                  onFilterRegion(regionSlugMap[city.id] || 'sulteng-raya');
                }}
                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  city.id === selectedId
                    ? 'border-[#0284C7] bg-sky-50/50 dark:bg-sky-950/20'
                    : 'border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#171A21] hover:border-[#0284C7]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-sm font-bold text-[#111318] dark:text-white">{city.name}</span>
                  <WeatherIcon code={city.weatherCode} className="w-4 h-4" />
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mb-2">{city.regionLabel}</p>
                <p className="font-mono text-xl font-semibold text-[#111318] dark:text-white tabular-nums">
                  {city.temperature}°C
                </p>
                <p className="text-xs font-medium text-[#0284C7] dark:text-sky-400 mt-0.5">{city.condition}</p>
                <div className="flex items-center gap-3 text-[11px] text-neutral-500 dark:text-neutral-400 mt-2 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="w-3 h-3" />
                    {city.humidity}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wind className="w-3 h-3" />
                    {city.windSpeed} km/j
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
