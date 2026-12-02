import React, { useState } from 'react';
import type { SessionItem } from '../../types/organizer';
import { validateSessionUS00 } from '../../utils/validation';
import { X, AlertCircle, CheckCircle2, Clock, MapPin, Users, Calendar, Sparkles } from 'lucide-react';

interface CreateSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveSession: (session: Omit<SessionItem, 'id' | 'reserved'>) => void;
  existingSessions: SessionItem[];
}

export const CreateSessionModal: React.FC<CreateSessionModalProps> = ({
  isOpen,
  onClose,
  onSaveSession,
  existingSessions,
}) => {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('Manabí');
  const [customLocation, setCustomLocation] = useState('');
  const [date, setDate] = useState('2026-11-18');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [capacity, setCapacity] = useState<number | string>(30);
  const [speaker, setSpeaker] = useState('');
  
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [touched, setTouched] = useState(false);

  if (!isOpen) return null;

  const resolvedLocation = location === 'custom' ? customLocation : location;

  const handleValidation = () => {
    return validateSessionUS00(
      {
        name,
        capacity,
        location: resolvedLocation,
        date,
        startTime,
        endTime,
      },
      existingSessions
    );
  };

  const clearFieldError = (fieldName: string) => {
    setErrors((prev) => {
      const updated = { ...prev };
      delete updated[fieldName];
      return updated;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);

    const validation = handleValidation();
    if (!validation.isValid) {
      const cleanErrors: { [key: string]: string } = {};
      Object.entries(validation.errors).forEach(([k, v]) => {
        if (v) cleanErrors[k] = v;
      });
      setErrors(cleanErrors);
      return;
    }

    onSaveSession({
      name: name.trim(),
      location: resolvedLocation.trim(),
      date,
      startTime,
      endTime,
      capacity: Number(capacity),
      speaker: speaker.trim() || 'Por definir',
      category: 'Taller Técnico',
    });

    // Reset and close
    setName('');
    setCapacity(30);
    setStartTime('09:00');
    setEndTime('10:30');
    setSpeaker('');
    setErrors({});
    setTouched(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header with #0c1e38 */}
        <div className="bg-[#0c1e38] text-white p-5 px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-cyan-400/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-wide">
                Crear Sesión
              </h3>
              <p className="text-xs text-slate-300">
                Configura el nombre, cupo, horario y sala de la sesión
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {/* General alert if any error exists */}
          {touched && Object.keys(errors).length > 0 && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Corrige los siguientes campos para continuar:</p>
                <ul className="list-disc list-inside mt-1 space-y-0.5 text-[11px]">
                  {Object.values(errors).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Nombre de la Sesión / Taller */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Taller / Evento <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="Ej. Hackatón 2026-2 o Taller: Backend con NestJS"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearFieldError('name');
              }}
              className={`w-full px-3.5 py-2.5 text-xs rounded-xl border ${
                errors.name ? 'border-rose-300 ring-2 ring-rose-100 bg-rose-50/20' : 'border-slate-200'
              } focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]`}
            />
            {errors.name && <p className="text-rose-600 mt-1 text-[11px]">{errors.name}</p>}
          </div>

          {/* Cupo */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1.5">
            <label className="font-bold text-slate-800 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-cyan-600" />
              <span>Cupo Máximo de Asistentes</span>
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              placeholder="Ej. 30"
              value={capacity}
              onChange={(e) => {
                const val = e.target.value;
                setCapacity(val === '' ? '' : Number(val));
                clearFieldError('capacity');
              }}
              className={`w-full px-3.5 py-2 text-xs rounded-xl border bg-white ${
                errors.capacity
                  ? 'border-rose-400 ring-2 ring-rose-100'
                  : 'border-slate-200'
              } focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38] font-semibold`}
            />
            {errors.capacity ? (
              <p className="text-rose-600 font-medium text-[11px] flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {errors.capacity}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500">
                El cupo debe ser mayor a 0.
              </p>
            )}
          </div>

          {/* Franja Horaria */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
            <label className="font-bold text-slate-800 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-cyan-600" />
              <span>Horario de la Sesión</span>
              <span className="text-rose-500">*</span>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-slate-600 mb-1 text-[11px]">Hora de Inicio</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => {
                    setStartTime(e.target.value);
                    clearFieldError('time');
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 text-[11px]">Hora de Fin</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => {
                    setEndTime(e.target.value);
                    clearFieldError('time');
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
                />
              </div>
            </div>

            {errors.time ? (
              <p className="text-rose-600 font-medium text-[11px] flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {errors.time}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500">
                La hora de inicio debe ser anterior a la hora de fin.
              </p>
            )}
          </div>

          {/* Fecha y Ubicación */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-500" /> Fecha
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-500" /> Ubicación / Sala <span className="text-rose-500">*</span>
              </label>
              <select
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  clearFieldError('location');
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
              >
                <option value="Manabí">Auditorio Manabí</option>
                <option value="Lab de Software 2">Lab de Software 2</option>
                <option value="Software 2">Software 2</option>
                <option value="Sala Cómputo 1">Sala Cómputo 1</option>
                <option value="custom">+ Otra sala personalizada...</option>
              </select>
            </div>
          </div>

          {location === 'custom' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nombre de la Sala Personalizada <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Ej. Aula Magna Bloque B"
                value={customLocation}
                onChange={(e) => {
                  setCustomLocation(e.target.value);
                  clearFieldError('location');
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
              />
            </div>
          )}

          {errors.location && (
            <p className="text-rose-600 font-medium text-[11px] flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {errors.location}
            </p>
          )}

          {/* Ponente (Opcional) */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Ponente / Instructor (Opcional)
            </label>
            <input
              type="text"
              placeholder="Ej. Ing. Carlos Mendoza"
              value={speaker}
              onChange={(e) => setSpeaker(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#0c1e38]"
            />
          </div>

          {/* Actions */}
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
              className="px-5 py-2.5 bg-[#0c1e38] hover:bg-[#152e53] text-white rounded-xl font-semibold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-cyan-400" />
              <span>Guardar Sesión</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
