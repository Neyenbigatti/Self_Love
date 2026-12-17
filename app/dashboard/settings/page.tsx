"use client";

import { TemplateEditor } from "@/components/exploration/template-editor";
import { DepositSettings } from "@/components/settings/deposit-settings";
import { PaymentSettings } from "@/components/settings/payment-settings";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-semibold text-foreground">
          Configuración
        </h1>
        <p className="text-muted-foreground mt-1">
          Administrá la seña, los datos de pago y las plantillas de exploración física
        </p>
      </div>
      <DepositSettings />
      <PaymentSettings />
      <TemplateEditor />
    </div>
  );
}
