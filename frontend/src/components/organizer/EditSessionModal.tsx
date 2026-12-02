import React, { useState } from 'react';
import type { SessionItem } from '../../types/organizer';
import { validateSessionUS00, timeToMinutes } from '../../utils/validation';
import type {
  SessionScheduleUpdate,
  SessionUpdateResult,
} from '../../data/sessionUpdateStorage';
import { AlertTriangle, Calendar, Clock, MapPin, Users, X } from 'lucide-react';

interface EditSessionModalProps {
  session: SessionItem;
  existingSessions: SessionItem[];
  onClose: () => void;
  onSave: (update: SessionScheduleUpdate) => SessionUpdateResult;
}

export const EditSessionModal: React.FC<EditSessionModalProps> = ({
  session,
  existingSessions,
  onClose,
  onSave,
}) => {
  const [capacity, setCapacity] = useState(String(session.capacity));
  const [date, setDate] = useState(session.date);
  const [startTime, setStartTime] = useState(session.startTime);
  const [endTime, setEndTime] = useState(session.endTime);
  const [location, setLocation] = useState(session.location);
  const [error, setError] = useState<string | null>(null);

  const update: SessionScheduleUpdate = {
    capacity: Number(capacity),
    date,
    startTime,
    endTime,
    location: location.trim(),
  };
  const validation = validateSessionUS00(
    {
      name: session.name,
      ...update,
    },
    existingSessions,
    session.id
  );
  const overlappingSessions = existingSessions.filter((other) => {
    if (other.id === session.id || other.date !== date) return false;
    return (
      Math.max(timeToMinutes(startTime), timeToMinutes(other.startTime)) <
      Math.min(timeToMinutes(endTime), timeToMinutes(other.endTime))
    );
  });
  const estimatedExcess = Math.max(0, session.reserved - update.capacity);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validation.isValid) {
      setError(Object.values(validation.errors).filter(Boolean).join(' '));
      return;
    }

    try {
      const result = onSave(update);
      if (!result.success) {
        setError(result.message);
        return;
      }
      onClose();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'No se pudieron guardar los cambios de la sesión.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-[#0c1e38] text-white p-5 px-6 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold tracking-wide">Aforo y horario</h3>
            <p className="text-xs text-slate-300">{session.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar edición"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800">
              {error}
            </p>
          )}

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
            <label htmlFor="edit-session-capacity" className="font-bold text-slate-800 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-cyan-600" />
              Aforo máximo
            </label>
            <input
              id="edit-session-capacity"
              type="number"
              min="1"
              step="1"
              required
              value={capacity}
              onChange={(event) => {
                setCapacity(event.target.value);
                setError(null);
              }}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
            />
            <p className="text-[11px] text-slate-500">
              Inscripciones actuales: {session.reserved} de {session.capacity}.
            </p>
            {estimatedExcess > 0 && (
              <p className="text-[11px] text-amber-800">
                Se reubicarán {estimatedExcess} inscripción(es) excedente(s) en la lista prioritaria.
                Se conservarán las de mayor antigüedad.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Fecha
              </span>
              <input
                type="date"
                required
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  setError(null);
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Sala
              </span>
              <input
                type="text"
                required
                value={location}
                onChange={(event) => {
                  setLocation(event.target.value);
                  setError(null);
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Hora de inicio
              </span>
              <input
                type="time"
                required
                value={startTime}
                onChange={(event) => {
                  setStartTime(event.target.value);
                  setError(null);
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Hora de fin
              </span>
              <input
                type="time"
                required
                value={endTime}
                onChange={(event) => {
                  setEndTime(event.target.value);
                  setError(null);
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
              />
            </label>
          </div>

          {overlappingSessions.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                Advertencia: hay sesiones que coinciden en horario
              </p>
              <ul className="mt-1 list-disc list-inside text-[11px]">
                {overlappingSessions.map((other) => (
                  <li key={other.id}>
                    {other.name} · {other.location} ({other.startTime}–{other.endTime})
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[11px]">
                Verifica posibles choques para los participantes. Los choques en la misma sala no
                se pueden guardar.
              </p>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 font-medium transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#0c1e38] hover:bg-[#152e53] text-white rounded-xl font-semibold shadow-md transition-all cursor-pointer"
            >
              Guardar cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
