"use client";

import { Calendar, User, FileText, Image as ImageIcon } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { TreatmentRecord } from "@/lib/types";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface TreatmentHistoryTabProps {
  treatments: TreatmentRecord[];
}

export function TreatmentHistoryTab({ treatments }: TreatmentHistoryTabProps) {
  if (treatments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="size-16 rounded-full bg-muted flex items-center justify-center mb-4">
          <FileText className="size-8 text-muted-foreground" />
        </div>
        <h3 className="font-medium mb-1">Sin Historial de Tratamientos</h3>
        <p className="text-sm text-muted-foreground max-w-sm">
          Todavía no se registraron tratamientos para este paciente.
        </p>
      </div>
    );
  }

  return (
    <Accordion type="single" collapsible className="w-full">
      {treatments.map((treatment) => (
        <AccordionItem key={treatment.id} value={treatment.id}>
          <AccordionTrigger className="hover:no-underline">
            <div className="flex items-center gap-4 text-left">
              <div className="size-10 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
                <Calendar className="size-5 text-accent" />
              </div>
              <div>
                <p className="font-medium">{treatment.treatment}</p>
                <p className="text-sm text-muted-foreground">
                  {format(treatment.date, "d 'de' MMMM 'de' yyyy", { locale: es })}
                </p>
              </div>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className="pl-14 pr-4 pb-2">
              <div className="grid gap-4">
                <div className="flex items-center gap-2">
                  <User className="size-4 text-muted-foreground" />
                  <span className="text-sm">
                    Realizado por:{" "}
                    <span className="font-medium">{treatment.professional}</span>
                  </span>
                </div>

                {treatment.notes && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Notas del Tratamiento</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {treatment.notes}
                      </p>
                    </CardContent>
                  </Card>
                )}

                {treatment.photos && (treatment.photos.before || treatment.photos.after) && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <ImageIcon className="size-4" aria-hidden="true" />
                        Fotos Antes y Después
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-4">
                        {treatment.photos.before && (
                          <div>
                            <Badge variant="secondary" className="mb-2">
                              Antes
                            </Badge>
                            <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
                              <ImageIcon className="size-8 text-muted-foreground" aria-label="Foto de antes del tratamiento" role="img" />
                            </div>
                          </div>
                        )}
                        {treatment.photos.after && (
                          <div>
                            <Badge variant="secondary" className="mb-2">
                              Después
                            </Badge>
                            <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
                              <ImageIcon className="size-8 text-muted-foreground" aria-label="Foto de después del tratamiento" role="img" />
                            </div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
