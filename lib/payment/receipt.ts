import { buildReceiptMessage } from './config';

/** Date | "yyyy-MM-dd" -> "dd/MM" (local calendar day, no timezone shift). */
export function formatReceiptDate(date: Date | string): string {
  let day: number;
  let month: number;
  if (typeof date === 'string') {
    const [, m, d] = date.slice(0, 10).split('-').map(Number);
    month = m;
    day = d;
  } else {
    month = date.getMonth() + 1;
    day = date.getDate();
  }
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
}

export function buildAppointmentReceiptMessage(params: {
  patientName: string;
  date: Date | string;
  startTime: string;
  treatmentType: string;
}): string {
  return buildReceiptMessage({
    patientName: params.patientName,
    date: formatReceiptDate(params.date),
    time: params.startTime,
    treatment: params.treatmentType,
  });
}
