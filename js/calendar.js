const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function getDateInfo(isoDate) {
  const d = new Date(isoDate + 'T12:00:00');
  const month = d.getMonth(); // 0-11
  const dayOfWeek = d.getDay(); // 0=Вс, 6=Сб
  let season = 'autumn';
  if (month === 11 || month <= 1) season = 'winter';
  else if (month >= 2 && month <= 4) season = 'spring';
  else if (month >= 5 && month <= 7) season = 'summer';

  return {
    day: d.getDate(),
    month,
    year: d.getFullYear(),
    dayOfWeek,
    isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    season,
    formatted: `${d.getDate()} ${MONTHS[month]}, ${DAYS[dayOfWeek]}`
  };
}

export function addDays(isoDate, days = 1) {
  const d = new Date(isoDate + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}