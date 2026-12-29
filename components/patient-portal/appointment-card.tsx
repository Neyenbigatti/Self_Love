"use client";

import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Calendar, Clock, Wallet, MapPin, XCircle } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import type { Appointment } from "@/lib/types";

interface AppointmentCardProps {
  appointment: Appointment;
  variant?: "upcoming" | "history";
  onSendPayment?: () => void;
  onCancel?: (id: string) => void;
}

const statusConfig = {
  confirmed: {
    label: "Confirmado",
    variant: "default" as const,
    className: "bg-brand-sage-light text-green-800 hover:bg-brand-sage-light dark:text-green-300",
  },
  pending: {
    label: "Pendiente de Pago",
    variant: "secondary" as const,
    className: "bg-brand-warm-amber text-amber-800 hover:bg-brand-warm-amber",
  },
  cancelled: {
    label: "Cancelado",
    variant: "secondary" as const,
    className: "bg-brand-warm-gray/20 text-gray-600 hover:bg-brand-warm-gray/30 dark:text-gray-300",
  },
  completed: {
    label: "Completado",
    variant: "secondary" as const,
    className: "bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-950/40 dark:text-sky-300",
  },
};

export function AppointmentCard({
  appointment,
  variant = "upcoming",
  onSendPayment,
  onCancel,
}: AppointmentCardProps) {
  const status = statusConfig[appointment.status];
  const isPending = appointment.status === "pending";
  const isUpcoming = variant === "upcoming" && appointment.status !== "cancelled";
  const canCancel = isUpcoming && (appointment.status === "pending" || appointment.status === "confirmed");

  return (
    <Card className={cn(
      "border-brand-warm-border transition-all duration-200",
      appointment.status === "cancelled" && "opacity-60"
    )}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="font-semibold text-foreground">
              {appointment.treatmentType}
            </h3>
            <p className="text-sm text-muted-foreground">
              {appointment.professionalName || 'Profesional'}
            </p>
          </div>
          <Badge className={cn("shrink-0 border-0 text-sm lg:text-xs", status.className)}>
            {status.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="pb-3">
        <div className="grid gap-3">
          <div className="flex items-center gap-3 text-sm">
            <div className="flex size-8 items-center justify-center rounded-lg bg-brand-rose-light">
              <Calendar className="size-4 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">
                <span className="sm:hidden">{format(appointment.date, "EEE d MMM", { locale: es })}</span>
                <span className="hidden sm:inline">{format(appointment.date, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <div className="flex size-8 items-center justify-center rounded-lg bg-brand-rose-light">
              <Clock className="size-4 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">
                {appointment.startTime} - {appointment.endTime}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <div className="flex size-8 items-center justify-center rounded-lg bg-brand-rose-light">
              <MapPin className="size-4 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">
                Cosmética Lu
              </p>
              <p className="text-sm text-muted-foreground lg:text-xs">
                Calle 50 entre 128 y 129 N°: 1374
              </p>
            </div>
          </div>
        </div>

        {appointment.notes && (
          <div className="mt-4 rounded-lg bg-secondary/50 p-3">
            <p className="text-sm font-medium text-muted-foreground lg:text-xs">Notas</p>
            <p className="mt-1 text-sm text-foreground">{appointment.notes}</p>
          </div>
        )}
      </CardContent>

      {isUpcoming && (
        <CardFooter className="flex flex-wrap gap-2 border-t border-brand-warm-border pt-4">
          {isPending && (
            <Button
              size="sm"
              className="flex-1 bg-brand-rose text-[#6B3B3B] hover:bg-brand-rose hover:ring-4 hover:ring-brand-rose-dark/50 hover:shadow-lg hover:shadow-brand-rose-dark/40 sm:flex-none"
              onClick={onSendPayment}
            >
              <Wallet className="mr-2 size-4" />
              Pagar seña
            </Button>
          )}

          {canCancel && onCancel && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive border-destructive/30 hover:bg-destructive/20 hover:border-destructive/60"
                >
                  <XCircle className="mr-2 size-4" />
                  Cancelar Turno
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Cancelar Turno</AlertDialogTitle>
                  <AlertDialogDescription>
                    ¿Estás segura de que querés cancelar este turno?
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Mantener Turno</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => onCancel(appointment.id)}
                    className="bg-brand-rose text-[#6B3B3B] hover:bg-brand-rose hover:ring-4 hover:ring-brand-rose-dark/50 hover:shadow-lg hover:shadow-brand-rose-dark/40"
                  >
                    Sí, Cancelar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
