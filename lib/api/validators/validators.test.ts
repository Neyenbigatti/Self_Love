/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Characterization tests for API validators + env parsing.
 * Pins parsed output and the HTTP-facing error shape produced by validate().
 * Run with: npx tsx lib/api/validators/validators.test.ts
 */
import { execFileSync } from 'child_process';
import { resolve } from 'path';
import { pathToFileURL } from 'url';

let passed = 0;
let failed = 0;
function assert(c: boolean, label: string) {
  if (c) { passed++; } else { console.log('  ❌ ' + label); failed++; }
}
function eq(actual: unknown, expected: unknown, label: string) {
  const canon = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(canon)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as any)[k])]))
    : v;
  const a = JSON.stringify(canon(actual));
  const e = JSON.stringify(canon(expected));
  if (a === e) passed++;
  else { console.log('  ❌ ' + label + '\n     got      ' + a + '\n     expected ' + e); failed++; }
}

const p2 = (n: number) => String(n).padStart(2, '0');
function ymd(d: Date) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function daysFromNow(n: number) { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); }

async function main() {
  const common = await import('./common');
  const { validate, dateStringSchema, timeStringSchema, uuidSchema, isRealCalendarDate } = common;
  const A = await import('./appointments');
  const AV = await import('./availability');
  const CN = await import('./clinical-notes');
  const ET = await import('./exploration-templates');
  const EX = await import('./explorations');
  const MH = await import('./medical-history');
  const PA = await import('./patients');
  const TR = await import('./treatments');
  const { BOOKING_WINDOW_DAYS } = await import('@/lib/constants');

  /** Run through validate(): returns parsed data or {status, body} as the API would respond. */
  async function run(schema: any, input: unknown): Promise<unknown> {
    const r = validate(schema, input) as any;
    if ('response' in r) return { status: r.response.status, body: await r.response.json() };
    return { data: r.data };
  }
  const bad = (msg: string) => ({ status: 400, body: { error: msg } });
  async function okEq(schema: any, input: unknown, expected: unknown, label: string) {
    eq(await run(schema, input), { data: expected }, label);
  }
  async function errEq(schema: any, input: unknown, msg: string, label: string) {
    eq(await run(schema, input), bad(msg), label);
  }

  const today = daysFromNow(0);
  const tomorrow = daysFromNow(1);

  // ── common ──
  await okEq(dateStringSchema, '2028-02-29', '2028-02-29', 'date leap ok');
  await errEq(dateStringSchema, '2027-02-29', 'Fecha inexistente', 'date impossible');
  await errEq(dateStringSchema, '2026-13-01', 'Fecha inexistente', 'date month 13');
  await errEq(dateStringSchema, '2026-04-31', 'Fecha inexistente', 'date apr 31');
  await errEq(dateStringSchema, '2026-1-01', 'Formato YYYY-MM-DD, Fecha inexistente', 'date bad format (refine also runs)');
  await errEq(dateStringSchema, '', 'Formato YYYY-MM-DD, Fecha inexistente', 'date empty');
  await errEq(dateStringSchema, 5, 'Expected string, received number', 'date number');
  await errEq(dateStringSchema, undefined, 'Required', 'date undefined');
  await errEq(dateStringSchema, null, 'Expected string, received null', 'date null');
  eq(isRealCalendarDate('2026-02-30'), false, 'isReal false');
  eq(isRealCalendarDate('2026-02-28'), true, 'isReal true');
  await okEq(timeStringSchema, '00:00', '00:00', 'time 00:00');
  await okEq(timeStringSchema, '23:59', '23:59', 'time 23:59');
  for (const b of ['24:00', '12:60', '9:00', '09:0', '', '09:00:00', ' 09:00'])
    await errEq(timeStringSchema, b, 'Formato HH:mm', 'time bad ' + JSON.stringify(b));
  await errEq(timeStringSchema, undefined, 'Required', 'time undefined');
  await okEq(uuidSchema, 'abc', 'abc', 'uuid ok');
  await errEq(uuidSchema, '', 'Requerido', 'uuid empty');
  await errEq(uuidSchema, 1, 'Expected string, received number', 'uuid number');
  // multiple issues joined with ", "
  await errEq(A.createAppointmentSchema, {}, 'Required, Required, Required, Required, Required', 'multi-issue join');

  // ── appointments ──
  const apt = { patientId: 'p1', treatmentType: 'Limpieza', date: tomorrow, startTime: '09:00', endTime: '10:00' };
  await okEq(A.createAppointmentSchema, apt, apt, 'apt create ok');
  await okEq(A.createAppointmentSchema, { ...apt, treatmentTypeId: 't', notes: 'n', extra: 1 }, { ...apt, treatmentTypeId: 't', notes: 'n' }, 'apt create strips unknown keys');
  await okEq(A.createAppointmentSchema, { ...apt, date: today }, { ...apt, date: today }, 'apt today ok');
  await errEq(A.createAppointmentSchema, { ...apt, treatmentType: '' }, 'El tipo de tratamiento es obligatorio', 'apt treatmentType empty');
  await errEq(A.createAppointmentSchema, { ...apt, patientId: '' }, 'Requerido', 'apt patient empty');
  await errEq(A.createAppointmentSchema, { ...apt, endTime: '09:00' }, 'endTime must be after startTime', 'apt end==start');
  await errEq(A.createAppointmentSchema, { ...apt, endTime: '08:00' }, 'endTime must be after startTime', 'apt end<start');
  await errEq(A.createAppointmentSchema, { ...apt, date: daysFromNow(-1) }, 'La fecha debe ser hoy o posterior', 'apt past');
  await okEq(A.createAppointmentSchema, { ...apt, date: daysFromNow(BOOKING_WINDOW_DAYS - 1) }, { ...apt, date: daysFromNow(BOOKING_WINDOW_DAYS - 1) }, 'apt window edge ok');
  await errEq(A.createAppointmentSchema, { ...apt, date: daysFromNow(BOOKING_WINDOW_DAYS) }, 'Solo se puede reservar hasta ' + BOOKING_WINDOW_DAYS + ' días antes', 'apt window day N rejected (12:00 > start of day N)');
  await errEq(A.createAppointmentSchema, { ...apt, date: daysFromNow(BOOKING_WINDOW_DAYS + 1) }, 'Solo se puede reservar hasta ' + BOOKING_WINDOW_DAYS + ' días antes', 'apt beyond window');
  // refinements are chained: all failing refinements report
  await errEq(A.createAppointmentSchema, { ...apt, date: daysFromNow(-1), endTime: '08:00' }, 'endTime must be after startTime, La fecha debe ser hoy o posterior', 'apt multiple refinement failures');
  await errEq(A.createAppointmentSchema, { ...apt, date: '2027-02-29' }, 'Fecha inexistente, Solo se puede reservar hasta ' + BOOKING_WINDOW_DAYS + ' días antes', 'apt impossible date: refinements still run');
  await errEq(A.createAppointmentSchema, { ...apt, startTime: '9:00' }, 'Formato HH:mm, endTime must be after startTime', 'apt bad start format');
  await errEq(A.createAppointmentSchema, { ...apt, notes: 3 }, 'Expected string, received number', 'apt notes number');
  await errEq(A.createAppointmentSchema, 'x', 'Expected object, received string', 'apt non-object');
  await errEq(A.createAppointmentSchema, null, 'Expected object, received null', 'apt null');
  await errEq(A.createAppointmentSchema, undefined, 'Required', 'apt undefined');
  await okEq(A.updateAppointmentSchema, {}, {}, 'apt update empty');
  await okEq(A.updateAppointmentSchema, { status: 'confirmed', foo: 1 }, { status: 'confirmed' }, 'apt update strips unknown');
  await okEq(A.updateAppointmentSchema, { date: tomorrow, startTime: '09:00' }, { date: tomorrow, startTime: '09:00' }, 'apt update date');
  await errEq(A.updateAppointmentSchema, { status: 'nope' }, "Invalid enum value. Expected 'pending' | 'confirmed' | 'cancelled' | 'completed', received 'nope'", 'apt update bad status');
  await errEq(A.updateAppointmentSchema, { treatmentType: '' }, 'String must contain at least 1 character(s)', 'apt update treatmentType empty');
  await errEq(A.updateAppointmentSchema, { date: daysFromNow(-1) }, 'La fecha debe ser hoy o posterior', 'apt update past');
  await errEq(A.updateAppointmentSchema, { date: daysFromNow(BOOKING_WINDOW_DAYS + 1) }, 'Solo se puede reservar hasta ' + BOOKING_WINDOW_DAYS + ' días antes', 'apt update window');
  await errEq(A.updateAppointmentSchema, { endTime: '25:00' }, 'Formato HH:mm', 'apt update bad time');
  await okEq(A.updateAppointmentSchema, { notes: undefined }, {}, 'apt update undefined optional');
  await errEq(A.updateAppointmentSchema, { notes: null }, 'Expected string, received null', 'apt update null not nullable');
  await okEq(A.queryAppointmentsSchema, {}, {}, 'apt query empty');
  await okEq(A.queryAppointmentsSchema, { startDate: '2026-01-01', status: 'x', zzz: 1 }, { startDate: '2026-01-01', status: 'x' }, 'apt query ok');
  await errEq(A.queryAppointmentsSchema, { startDate: '2026-02-30' }, 'Fecha inexistente', 'apt query impossible date');
  await errEq(A.queryAppointmentsSchema, { endDate: 'foo' }, 'Formato YYYY-MM-DD, Fecha inexistente', 'apt query bad date');

  // ── availability ──
  const av = { dayOfWeek: 1, startTime: '09:00', endTime: '10:00', type: 'regular' };
  await okEq(AV.createAvailabilitySchema, av, av, 'avail create ok');
  await okEq(AV.createAvailabilitySchema, { specificDate: '2030-01-01', startTime: '09:00', endTime: '10:00', type: 'blocked', label: 'x', isAvailable: false, junk: 1 },
    { specificDate: '2030-01-01', startTime: '09:00', endTime: '10:00', type: 'blocked', label: 'x', isAvailable: false }, 'avail create specificDate strips');
  await okEq(AV.createAvailabilitySchema, { ...av, dayOfWeek: 0 }, { ...av, dayOfWeek: 0 }, 'avail dayOfWeek 0');
  await errEq(AV.createAvailabilitySchema, { startTime: '09:00', endTime: '10:00', type: 'break' }, 'Se requiere dayOfWeek o specificDate', 'avail needs day or date');
  await errEq(AV.createAvailabilitySchema, { ...av, dayOfWeek: 7 }, 'Number must be less than or equal to 6', 'avail dow 7');
  await errEq(AV.createAvailabilitySchema, { ...av, dayOfWeek: -1 }, 'Number must be greater than or equal to 0', 'avail dow -1');
  await errEq(AV.createAvailabilitySchema, { ...av, dayOfWeek: 1.5 }, 'Expected integer, received float', 'avail dow float');
  await errEq(AV.createAvailabilitySchema, { ...av, dayOfWeek: '1' }, 'Expected number, received string', 'avail dow string');
  await errEq(AV.createAvailabilitySchema, { ...av, type: 'x' }, "Invalid enum value. Expected 'regular' | 'break' | 'blocked', received 'x'", 'avail bad type');
  await errEq(AV.createAvailabilitySchema, { dayOfWeek: 1 }, 'Required, Required, Required', 'avail missing');
  await errEq(AV.createAvailabilitySchema, { ...av, isAvailable: 'yes' }, 'Expected boolean, received string', 'avail isAvailable string');
  await errEq(AV.createAvailabilitySchema, { ...av, endTime: '24:00' }, 'Formato HH:mm', 'avail bad time');
  await okEq(AV.updateAvailabilitySchema, {}, {}, 'avail update empty');
  await okEq(AV.updateAvailabilitySchema, { label: 'a', zz: 1 }, { label: 'a' }, 'avail update strips');
  await errEq(AV.updateAvailabilitySchema, { dayOfWeek: 9 }, 'Number must be less than or equal to 6', 'avail update dow');
  await errEq(AV.updateAvailabilitySchema, { specificDate: '2026-02-30' }, 'Fecha inexistente', 'avail update date');
  const iv = { startTime: '09:00', endTime: '10:00', type: 'regular' };
  await okEq(AV.dayIntervalSchema, iv, iv, 'interval ok');
  await errEq(AV.dayIntervalSchema, { ...iv, endTime: '09:00' }, 'La hora de inicio debe ser anterior a la hora de fin', 'interval equal');
  await errEq(AV.dayIntervalSchema, { ...iv, endTime: '08:00' }, 'La hora de inicio debe ser anterior a la hora de fin', 'interval reversed');
  await errEq(AV.dayIntervalSchema, { ...iv, startTime: '9:00' }, 'Formato HH:mm, La hora de inicio debe ser anterior a la hora de fin', 'interval bad fmt');
  await okEq(AV.replaceDaySchema, { dayOfWeek: 2, intervals: [] }, { dayOfWeek: 2, intervals: [] }, 'replaceDay empty');
  await okEq(AV.replaceDaySchema, { dayOfWeek: 2, intervals: [{ ...iv, label: 'l', q: 1 }], q: 1 }, { dayOfWeek: 2, intervals: [{ ...iv, label: 'l' }] }, 'replaceDay strips nested');
  await errEq(AV.replaceDaySchema, { dayOfWeek: 7, intervals: [] }, 'Number must be less than or equal to 6', 'replaceDay dow');
  await errEq(AV.replaceDaySchema, { dayOfWeek: 1 }, 'Required', 'replaceDay missing intervals');
  await errEq(AV.replaceDaySchema, { dayOfWeek: 1, intervals: 'x' }, 'Expected array, received string', 'replaceDay intervals string');
  await errEq(AV.replaceDaySchema, { dayOfWeek: 1, intervals: [{ ...iv, endTime: '09:00' }] }, 'La hora de inicio debe ser anterior a la hora de fin', 'replaceDay nested refine');
  eq(AV.MAX_DATES_PER_REQUEST, 90, 'MAX_DATES');
  const d1 = daysFromNow(1), d2 = daysFromNow(2);
  await okEq(AV.replaceDatesSchema, { dates: [d1, d2], intervals: [] }, { dates: [d1, d2], intervals: [] }, 'replaceDates ok');
  await okEq(AV.replaceDatesSchema, { dates: [today], intervals: [iv] }, { dates: [today], intervals: [iv] }, 'replaceDates today ok');
  await errEq(AV.replaceDatesSchema, { dates: [], intervals: [] }, 'Seleccioná al menos una fecha', 'replaceDates empty');
  const many = Array.from({ length: 91 }, (_, i) => daysFromNow(i + 1));
  await errEq(AV.replaceDatesSchema, { dates: many, intervals: [] }, 'Podés modificar hasta 90 fechas a la vez', 'replaceDates >90');
  await okEq(AV.replaceDatesSchema, { dates: many.slice(0, 90), intervals: [] }, { dates: many.slice(0, 90), intervals: [] }, 'replaceDates 90 ok');
  await errEq(AV.replaceDatesSchema, { dates: [d1, d1], intervals: [] }, 'Las fechas no pueden repetirse', 'replaceDates dup');
  await errEq(AV.replaceDatesSchema, { dates: [daysFromNow(-1)], intervals: [] }, 'No se pueden modificar fechas pasadas', 'replaceDates past');
  await errEq(AV.replaceDatesSchema, { dates: ['2026-02-30'], intervals: [] }, 'Fecha inexistente, Fecha inválida', 'replaceDates impossible');
  await errEq(AV.replaceDatesSchema, { dates: ['bad'], intervals: [] }, 'Formato YYYY-MM-DD, Fecha inexistente, Fecha inválida', 'replaceDates bad format');
  await errEq(AV.replaceDatesSchema, { dates: 'x', intervals: [] }, 'Expected array, received string', 'replaceDates dates string');
  await errEq(AV.replaceDatesSchema, { intervals: [] }, 'Required', 'replaceDates missing dates');
  await errEq(AV.replaceDatesSchema, { dates: [d1], intervals: [{ ...iv, endTime: '08:00' }] }, 'La hora de inicio debe ser anterior a la hora de fin', 'replaceDates interval refine');

  // ── clinical notes ──
  await okEq(CN.createClinicalNoteSchema, { date: '2026-01-01', content: 'x', z: 1 }, { date: '2026-01-01', content: 'x' }, 'note create ok');
  await errEq(CN.createClinicalNoteSchema, { date: '2026-01-01', content: '' }, 'El contenido es obligatorio', 'note content empty');
  await errEq(CN.createClinicalNoteSchema, { content: 'x' }, 'Required', 'note date missing');
  await errEq(CN.createClinicalNoteSchema, { date: '2026-02-30', content: 'x' }, 'Fecha inexistente', 'note date impossible');
  await okEq(CN.updateClinicalNoteSchema, {}, {}, 'note update empty');
  await okEq(CN.updateClinicalNoteSchema, { content: 'y' }, { content: 'y' }, 'note update content');
  await errEq(CN.updateClinicalNoteSchema, { content: '' }, 'El contenido es obligatorio', 'note update empty content');
  await errEq(CN.updateClinicalNoteSchema, { date: 'x' }, 'Formato YYYY-MM-DD, Fecha inexistente', 'note update bad date');

  // ── exploration templates ──
  const field = { key: 'k', label: 'L', type: 'text', sortOrder: 0 };
  const section = { id: 's', title: 'T', fields: [field] };
  const cfg = { sections: [section] };
  await okEq(ET.templateConfigFieldSchema, { ...field, options: ['a'], required: true, isActive: false, system: true, x: 1 }, { ...field, options: ['a'], required: true, isActive: false, system: true }, 'tpl field ok');
  for (const ty of ['text', 'textarea', 'boolean', 'number', 'date', 'select', 'multiselect'])
    await okEq(ET.templateConfigFieldSchema, { ...field, type: ty }, { ...field, type: ty }, 'tpl type ' + ty);
  await errEq(ET.templateConfigFieldSchema, { ...field, type: 'x' }, "Invalid enum value. Expected 'text' | 'textarea' | 'boolean' | 'number' | 'date' | 'select' | 'multiselect', received 'x'", 'tpl field type bad');
  await errEq(ET.templateConfigFieldSchema, { ...field, key: '' }, 'La clave del campo es obligatoria', 'tpl key');
  await errEq(ET.templateConfigFieldSchema, { ...field, label: '' }, 'La etiqueta del campo es obligatoria', 'tpl label');
  await errEq(ET.templateConfigFieldSchema, { ...field, sortOrder: -1 }, 'Number must be greater than or equal to 0', 'tpl sortOrder neg');
  await errEq(ET.templateConfigFieldSchema, { ...field, sortOrder: 1.2 }, 'Expected integer, received float', 'tpl sortOrder float');
  await errEq(ET.templateConfigFieldSchema, { ...field, options: [1] }, 'Expected string, received number', 'tpl options non-string');
  await errEq(ET.templateConfigSectionSchema, { ...section, id: '' }, 'El id de la sección es obligatorio', 'tpl section id');
  await errEq(ET.templateConfigSectionSchema, { ...section, title: '' }, 'El título de la sección es obligatorio', 'tpl section title');
  await errEq(ET.templateConfigSectionSchema, { ...section, fields: [] }, 'Section must have at least one field', 'tpl section fields empty');
  await okEq(ET.templateConfigSchema, cfg, cfg, 'tpl config ok');
  await okEq(ET.templateConfigSchema, { ...cfg, widgets: { facialDiagram: true, photoCapture: false, w: 1 } }, { ...cfg, widgets: { facialDiagram: true, photoCapture: false } }, 'tpl widgets');
  await errEq(ET.templateConfigSchema, { sections: [] }, 'Config must have at least one section', 'tpl config sections empty');
  await errEq(ET.templateConfigSchema, {}, 'Required', 'tpl config missing sections');
  await errEq(ET.templateConfigSchema, { ...cfg, widgets: { facialDiagram: 'x' } }, 'Expected boolean, received string', 'tpl widgets bad');
  const tpl = { slug: 'my-slug-1', name: 'N', config: cfg };
  await okEq(ET.createExplorationTemplateSchema, { ...tpl, description: 'd', isActive: true }, { ...tpl, description: 'd', isActive: true }, 'tpl create ok');
  await errEq(ET.createExplorationTemplateSchema, { ...tpl, slug: '' }, 'El identificador es obligatorio, Slug must be lowercase kebab-case', 'tpl slug empty (two issues)');
  for (const s of ['Bad', 'a_b', '-a', 'a-', 'a--b', 'a b'])
    await errEq(ET.createExplorationTemplateSchema, { ...tpl, slug: s }, 'Slug must be lowercase kebab-case', 'tpl slug ' + s);
  await errEq(ET.createExplorationTemplateSchema, { ...tpl, name: '' }, 'El nombre es obligatorio', 'tpl name');
  await errEq(ET.createExplorationTemplateSchema, { slug: 'a', name: 'n' }, 'Required', 'tpl config missing');
  await okEq(ET.updateExplorationTemplateSchema, {}, {}, 'tpl update empty');
  await okEq(ET.updateExplorationTemplateSchema, { name: 'x', config: cfg, slug: 'ignored' }, { name: 'x', config: cfg }, 'tpl update strips slug');
  await errEq(ET.updateExplorationTemplateSchema, { name: '' }, 'El nombre es obligatorio', 'tpl update name');
  await errEq(ET.updateExplorationTemplateSchema, { config: { sections: [] } }, 'Config must have at least one section', 'tpl update config');

  // ── explorations ──
  const photo = { angle: 'front', url: 'u' };
  await okEq(EX.photoSchema, { ...photo, originalName: 'o', mimeType: 'image/png', fileSize: 10, q: 1 }, { ...photo, originalName: 'o', mimeType: 'image/png', fileSize: 10 }, 'photo ok');
  await errEq(EX.photoSchema, { ...photo, angle: 'back' }, "Invalid enum value. Expected 'front' | 'left' | 'right' | 'up' | 'down', received 'back'", 'photo angle');
  await errEq(EX.photoSchema, { ...photo, url: '' }, 'La URL de la foto es obligatoria', 'photo url');
  await errEq(EX.photoSchema, { ...photo, fileSize: 0 }, 'Number must be greater than 0', 'photo size 0');
  await errEq(EX.photoSchema, { ...photo, fileSize: 1.5 }, 'Expected integer, received float', 'photo size float');
  const ex = { patientId: 'p', date: '2026-01-01' };
  await okEq(EX.createExplorationSchema, ex, ex, 'expl create min');
  const full = { ...ex, skinEvaluation: { a: 1, b: { c: [1] } }, facialAnalysis: {}, templateId: 't', responses: { k: null }, notes: 'n', photos: [photo] };
  await okEq(EX.createExplorationSchema, { ...full, extra: 1 }, full, 'expl create full strips unknown, keeps record keys');
  await errEq(EX.createExplorationSchema, { ...ex, patientId: '' }, 'El paciente es obligatorio', 'expl patient');
  await errEq(EX.createExplorationSchema, { ...ex, date: '2026-02-30' }, 'Fecha inexistente', 'expl date');
  await errEq(EX.createExplorationSchema, { ...ex, responses: 'x' }, 'Expected object, received string', 'expl responses string');
  await errEq(EX.createExplorationSchema, { ...ex, responses: [] }, 'Expected object, received array', 'expl responses array');
  await errEq(EX.createExplorationSchema, { ...ex, responses: null }, 'Expected object, received null', 'expl responses null');
  await errEq(EX.createExplorationSchema, { ...ex, photos: [{ angle: 'front' }] }, 'Required', 'expl photo url missing');
  await errEq(EX.createExplorationSchema, { date: '2026-01-01' }, 'Required', 'expl patient missing');
  await okEq(EX.updateExplorationSchema, {}, {}, 'expl update empty');
  await okEq(EX.updateExplorationSchema, { responses: { a: 1 }, patientId: 'ignored' }, { responses: { a: 1 } }, 'expl update strips');
  await errEq(EX.updateExplorationSchema, { skinEvaluation: 3 }, 'Expected object, received number', 'expl update skin');

  // ── medical history ──
  await okEq(MH.updateMedicalHistorySchema, {}, {}, 'mh empty');
  await okEq(MH.updateMedicalHistorySchema, { allergies: ['a'], medications: [], conditions: ['c'], previousTreatments: ['p'], z: 1 }, { allergies: ['a'], medications: [], conditions: ['c'], previousTreatments: ['p'] }, 'mh full');
  await errEq(MH.updateMedicalHistorySchema, { allergies: 'a' }, 'Expected array, received string', 'mh string');
  await errEq(MH.updateMedicalHistorySchema, { conditions: [1] }, 'Expected string, received number', 'mh item');
  await errEq(MH.updateMedicalHistorySchema, { medications: null }, 'Expected array, received null', 'mh null');

  // ── patients ──
  await okEq(PA.searchPatientsSchema, {}, { search: '' }, 'search default');
  await okEq(PA.searchPatientsSchema, { search: undefined }, { search: '' }, 'search undefined default');
  await okEq(PA.searchPatientsSchema, { search: 'ab', q: 1 }, { search: 'ab' }, 'search value');
  await errEq(PA.searchPatientsSchema, { search: 1 }, 'Expected string, received number', 'search number');
  await errEq(PA.searchPatientsSchema, { search: null }, 'Expected string, received null', 'search null');
  const pat = { name: 'Ana', email: 'a@b.co', phone: '123' };
  await okEq(PA.createPatientSchema, pat, pat, 'patient min');
  const patFull = { ...pat, dateOfBirth: '1990-01-01', gender: 'other', address: 'a', notes: 'n' };
  await okEq(PA.createPatientSchema, { ...patFull, z: 1 }, patFull, 'patient full');
  await okEq(PA.createPatientSchema, { ...pat, name: '  Ana  ' }, { ...pat, name: '  Ana  ' }, 'patient no trim');
  await okEq(PA.createPatientSchema, { ...pat, dateOfBirth: 'not-a-date' }, { ...pat, dateOfBirth: 'not-a-date' }, 'patient dob unvalidated');
  await errEq(PA.createPatientSchema, { ...pat, name: '' }, 'El nombre es obligatorio', 'patient name');
  await errEq(PA.createPatientSchema, { ...pat, email: 'nope' }, 'Email inválido', 'patient email');
  await errEq(PA.createPatientSchema, { ...pat, email: 'a@b' }, 'Email inválido', 'patient email no tld');
  await errEq(PA.createPatientSchema, { ...pat, email: '' }, 'Email inválido', 'patient email empty');
  await okEq(PA.createPatientSchema, { ...pat, email: 'First.Last+x@Example.com' }, { ...pat, email: 'First.Last+x@Example.com' }, 'patient email case/plus');
  await errEq(PA.createPatientSchema, { ...pat, phone: '' }, 'El teléfono es obligatorio', 'patient phone');
  await errEq(PA.createPatientSchema, { ...pat, gender: 'x' }, "Invalid enum value. Expected 'male' | 'female' | 'other', received 'x'", 'patient gender');
  await errEq(PA.createPatientSchema, {}, 'Required, Required, Required', 'patient all missing');
  await okEq(PA.updatePatientSchema, {}, {}, 'patient update empty');
  await okEq(PA.updatePatientSchema, { name: 'x', email: 'a@b.co', phone: '1', gender: 'male', q: 1 }, { name: 'x', email: 'a@b.co', phone: '1', gender: 'male' }, 'patient update');
  await errEq(PA.updatePatientSchema, { name: '' }, 'String must contain at least 1 character(s)', 'patient update name');
  await errEq(PA.updatePatientSchema, { phone: '' }, 'String must contain at least 1 character(s)', 'patient update phone');
  await errEq(PA.updatePatientSchema, { email: 'bad' }, 'Invalid email', 'patient update email');

  // ── treatments ──
  const tr = { name: 'Peeling', duration: 30 };
  await okEq(TR.createTreatmentSchema, tr, { ...trWithDefault(tr) }, 'treatment min (isActive default true)');
  function trWithDefault(o: object) { return { ...o, isActive: true }; }
  await okEq(TR.createTreatmentSchema, { ...tr, isActive: false, price: 0, sortOrder: 0, category: 'c', description: 'd', z: 1 }, { ...tr, isActive: false, price: 0, sortOrder: 0, category: 'c', description: 'd' }, 'treatment full');
  await okEq(TR.createTreatmentSchema, { ...tr, isActive: undefined }, { ...tr, isActive: true }, 'treatment isActive undefined default');
  await errEq(TR.createTreatmentSchema, { ...tr, isActive: null }, 'Expected boolean, received null', 'treatment isActive null');
  await errEq(TR.createTreatmentSchema, { ...tr, name: '' }, 'El nombre es obligatorio', 'treatment name');
  await errEq(TR.createTreatmentSchema, { ...tr, duration: 0 }, 'La duración debe ser un número positivo', 'treatment duration 0');
  await errEq(TR.createTreatmentSchema, { ...tr, duration: -5 }, 'La duración debe ser un número positivo', 'treatment duration neg');
  await errEq(TR.createTreatmentSchema, { ...tr, duration: 1.5 }, 'Expected integer, received float', 'treatment duration float');
  await errEq(TR.createTreatmentSchema, { ...tr, duration: '30' }, 'Expected number, received string', 'treatment duration string');
  await errEq(TR.createTreatmentSchema, { name: 'x' }, 'Required', 'treatment duration missing');
  await errEq(TR.createTreatmentSchema, { ...tr, price: -1 }, 'El precio no puede ser negativo', 'treatment price neg');
  await errEq(TR.createTreatmentSchema, { ...tr, price: 1.5 }, 'Expected integer, received float', 'treatment price float');
  await errEq(TR.createTreatmentSchema, { ...tr, sortOrder: -1 }, 'Number must be greater than or equal to 0', 'treatment sortOrder neg');
  await okEq(TR.updateTreatmentSchema, {}, {}, 'treatment update empty (no defaults)');
  await okEq(TR.updateTreatmentSchema, { name: 'x', duration: 5, isActive: false, price: 3, z: 1 }, { name: 'x', duration: 5, isActive: false, price: 3 }, 'treatment update');
  await errEq(TR.updateTreatmentSchema, { duration: 0 }, 'La duración debe ser un número positivo', 'treatment update duration 0');
  await errEq(TR.updateTreatmentSchema, { duration: -5 }, 'La duración debe ser un número positivo', 'treatment update duration neg');
  await errEq(TR.updateTreatmentSchema, { name: '' }, 'El nombre es obligatorio', 'treatment update name');
  await errEq(TR.updateTreatmentSchema, { price: -1 }, 'El precio no puede ser negativo', 'treatment update price');
  await okEq(TR.updateTreatmentSchema, { price: null }, { price: null }, 'treatment update price null (clears)');
  await errEq(TR.createTreatmentSchema, { ...tr, price: null }, 'Expected number, received null', 'treatment create price null unchanged');

  // ── regression: wrong-type inputs must produce only the zod 3 type error ──
  const kinds: [unknown, string][] = [[null, 'null'], [5, 'number'], [[], 'array'], [{}, 'object'], [true, 'boolean']];
  // 1. enums: non-string input reports the type error listing the options; only strings get "Invalid enum value"
  const enumCases: [string, any, (v: unknown) => unknown, string][] = [
    ['apt status', A.updateAppointmentSchema, (v) => ({ status: v }), "'pending' | 'confirmed' | 'cancelled' | 'completed'"],
    ['avail type', AV.updateAvailabilitySchema, (v) => ({ type: v }), "'regular' | 'break' | 'blocked'"],
    ['avail create type', AV.createAvailabilitySchema, (v) => ({ ...av, type: v }), "'regular' | 'break' | 'blocked'"],
    ['patient gender', PA.updatePatientSchema, (v) => ({ gender: v }), "'male' | 'female' | 'other'"],
    ['photo angle', EX.photoSchema, (v) => ({ ...photo, angle: v }), "'front' | 'left' | 'right' | 'up' | 'down'"],
    ['tpl field type', ET.templateConfigFieldSchema, (v) => ({ ...field, type: v }), "'text' | 'textarea' | 'boolean' | 'number' | 'date' | 'select' | 'multiselect'"],
  ];
  for (const [label, schema, mk, opts] of enumCases)
    for (const [v, t] of kinds)
      await errEq(schema, mk(v), 'Expected ' + opts + ', received ' + t, 'enum ' + label + ' ' + t);
  await errEq(PA.updatePatientSchema, { gender: '' }, "Invalid enum value. Expected 'male' | 'female' | 'other', received ''", 'enum string empty');

  // 2. min(n) / regex on wrong types: only the type error
  const strKinds: [unknown, string][] = [[[], 'array'], [{}, 'object'], [5, 'number'], [null, 'null'], [true, 'boolean']];
  const strCases: [string, any, (v: unknown) => unknown][] = [
    ['apt create patientId', A.createAppointmentSchema, (v) => ({ ...apt, patientId: v })],
    ['apt create treatmentType', A.createAppointmentSchema, (v) => ({ ...apt, treatmentType: v })],
    ['apt update treatmentType', A.updateAppointmentSchema, (v) => ({ treatmentType: v })],
    ['patient create name', PA.createPatientSchema, (v) => ({ ...pat, name: v })],
    ['patient create email', PA.createPatientSchema, (v) => ({ ...pat, email: v })],
    ['patient create phone', PA.createPatientSchema, (v) => ({ ...pat, phone: v })],
    ['patient update name', PA.updatePatientSchema, (v) => ({ name: v })],
    ['patient update email', PA.updatePatientSchema, (v) => ({ email: v })],
    ['patient update phone', PA.updatePatientSchema, (v) => ({ phone: v })],
    ['treatment create name', TR.createTreatmentSchema, (v) => ({ ...tr, name: v })],
    ['treatment update name', TR.updateTreatmentSchema, (v) => ({ name: v })],
    ['tpl slug', ET.createExplorationTemplateSchema, (v) => ({ ...tpl, slug: v })],
    ['tpl name', ET.createExplorationTemplateSchema, (v) => ({ ...tpl, name: v })],
    ['tpl update name', ET.updateExplorationTemplateSchema, (v) => ({ name: v })],
    ['tpl field key', ET.templateConfigFieldSchema, (v) => ({ ...field, key: v })],
    ['tpl field label', ET.templateConfigFieldSchema, (v) => ({ ...field, label: v })],
    ['tpl section id', ET.templateConfigSectionSchema, (v) => ({ ...section, id: v })],
    ['tpl section title', ET.templateConfigSectionSchema, (v) => ({ ...section, title: v })],
    ['photo url', EX.photoSchema, (v) => ({ ...photo, url: v })],
    ['expl patientId', EX.createExplorationSchema, (v) => ({ ...ex, patientId: v })],
    ['note content', CN.createClinicalNoteSchema, (v) => ({ date: '2026-01-01', content: v })],
    ['note update content', CN.updateClinicalNoteSchema, (v) => ({ content: v })],
    ['uuid', uuidSchema, (v) => v],
    ['date', dateStringSchema, (v) => v],
    ['time', timeStringSchema, (v) => v],
    ['apt create date', A.createAppointmentSchema, (v) => ({ ...apt, date: v })],
    ['apt create startTime', A.createAppointmentSchema, (v) => ({ ...apt, startTime: v })],
    ['replaceDates item', AV.replaceDatesSchema, (v) => ({ dates: [v], intervals: [] })],
  ];
  for (const [label, schema, mk] of strCases)
    for (const [v, t] of strKinds)
      await errEq(schema, mk(v), 'Expected string, received ' + t, 'string ' + label + ' ' + t);
  // array min on wrong types
  await errEq(AV.replaceDatesSchema, { dates: '', intervals: [] }, 'Expected array, received string', 'dates empty string');
  await errEq(AV.replaceDatesSchema, { dates: {}, intervals: [] }, 'Expected array, received object', 'dates object');
  await errEq(AV.replaceDatesSchema, { dates: null, intervals: [] }, 'Expected array, received null', 'dates null');
  await errEq(ET.templateConfigSchema, { sections: '' }, 'Expected array, received string', 'tpl sections empty string');
  await errEq(ET.templateConfigSchema, { sections: {} }, 'Expected array, received object', 'tpl sections object');
  await errEq(ET.templateConfigSectionSchema, { ...section, fields: '' }, 'Expected array, received string', 'tpl fields empty string');
  await errEq(ET.templateConfigSectionSchema, { ...section, fields: 5 }, 'Expected array, received number', 'tpl fields number');
  // right type still reports every issue (regex + refine on strings)
  await errEq(dateStringSchema, 'abc', 'Formato YYYY-MM-DD, Fecha inexistente', 'string right type keeps all issues');
  await errEq(ET.createExplorationTemplateSchema, { ...tpl, slug: '' }, 'El identificador es obligatorio, Slug must be lowercase kebab-case', 'slug empty string keeps both');
  // wrong type on one field does not hide issues on other fields
  await errEq(PA.createPatientSchema, { name: [], email: 'bad', phone: '' }, 'Expected string, received array, Email inválido, El teléfono es obligatorio', 'issues on other paths preserved in order');

  // 3. JSON Infinity (JSON.parse('1e999')) on integer fields
  const INF = JSON.parse('1e999');
  const NINF = JSON.parse('-1e999');
  const I = 'Expected integer, received float';
  await errEq(AV.updateAvailabilitySchema, { dayOfWeek: INF }, I + ', Number must be less than or equal to 6', 'dayOfWeek +Inf');
  await errEq(AV.updateAvailabilitySchema, { dayOfWeek: NINF }, I + ', Number must be greater than or equal to 0', 'dayOfWeek -Inf');
  await errEq(AV.replaceDaySchema, { dayOfWeek: INF, intervals: [] }, I + ', Number must be less than or equal to 6', 'replaceDay +Inf');
  await errEq(TR.createTreatmentSchema, { ...tr, duration: INF }, I, 'duration +Inf');
  await errEq(TR.createTreatmentSchema, { ...tr, duration: NINF }, I + ', La duración debe ser un número positivo', 'duration -Inf');
  await errEq(TR.updateTreatmentSchema, { duration: NINF }, I + ', La duración debe ser un número positivo', 'update duration -Inf');
  await errEq(TR.createTreatmentSchema, { ...tr, price: INF }, I, 'price +Inf');
  await errEq(TR.createTreatmentSchema, { ...tr, price: NINF }, I + ', El precio no puede ser negativo', 'price -Inf');
  await errEq(TR.createTreatmentSchema, { ...tr, sortOrder: NINF }, I + ', Number must be greater than or equal to 0', 'sortOrder -Inf');
  await errEq(TR.createTreatmentSchema, { ...tr, sortOrder: INF }, I, 'sortOrder +Inf');
  await errEq(EX.photoSchema, { ...photo, fileSize: INF }, I, 'fileSize +Inf');
  await errEq(EX.photoSchema, { ...photo, fileSize: NINF }, I + ', Number must be greater than 0', 'fileSize -Inf');
  await errEq(ET.templateConfigFieldSchema, { ...field, sortOrder: INF }, I, 'tpl sortOrder +Inf');
  await errEq(ET.templateConfigFieldSchema, { ...field, sortOrder: NINF }, I + ', Number must be greater than or equal to 0', 'tpl sortOrder -Inf');

  // 3b. negative fractions on integer fields: integer error plus the range message (zod 3 ran every check)
  const GE0 = 'Number must be greater than or equal to 0';
  const fracCases: [string, any, (v: number) => unknown, string][] = [
    ['create availability dayOfWeek', AV.createAvailabilitySchema, (v) => ({ ...av, dayOfWeek: v }), GE0],
    ['update availability dayOfWeek', AV.updateAvailabilitySchema, (v) => ({ dayOfWeek: v }), GE0],
    ['replaceDay dayOfWeek', AV.replaceDaySchema, (v) => ({ dayOfWeek: v, intervals: [] }), GE0],
    ['create duration', TR.createTreatmentSchema, (v) => ({ ...tr, duration: v }), 'La duración debe ser un número positivo'],
    ['update duration', TR.updateTreatmentSchema, (v) => ({ duration: v }), 'La duración debe ser un número positivo'],
    ['create price', TR.createTreatmentSchema, (v) => ({ ...tr, price: v }), 'El precio no puede ser negativo'],
    ['update price', TR.updateTreatmentSchema, (v) => ({ price: v }), 'El precio no puede ser negativo'],
    ['create sortOrder', TR.createTreatmentSchema, (v) => ({ ...tr, sortOrder: v }), GE0],
    ['update sortOrder', TR.updateTreatmentSchema, (v) => ({ sortOrder: v }), GE0],
    ['photo fileSize', EX.photoSchema, (v) => ({ ...photo, fileSize: v }), 'Number must be greater than 0'],
    ['tpl field sortOrder', ET.templateConfigFieldSchema, (v) => ({ ...field, sortOrder: v }), GE0],
  ];
  for (const [label, schema, mk, range] of fracCases) {
    for (const v of [-1.5, -0.5, -1e-9]) await errEq(schema, mk(v), I + ', ' + range, 'negative fraction ' + label + ' ' + v);
    await errEq(schema, mk(0.5), I, 'positive fraction ' + label);
  }

  // 4. integers beyond +/-(2^53-1)
  const MAX = 'Number must be less than or equal to 9007199254740991';
  if (process.env.ZOD3_CROSSCHECK !== '1') {
    // INTENTIONAL CHANGE vs zod 3 (which accepted them): rejected, with zod-3-style wording
    await errEq(TR.createTreatmentSchema, { ...tr, duration: 2 ** 53 }, MAX, 'duration 2^53 rejected');
    await errEq(TR.createTreatmentSchema, { ...tr, price: 1e21 }, MAX, 'price 1e21 rejected');
    await errEq(TR.updateTreatmentSchema, { sortOrder: 2 ** 53 }, MAX, 'sortOrder 2^53 rejected');
    await errEq(EX.photoSchema, { ...photo, fileSize: 1e21 }, MAX, 'fileSize 1e21 rejected');
    await errEq(ET.templateConfigFieldSchema, { ...field, sortOrder: 1e21 }, MAX, 'tpl sortOrder 1e21 rejected');
  }
  await okEq(TR.updateTreatmentSchema, { duration: 2 ** 53 - 1 }, { duration: 2 ** 53 - 1 }, 'duration 2^53-1 accepted');
  // range errors win: only what zod 3 showed
  await errEq(AV.updateAvailabilitySchema, { dayOfWeek: 1e21 }, 'Number must be less than or equal to 6', 'dayOfWeek 1e21');
  await errEq(AV.updateAvailabilitySchema, { dayOfWeek: -1e21 }, 'Number must be greater than or equal to 0', 'dayOfWeek -1e21');
  await errEq(TR.updateTreatmentSchema, { duration: -1e21 }, 'La duración debe ser un número positivo', 'duration -1e21');
  await errEq(TR.createTreatmentSchema, { ...tr, price: -(2 ** 53) }, 'El precio no puede ser negativo', 'price -2^53');

  // ── raw safeParse shape used by other callers (issues[].path / message) ──
  const rr = A.createAppointmentSchema.safeParse({ ...apt, endTime: '09:00' });
  assert(!rr.success, 'safeParse fails');
  if (!rr.success) eq(rr.error.issues.map((i: any) => ({ path: i.path, message: i.message, code: i.code })), [{ path: ['endTime'], message: 'endTime must be after startTime', code: 'custom' }], 'issue path/code');
  const rm = PA.createPatientSchema.safeParse({ ...pat, name: '' });
  if (!rm.success) eq(rm.error.issues.map((i: any) => i.path), [['name']], 'issue path nested');

  // ── env ──
  const baseEnv = { TURSO_DB_URL: 'file:/tmp/x.db', JWT_SECRET: 'x'.repeat(32), RESEND_API_KEY: 're_test' };
  // Each case runs lib/env.ts in a fresh child process with a fully controlled env.
  let logged: unknown[][] = [];
  const envPath = pathToFileURL(resolve(__dirname, '../../env.ts')).href;
  const childSrc =
    'const logged=[];console.error=(...a)=>logged.push(a);' +
    'import(' + JSON.stringify(envPath) + ').then(m=>process.stdout.write(JSON.stringify({env:m.env||(m.default&&m.default.env),logged}))).catch(e=>process.stdout.write(JSON.stringify({error:e.message,logged})));';
  async function loadEnv(vars: Record<string, string>) {
    const base: Record<string, string> = {};
    for (const k of ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP']) if (process.env[k]) base[k] = process.env[k] as string;
    const out = execFileSync(process.execPath, ['--import', 'tsx', '-e', childSrc], {
      env: { ...base, ...vars } as NodeJS.ProcessEnv, encoding: 'utf8', cwd: process.cwd(),
    });
    const parsed = JSON.parse(out);
    logged = parsed.logged;
    return parsed;
  }
  try {
    const r1: any = await loadEnv(baseEnv);
    eq(r1.env, {
      TURSO_DB_URL: 'file:/tmp/x.db', JWT_SECRET: 'x'.repeat(32), JWT_EXPIRES_IN: 604800,
      RESEND_API_KEY: 're_test', RESEND_FROM: 'no-reply@cosmetologialu.com.ar', APP_URL: 'http://localhost:3000',
      NODE_ENV: 'development', VERIFICATION_TOKEN_EXPIRY_HOURS: 24, RESET_TOKEN_EXPIRY_HOURS: 1, RESEND_COOLDOWN_SECONDS: 60,
    }, 'env defaults');
    const r2: any = await loadEnv({ ...baseEnv, TURSO_AUTH_TOKEN: 'tok', JWT_EXPIRES_IN: '120', RESEND_FROM: 'a@b.com', APP_URL: 'https://x.com', NODE_ENV: 'production', VERIFICATION_TOKEN_EXPIRY_HOURS: '2', RESET_TOKEN_EXPIRY_HOURS: '3', RESEND_COOLDOWN_SECONDS: '4', OTHER: 'z' });
    eq(r2.env, {
      TURSO_DB_URL: 'file:/tmp/x.db', TURSO_AUTH_TOKEN: 'tok', JWT_SECRET: 'x'.repeat(32), JWT_EXPIRES_IN: 120,
      RESEND_API_KEY: 're_test', RESEND_FROM: 'a@b.com', APP_URL: 'https://x.com',
      NODE_ENV: 'production', VERIFICATION_TOKEN_EXPIRY_HOURS: 2, RESET_TOKEN_EXPIRY_HOURS: 3, RESEND_COOLDOWN_SECONDS: 4,
    }, 'env coercion + custom values + unknown stripped');
    const r3: any = await loadEnv({});
    eq(r3.error, 'Invalid environment variables', 'env missing throws');
    eq(logged.length, 1, 'env logs once');
    eq(logged[0]?.[0], '❌ Invalid environment variables:', 'env log prefix');
    eq(logged[0]?.[1], { TURSO_DB_URL: ['Required'], JWT_SECRET: ['Required'], RESEND_API_KEY: ['Required'] }, 'env fieldErrors missing');
    const r4: any = await loadEnv({ ...baseEnv, JWT_SECRET: 'short', RESEND_FROM: 'bad', APP_URL: 'nourl', NODE_ENV: 'staging', JWT_EXPIRES_IN: 'abc', TURSO_DB_URL: '' });
    eq(r4.error, 'Invalid environment variables', 'env invalid throws');
    eq(logged[0]?.[1], {
      TURSO_DB_URL: ['String must contain at least 1 character(s)'],
      JWT_SECRET: ['String must contain at least 32 character(s)'],
      JWT_EXPIRES_IN: ['Expected number, received nan'],
      RESEND_FROM: ['Invalid email'],
      APP_URL: ['Invalid url'],
      NODE_ENV: ["Invalid enum value. Expected 'development' | 'production' | 'test', received 'staging'"],
    }, 'env fieldErrors invalid');
  } finally {
    // nothing to restore: env cases run in child processes
  }

  console.log(passed + ' passed, ' + failed + ' failed');
  if (failed > 0) process.exit(1);
}
main().catch((e) => { console.error(e); process.exit(1); });
