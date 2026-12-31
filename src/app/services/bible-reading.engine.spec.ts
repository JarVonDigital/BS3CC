import {provideZonelessChangeDetection, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {initializeApp, provideFirebaseApp} from '@angular/fire/app';
import {getFirestore, provideFirestore} from '@angular/fire/firestore';
import {DateTime} from 'luxon';
import {BibleBooks, BibleReadingEngine, BibleReadingRef} from './bible-reading.engine';
import {UserEngine} from './user.engine';

describe('BibleReadingEngine', () => {
  const books: BibleBooks[] = [
    {id: 1, name: 'Genesis', abbr: 'Gen', chapters: 50},
    {id: 8, name: 'Ruth', abbr: 'Ruth', chapters: 4},
    {id: 19, name: 'Psalms', abbr: 'Ps', chapters: 150}
  ];
  let engine: BibleReadingEngine;

  /** Starts the engine as if today were this day. Nothing is read from the real database. */
  function startOn(day: string) {
    jasmine.clock().install().mockDate(new Date(`${day}T12:00:00`));
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideFirebaseApp(() => initializeApp({projectId: 'pretend', apiKey: 'pretend', appId: 'pretend'})),
        provideFirestore(() => getFirestore()),
        {provide: UserEngine, useValue: {$signedInUser: signal(null)}}
      ]
    });
    engine = TestBed.inject(BibleReadingEngine);
    engine.$bibleBooks.set(books);
    engine.$bibleReadingSchedules.set([{
      scheduleId: 0,
      schedule: Array.from({length: 182}, (_, i) => ({day: i + 1, reading: []}) as unknown as BibleReadingRef)
    }]);
  }
  afterEach(() => jasmine.clock().uninstall());

  /** Every chapter of a schedule in reading order, as "book:chapter". */
  const chapters = (schedule: BibleReadingRef[]) => schedule.flatMap(day => day.reading.flatMap(r =>
    Array.from({length: r.toChapter - r.fromChapter + 1}, (_, i) => `${r.bookId}:${r.fromChapter + i}`)));
  const allChapters = books.flatMap(b => Array.from({length: b.chapters}, (_, i) => `${b.id}:${i + 1}`));

  describe('a new schedule', () => {
    beforeEach(() => startOn('2025-10-01'));

    for (const months of [1, 3, 12]) {
      it(`has every chapter once and in order over ${months} months`, () => {
        const schedule = engine.constructSchedule('2026-01-01', months);
        expect(chapters(schedule)).toEqual(allChapters);
        expect(schedule[0].date.toISODate()).toBe('2026-01-01');
        expect(schedule.at(-1)!.date.toISODate()).toBe(DateTime.fromISO('2026-01-01').plus({months}).minus({days: 1}).toISODate());
      });
    }

    it('takes more days for a book to linger on, and still has every chapter once', () => {
      const daysOn = (schedule: BibleReadingRef[]) => schedule.filter(d => d.reading.some(r => r.bookId === 1)).length;
      const usual = engine.constructSchedule('2026-01-01', 1);
      const linger = engine.constructSchedule('2026-01-01', 1, [1]);
      expect(chapters(linger)).toEqual(allChapters);
      expect(daysOn(linger)).toBeGreaterThan(daysOn(usual));
    });

    it('is empty while the books are not loaded', () => {
      engine.$bibleBooks.set([]);
      expect(engine.constructSchedule('2026-01-01', 3)).toEqual([]);
    });
  });

  it('shows the reading of today', () => {
    startOn('2025-09-10');
    expect(engine.$currentReading()?.day).toBe(3);
    expect(engine.$currentReading()?.date.toISODate()).toBe('2025-09-10');
  });

  it('shows the first reading before the schedule starts', () => {
    startOn('2025-09-01');
    expect(engine.$currentReading()?.day).toBe(1);
    expect(engine.$weeklyReadingSchedule().map(r => r.day)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('shows the week of the chosen day, Monday to Sunday', () => {
    startOn('2025-09-10');
    engine.$bibleReadingDropdown.set(new Date('2025-09-17T12:00:00'));
    expect(engine.$weeklyReadingSchedule().map(r => r.date.toISODate())).toEqual(
      ['2025-09-15', '2025-09-16', '2025-09-17', '2025-09-18', '2025-09-19', '2025-09-20', '2025-09-21']);
  });

  it('links to the chapter', () => {
    startOn('2025-09-10');
    expect(engine.bibleReadingLinkURL({bookId: 8, fromChapter: 2})).toBe('https://wol.jw.org/en/wol/b/r1/lp-e/nwtsty/8/2');
  });
});
