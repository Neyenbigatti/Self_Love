"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import type { SkinEvaluationData } from "@/lib/types";

const skinTypes = [
  { value: "I", label: "Tipo I - Muy clara", description: "Siempre se quema, nunca se broncea" },
  { value: "II", label: "Tipo II - Clara", description: "Se quema fácilmente, se broncea poco" },
  { value: "III", label: "Tipo III - Media", description: "A veces se quema, se broncea gradualmente" },
  { value: "IV", label: "Tipo IV - Oliva", description: "Rara vez se quema, se broncea fácilmente" },
  { value: "V", label: "Tipo V - Morena", description: "Muy rara vez se quema, se broncea muy fácilmente" },
  { value: "VI", label: "Tipo VI - Morena oscura/Negra", description: "Nunca se quema, se broncea muy fácilmente" },
];

// "value" is what gets stored; "label" is what the user sees.
const skinConditions = [
  { value: "Normal", label: "Normal" },
  { value: "Dry", label: "Seca" },
  { value: "Oily", label: "Grasa" },
  { value: "Combination", label: "Mixta" },
  { value: "Sensitive", label: "Sensible" },
  { value: "Dehydrated", label: "Deshidratada" },
  { value: "Mature", label: "Madura" },
  { value: "Acne-Prone", label: "Propensa al acné" },
];

const levelLabels: Record<string, string> = {
  excellent: "Excelente",
  good: "Buena",
  fair: "Regular",
  poor: "Mala",
  none: "Ninguna",
  mild: "Leve",
  moderate: "Moderada",
  severe: "Severa",
};

const skinConcerns = [
  { id: "wrinkles", label: "Líneas finas y arrugas" },
  { id: "sagging", label: "Flacidez" },
  { id: "pigmentation", label: "Hiperpigmentación" },
  { id: "redness", label: "Enrojecimiento / Rosácea" },
  { id: "acne", label: "Acné activo" },
  { id: "scarring", label: "Cicatrices de acné" },
  { id: "pores", label: "Poros dilatados" },
  { id: "texture", label: "Textura irregular" },
  { id: "dullness", label: "Opacidad / Falta de luminosidad" },
  { id: "dehydration", label: "Deshidratación" },
  { id: "dark-circles", label: "Ojeras" },
  { id: "volume-loss", label: "Pérdida de volumen" },
];

const defaultData: SkinEvaluationData = {
  skinType: "",
  skinCondition: "",
  concerns: [],
  elasticity: "good",
  hydrationLevel: 50,
  oilLevel: 50,
  sensitivityLevel: "none",
  notes: "",
};

interface SkinEvaluationFormProps {
  initialData?: Partial<SkinEvaluationData>;
  onChange?: (data: SkinEvaluationData) => void;
}

export function SkinEvaluationForm({ initialData, onChange }: SkinEvaluationFormProps) {
  const [data, setData] = useState<SkinEvaluationData>({ ...defaultData, ...initialData });

  const updateData = (updates: Partial<SkinEvaluationData>) => {
    const newData = { ...data, ...updates };
    setData(newData);
    onChange?.(newData);
  };

  const toggleConcern = (concernId: string) => {
    const newConcerns = data.concerns.includes(concernId)
      ? data.concerns.filter((c) => c !== concernId)
      : [...data.concerns, concernId];
    updateData({ concerns: newConcerns });
  };

  return (
    <div className="space-y-6">
      {/* Fototipo de Fitzpatrick */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Fototipo de Fitzpatrick</CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={data.skinType} onValueChange={(value) => updateData({ skinType: value })}>
            <SelectTrigger>
              <SelectValue placeholder="Seleccionar fototipo" />
            </SelectTrigger>
            <SelectContent>
              {skinTypes.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  <div className="flex flex-col">
                    <span>{type.label}</span>
                    <span className="text-sm lg:text-xs text-muted-foreground">{type.description}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Skin Condition */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Condición de la piel</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {skinConditions.map((condition) => (
              <Button
                key={condition.value}
                variant={data.skinCondition === condition.value ? "default" : "outline"}
                size="sm"
                onClick={() => updateData({ skinCondition: condition.value })}
              >
                {condition.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Skin Concerns */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Motivos de consulta</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {skinConcerns.map((concern) => (
              <Button
                key={concern.id}
                variant={data.concerns.includes(concern.id) ? "default" : "outline"}
                size="sm"
                onClick={() => toggleConcern(concern.id)}
                className="justify-start"
              >
                {data.concerns.includes(concern.id) && (
                  <svg className="size-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
                {concern.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Measurements */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Mediciones de la piel</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Elasticity */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Elasticidad de la piel</Label>
            <RadioGroup
              value={data.elasticity}
              onValueChange={(value) => updateData({ elasticity: value as SkinEvaluationData["elasticity"] })}
              className="flex flex-wrap gap-4"
            >
              {(["excellent", "good", "fair", "poor"] as const).map((level) => (
                <div key={level} className="flex items-center gap-2">
                  <RadioGroupItem value={level} id={`elasticity-${level}`} />
                  <Label htmlFor={`elasticity-${level}`} className="cursor-pointer">
                    {levelLabels[level]}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          {/* Hydration Level */}
          <div className="space-y-3">
            <div className="flex justify-between">
              <Label className="text-sm font-medium">Nivel de hidratación</Label>
              <span className="text-sm text-muted-foreground">{data.hydrationLevel}%</span>
            </div>
            <Input
              type="range"
              min="0"
              max="100"
              value={data.hydrationLevel}
              onChange={(e) => updateData({ hydrationLevel: parseInt(e.target.value) })}
              className="w-full h-2 cursor-pointer"
            />
            <div className="flex justify-between text-sm lg:text-xs text-muted-foreground">
              <span>Deshidratada</span>
              <span>Bien hidratada</span>
            </div>
          </div>

          {/* Oil Level */}
          <div className="space-y-3">
            <div className="flex justify-between">
              <Label className="text-sm font-medium">Producción de grasa</Label>
              <span className="text-sm text-muted-foreground">{data.oilLevel}%</span>
            </div>
            <Input
              type="range"
              min="0"
              max="100"
              value={data.oilLevel}
              onChange={(e) => updateData({ oilLevel: parseInt(e.target.value) })}
              className="w-full h-2 cursor-pointer"
            />
            <div className="flex justify-between text-sm lg:text-xs text-muted-foreground">
              <span>Muy seca</span>
              <span>Muy grasa</span>
            </div>
          </div>

          {/* Sensitivity */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Nivel de sensibilidad</Label>
            <RadioGroup
              value={data.sensitivityLevel}
              onValueChange={(value) => updateData({ sensitivityLevel: value as SkinEvaluationData["sensitivityLevel"] })}
              className="flex flex-wrap gap-4"
            >
              {(["none", "mild", "moderate", "severe"] as const).map((level) => (
                <div key={level} className="flex items-center gap-2">
                  <RadioGroupItem value={level} id={`sensitivity-${level}`} />
                  <Label htmlFor={`sensitivity-${level}`} className="cursor-pointer">
                    {levelLabels[level]}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>
        </CardContent>
      </Card>

      {/* Additional Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Notas adicionales</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Ingresá observaciones adicionales sobre la piel de la paciente..."
            value={data.notes}
            onChange={(e) => updateData({ notes: e.target.value })}
            rows={4}
          />
        </CardContent>
      </Card>
    </div>
  );
}
