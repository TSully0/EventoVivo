import React from 'react';
import type { AttendeeProfile } from '../../types';
import {
  CalendarDays,
  KeyRound,
  LogOut,
  QrCode,
  Sparkles,
  Star,
  Ticket,
  User,
} from 'lucide-react';

export type ParticipantTab = 'catalog' | 'reservations' | 'credential' | 'survey';

interface ParticipantHeaderProps {
  attendee: AttendeeProfile;
  activeTab: ParticipantTab;
  onTabChange: (tab: ParticipantTab) => void;
  onLogout: () => void;
  onChangePassword: () => void;
}

const TABS: Array<{
  id: ParticipantTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'catalog', label: 'Catálogo de Sesiones', shortLabel: 'Catálogo', icon: CalendarDays },
  { id: 'reservations', label: 'Mis Reservas', shortLabel: 'Reservas', icon: Ticket },
  { id: 'credential', label: 'Mi Credencial QR', shortLabel: 'Credencial', icon: QrCode },
  { id: 'survey', label: 'Encuesta de Satisfacción', shortLabel: 'Encuesta', icon: Star },
];

export const ParticipantHeader: React.FC<ParticipantHeaderProps> = ({
  attendee,
  activeTab,
  onTabChange,
  onLogout,
  onChangePassword,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-xs">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 shadow-xs">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900">EventoVivo</span>
              <span className="hidden rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-700 sm:inline">
                Participante
              </span>
            </div>
            <p className="hidden truncate text-xs text-slate-500 sm:block">
              {attendee.fullName} · {attendee.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 md:flex">
            <User className="h-3.5 w-3.5" />
            <span className="font-medium">{attendee.fullName}</span>
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500">
              {attendee.ticketType}
            </span>
          </div>
          <button
            type="button"
            aria-label="Cambiar contraseña"
            onClick={onChangePassword}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            title="Cambiar contraseña"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Contraseña</span>
          </button>
          <button
            type="button"
            aria-label="Cerrar sesión"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            title="Cerrar sesión"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-7xl gap-1 overflow-x-auto px-3 pb-2 sm:px-6">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'border border-indigo-200 bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
};
