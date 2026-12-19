import React, { useState, useEffect } from 'react';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

interface LiveClockPreviewProps {
  format: string;
  tz: string;
  className?: string;
  style?: React.CSSProperties;
}

const LiveClockPreview: React.FC<LiveClockPreviewProps> = ({ format, tz, className, style }) => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  let dayjsObj = dayjs(time);
  if (tz && tz !== 'Local Time') {
    dayjsObj = dayjsObj.tz(tz);
  }

  const dateStr = dayjsObj.format('YYYY-MM-DD');
  const timeStr = dayjsObj.format(format === '24-Hour' ? 'HH:mm:ss' : 'hh:mm:ss A');

  return (
    <div className={`flex flex-col items-end justify-center ${className || ''}`} style={style}>
      <div className="text-xs opacity-70 font-medium tracking-wider mb-0.5">{dateStr}</div>
      <div className="text-2xl font-bold tracking-wide">{timeStr}</div>
    </div>
  );
};

export default LiveClockPreview;
