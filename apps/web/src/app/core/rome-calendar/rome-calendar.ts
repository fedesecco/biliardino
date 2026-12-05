const romeDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Rome',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const romeHourFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Rome',
  hour: '2-digit',
  hourCycle: 'h23',
});

export interface RomeCalendarDay {
  year: number;
  month: number;
  day: number;
}

function romeDateParts(date: Date): Record<string, number> {
  return Object.fromEntries(
    romeDateFormatter
      .formatToParts(date)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, Number(part.value)]),
  );
}

export function romeCalendarDay(date: Date): RomeCalendarDay {
  const { year, month, day } = romeDateParts(date);
  return { year, month, day };
}

export function nextRomeMidnight({ year, month, day }: RomeCalendarDay): number {
  // At 21:00 UTC Rome is still on this date; measure the hours to midnight.
  const evening = new Date(Date.UTC(year, month - 1, day, 21));
  return evening.getTime() + (24 - Number(romeHourFormatter.format(evening))) * 3600000;
}

export function romeMonthKey(date: Date): string {
  const parts = romeDateParts(date);
  return `${parts['year']}-${String(parts['month']).padStart(2, '0')}-01`;
}

export function italianMonthLabel(monthStart: string): string {
  return new Intl.DateTimeFormat('it-IT', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${monthStart}T12:00:00Z`));
}
