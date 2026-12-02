import type { Credential } from './credential';
import { CREDENTIALS_KEY } from './credential';
import { CHECKINS_KEY, readCheckIns } from './checkIn';
import {
  publishSessionsUpdated,
  readSessionsFromStorage,
  STORAGE_KEY_SESSIONS,
} from './agendaStorage';
import {
  ENROLLMENTS_UPDATED_EVENT,
  readEnrollmentsFromStorage,
  STORAGE_KEY_ENROLLMENTS,
  STORAGE_KEY_ENROLLMENT_LOCK,
} from './enrollmentStorage';
import {
  readWaitlistFromStorage,
  STORAGE_KEY_WAITLIST,
  WAITLIST_UPDATED_EVENT,
} from './waitlistStorage';
import {
  publishSatisfactionUpdated,
  readSatisfaction,
  SATISFACTION_KEY,
} from './satisfaction';
import {
  acquireStorageLock,
  createLockOwner,
  releaseStorageLock,
} from '../utils/storageLock';

const LEGACY_ATTENDEES_KEY = 'eventovivo_enrolled_attendees';

export type DeleteSessionCode = 'OK' | 'SESSION_NOT_FOUND' | 'BUSY';

export interface DeleteSessionResult {
  success: boolean;
  code: DeleteSessionCode;
  message: string;
  removedEnrollments: number;
  removedWaitlist: number;
  removedCheckIns: number;
  removedCredentials: number;
  removedSatisfaction: number;
}

function readArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function deleteSessionData(sessionId: string): DeleteSessionResult {
  const lockOwner = createLockOwner('session-delete');
  if (!acquireStorageLock(STORAGE_KEY_ENROLLMENT_LOCK, lockOwner)) {
    return {
      success: false,
      code: 'BUSY',
      message: 'Hay otra operación sobre las inscripciones. Intenta nuevamente.',
      removedEnrollments: 0,
      removedWaitlist: 0,
      removedCheckIns: 0,
      removedCredentials: 0,
      removedSatisfaction: 0,
    };
  }

  try {
    const sessions = readSessionsFromStorage();
    const target = sessions.find((session) => session.id === sessionId);
    if (!target) {
      return {
        success: false,
        code: 'SESSION_NOT_FOUND',
        message: 'La sesión ya no existe o fue eliminada previamente.',
        removedEnrollments: 0,
        removedWaitlist: 0,
        removedCheckIns: 0,
        removedCredentials: 0,
        removedSatisfaction: 0,
      };
    }

    const enrollments = readEnrollmentsFromStorage();
    const waitlist = readWaitlistFromStorage();
    const checkIns = readCheckIns(localStorage);
    const satisfaction = readSatisfaction(localStorage);
    const credentials = readArray<Credential>(CREDENTIALS_KEY);
    const legacyAttendees = readArray<{ sessionId?: string }>(LEGACY_ATTENDEES_KEY);

    const remainingEnrollments = enrollments.filter(
      (enrollment) => enrollment.sessionId !== sessionId
    );
    const remainingWaitlist = waitlist.filter((entry) => entry.sessionId !== sessionId);
    const remainingCheckIns = checkIns.filter((checkIn) => checkIn.sessionId !== sessionId);
    const remainingSatisfaction = satisfaction.filter(
      (response) => response.sessionId !== sessionId
    );
    const remainingCredentials = credentials.filter(
      (credential) => credential.sessionId !== sessionId
    );
    const remainingLegacyAttendees = legacyAttendees.filter(
      (attendee) => attendee.sessionId !== sessionId
    );

    localStorage.setItem(
      STORAGE_KEY_SESSIONS,
      JSON.stringify(sessions.filter((session) => session.id !== sessionId))
    );
    localStorage.setItem(STORAGE_KEY_ENROLLMENTS, JSON.stringify(remainingEnrollments));
    localStorage.setItem(STORAGE_KEY_WAITLIST, JSON.stringify(remainingWaitlist));
    localStorage.setItem(CHECKINS_KEY, JSON.stringify(remainingCheckIns));
    localStorage.setItem(SATISFACTION_KEY, JSON.stringify(remainingSatisfaction));
    localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(remainingCredentials));
    localStorage.setItem(LEGACY_ATTENDEES_KEY, JSON.stringify(remainingLegacyAttendees));

    window.dispatchEvent(new Event(ENROLLMENTS_UPDATED_EVENT));
    window.dispatchEvent(new Event(WAITLIST_UPDATED_EVENT));
    window.dispatchEvent(new StorageEvent('storage', { key: CHECKINS_KEY }));
    publishSatisfactionUpdated();
    publishSessionsUpdated();

    return {
      success: true,
      code: 'OK',
      message: `Sesión «${target.name}» eliminada.`,
      removedEnrollments: enrollments.length - remainingEnrollments.length,
      removedWaitlist: waitlist.length - remainingWaitlist.length,
      removedCheckIns: checkIns.length - remainingCheckIns.length,
      removedCredentials: credentials.length - remainingCredentials.length,
      removedSatisfaction: satisfaction.length - remainingSatisfaction.length,
    };
  } finally {
    releaseStorageLock(STORAGE_KEY_ENROLLMENT_LOCK, lockOwner);
  }
}
