CREATE INDEX IF NOT EXISTS `appointments_professional_date_idx` ON `appointments` (`professional_id`,`date`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `appointments_patient_idx` ON `appointments` (`patient_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `availability_professional_idx` ON `availability` (`professional_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `clinical_notes_patient_idx` ON `clinical_notes` (`patient_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `explorations_patient_idx` ON `explorations` (`patient_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `users_role_idx` ON `users` (`role`);