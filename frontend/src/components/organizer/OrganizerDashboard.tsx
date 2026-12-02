import React, { useState, useEffect } from 'react';
import type {
  EnrolledAttendee,
  SessionItem,
  QRScanAccess,
  RealtimeMetrics,
} from '../../types/organizer';
import type { QRScanResult } from '../../types';
import type { AuthResult, UserAccount } from '../../auth/types';
import { readUsers } from '../../auth/userStorage';
import {
  DEFAULT_SESSIONS,
  readSessionsFromStorage,
  publishSessionsUpdated,
  SESSIONS_UPDATED_EVENT,
  STORAGE_KEY_SESSIONS,
} from '../../data/agendaStorage';
import { deleteSessionData } from '../../data/sessionAdminStorage';
import { CHECKINS_KEY, readCheckIns, validateCheckIn } from '../../data/checkIn';
import { averageRating, useSatisfaction } from '../../data/satisfaction';
import {
  CREDENTIALS_KEY,
  reinstateCredential,
  revokeCredentialByAttendee,
  seedCredentialsFromAttendees,
} from '../../data/credential';
import {
  promoteNextWaitlist,
  readWaitlistFromStorage,
  STORAGE_KEY_WAITLIST,
  WAITLIST_UPDATED_EVENT,
  useWaitlist,
} from '../../data/waitlistStorage';
import {
  updateSessionWithPriorityWaitlist,
  type SessionScheduleUpdate,
} from '../../data/sessionUpdateStorage';
import {
  ENROLLMENTS_UPDATED_EVENT,
  STORAGE_KEY_ENROLLMENTS,
} from '../../data/enrollmentStorage';
import { CreateSessionModal } from './CreateSessionModal';
import { EditSessionModal } from './EditSessionModal';
import { MetricsDashboard } from './MetricsDashboard';
import { QRScannerView } from './QRScannerView';
import { UsersView } from './UsersView';
import { ChangePasswordModal } from '../auth/ChangePasswordModal';
import { 
  Calendar, 
  UserCheck, 
  Users, 
  UserCog,
  BarChart3, 
  Bell, 
  Plus, 
  MapPin, 
  QrCode, 
  ThumbsUp,
  CheckCircle2, 
  User,
  RotateCcw,
  Ban,
  XCircle,
  AlertTriangle,
  KeyRound,
  LogOut,
  X,
  Eye,
  EyeOff,
  Trash2
} from 'lucide-react';

const STORAGE_KEY_SCANS = 'eventovivo_recent_scans';
const STORAGE_KEY_ATTENDEES = 'eventovivo_enrolled_attendees';
const STORAGE_KEY_REVOKED = 'eventovivo_revoked_tokens';

const DEFAULT_ATTENDEES: EnrolledAttendee[] = [
  {
    id: 'att-01',
    name: 'Sully Toala',
    email: 'sully.toala@uleam.edu.ec',
    sessionId: 'ses-01',
    sessionName: 'Hackatón 2026-2',
    qrCodeToken: 'EV-941A-TDD',
    status: 'confirmado',
  },
  {
    id: 'att-02',
    name: 'Jordan Laz',
    email: 'jordan.laz@uleam.edu.ec',
    sessionId: 'ses-01',
    sessionName: 'Hackatón 2026-2',
    qrCodeToken: 'EV-882B-KLL',
    status: 'confirmado',
  },
  {
    id: 'att-03',
    name: 'Nikolai Molina',
    email: 'nikolai.molina@uleam.edu.ec',
    sessionId: 'ses-02',
    sessionName: 'Hackatón 2026-2',
    qrCodeToken: 'EV-773C-ZZP',
    status: 'confirmado',
  },
];

const DEFAULT_SCANS: QRScanAccess[] = [
  {
    id: 'scan-1',
    attendeeName: 'Nombre Sonora',
    timestamp: '08:00 : 23 15:27',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
    status: 'EXITO',
  },
  {
    id: 'scan-2',
    attendeeName: 'Nombro Sonora',
    timestamp: '08:00 : 23 16:30',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
    status: 'EXITO',
  },
  {
    id: 'scan-3',
    attendeeName: 'Nombre Sonora',
    timestamp: '08:00 : 23 16:30',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&auto=format&fit=crop&q=80',
    status: 'REDUPLICADO',
  },
];

interface OrganizerDashboardProps {
  currentUser: UserAccount;
  onLogout: () => void;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<AuthResult>;
}

export const OrganizerDashboard: React.FC<OrganizerDashboardProps> = ({
  currentUser,
  onLogout,
  onChangePassword,
}) => {
  // Navigation active tab (Agenda remains the primary view)
  const [activeNav, setActiveNav] = useState<
    'agenda' | 'acreditacion' | 'espera' | 'estadisticas' | 'usuarios'
  >('agenda');
  const [passwordOpen, setPasswordOpen] = useState(false);

  // Load sessions from localStorage or fallback to defaults
  const [sessions, setSessions] = useState<SessionItem[]>(() =>
    readSessionsFromStorage()
  );

  // Load registered attendees from localStorage
  const [attendees, setAttendees] = useState<EnrolledAttendee[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ATTENDEES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (err) {
      console.warn('Error reading attendees from localStorage:', err);
    }
    return DEFAULT_ATTENDEES;
  });
  const waitlist = useWaitlist();
  const satisfactionResponses = useSatisfaction();

  // Sync attendees to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ATTENDEES, JSON.stringify(attendees));
    } catch (err) {
      console.error(err);
    }
  }, [attendees]);

  // Load recent scans from localStorage
  const [recentScans] = useState<QRScanAccess[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SCANS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Error reading scans from localStorage:', err);
    }
    return DEFAULT_SCANS;
  });

  // US-05: bitácora de validaciones QR (check-ins reales persistidos)
  const [scanLog, setScanLog] = useState<QRScanResult[]>(() => {
    const knownUsers = readUsers();
    return readCheckIns(localStorage).map((checkIn) => ({
      token: checkIn.token,
      attendeeName:
        attendees.find((a) => a.id === checkIn.attendeeId)?.name ??
        knownUsers.find((user) => user.id === checkIn.attendeeId)?.username ??
        checkIn.attendeeId,
      sessionTitle:
        sessions.find((s) => s.id === checkIn.sessionId)?.name ?? checkIn.sessionId,
      status: 'valid' as const,
      scannedAt: new Date(checkIn.checkedInAt).toLocaleTimeString(),
      gatekeeper: 'Terminal Web QR',
    }));
  });
  const [checkIns, setCheckIns] = useState(() => readCheckIns(localStorage));
  const [lastScan, setLastScan] = useState<QRScanResult | null>(null);

  useEffect(() => {
    const syncCheckIns = () => setCheckIns(readCheckIns(localStorage));
    const handleStorage = (event: StorageEvent) => {
      if (event.key === CHECKINS_KEY) syncCheckIns();
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Puente US-04 → US-05: credenciales para los asistentes confirmados del panel
  useEffect(() => {
    seedCredentialsFromAttendees(
      attendees.map((attendee) => ({
        id: attendee.id,
        sessionId: attendee.sessionId,
        token: attendee.qrCodeToken,
        status: attendee.status,
      })),
      localStorage
    );
  }, [attendees]);

  const demoToken = attendees.find(
    (attendee) => attendee.status === 'confirmado' && attendee.qrCodeToken
  )?.qrCodeToken;

  const handleScan = (token: string) => {
    const result = validateCheckIn(token, localStorage);
    const credential = result.credential;
    const attendee = credential
      ? attendees.find((item) => item.id === credential.attendeeId)
      : undefined;
    const authUser = credential
      ? readUsers().find((user) => user.id === credential.attendeeId)
      : undefined;
    const session = credential
      ? sessions.find((item) => item.id === credential.sessionId)
      : undefined;

    const scan: QRScanResult = {
      token,
      attendeeName:
        attendee?.name ?? authUser?.username ?? 'Desconocido / Token No Encontrado',
      sessionTitle:
        session?.name ?? (result.status === 'invalid_token' ? 'Acceso Denegado' : 'Sesión'),
      status: result.status,
      scannedAt: new Date().toLocaleTimeString(),
      gatekeeper: 'Terminal Web QR',
    };

    setLastScan(scan);
    setScanLog((prev) => [scan, ...prev]);
    const newCheckIn = result.checkIn;
    if (result.status === 'valid' && newCheckIn) {
      setCheckIns((prev) => [...prev, newCheckIn]);
    }
  };

  // Sync sessions to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));
      publishSessionsUpdated();
    } catch (err) {
      console.error('Error saving sessions to localStorage:', err);
    }
  }, [sessions]);

  useEffect(() => {
    const syncSessions = () => {
      const storedSessions = readSessionsFromStorage();
      setSessions((current) =>
        JSON.stringify(current) === JSON.stringify(storedSessions) ? current : storedSessions
      );
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY_SESSIONS) syncSessions();
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener(SESSIONS_UPDATED_EVENT, syncSessions);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(SESSIONS_UPDATED_EVENT, syncSessions);
    };
  }, []);

  // Modal State for Crear Sesión
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sessionToEdit, setSessionToEdit] = useState<SessionItem | null>(null);

  // Modal State for Cancelar Inscripción y Liberar Cupo
  const [selectedSessionForManage, setSelectedSessionForManage] = useState<SessionItem | null>(null);
  const [showHiddenSessions, setShowHiddenSessions] = useState(false);

  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [bannerIsError, setBannerIsError] = useState(false);

  const activeSessions = sessions.filter((session) => !session.hidden);
  const hiddenSessionsCount = sessions.length - activeSessions.length;
  const displayedSessions = showHiddenSessions ? sessions : activeSessions;

  const totalCapacity = activeSessions.reduce((total, session) => total + session.capacity, 0);
  const totalReserved = activeSessions.reduce((total, session) => total + session.reserved, 0);
  const metrics: RealtimeMetrics = {
    totalOccupancyPercentage:
      totalCapacity > 0 ? Math.round((totalReserved / totalCapacity) * 100) : 0,
    qrAttendanceCurrent: checkIns.length,
    qrAttendanceTotal: totalReserved,
    waitlistCount: waitlist.length,
    satisfactionScore: Number(averageRating(satisfactionResponses).toFixed(1)),
  };
  const satisfactionOverview = (
    <section className="bg-white rounded-2xl border border-slate-100 shadow-xs p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <ThumbsUp className="w-4 h-4 text-sky-600" />
          Satisfacción por sesión (US-09)
        </h3>
        <span className="text-xs text-slate-500">
          {satisfactionResponses.length} respuestas · Promedio global{' '}
          {averageRating(satisfactionResponses).toFixed(1)} ★
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {activeSessions.map((session) => {
          const sessionResponses = satisfactionResponses.filter(
            (response) => response.sessionId === session.id
          );
          const average = averageRating(sessionResponses);
          return (
            <div
              key={session.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900">{session.name}</p>
                <p className="text-[11px] text-slate-500">
                  {session.date} · {session.location}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    sessionResponses.length > 0
                      ? 'bg-sky-50 text-sky-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {average.toFixed(1)} ★
                </span>
                <span className="text-[11px] text-slate-500">
                  {sessionResponses.length}{' '}
                  {sessionResponses.length === 1 ? 'respuesta' : 'respuestas'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  // Handler for creating a session with local persistence
  const handleSaveSession = (newSessionData: Omit<SessionItem, 'id' | 'reserved'>) => {
    const newSession: SessionItem = {
      ...newSessionData,
      id: `ses-${Date.now().toString().slice(-4)}`,
      reserved: 0,
    };

    setSessions((prev) => [newSession, ...prev]);
    setBannerIsError(false);
    setSuccessBanner(`¡Sesión "${newSession.name}" guardada localmente con cupo de ${newSession.capacity} plazas en ${newSession.location}!`);

    setTimeout(() => {
      setSuccessBanner(null);
    }, 6000);
  };

  const handleUpdateSession = (
    sessionId: string,
    update: SessionScheduleUpdate
  ) => {
    const result = updateSessionWithPriorityWaitlist(sessionId, update);
    if (!result.success || !result.session) {
      setBannerIsError(true);
      setSuccessBanner(result.message);
      return result;
    }

    const updatedSession = result.session;
    setSessions((previous) =>
      previous.map((session) =>
        session.id === sessionId ? updatedSession : session
      )
    );
    setSelectedSessionForManage((current) =>
      current?.id === sessionId ? updatedSession : current
    );
    setBannerIsError(false);
    const conflictMessage = result.scheduleConflicts?.length
      ? ` Advertencia de horario con: ${result.scheduleConflicts.join(', ')}.`
      : '';
    setSuccessBanner(`${result.message}${conflictMessage}`);
    return result;
  };

  // Open manage modal for a session
  const handleOpenManage = (session: SessionItem) => {
    setSelectedSessionForManage(session);
  };

  // Cancel the registration and promote the first person in the session's FIFO queue.
  const handleCancelRegistration = (attendee: EnrolledAttendee, targetSession: SessionItem) => {
    let promotion: ReturnType<typeof promoteNextWaitlist>;
    try {
      promotion = promoteNextWaitlist(targetSession.id);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Error desconocido';
      setBannerIsError(true);
      setSuccessBanner(`No se pudo promover la lista de espera: ${reason}`);
      return;
    }

    if (!promotion.success) {
      setBannerIsError(true);
      setSuccessBanner(promotion.message);
      return;
    }
    if (promotion.code === 'OK' && (!promotion.entry || !promotion.enrollment?.qrCredentialToken)) {
      setBannerIsError(true);
      setSuccessBanner('No se pudo completar la promoción con una credencial QR.');
      return;
    }

    const updatedAttendees = attendees.map((item) =>
      item.id === attendee.id
        ? { ...item, status: 'cancelado' as const, cancelledAt: new Date().toISOString() }
        : item
    );
    setAttendees(updatedAttendees);

    // Keep legacy QR tokens revoked for the existing scanner flow.
    try {
      const raw = localStorage.getItem(STORAGE_KEY_REVOKED);
      const revokedList: string[] = raw ? JSON.parse(raw) : [];
      if (!revokedList.includes(attendee.qrCodeToken)) {
        revokedList.push(attendee.qrCodeToken);
        localStorage.setItem(STORAGE_KEY_REVOKED, JSON.stringify(revokedList));
      }
    } catch (e) {
      console.error(e);
    }

    const newReserved = promotion.entry
      ? targetSession.reserved
      : Math.max(0, targetSession.reserved - 1);
    revokeCredentialByAttendee(attendee.id, attendee.sessionId, localStorage);

    const updatedSession: SessionItem = {
      ...targetSession,
      reserved: newReserved,
      waitlistCount: readWaitlistFromStorage().filter(
        (entry) => entry.sessionId === targetSession.id
      ).length,
    };

    setSessions((prev) =>
      prev.map((s) => (s.id === targetSession.id ? updatedSession : s))
    );
    setSelectedSessionForManage(updatedSession);

    const promotionMessage = promotion.entry
      ? ` El turno #${promotion.entry.position} fue promovido desde la lista FIFO y recibió una nueva credencial QR (${promotion.enrollment?.qrCredentialToken}).`
      : ' No había participantes en lista de espera, por lo que el cupo quedó disponible.';
    setBannerIsError(false);
    setSuccessBanner(
      `Inscripción de ${attendee.name} cancelada y QR invalidado.${promotionMessage} Aforo actual: ${newReserved}/${targetSession.capacity}.`
    );
    setTimeout(() => setSuccessBanner(null), 8000);
  };

  // Restore attendee registration (for demonstration purposes)
  const handleRestoreRegistration = (attendee: EnrolledAttendee, targetSession: SessionItem) => {
    if (attendee.status !== 'cancelado') return;
    if (targetSession.reserved >= targetSession.capacity) {
      setBannerIsError(true);
      setSuccessBanner(
        `No se puede restaurar la inscripción de ${attendee.name}: la sesión ya está llena.`
      );
      return;
    }

    const updatedAttendees = attendees.map((a) => {
      if (a.id === attendee.id) {
        return {
          ...a,
          status: 'confirmado' as const,
          cancelledAt: undefined,
        };
      }
      return a;
    });
    setAttendees(updatedAttendees);
    setBannerIsError(false);

    // Remover de lista de revocados
    try {
      const raw = localStorage.getItem(STORAGE_KEY_REVOKED);
      if (raw) {
        const revokedList: string[] = JSON.parse(raw);
        localStorage.setItem(
          STORAGE_KEY_REVOKED,
          JSON.stringify(revokedList.filter((t) => t !== attendee.qrCodeToken))
        );
      }
    } catch (e) {
      console.error(e);
    }

    // Reactiva la credencial US-04 para que el QR vuelva a ser aceptado
    reinstateCredential(attendee.id, localStorage);

    // Aumentar en 1 plaza ocupada
    const newReserved = Math.min(targetSession.capacity, targetSession.reserved + 1);
    const updatedSession: SessionItem = {
      ...targetSession,
      reserved: newReserved,
    };

    setSessions((prev) =>
      prev.map((s) => (s.id === targetSession.id ? updatedSession : s))
    );
    setSelectedSessionForManage(updatedSession);

    setSuccessBanner(`Inscripción de ${attendee.name} restaurada.`);
    setTimeout(() => setSuccessBanner(null), 4000);
  };

  const handleToggleSessionVisibility = (targetSession: SessionItem) => {
    const hidden = !targetSession.hidden;
    setSessions((previous) =>
      previous.map((session) =>
        session.id === targetSession.id ? { ...session, hidden } : session
      )
    );
    setSelectedSessionForManage((current) =>
      current?.id === targetSession.id ? { ...current, hidden } : current
    );
    setBannerIsError(false);
    setSuccessBanner(
      hidden
        ? `Sesión «${targetSession.name}» oculta para los participantes.`
        : `Sesión «${targetSession.name}» visible nuevamente en el catálogo.`
    );
    setTimeout(() => setSuccessBanner(null), 5000);
  };

  const handleDeleteSession = (targetSession: SessionItem) => {
    const confirmed = window.confirm(
      `¿Eliminar definitivamente «${targetSession.name}»? También se borrarán sus inscripciones, lista de espera, credenciales, check-ins y encuestas asociadas.`
    );
    if (!confirmed) return;

    const result = deleteSessionData(targetSession.id);
    if (!result.success) {
      setBannerIsError(true);
      setSuccessBanner(result.message);
      return;
    }

    setSessions((previous) =>
      previous.filter((session) => session.id !== targetSession.id)
    );
    setAttendees((previous) =>
      previous.filter((attendee) => attendee.sessionId !== targetSession.id)
    );
    setCheckIns((previous) =>
      previous.filter((checkIn) => checkIn.sessionId !== targetSession.id)
    );
    setScanLog((previous) =>
      previous.filter((scan) => scan.sessionTitle !== targetSession.name)
    );
    setSessionToEdit((current) => (current?.id === targetSession.id ? null : current));
    setSelectedSessionForManage((current) =>
      current?.id === targetSession.id ? null : current
    );
    setBannerIsError(false);
    setSuccessBanner(
      `${result.message} Se eliminaron ${result.removedEnrollments} inscripción(es), ${result.removedWaitlist} turno(s) de espera y ${result.removedCheckIns} check-in(s).`
    );
    setTimeout(() => setSuccessBanner(null), 8000);
  };

  // Reset to initial demo data
  const handleResetData = () => {
    if (window.confirm('¿Deseas restaurar las sesiones e inscripciones por defecto en el almacenamiento local?')) {
      setSessions(DEFAULT_SESSIONS);
      setAttendees(DEFAULT_ATTENDEES);
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(DEFAULT_SESSIONS));
      localStorage.setItem(STORAGE_KEY_ATTENDEES, JSON.stringify(DEFAULT_ATTENDEES));
      localStorage.removeItem(STORAGE_KEY_REVOKED);
      localStorage.removeItem(CREDENTIALS_KEY);
      localStorage.removeItem(STORAGE_KEY_WAITLIST);
      localStorage.removeItem(STORAGE_KEY_ENROLLMENTS);
      window.dispatchEvent(new Event(WAITLIST_UPDATED_EVENT));
      window.dispatchEvent(new Event(ENROLLMENTS_UPDATED_EVENT));
      setBannerIsError(false);
      setSuccessBanner('Datos restaurados correctamente en almacenamiento local.');
      setTimeout(() => setSuccessBanner(null), 4000);
    }
  };

  // Filter attendees for currently selected session in modal
  const attendeesForCurrentSession = selectedSessionForManage
    ? attendees.filter(
        (a) =>
          a.sessionId === selectedSessionForManage.id
      )
    : [];

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#f4f7fb] text-slate-800 antialiased font-sans lg:h-screen lg:flex-row lg:overflow-hidden">
      {/* 1. LEFT SIDEBAR (Original #0c1e38) */}
      <aside className="flex w-full shrink-0 flex-col bg-[#0c1e38] text-slate-300 shadow-md select-none lg:w-56 lg:justify-between">
        <div>
          {/* Logo Brand */}
          <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800/80">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-400 to-teal-400 flex items-center justify-center text-[#0c1e38] shadow-sm font-bold">
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <span className="font-extrabold text-lg tracking-tight text-white">
              EventoVivo
            </span>
          </div>

          {/* Navigation Links */}
          <nav className="flex items-center justify-between gap-1 p-2 text-xs font-medium lg:block lg:space-y-1 lg:p-3">
            <button
              aria-label="Agenda"
              title="Agenda"
              onClick={() => setActiveNav('agenda')}
              className={`flex w-full flex-1 items-center justify-center gap-3 rounded-xl px-3 py-2.5 transition-all cursor-pointer lg:justify-start ${
                activeNav === 'agenda'
                  ? 'bg-[#152e53] text-white font-semibold shadow-inner'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Calendar className="w-4 h-4 text-cyan-400" />
              <span className="hidden lg:inline">Agenda</span>
            </button>

            <button
              aria-label="Acreditación"
              title="Acreditación"
              onClick={() => setActiveNav('acreditacion')}
              className={`flex w-full flex-1 items-center justify-center gap-3 rounded-xl px-3 py-2.5 transition-all cursor-pointer lg:justify-start ${
                activeNav === 'acreditacion'
                  ? 'bg-[#152e53] text-white font-semibold shadow-inner'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <UserCheck className="w-4 h-4 text-slate-400" />
              <span className="hidden lg:inline">Acreditación</span>
            </button>

            <button
              aria-label="Lista de Espera"
              title="Lista de Espera"
              onClick={() => setActiveNav('espera')}
              className={`flex w-full flex-1 items-center justify-center gap-3 rounded-xl px-3 py-2.5 transition-all cursor-pointer lg:justify-start ${
                activeNav === 'espera'
                  ? 'bg-[#152e53] text-white font-semibold shadow-inner'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Users className="w-4 h-4 text-slate-400" />
              <span className="hidden lg:inline">Lista de Espera</span>
            </button>

            <button
              aria-label="Estadísticas"
              title="Estadísticas"
              onClick={() => setActiveNav('estadisticas')}
              className={`flex w-full flex-1 items-center justify-center gap-3 rounded-xl px-3 py-2.5 transition-all cursor-pointer lg:justify-start ${
                activeNav === 'estadisticas'
                  ? 'bg-[#152e53] text-white font-semibold shadow-inner'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <BarChart3 className="w-4 h-4 text-slate-400" />
              <span className="hidden lg:inline">Estadísticas</span>
            </button>

            <button
              aria-label="Usuarios"
              title="Usuarios"
              onClick={() => setActiveNav('usuarios')}
              className={`flex w-full flex-1 items-center justify-center gap-3 rounded-xl px-3 py-2.5 transition-all cursor-pointer lg:justify-start ${
                activeNav === 'usuarios'
                  ? 'bg-[#152e53] text-white font-semibold shadow-inner'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <UserCog className="w-4 h-4 text-slate-400" />
              <span className="hidden lg:inline">Usuarios</span>
            </button>
          </nav>
        </div>

        {/* Footer info & LocalStorage Status */}
        <div className="p-3 m-3 bg-[#132744] rounded-2xl border border-cyan-500/20 text-[10px] text-slate-300 flex items-center justify-between">
          <span className="text-cyan-300 font-medium">Local Storage Activo</span>
          <button
            onClick={handleResetData}
            title="Restaurar sesiones e inscripciones iniciales"
            className="p-1 hover:text-white text-slate-400 rounded transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* 2. MAIN CONTENT AREA (Agenda Interface stays 100% visible and intact) */}
      <main className="flex min-w-0 flex-1 flex-col lg:h-screen lg:overflow-y-auto">
        {/* Top Institution Header */}
        <header className="flex shrink-0 flex-col gap-2 border-b border-slate-200 bg-white px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-0 lg:h-14">
          <div className="min-w-0 sm:flex-1">
            <h1 className="truncate text-[10px] font-semibold tracking-wide text-slate-700 uppercase sm:text-xs">
              Universidad Laica Eloy Alfaro de Manabí
            </h1>
            <p className="hidden truncate text-[10px] text-slate-400 sm:block">
              Panel de Control - Organizador · Módulo de Gestión de Sesiones
            </p>
          </div>

          {/* Header Actions: Profile Avatar in Neutral Gray */}
          <div className="flex items-center justify-between gap-2 sm:shrink-0 sm:justify-end sm:gap-3">
            <div className="hidden text-right md:block">
              <p className="text-[11px] font-semibold text-slate-700">{currentUser.username}</p>
              <p className="text-[10px] text-slate-400">{currentUser.email}</p>
            </div>
            <button
              aria-label="Cambiar contraseña"
              onClick={() => setPasswordOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
              title="Cambiar contraseña"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Contraseña</span>
            </button>
            <button
              aria-label="Cerrar sesión"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
            <button
              aria-label="Notificaciones"
              className="relative rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-slate-600 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full" />
            </button>
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div 
                className="w-8 h-8 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center font-medium ring-2 ring-slate-300/80 shadow-xs"
                title={`${currentUser.username} (Administrador)`}
              >
                <User className="w-4 h-4 text-slate-500" />
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Body */}
        <div className="mx-auto w-full min-w-0 max-w-7xl space-y-5 p-3 sm:p-5">
          {/* Success Banner if session created or cancelled */}
          {successBanner && (
            <div
              role={bannerIsError ? 'alert' : 'status'}
              className={`p-3 rounded-2xl text-xs flex items-center justify-between shadow-xs animate-in fade-in duration-200 ${
                bannerIsError
                  ? 'bg-rose-50 border border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              }`}
            >
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successBanner}</span>
              </div>
              <button
                onClick={() => setSuccessBanner(null)}
                className="font-bold px-2 cursor-pointer opacity-70 hover:opacity-100"
              >
                ×
              </button>
            </div>
          )}

          {activeNav === 'usuarios' ? (
            <UsersView currentUser={currentUser} />
          ) : activeNav === 'acreditacion' ? (
            <QRScannerView
              recentScans={scanLog}
              onScan={handleScan}
              demoToken={demoToken}
              lastFeedback={lastScan}
            />
          ) : activeNav === 'estadisticas' ? (
            <>
              <MetricsDashboard
                sessions={sessions}
                waitlist={waitlist}
                checkIns={checkIns}
                attendees={attendees}
              />
              {satisfactionOverview}
            </>
          ) : (
            <>
          {/* Section: Métricas de tiempo real */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-800">
                Métricas de tiempo real
              </h2>
              <button
                onClick={() => setIsModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0c1e38] hover:bg-[#152e53] text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Crear Sesión</span>
              </button>
            </div>

            {/* Live metric cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* 1. Ocupación Total */}
              <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium text-slate-500 block">
                    Ocupación Total
                  </span>
                  <div className="text-2xl font-black text-slate-900 mt-0.5">
                    {metrics.totalOccupancyPercentage}%
                  </div>
                  <div className="w-16 h-1 bg-slate-100 rounded-full mt-1.5" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                  <QrCode className="w-5 h-5" />
                </div>
              </div>

              {/* 2. Asistencias QR */}
              <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium text-slate-500 block">
                    Asistencias QR
                  </span>
                  <div className="text-2xl font-black text-slate-900 mt-0.5">
                    {metrics.qrAttendanceCurrent}/{metrics.qrAttendanceTotal}
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-100 flex items-center justify-center text-cyan-600">
                  <QrCode className="w-5 h-5" />
                </div>
              </div>

              {/* 3. En Lista de Espera */}
              <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium text-slate-500 block">
                    En Lista de Espera
                  </span>
                  <div className="text-2xl font-black text-slate-900 mt-0.5">
                    {metrics.waitlistCount}
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
                  <Users className="w-5 h-5" />
                </div>
              </div>

              {/* 4. Sesiones Programadas */}
              <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium text-slate-500 block">
                    Sesiones Programadas
                  </span>
                  <div className="text-2xl font-black text-slate-900 mt-0.5">
                    {activeSessions.length}
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600">
                  <Calendar className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>

          {activeNav === 'espera' && (
            <section className="bg-white rounded-2xl border border-slate-100 shadow-xs p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Cola de espera FIFO</h3>
                <span className="text-xs text-slate-500">
                  {waitlist.length} turnos
                </span>
              </div>
              {waitlist.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No hay participantes en lista de espera.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {[...waitlist]
                    .sort(
                      (a, b) =>
                        Number(Boolean(b.priority)) - Number(Boolean(a.priority)) ||
                        a.seq - b.seq
                    )
                    .map((entry) => {
                    const session = sessions.find((item) => item.id === entry.sessionId);
                    return (
                      <div
                        key={entry.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3"
                      >
                        <div>
                          <p className="text-xs font-semibold text-slate-900">
                            Turno #{entry.position}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {entry.sessionName} · {entry.date} · {entry.startTime}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                            {entry.priority ? 'Prioritaria' : 'FIFO'} · #{entry.position}
                          </span>
                          {session && (
                            <button
                              onClick={() => handleOpenManage(session)}
                              className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800"
                            >
                              Ver inscripción
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Section: Main Split (Gestión de Sesiones + Últimos Accesos QR) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Box: Gestión de Sesiones */}
            <div className="min-w-0 lg:col-span-8 bg-white rounded-2xl border border-slate-100 shadow-xs p-3 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Gestión de Sesiones
                  </h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">
                    {activeSessions.length} activas
                  </span>
                  {hiddenSessionsCount > 0 && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold">
                      {hiddenSessionsCount} ocultas
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {hiddenSessionsCount > 0 && (
                    <button
                      onClick={() => setShowHiddenSessions((current) => !current)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {showHiddenSessions ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {showHiddenSessions ? 'Ocultar inactivas' : 'Mostrar ocultas'}
                      </span>
                    </button>
                  )}
                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0c1e38] hover:bg-[#152e53] text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Crear Sesión</span>
                  </button>
                </div>
              </div>

              {/* Table of Sessions */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 font-medium border-b border-slate-100 pb-2">
                      <th className="py-2.5 font-semibold text-slate-500">Taller / Evento</th>
                      <th className="py-2.5 font-semibold text-slate-500">Horario</th>
                      <th className="py-2.5 font-semibold text-slate-500">Ubicación</th>
                      <th className="py-2.5 font-semibold text-slate-500">Cupos</th>
                      <th className="py-2.5 font-semibold text-slate-500 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {displayedSessions.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-500">
                          No hay sesiones para mostrar.
                        </td>
                      </tr>
                    )}
                    {displayedSessions.map((session) => (
                      <tr
                        key={session.id}
                        className={`transition-colors ${
                          session.hidden ? 'bg-slate-50/80 opacity-70' : 'hover:bg-slate-50/60'
                        }`}
                      >
                        <td className="py-3 pr-2 font-medium text-slate-800">
                          <span className="flex flex-wrap items-center gap-1.5">
                            {session.name}
                            {session.hidden && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                Oculta
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-slate-500 font-mono text-[11px]">
                          {session.startTime} - {session.endTime}
                        </td>
                        <td className="py-3 px-2 text-slate-600">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            {session.location}
                          </span>
                        </td>
                        <td className="py-3 px-2">
                          <span
                            className={`font-semibold ${
                              session.reserved >= session.capacity
                                ? 'text-rose-600'
                                : 'text-slate-700'
                            }`}
                          >
                            {session.reserved}/{session.capacity}
                          </span>
                        </td>
                        <td className="py-3 pl-2 text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              onClick={() => setSessionToEdit(session)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-indigo-200 hover:bg-indigo-50 text-indigo-700 transition-colors cursor-pointer"
                              title="Reducir aforo o reprogramar la sesión"
                            >
                              Aforo / horario
                            </button>
                            <button
                              onClick={() => handleOpenManage(session)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                              title="Ver participantes y cancelar inscripción"
                            >
                              Inscripciones
                            </button>
                            <button
                              onClick={() => handleToggleSessionVisibility(session)}
                              className="rounded-lg border border-amber-200 p-1.5 text-amber-700 transition-colors hover:bg-amber-50 cursor-pointer"
                              title={session.hidden ? 'Mostrar sesión' : 'Ocultar sesión'}
                              aria-label={session.hidden ? 'Mostrar sesión' : 'Ocultar sesión'}
                            >
                              {session.hidden ? (
                                <Eye className="w-3.5 h-3.5" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => handleDeleteSession(session)}
                              className="rounded-lg border border-rose-200 p-1.5 text-rose-700 transition-colors hover:bg-rose-50 cursor-pointer"
                              title="Eliminar sesión definitivamente"
                              aria-label="Eliminar sesión definitivamente"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Table Pagination */}
              <div className="pt-2 flex items-center justify-between text-xs text-slate-400 border-t border-slate-100">
                <span className="text-[11px]">
                  Mostrando {displayedSessions.length} de {sessions.length} sesiones
                </span>
                {hiddenSessionsCount > 0 && (
                  <span className="text-[11px] text-amber-700">
                    {hiddenSessionsCount} oculta(s) para participantes
                  </span>
                )}
              </div>
            </div>

            {/* Right Box: Últimos Accesos QR (3 accesos) */}
            <div className="min-w-0 lg:col-span-4 bg-white rounded-2xl border border-slate-100 shadow-xs p-3 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Últimos Accesos QR
                </h3>
                <span className="text-[10px] text-slate-400 font-mono">En vivo</span>
              </div>

              {/* Access List: Exactly 3 items */}
              <div className="space-y-3">
                {recentScans.map((scan) => (
                  <div key={scan.id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={scan.avatar}
                        alt={scan.attendeeName}
                        className="w-7 h-7 rounded-full object-cover shrink-0 ring-1 ring-slate-100"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 truncate text-[11px]">
                          {scan.attendeeName}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          {scan.timestamp}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider shrink-0 uppercase ${
                        scan.status === 'EXITO'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {scan.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
            </>
          )}
        </div>
      </main>

      {/* Modal: Crear Sesión */}
      <CreateSessionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaveSession={handleSaveSession}
        existingSessions={sessions}
      />

      {sessionToEdit && (
        <EditSessionModal
          session={sessionToEdit}
          existingSessions={sessions}
          onClose={() => setSessionToEdit(null)}
          onSave={(update) => handleUpdateSession(sessionToEdit.id, update)}
        />
      )}

      {/* Modal: Gestión de Inscritos, Cancelar Inscripción, Invalidar QR y Liberar Cupo */}
      {selectedSessionForManage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header con #0c1e38 */}
            <div className="bg-[#0c1e38] text-white p-5 px-6 flex items-center justify-between">
              <div className="space-y-0.5">
                <h3 className="text-base font-bold text-white tracking-wide flex items-center gap-2">
                  <Users className="w-5 h-5 text-cyan-400" />
                  <span>Inscripciones y Control de Aforo</span>
                </h3>
                <p className="text-xs text-slate-300">
                  {selectedSessionForManage.name} · {selectedSessionForManage.location}
                </p>
              </div>
              <button
                onClick={() => setSelectedSessionForManage(null)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Session Stats Banner */}
            <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-4 text-slate-600">
                <span>{selectedSessionForManage.startTime} - {selectedSessionForManage.endTime}</span>
                <span>{selectedSessionForManage.location}</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-500">Aforo Disponible:</span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  selectedSessionForManage.reserved >= selectedSessionForManage.capacity
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {selectedSessionForManage.reserved} / {selectedSessionForManage.capacity} {selectedSessionForManage.reserved >= selectedSessionForManage.capacity ? '(Lleno)' : 'plazas'}
                </span>
              </div>
            </div>

            {/* Content / Attendees Table */}
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Participantes Registrados ({attendeesForCurrentSession.length})
                </h4>
                <span className="text-[11px] text-slate-400">
                  Gestión de cancelaciones y liberación de cupo
                </span>
              </div>

              {attendeesForCurrentSession.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl text-xs text-slate-400">
                  No hay participantes inscritos en esta sesión.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                  {attendeesForCurrentSession.map((attendee) => {
                    const isCancelled = attendee.status === 'cancelado';

                    return (
                      <div
                        key={attendee.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-slate-900">{attendee.name}</span>
                            {isCancelled ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                                <XCircle className="w-3 h-3 text-rose-500" />
                                Cancelado
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                Confirmado
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-slate-500">{attendee.email}</p>

                          <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[10px] font-mono">
                            <span className={`px-2 py-0.5 rounded ${
                              isCancelled
                                ? 'bg-rose-50 text-rose-600 line-through'
                                : 'bg-slate-100 text-slate-600'
                            }`}>
                              QR Token: {attendee.qrCodeToken}
                            </span>

                            {isCancelled && (
                              <span className="text-rose-600 font-semibold flex items-center gap-1">
                                <Ban className="w-3 h-3" />
                                QR Invalidado ({attendee.cancelledAt || '20:15'})
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Action Buttons: cancel or restore */}
                        <div className="shrink-0 flex items-center gap-2">
                          {isCancelled ? (
                            <button
                              onClick={() => handleRestoreRegistration(attendee, selectedSessionForManage)}
                              className="px-3 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                              title="Restaurar inscripción"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-cyan-600" />
                              <span>Restaurar</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => handleCancelRegistration(attendee, selectedSessionForManage)}
                              className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                              title="Cancela la inscripción, invalida el código QR y promueve la primera persona de la cola"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Cancelar Inscripción</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Informative Note */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] text-slate-700 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-slate-600">
                  Al cancelar una inscripción confirmada, su QR se invalida y se promueve a la primera persona de la cola FIFO, emitiéndole una nueva credencial QR. Si no hay personas esperando, el cupo queda disponible.
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-100 flex items-center justify-end bg-slate-50/50">
              <button
                onClick={() => setSelectedSessionForManage(null)}
                className="px-5 py-2 bg-[#0c1e38] hover:bg-[#152e53] text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      <ChangePasswordModal
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        onSubmit={onChangePassword}
      />
    </div>
  );
};
