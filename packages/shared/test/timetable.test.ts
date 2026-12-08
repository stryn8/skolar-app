import { describe, expect, it } from 'vitest';
import { addDaysIso, fitsInDay, isoWeekday, periodTimes, todayInIndia } from '../src/timetable';

describe('timetable helpers', () => {
  it('a class must fit inside P1 to P7', () => {
    expect(fitsInDay(1, 1)).toBe(true);
    expect(fitsInDay(5, 3)).toBe(true);
    expect(fitsInDay(6, 3)).toBe(false);
    expect(fitsInDay(0, 1)).toBe(false);
    expect(fitsInDay(2, 0)).toBe(false);
  });

  it('period times, including a three-period lab', () => {
    expect(periodTimes(1)).toBe('09:00 to 09:55');
    expect(periodTimes(5, 3)).toBe('14:00 to 16:55');
    expect(periodTimes(8)).toBeNull();
  });

  it('ISO weekday and date arithmetic', () => {
    expect(isoWeekday('2026-12-07')).toBe(1); // Monday
    expect(isoWeekday('2026-12-13')).toBe(7); // Sunday
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('today is the India date, not UTC', () => {
    // 20:00 UTC on 7 Dec is 01:30 on 8 Dec in India.
    expect(todayInIndia(new Date('2026-12-07T20:00:00Z'))).toBe('2026-12-08');
    expect(todayInIndia(new Date('2026-12-07T18:00:00Z'))).toBe('2026-12-07');
  });
});
