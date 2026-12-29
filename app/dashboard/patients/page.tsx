"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { UserCircle, Loader2, ArrowLeft, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PatientList } from "@/components/patients/patient-list";
import { PatientDetail } from "@/components/patients/patient-detail";
import { PatientDialog } from "@/components/patients/patient-dialog";
import { PatientDeleteDialog } from "@/components/dashboard/patient-delete-dialog";
import type { Patient } from "@/lib/types";
import { parseDbTimestamp, parseLocalDate } from "@/lib/date-utils";

// ─── API response type ───────────────────────────────────────────────────────

interface PatientRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  address: string | null;
  notes: string | null;
  createdAt: string;
  totalVisits: number;
  lastVisit: string | null;
}

// ─── Convert API patient row to component Patient type ───────────────────────

function toPatient(row: PatientRow): Patient {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    avatar: row.avatar ?? undefined,
    dateOfBirth: row.dateOfBirth ? parseLocalDate(row.dateOfBirth) : undefined,
    gender: row.gender as Patient["gender"],
    address: row.address ?? undefined,
    notes: row.notes ?? undefined,
    totalVisits: row.totalVisits,
    lastVisit: row.lastVisit ? parseLocalDate(row.lastVisit) : undefined,
    createdAt: new Date(parseDbTimestamp(row.createdAt)),
  };
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Fetch state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Fetch patients from API ───────────────────────────────────────────────
  const [reloadKey, setReloadKey] = useState(0);

  // Manual refetch (retry button): show loading state, then re-run the effect.
  const fetchPatients = () => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    // `loading` starts as true and `error` as null; retry resets them in fetchPatients.
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch("/api/patients");
        if (!res.ok) throw new Error("Error al cargar pacientes");

        const data = await res.json();
        if (cancelled) return;
        const mapped = (data.patients ?? []).map(toPatient);
        setPatients(mapped);

        // Deselect patient if they no longer exist in updated list
        setSelectedPatient((prev) =>
          prev && !mapped.some((p: Patient) => p.id === prev.id) ? null : prev,
        );
      } catch (err) {
        if (cancelled) return;
        console.error("[patients] Failed to fetch:", err);
        setError(err instanceof Error ? err.message : "Error al cargar pacientes");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [reloadKey]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleNewPatient = () => {
    setEditingPatient(null);
    setDialogOpen(true);
  };

  const handleEditPatient = () => {
    if (selectedPatient) {
      setEditingPatient(selectedPatient);
      setDialogOpen(true);
    }
  };

  const handleSavePatient = (savedPatient: Patient) => {
    // savedPatient comes from the dialog after successful API call
    setPatients((prev) => {
      const idx = prev.findIndex((p) => p.id === savedPatient.id);
      if (idx >= 0) {
        // Update existing
        const updated = [...prev];
        updated[idx] = savedPatient;
        return updated;
      }
      // Add new
      return [savedPatient, ...prev];
    });
    setSelectedPatient((prev) => {
      if (!prev || prev.id !== savedPatient.id) return savedPatient;
      // Preserve fetched medicalHistory and treatments when updating name/email/etc.
      return {
        ...savedPatient,
        medicalHistory: prev.medicalHistory,
        treatments: prev.treatments,
      };
    });
  };

  const handlePatientDeleted = () => {
    // Leave the deleted patient's view and refresh the list from the API.
    setSelectedPatient(null);
    setReloadKey((k) => k + 1);
  };

  const router = useRouter();

  // Mobile (<lg) shows one column at a time: bring the detail to the top when a
  // patient is opened (main is the scroll container).
  const detailRef = useRef<HTMLDivElement>(null);
  const selectedId = selectedPatient?.id;
  useEffect(() => {
    if (loading || !selectedId) return;
    if (window.matchMedia("(max-width: 1023px)").matches) {
      detailRef.current?.scrollIntoView({ block: "start" });
    }
  }, [selectedId, loading]);

  // ── Fetch patient details (medicalHistory + treatments) when selected ────────
  useEffect(() => {
    if (!selectedId) return;

    let cancelled = false;

    const load = async () => {
      try {
        const [patientRes, historyRes] = await Promise.all([
          fetch(`/api/patients/${selectedId}`),
          fetch(`/api/patients/${selectedId}/clinical-history`),
        ]);

        if (cancelled) return;

        // Merge medicalHistory from patient endpoint
        let medicalHistory: Patient["medicalHistory"] | undefined;
        if (patientRes.ok) {
          const patientData = await patientRes.json();
          medicalHistory = patientData.medicalHistory ?? undefined;
        }

        // Merge treatments from clinical-history endpoint (completed appointments)
        let treatments: Patient["treatments"] | undefined;
        if (historyRes.ok) {
          const historyData = await historyRes.json();
          treatments = (historyData.completedAppointments ?? []).map(
            (apt: { id: string; date: string; startTime?: string; treatmentType: string; notes?: string; professionalName?: string }) => ({
              id: apt.id,
              date: new Date(apt.date + "T" + (apt.startTime || "00:00")),
              treatment: apt.treatmentType,
              notes: apt.notes || "",
              professional: apt.professionalName || "Professional",
            }),
          );
        }

        if (!cancelled) {
          setSelectedPatient((prev) => {
            if (!prev || prev.id !== selectedId) return prev;
            return {
              ...prev,
              medicalHistory: prev.medicalHistory ?? medicalHistory,
              treatments: prev.treatments ?? treatments,
            };
          });
        }
      } catch (err) {
        console.error("[patients] Failed to load patient details:", err);
        // Non-critical enhancement — don't show error to user
      }
    };

    load();
    return () => { cancelled = true; };
  }, [selectedId]);

  const handleNewExploration = () => {
    if (!selectedPatient) return;
    router.push(
      `/dashboard/exploration?patientId=${selectedPatient.id}`
    );
  };

  // ── Loading state ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="lg:h-[calc(100vh-4rem)] flex gap-6">
        <div className={cn("w-full lg:w-96 lg:shrink-0", selectedPatient && "hidden lg:block")}>
          <div className="rounded-xl border border-border bg-card h-full flex flex-col animate-pulse">
            <div className="p-6 pb-4">
              <div className="h-5 w-24 bg-muted rounded mb-3" />
              <div className="h-3 w-20 bg-muted rounded mb-4" />
              <div className="h-10 w-full bg-muted rounded" />
            </div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-start gap-4 p-4 border-b border-border">
                <div className="size-12 rounded-full bg-muted shrink-0" />
                <div className="flex-1">
                  <div className="h-4 w-28 bg-muted rounded mb-2" />
                  <div className="h-3 w-36 bg-muted rounded mb-1" />
                  <div className="h-3 w-24 bg-muted rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={cn("flex-1 items-center justify-center", selectedPatient ? "flex min-h-40" : "hidden lg:flex")}>
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  // ── Error state ───────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-center max-w-md">
          <Loader2 className="mx-auto size-8 text-destructive mb-3" />
          <h2 className="text-lg font-semibold text-foreground mb-2">
            No se pudieron cargar los pacientes
          </h2>
          <p className="text-sm text-muted-foreground mb-4">{error}</p>
          <button
            onClick={() => fetchPatients()}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-accent/90 transition-colors"
          >
            <Loader2 className="size-4" />
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="lg:h-[calc(100vh-4rem)] flex gap-6">
      <div className={cn("w-full lg:w-96 lg:shrink-0", selectedPatient && "hidden lg:block")}>
        <PatientList
          patients={patients}
          selectedPatient={selectedPatient}
          onSelectPatient={setSelectedPatient}
          onNewPatient={handleNewPatient}
        />
      </div>

      <div
        ref={detailRef}
        className={cn(
          "flex-1 min-w-0 lg:min-w-[auto]",
          !selectedPatient && "hidden lg:block",
        )}
      >
        {selectedPatient ? (
          <>
            <div className="mb-3 flex items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedPatient(null)}
                className="-ml-2 lg:hidden"
              >
                <ArrowLeft data-icon="inline-start" />
                Volver
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteOpen(true)}
                className="ml-auto text-destructive hover:text-destructive"
              >
                <Trash2 data-icon="inline-start" />
                Eliminar paciente
              </Button>
            </div>
            <PatientDetail
              patient={selectedPatient}
              onEdit={handleEditPatient}
              onNewExploration={handleNewExploration}
            />
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center bg-card rounded-xl border">
            <div className="size-20 rounded-full bg-muted flex items-center justify-center mb-4">
              <UserCircle className="size-10 text-muted-foreground" />
            </div>
            <h3 className="font-serif text-xl mb-2">Seleccionar Paciente</h3>
            <p className="text-muted-foreground max-w-sm">
              Elegí un paciente de la lista para ver su perfil, historial
              médico y tratamientos.
            </p>
          </div>
        )}
      </div>

      {selectedPatient && (
        <PatientDeleteDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          patientId={selectedPatient.id}
          patientName={selectedPatient.name}
          onDeleted={handlePatientDeleted}
        />
      )}

      <PatientDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        patient={editingPatient}
        onSave={handleSavePatient}
      />
    </div>
  );
}
