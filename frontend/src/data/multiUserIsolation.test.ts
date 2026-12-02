import { beforeEach, describe, expect, it } from 'vitest';
import type { SessionItem } from '../types/organizer';
import { STORAGE_KEY_SESSIONS } from './agendaStorage';
import {
  readEnrollmentsFromStorage,
  enrollInSession,
} from './enrollmentStorage';
import { joinWaitlist, readWaitlistFromStorage } from './waitlistStorage';

class MemoryStorage {
  private values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

const sessions: SessionItem[] = [
  {
    id: 'ses-a',
    name: 'Sesión A',
    date: '2026-11-20',
    startTime: '09:00',
    endTime: '10:00',
    location: 'Aula 1',
    capacity: 10,
    reserved: 0,
  },
  {
    id: 'ses-b',
    name: 'Sesión B',
    date: '2026-11-20',
    startTime: '09:30',
    endTime: '10:30',
    location: 'Aula 2',
    capacity: 10,
    reserved: 0,
  },
  {
    id: 'ses-c',
    name: 'Sesión llena',
    date: '2026-11-21',
    startTime: '11:00',
    endTime: '12:00',
    location: 'Aula 3',
    capacity: 1,
    reserved: 1,
  },
];

let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'window', {
    value: new EventTarget(),
    configurable: true,
    writable: true,
  });
  storage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));
});

describe('multi-user enrollment isolation', () => {
  it('lets different attendees enroll in the same session', () => {
    expect(enrollInSession('ses-a', 'user-1').success).toBe(true);
    expect(enrollInSession('ses-a', 'user-2').success).toBe(true);
    expect(readEnrollmentsFromStorage()).toHaveLength(2);
  });

  it('blocks duplicate enrollment only for the same attendee', () => {
    expect(enrollInSession('ses-a', 'user-1').success).toBe(true);
    expect(enrollInSession('ses-a', 'user-1').code).toBe('ALREADY_ENROLLED');

    expect(enrollInSession('ses-a', 'user-2').success).toBe(true);
  });

  it('detects schedule conflicts only against the same attendee', () => {
    expect(enrollInSession('ses-a', 'user-1').success).toBe(true);
    expect(enrollInSession('ses-b', 'user-1').code).toBe('TIME_CONFLICT');

    expect(enrollInSession('ses-b', 'user-2').success).toBe(true);
  });

  it('maintains independent waitlist queues', () => {
    expect(joinWaitlist('ses-c', 'user-1').success).toBe(true);
    expect(joinWaitlist('ses-c', 'user-2').success).toBe(true);
    expect(joinWaitlist('ses-c', 'user-1').code).toBe('ALREADY_WAITING');

    const entries = readWaitlistFromStorage();
    expect(entries).toHaveLength(2);
    expect(entries.map((entry) => entry.attendeeId)).toEqual(['user-1', 'user-2']);
  });
});
