-- ========================================================
-- SCHOOL MANAGEMENT SYSTEM (SMS) - ENTERPRISE EDITION
-- Complete Master MySQL Database DDL & Seed Script
-- Compatible with MySQL 5.7+, MySQL 8.0+, MariaDB 10.3+
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- ========================================================

-- Select your created database in phpMyAdmin before importing this file.
-- (CREATE DATABASE / USE omitted so shared hosting imports work cleanly.)

SET FOREIGN_KEY_CHECKS = 0;

-- Drop existing tables (reverse FK dependency order)
DROP TABLE IF EXISTS `shared_documents`;
DROP TABLE IF EXISTS `online_exam_submissions`;
DROP TABLE IF EXISTS `online_exams`;
DROP TABLE IF EXISTS `lesson_plans`;
DROP TABLE IF EXISTS `vehicle_maintenance`;
DROP TABLE IF EXISTS `transport_attendance`;
DROP TABLE IF EXISTS `store_requisition_items`;
DROP TABLE IF EXISTS `store_requisitions`;
DROP TABLE IF EXISTS `inventory_movements`;
DROP TABLE IF EXISTS `inventory_items`;
DROP TABLE IF EXISTS `library_loans`;
DROP TABLE IF EXISTS `library_books`;
DROP TABLE IF EXISTS `clinic_visits`;
DROP TABLE IF EXISTS `counselling_records`;
DROP TABLE IF EXISTS `discipline_records`;
DROP TABLE IF EXISTS `expense_records`;
DROP TABLE IF EXISTS `school_budgets`;
DROP TABLE IF EXISTS `payslips`;
DROP TABLE IF EXISTS `fee_transactions`;
DROP TABLE IF EXISTS `department_activities`;
DROP TABLE IF EXISTS `hr_employees`;
DROP TABLE IF EXISTS `hr_departments`;
DROP TABLE IF EXISTS `school_state_snapshots`;
DROP TABLE IF EXISTS `homework_submissions`;
DROP TABLE IF EXISTS `learning_materials`;
DROP TABLE IF EXISTS `graduation_records`;
DROP TABLE IF EXISTS `exeat_permits`;
DROP TABLE IF EXISTS `hostel_allocations`;
DROP TABLE IF EXISTS `hostel_rooms`;
DROP TABLE IF EXISTS `hostel_blocks`;
DROP TABLE IF EXISTS `weekly_meal_marking`;
DROP TABLE IF EXISTS `meal_logs`;
DROP TABLE IF EXISTS `meal_cards`;
DROP TABLE IF EXISTS `transport_assignments`;
DROP TABLE IF EXISTS `transport_routes`;
DROP TABLE IF EXISTS `transport_vehicles`;
DROP TABLE IF EXISTS `notices`;
DROP TABLE IF EXISTS `calendar_events`;
DROP TABLE IF EXISTS `subject_scores`;
DROP TABLE IF EXISTS `student_electives`;
DROP TABLE IF EXISTS `subject_combinations`;
DROP TABLE IF EXISTS `subjects`;
DROP TABLE IF EXISTS `assessment_columns`;
DROP TABLE IF EXISTS `result_locks`;
DROP TABLE IF EXISTS `exam_marks`;
DROP TABLE IF EXISTS `exams`;
DROP TABLE IF EXISTS `fee_payments`;
DROP TABLE IF EXISTS `fees`;
DROP TABLE IF EXISTS `marks`;
DROP TABLE IF EXISTS `attendance`;
DROP TABLE IF EXISTS `timetable`;
DROP TABLE IF EXISTS `subject_assignments`;
DROP TABLE IF EXISTS `students`;
DROP TABLE IF EXISTS `teachers`;
DROP TABLE IF EXISTS `classes`;
DROP TABLE IF EXISTS `school_sections`;
DROP TABLE IF EXISTS `academic_batches`;
DROP TABLE IF EXISTS `academic_years`;
DROP TABLE IF EXISTS `campuses`;
DROP TABLE IF EXISTS `users`;

SET FOREIGN_KEY_CHECKS = 1;

-- ========================================================
-- 1. USERS TABLE (Authentication & Granular RBAC)
-- ========================================================
CREATE TABLE `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(60) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher', 'student', 'parent') NOT NULL DEFAULT 'student',
  `email` VARCHAR(120) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT 'all',
  `privileges` JSON DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_users_username` (`username`),
  UNIQUE KEY `idx_users_email` (`email`),
  KEY `idx_users_role` (`role`),
  KEY `idx_users_campus` (`campus_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 2. CAMPUSES TABLE (Multi-Campus & Multi-School Support)
-- ========================================================
CREATE TABLE `campuses` (
  `campus_id` VARCHAR(50) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `code` VARCHAR(30) NOT NULL,
  `campus_type` ENUM('Secondary', 'Primary', 'Combined', 'ECE', 'College', 'Tertiary', 'Technical / Vocational', 'International') NOT NULL DEFAULT 'Secondary',
  `curriculum_system` VARCHAR(60) NOT NULL DEFAULT 'National_9_Point',
  `status` ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  `owner_user_id` INT UNSIGNED DEFAULT NULL,
  `motto` VARCHAR(255) DEFAULT 'Strive for Excellence and Moral Integrity',
  `center_no` VARCHAR(80) DEFAULT NULL,
  `address` VARCHAR(255) DEFAULT NULL,
  `phone` VARCHAR(50) DEFAULT NULL,
  `email` VARCHAR(120) DEFAULT NULL,
  `website` VARCHAR(150) DEFAULT NULL,
  `principal_name` VARCHAR(100) DEFAULT '',
  `principal_title` VARCHAR(80) DEFAULT 'Head Teacher / Principal',
  `logo_url` TEXT DEFAULT NULL,
  `total_capacity` INT UNSIGNED DEFAULT 500,
  `has_boarding_service` TINYINT(1) NOT NULL DEFAULT 1,
  `has_meal_card_service` TINYINT(1) NOT NULL DEFAULT 1,
  `has_transport_service` TINYINT(1) NOT NULL DEFAULT 1,
  `subscription_plan` VARCHAR(50) NOT NULL DEFAULT 'standard',
  `settings_json` LONGTEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`campus_id`),
  UNIQUE KEY `idx_campus_code` (`code`),
  KEY `idx_campus_owner` (`owner_user_id`),
  CONSTRAINT `fk_campus_owner` FOREIGN KEY (`owner_user_id`)
    REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 3. ACADEMIC YEARS TABLE
-- ========================================================
CREATE TABLE `academic_years` (
  `year_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `year_name` VARCHAR(60) NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `current_term` VARCHAR(50) NOT NULL DEFAULT 'TERM 2 2026',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `status` ENUM('upcoming', 'active', 'completed') NOT NULL DEFAULT 'active',
  `description` VARCHAR(255) DEFAULT NULL,
  `created_at` DATE NOT NULL,
  PRIMARY KEY (`year_id`),
  UNIQUE KEY `idx_year_name` (`campus_id`, `year_name`),
  KEY `idx_ay_campus` (`campus_id`),
  CONSTRAINT `fk_ay_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 4. SCHOOL SECTIONS (ECE, Primary, Junior & Senior Secondary)
-- ========================================================
CREATE TABLE `school_sections` (
  `section_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `name` VARCHAR(100) NOT NULL,
  `code` VARCHAR(30) NOT NULL,
  `head_title` VARCHAR(100) DEFAULT 'Section Coordinator',
  `description` VARCHAR(255) DEFAULT NULL,
  `created_at` DATE NOT NULL,
  PRIMARY KEY (`section_id`),
  UNIQUE KEY `idx_section_code` (`campus_id`, `code`),
  KEY `idx_section_campus` (`campus_id`),
  CONSTRAINT `fk_section_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 5. CLASSES TABLE
-- ========================================================
CREATE TABLE `classes` (
  `class_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `class_name` VARCHAR(80) NOT NULL,
  `section` VARCHAR(30) NOT NULL,
  `room_number` VARCHAR(30) DEFAULT NULL,
  `capacity` INT UNSIGNED NOT NULL DEFAULT 40,
  `class_teacher_id` INT UNSIGNED DEFAULT NULL,
  `section_division` VARCHAR(30) DEFAULT 'SECONDARY',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`class_id`),
  UNIQUE KEY `idx_class_section` (`campus_id`, `class_name`, `section`),
  KEY `idx_class_campus` (`campus_id`),
  KEY `idx_class_teacher` (`class_teacher_id`),
  CONSTRAINT `fk_class_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 6. TEACHERS TABLE
-- ========================================================
CREATE TABLE `teachers` (
  `teacher_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `first_name` VARCHAR(60) NOT NULL,
  `last_name` VARCHAR(60) NOT NULL,
  `phone` VARCHAR(25) NOT NULL,
  `subject` VARCHAR(100) NOT NULL,
  `qualification` VARCHAR(120) DEFAULT 'Bachelor of Education',
  `hire_date` DATE DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`teacher_id`),
  UNIQUE KEY `idx_teachers_user_id` (`user_id`),
  KEY `idx_teachers_campus` (`campus_id`),
  KEY `idx_teachers_subject` (`subject`),
  CONSTRAINT `fk_teachers_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_teachers_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Deferred FK now that `teachers` exists
ALTER TABLE `classes`
  ADD CONSTRAINT `fk_class_teacher` FOREIGN KEY (`class_teacher_id`)
    REFERENCES `teachers` (`teacher_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- ========================================================
-- 7. STUDENTS TABLE (Includes Parent Link & Boarding Status)
-- ========================================================
CREATE TABLE `students` (
  `student_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `first_name` VARCHAR(60) NOT NULL,
  `last_name` VARCHAR(60) NOT NULL,
  `gender` ENUM('Male', 'Female', 'Other') NOT NULL,
  `dob` DATE NOT NULL,
  `class_id` INT UNSIGNED DEFAULT NULL,
  `parent_id` INT UNSIGNED DEFAULT NULL,
  `admission_no` VARCHAR(40) NOT NULL,
  `blood_group` VARCHAR(10) DEFAULT 'O+',
  `address` VARCHAR(255) DEFAULT 'Lusaka, Zambia',
  `status` ENUM('active', 'graduated', 'transferred', 'promoted', 'retained') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`student_id`),
  UNIQUE KEY `idx_students_user_id` (`user_id`),
  UNIQUE KEY `idx_students_admission_no` (`campus_id`, `admission_no`),
  KEY `idx_students_campus` (`campus_id`),
  KEY `idx_students_class_id` (`class_id`),
  KEY `idx_students_parent_id` (`parent_id`),
  CONSTRAINT `fk_students_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_students_class` FOREIGN KEY (`class_id`)
    REFERENCES `classes` (`class_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_students_parent` FOREIGN KEY (`parent_id`)
    REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_students_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 8. SUBJECTS TABLE (Core & Electives)
-- ========================================================
CREATE TABLE `subjects` (
  `subject_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `name` VARCHAR(100) NOT NULL,
  `code` VARCHAR(20) NOT NULL,
  `is_elective` TINYINT(1) NOT NULL DEFAULT 0,
  `department` VARCHAR(60) NOT NULL DEFAULT 'General',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`subject_id`),
  UNIQUE KEY `idx_subjects_code` (`campus_id`, `code`),
  KEY `idx_subjects_campus` (`campus_id`),
  CONSTRAINT `fk_subjects_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 9. TEACHER SUBJECT ASSIGNMENTS
-- ========================================================
CREATE TABLE `subject_assignments` (
  `assignment_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `teacher_id` INT UNSIGNED NOT NULL,
  `class_id` INT UNSIGNED NOT NULL,
  `subject_name` VARCHAR(100) NOT NULL,
  `academic_year` VARCHAR(20) NOT NULL DEFAULT '2025-2026',
  PRIMARY KEY (`assignment_id`),
  UNIQUE KEY `idx_teacher_class_subject` (`teacher_id`, `class_id`, `subject_name`),
  KEY `idx_assign_class` (`class_id`),
  KEY `idx_assign_campus` (`campus_id`),
  CONSTRAINT `fk_assign_teacher` FOREIGN KEY (`teacher_id`)
    REFERENCES `teachers` (`teacher_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_assign_class` FOREIGN KEY (`class_id`)
    REFERENCES `classes` (`class_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_assign_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 10. ATTENDANCE TABLE
-- ========================================================
CREATE TABLE `attendance` (
  `attendance_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `date` DATE NOT NULL,
  `status` ENUM('present', 'absent', 'late', 'excused') NOT NULL DEFAULT 'present',
  `remarks` VARCHAR(255) DEFAULT NULL,
  `recorded_by` INT UNSIGNED DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`attendance_id`),
  UNIQUE KEY `idx_student_date` (`student_id`, `date`),
  KEY `idx_attendance_campus` (`campus_id`),
  KEY `idx_attendance_date` (`date`),
  KEY `idx_attendance_status` (`status`),
  CONSTRAINT `fk_attendance_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_attendance_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 11. MARKS / GRADES TABLE
-- ========================================================
CREATE TABLE `marks` (
  `mark_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `subject` VARCHAR(100) NOT NULL,
  `score` DECIMAL(5,2) NOT NULL,
  `term` VARCHAR(50) NOT NULL,
  `max_score` DECIMAL(5,2) NOT NULL DEFAULT 100.00,
  `grade` VARCHAR(5) DEFAULT NULL,
  `teacher_comment` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`mark_id`),
  UNIQUE KEY `idx_student_subject_term` (`student_id`, `subject`, `term`),
  KEY `idx_marks_campus` (`campus_id`),
  KEY `idx_marks_term` (`term`),
  KEY `idx_marks_subject` (`subject`),
  CONSTRAINT `fk_marks_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_marks_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 12. FEES TABLE
-- ========================================================
CREATE TABLE `fees` (
  `fee_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `title` VARCHAR(120) NOT NULL DEFAULT 'Term Tuition & Facility Fee',
  `total_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `paid_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `due_date` DATE NOT NULL,
  `status` ENUM('paid', 'partial', 'unpaid') NOT NULL DEFAULT 'unpaid',
  `receipt_no` VARCHAR(50) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`fee_id`),
  KEY `idx_fees_campus` (`campus_id`),
  KEY `idx_fees_student_id` (`student_id`),
  KEY `idx_fees_status` (`status`),
  KEY `idx_fees_receipt_no` (`receipt_no`),
  CONSTRAINT `fk_fees_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_fees_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 13. TIMETABLE SCHEDULE
-- ========================================================
CREATE TABLE `timetable` (
  `timetable_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `class_id` INT UNSIGNED NOT NULL,
  `day_of_week` ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday') NOT NULL,
  `period_number` TINYINT UNSIGNED NOT NULL,
  `start_time` TIME NOT NULL,
  `end_time` TIME NOT NULL,
  `subject` VARCHAR(100) NOT NULL,
  `room` VARCHAR(30) DEFAULT NULL,
  `teacher_id` INT UNSIGNED DEFAULT NULL,
  PRIMARY KEY (`timetable_id`),
  KEY `idx_timetable_campus` (`campus_id`),
  KEY `idx_timetable_class_day` (`class_id`, `day_of_week`),
  KEY `idx_timetable_teacher` (`teacher_id`),
  CONSTRAINT `fk_timetable_class` FOREIGN KEY (`class_id`)
    REFERENCES `classes` (`class_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_timetable_teacher` FOREIGN KEY (`teacher_id`)
    REFERENCES `teachers` (`teacher_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_timetable_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 14. EXAMS TABLE
-- ========================================================
CREATE TABLE `exams` (
  `exam_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `title` VARCHAR(120) NOT NULL,
  `exam_type` ENUM('Midterm', 'Final', 'Quiz', 'Unit Assessment', 'Mock', 'Continuous Assessment') NOT NULL DEFAULT 'Midterm',
  `class_id` INT UNSIGNED NOT NULL,
  `subject` VARCHAR(100) NOT NULL,
  `total_marks` DECIMAL(5,2) NOT NULL DEFAULT 100.00,
  `passing_marks` DECIMAL(5,2) NOT NULL DEFAULT 40.00,
  `exam_date` DATE NOT NULL,
  `start_time` TIME NOT NULL,
  `end_time` TIME NOT NULL,
  `term` VARCHAR(50) NOT NULL DEFAULT 'TERM 2 2026',
  `academic_year` VARCHAR(20) NOT NULL DEFAULT '2026',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`exam_id`),
  KEY `idx_exams_campus` (`campus_id`),
  KEY `idx_exams_class` (`class_id`),
  KEY `idx_exams_date` (`exam_date`),
  CONSTRAINT `fk_exams_class` FOREIGN KEY (`class_id`)
    REFERENCES `classes` (`class_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_exams_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 15. EXAM MARKS TABLE
-- ========================================================
CREATE TABLE `exam_marks` (
  `exam_mark_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `exam_id` INT UNSIGNED NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `marks_obtained` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `grade` VARCHAR(5) DEFAULT '9',
  `points` TINYINT UNSIGNED DEFAULT 9,
  `standard` VARCHAR(50) DEFAULT 'UNSATISFACTORY',
  `remarks` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`exam_mark_id`),
  UNIQUE KEY `idx_exam_student` (`exam_id`, `student_id`),
  KEY `idx_exam_marks_campus` (`campus_id`),
  KEY `idx_exam_marks_grade` (`grade`),
  CONSTRAINT `fk_exam_marks_exam` FOREIGN KEY (`exam_id`)
    REFERENCES `exams` (`exam_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_exam_marks_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_exam_marks_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 16. ASSESSMENT COLUMNS (Continuous Assessment / CA)
-- ========================================================
CREATE TABLE `assessment_columns` (
  `column_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `column_key` VARCHAR(50) NOT NULL,
  `label` VARCHAR(80) NOT NULL,
  `max_marks` DECIMAL(5,2) NOT NULL DEFAULT 20.00,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`column_id`),
  UNIQUE KEY `idx_column_key` (`campus_id`, `column_key`),
  KEY `idx_assess_col_campus` (`campus_id`),
  CONSTRAINT `fk_assess_col_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 17. RESULT LOCKS
-- ========================================================
CREATE TABLE `result_locks` (
  `lock_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `locked_for_teachers` TINYINT(1) NOT NULL DEFAULT 0,
  `locked_for_learners` TINYINT(1) NOT NULL DEFAULT 0,
  `locked_reason` VARCHAR(255) DEFAULT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`lock_id`),
  KEY `idx_result_lock_campus` (`campus_id`),
  CONSTRAINT `fk_result_lock_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 18. SUBJECT SCORES TABLE (Scholastic Continuous Assessment)
-- ========================================================
CREATE TABLE `subject_scores` (
  `score_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `subject_name` VARCHAR(100) NOT NULL,
  `term` VARCHAR(50) NOT NULL DEFAULT 'TERM 2 2026',
  `academic_year` VARCHAR(20) NOT NULL DEFAULT '2026',
  `did_not_sit` TINYINT(1) NOT NULL DEFAULT 0,
  `assessment_scores` JSON DEFAULT NULL,
  `final_score` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `class_average` DECIMAL(5,2) DEFAULT 45.00,
  `grade` VARCHAR(5) DEFAULT '9',
  `points` TINYINT UNSIGNED DEFAULT 9,
  `standard` VARCHAR(50) DEFAULT 'UNSATISFACTORY',
  `teacher_comment` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`score_id`),
  UNIQUE KEY `idx_student_subject_term_score` (`student_id`, `subject_name`, `term`),
  KEY `idx_subject_scores_campus` (`campus_id`),
  CONSTRAINT `fk_subject_scores_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_subject_scores_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 19. HOSTEL BLOCKS & DORMITORIES
-- ========================================================
CREATE TABLE `hostel_blocks` (
  `block_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `name` VARCHAR(120) NOT NULL,
  `code` VARCHAR(30) NOT NULL,
  `gender` ENUM('Boys', 'Girls', 'Junior Boys', 'Junior Girls', 'Mixed') NOT NULL,
  `warden_name` VARCHAR(100) NOT NULL,
  `warden_phone` VARCHAR(30) DEFAULT NULL,
  `total_rooms` INT UNSIGNED NOT NULL DEFAULT 10,
  `total_capacity` INT UNSIGNED NOT NULL DEFAULT 60,
  `status` ENUM('operational', 'maintenance') NOT NULL DEFAULT 'operational',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`block_id`),
  KEY `idx_hostel_blocks_campus` (`campus_id`),
  CONSTRAINT `fk_hostel_blocks_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 20. HOSTEL ALLOCATIONS (Bed Assignments)
-- ========================================================
CREATE TABLE `hostel_allocations` (
  `allocation_id` VARCHAR(50) NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `student_name` VARCHAR(120) NOT NULL,
  `admission_no` VARCHAR(40) NOT NULL,
  `class_name` VARCHAR(80) NOT NULL,
  `block_id` VARCHAR(50) NOT NULL,
  `block_name` VARCHAR(120) NOT NULL,
  `room_number` VARCHAR(30) NOT NULL,
  `bed_number` VARCHAR(30) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `allocated_date` DATE NOT NULL,
  `status` ENUM('active', 'checked_out', 'exeat_leave') NOT NULL DEFAULT 'active',
  `emergency_contact` VARCHAR(50) DEFAULT NULL,
  PRIMARY KEY (`allocation_id`),
  KEY `idx_alloc_student` (`student_id`),
  KEY `idx_alloc_block` (`block_id`),
  KEY `idx_alloc_campus` (`campus_id`),
  CONSTRAINT `fk_alloc_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_alloc_block` FOREIGN KEY (`block_id`)
    REFERENCES `hostel_blocks` (`block_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_alloc_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 21. EXEAT PERMITS (Hostel Gate Passes)
-- ========================================================
CREATE TABLE `exeat_permits` (
  `exeat_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `student_name` VARCHAR(120) NOT NULL,
  `admission_no` VARCHAR(40) NOT NULL,
  `reason` VARCHAR(255) NOT NULL,
  `departure_date` DATE NOT NULL,
  `expected_return` DATE NOT NULL,
  `actual_return` DATE DEFAULT NULL,
  `approved_by` VARCHAR(100) NOT NULL,
  `status` ENUM('active', 'returned', 'overdue') NOT NULL DEFAULT 'active',
  `created_at` DATE NOT NULL,
  PRIMARY KEY (`exeat_id`),
  KEY `idx_exeat_student` (`student_id`),
  KEY `idx_exeat_campus` (`campus_id`),
  CONSTRAINT `fk_exeat_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_exeat_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 22. MEAL CARDS & CAFETERIA PASSES
-- ========================================================
CREATE TABLE `meal_cards` (
  `card_id` VARCHAR(50) NOT NULL,
  `card_number` VARCHAR(50) NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `student_name` VARCHAR(120) NOT NULL,
  `admission_no` VARCHAR(40) NOT NULL,
  `class_name` VARCHAR(80) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `meal_plan` VARCHAR(80) NOT NULL DEFAULT 'Full Boarding (3 Meals)',
  `dietary_requirements` VARCHAR(80) NOT NULL DEFAULT 'Standard',
  `status` ENUM('active', 'suspended', 'lost', 'expired') NOT NULL DEFAULT 'active',
  `payment_status` ENUM('paid', 'unpaid', 'partial') NOT NULL DEFAULT 'paid',
  `issued_date` DATE NOT NULL,
  `expiry_date` DATE NOT NULL,
  PRIMARY KEY (`card_id`),
  UNIQUE KEY `idx_card_number` (`campus_id`, `card_number`),
  KEY `idx_meal_student` (`student_id`),
  KEY `idx_meal_campus` (`campus_id`),
  CONSTRAINT `fk_meal_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_meal_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 23. MEAL LOGS (Dining Hall Attendance)
-- ========================================================
CREATE TABLE `meal_logs` (
  `log_id` VARCHAR(50) NOT NULL,
  `card_id` VARCHAR(50) NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `student_name` VARCHAR(120) NOT NULL,
  `admission_no` VARCHAR(40) NOT NULL,
  `meal_type` ENUM('Breakfast', 'Lunch', 'Dinner', 'Tea / Snack') NOT NULL,
  `timestamp` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `status` ENUM('served', 'flagged', 'dietary_alert') NOT NULL DEFAULT 'served',
  `server_name` VARCHAR(100) NOT NULL DEFAULT 'Duty Warden',
  PRIMARY KEY (`log_id`),
  KEY `idx_log_card` (`card_id`),
  KEY `idx_log_student` (`student_id`),
  KEY `idx_log_campus` (`campus_id`),
  CONSTRAINT `fk_meal_logs_card` FOREIGN KEY (`card_id`)
    REFERENCES `meal_cards` (`card_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_meal_logs_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_meal_logs_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 24. TRANSPORT VEHICLES
-- ========================================================
CREATE TABLE `transport_vehicles` (
  `vehicle_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `plate_number` VARCHAR(30) NOT NULL,
  `model` VARCHAR(80) NOT NULL,
  `driver_name` VARCHAR(100) NOT NULL,
  `driver_phone` VARCHAR(30) NOT NULL,
  `capacity` INT UNSIGNED NOT NULL DEFAULT 35,
  `assigned_route_id` VARCHAR(50) DEFAULT NULL,
  `status` ENUM('active', 'maintenance', 'idle') NOT NULL DEFAULT 'active',
  PRIMARY KEY (`vehicle_id`),
  UNIQUE KEY `idx_plate_number` (`campus_id`, `plate_number`),
  KEY `idx_vehicle_campus` (`campus_id`),
  CONSTRAINT `fk_vehicle_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 25. TRANSPORT ROUTES
-- ========================================================
CREATE TABLE `transport_routes` (
  `route_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `route_name` VARCHAR(120) NOT NULL,
  `start_point` VARCHAR(120) NOT NULL,
  `end_point` VARCHAR(120) NOT NULL,
  `term_fee` DECIMAL(10,2) NOT NULL DEFAULT 450.00,
  `assigned_vehicle_id` VARCHAR(50) DEFAULT NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`route_id`),
  KEY `idx_route_campus` (`campus_id`),
  CONSTRAINT `fk_route_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 26. NOTICES & ANNOUNCEMENTS
-- ========================================================
CREATE TABLE `notices` (
  `notice_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `title` VARCHAR(200) NOT NULL,
  `content` TEXT NOT NULL,
  `category` ENUM('general', 'academic', 'exam', 'fees', 'urgent') NOT NULL DEFAULT 'general',
  `author_name` VARCHAR(100) NOT NULL,
  `author_role` VARCHAR(60) NOT NULL,
  `target_type` ENUM('everyone', 'class') NOT NULL DEFAULT 'everyone',
  `is_pinned` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` VARCHAR(50) NOT NULL,
  PRIMARY KEY (`notice_id`),
  KEY `idx_notices_campus` (`campus_id`),
  CONSTRAINT `fk_notices_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 27. CALENDAR EVENTS
-- ========================================================
CREATE TABLE `calendar_events` (
  `event_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `title` VARCHAR(200) NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `event_type` ENUM('term_date', 'holiday', 'exam', 'sports', 'parent_meeting', 'staff_meeting', 'deadline', 'cultural') NOT NULL,
  `description` VARCHAR(255) DEFAULT NULL,
  `is_national` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`event_id`),
  KEY `idx_cal_campus` (`campus_id`),
  CONSTRAINT `fk_cal_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 28. LEARNING MATERIALS & HOMEWORK
-- ========================================================
CREATE TABLE `learning_materials` (
  `material_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT NOT NULL,
  `type` ENUM('homework', 'notes', 'document', 'past_paper') NOT NULL DEFAULT 'homework',
  `subject` VARCHAR(100) NOT NULL,
  `class_id` INT UNSIGNED NOT NULL,
  `class_name` VARCHAR(100) DEFAULT NULL,
  `teacher_id` INT UNSIGNED NOT NULL,
  `teacher_name` VARCHAR(120) NOT NULL,
  `due_date` DATE DEFAULT NULL,
  `max_points` DECIMAL(5,2) DEFAULT NULL,
  `attachment_name` VARCHAR(255) DEFAULT NULL,
  `attachment_size` VARCHAR(50) DEFAULT NULL,
  `attachment_data` LONGTEXT DEFAULT NULL,
  `attachment_type` VARCHAR(100) DEFAULT 'application/pdf',
  `academic_year` VARCHAR(50) DEFAULT '2025-2026',
  `term` VARCHAR(50) DEFAULT 'TERM 2 2026',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`material_id`),
  KEY `idx_mat_campus` (`campus_id`),
  KEY `idx_mat_class` (`class_id`),
  KEY `idx_mat_subject` (`subject`),
  KEY `idx_mat_teacher` (`teacher_id`),
  KEY `idx_mat_type` (`type`),
  CONSTRAINT `fk_mat_class` FOREIGN KEY (`class_id`)
    REFERENCES `classes` (`class_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_mat_teacher` FOREIGN KEY (`teacher_id`)
    REFERENCES `teachers` (`teacher_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_mat_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 29. HOMEWORK SUBMISSIONS
-- ========================================================
CREATE TABLE `homework_submissions` (
  `submission_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `material_id` VARCHAR(50) NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `student_name` VARCHAR(120) NOT NULL,
  `admission_no` VARCHAR(50) NOT NULL,
  `submitted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `submission_text` TEXT DEFAULT NULL,
  `attachment_name` VARCHAR(255) DEFAULT NULL,
  `attachment_size` VARCHAR(50) DEFAULT NULL,
  `attachment_data` LONGTEXT DEFAULT NULL,
  `status` ENUM('submitted', 'graded') NOT NULL DEFAULT 'submitted',
  `grade` VARCHAR(10) DEFAULT NULL,
  `score` DECIMAL(5,2) DEFAULT NULL,
  `teacher_feedback` TEXT DEFAULT NULL,
  PRIMARY KEY (`submission_id`),
  UNIQUE KEY `idx_sub_mat_student` (`material_id`, `student_id`),
  KEY `idx_sub_campus` (`campus_id`),
  KEY `idx_sub_student` (`student_id`),
  CONSTRAINT `fk_sub_material` FOREIGN KEY (`material_id`)
    REFERENCES `learning_materials` (`material_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_sub_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_sub_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 30. SCHOOL STATE SNAPSHOTS (Cross-Device Sync Envelope)
-- ========================================================
CREATE TABLE `school_state_snapshots` (
  `id` TINYINT UNSIGNED NOT NULL,
  `state_json` LONGTEXT NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 31. HR DEPARTMENTS
-- ========================================================
CREATE TABLE `hr_departments` (
  `department_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `name` VARCHAR(120) NOT NULL,
  `code` VARCHAR(30) NOT NULL,
  `category` ENUM('Academic', 'Administrative', 'Support') NOT NULL DEFAULT 'Academic',
  `head_employee_id` VARCHAR(50) DEFAULT NULL,
  `head_name` VARCHAR(120) DEFAULT NULL,
  `office_location` VARCHAR(120) DEFAULT NULL,
  `budget_code` VARCHAR(50) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`department_id`),
  UNIQUE KEY `idx_hr_dept_code` (`campus_id`, `code`),
  KEY `idx_hr_dept_campus` (`campus_id`),
  KEY `idx_hr_dept_head` (`head_employee_id`),
  CONSTRAINT `fk_hr_dept_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 32. HR EMPLOYEES (Teaching, Admin & Support Staff)
-- ========================================================
CREATE TABLE `hr_employees` (
  `employee_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `employee_code` VARCHAR(40) NOT NULL,
  `teacher_id` INT UNSIGNED DEFAULT NULL,
  `user_id` INT UNSIGNED DEFAULT NULL,
  `department_id` VARCHAR(50) DEFAULT NULL,
  `first_name` VARCHAR(80) NOT NULL,
  `last_name` VARCHAR(80) NOT NULL,
  `staff_category` ENUM('Teaching', 'Administrative', 'Support') NOT NULL DEFAULT 'Teaching',
  `role_title` VARCHAR(100) NOT NULL,
  `employment_type` ENUM('Full-Time', 'Part-Time', 'Contract', 'Probation') NOT NULL DEFAULT 'Full-Time',
  `phone` VARCHAR(40) DEFAULT NULL,
  `email` VARCHAR(120) DEFAULT NULL,
  `hire_date` DATE DEFAULT NULL,
  `employment_status` ENUM('active', 'former') NOT NULL DEFAULT 'active',
  `exit_date` DATE DEFAULT NULL,
  `exit_reason` VARCHAR(50) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`employee_id`),
  UNIQUE KEY `idx_hr_emp_code` (`campus_id`, `employee_code`),
  KEY `idx_hr_emp_campus` (`campus_id`),
  KEY `idx_hr_emp_teacher` (`teacher_id`),
  KEY `idx_hr_emp_user` (`user_id`),
  KEY `idx_hr_emp_dept` (`department_id`),
  CONSTRAINT `fk_hr_emp_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_hr_emp_teacher` FOREIGN KEY (`teacher_id`)
    REFERENCES `teachers` (`teacher_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_hr_emp_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_hr_emp_dept` FOREIGN KEY (`department_id`)
    REFERENCES `hr_departments` (`department_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Deferred FK now that `hr_employees` exists
ALTER TABLE `hr_departments`
  ADD CONSTRAINT `fk_hr_dept_head` FOREIGN KEY (`head_employee_id`)
    REFERENCES `hr_employees` (`employee_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- ========================================================
-- 33. DEPARTMENT ACTIVITIES, MEETINGS & REVIEWS
-- ========================================================
CREATE TABLE `department_activities` (
  `activity_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `department_id` VARCHAR(50) NOT NULL,
  `activity_type` ENUM('Meeting', 'Activity', 'Performance Review', 'Workshop') NOT NULL DEFAULT 'Meeting',
  `title` VARCHAR(180) NOT NULL,
  `activity_date` DATE NOT NULL,
  `chairperson` VARCHAR(120) DEFAULT NULL,
  `attendees_count` INT UNSIGNED DEFAULT 0,
  `minutes_summary` TEXT NOT NULL,
  `action_items` TEXT DEFAULT NULL,
  `status` ENUM('Planned', 'Completed') NOT NULL DEFAULT 'Planned',
  `recorded_by` VARCHAR(120) NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`activity_id`),
  KEY `idx_dept_act_campus` (`campus_id`),
  KEY `idx_dept_act_dept` (`department_id`),
  KEY `idx_dept_act_date` (`activity_date`),
  CONSTRAINT `fk_dept_act_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_dept_act_dept` FOREIGN KEY (`department_id`)
    REFERENCES `hr_departments` (`department_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 34. FEE TRANSACTIONS (Receipts & Reversals)
-- ========================================================
CREATE TABLE `fee_transactions` (
  `transaction_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `fee_id` INT UNSIGNED NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `term` VARCHAR(50) NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `currency_code` VARCHAR(10) NOT NULL DEFAULT 'ZMW',
  `payment_channel` VARCHAR(60) NOT NULL,
  `reference_no` VARCHAR(80) NOT NULL,
  `payer_phone_or_account` VARCHAR(80) DEFAULT NULL,
  `recorded_by` VARCHAR(120) NOT NULL,
  `is_voided` TINYINT(1) NOT NULL DEFAULT 0,
  `void_reason` VARCHAR(255) DEFAULT NULL,
  `voided_by` VARCHAR(120) DEFAULT NULL,
  `voided_at` DATETIME DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `timestamp` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`transaction_id`),
  KEY `idx_fee_tx_campus` (`campus_id`),
  KEY `idx_fee_tx_fee` (`fee_id`),
  KEY `idx_fee_tx_student` (`student_id`),
  KEY `idx_fee_tx_ref` (`reference_no`),
  CONSTRAINT `fk_fee_tx_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_fee_tx_fee` FOREIGN KEY (`fee_id`)
    REFERENCES `fees` (`fee_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_fee_tx_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 35. STAFF PAYSLIPS & PAYROLL DISBURSEMENTS
-- ========================================================
CREATE TABLE `payslips` (
  `payslip_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `profile_id` VARCHAR(50) NOT NULL,
  `employee_id` VARCHAR(50) DEFAULT NULL,
  `teacher_id` INT UNSIGNED DEFAULT NULL,
  `user_id` INT UNSIGNED DEFAULT NULL,
  `employee_name` VARCHAR(120) NOT NULL,
  `employee_code` VARCHAR(40) NOT NULL,
  `pay_period` VARCHAR(40) NOT NULL,
  `basic_salary` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `gross_pay` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `napsa_deduction` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `nhima_deduction` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `paye_tax` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `other_deductions` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_deductions` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `net_pay` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `payment_method` VARCHAR(60) NOT NULL,
  `reference_no` VARCHAR(80) DEFAULT NULL,
  `status` ENUM('draft', 'processed', 'paid') NOT NULL DEFAULT 'draft',
  `paid_at` DATETIME DEFAULT NULL,
  `processed_by` VARCHAR(120) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`payslip_id`),
  KEY `idx_payslip_campus` (`campus_id`),
  KEY `idx_payslip_emp` (`employee_id`),
  KEY `idx_payslip_teacher` (`teacher_id`),
  KEY `idx_payslip_user` (`user_id`),
  KEY `idx_payslip_period` (`campus_id`, `pay_period`),
  CONSTRAINT `fk_payslip_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_payslip_emp` FOREIGN KEY (`employee_id`)
    REFERENCES `hr_employees` (`employee_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_payslip_teacher` FOREIGN KEY (`teacher_id`)
    REFERENCES `teachers` (`teacher_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_payslip_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 36. SCHOOL BUDGETS (Term Budgeting vs Actuals)
-- ========================================================
CREATE TABLE `school_budgets` (
  `budget_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `academic_year` VARCHAR(40) NOT NULL,
  `term` VARCHAR(50) NOT NULL,
  `category` VARCHAR(60) NOT NULL,
  `allocated_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `notes` TEXT DEFAULT NULL,
  `updated_by` VARCHAR(120) NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`budget_id`),
  UNIQUE KEY `idx_budget_unique` (`campus_id`, `academic_year`, `term`, `category`),
  KEY `idx_budget_campus` (`campus_id`),
  CONSTRAINT `fk_budget_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 37. EXPENSE VOUCHERS & OPERATING EXPENDITURE
-- ========================================================
CREATE TABLE `expense_records` (
  `expense_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `title` VARCHAR(180) NOT NULL,
  `category` VARCHAR(60) NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `expense_date` DATE NOT NULL,
  `payment_method` VARCHAR(60) NOT NULL,
  `vendor_name` VARCHAR(120) DEFAULT NULL,
  `reference_no` VARCHAR(80) DEFAULT NULL,
  `term` VARCHAR(50) NOT NULL,
  `academic_year` VARCHAR(40) NOT NULL,
  `recorded_by` VARCHAR(120) NOT NULL,
  `notes` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`expense_id`),
  KEY `idx_expense_campus` (`campus_id`),
  KEY `idx_expense_term_cat` (`campus_id`, `term`, `category`),
  CONSTRAINT `fk_expense_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 38. DISCIPLINE & CONDUCT RECORDS
-- ========================================================
CREATE TABLE `discipline_records` (
  `discipline_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `class_id` INT UNSIGNED DEFAULT NULL,
  `incident_date` DATE NOT NULL,
  `category` VARCHAR(60) NOT NULL,
  `severity` ENUM('Low', 'Moderate', 'High', 'Commendation') NOT NULL DEFAULT 'Low',
  `title` VARCHAR(180) NOT NULL,
  `description` TEXT NOT NULL,
  `action_taken` TEXT NOT NULL,
  `parent_notified` TINYINT(1) NOT NULL DEFAULT 0,
  `status` ENUM('open', 'resolved') NOT NULL DEFAULT 'open',
  `recorded_by_user_id` INT UNSIGNED DEFAULT NULL,
  `recorded_by_name` VARCHAR(120) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`discipline_id`),
  KEY `idx_disc_campus` (`campus_id`),
  KEY `idx_disc_student` (`student_id`),
  KEY `idx_disc_class` (`class_id`),
  KEY `idx_disc_user` (`recorded_by_user_id`),
  CONSTRAINT `fk_disc_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_disc_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_disc_class` FOREIGN KEY (`class_id`)
    REFERENCES `classes` (`class_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_disc_user` FOREIGN KEY (`recorded_by_user_id`)
    REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 39. GUIDANCE & COUNSELLING RECORDS (Strictly Confidential)
-- ========================================================
CREATE TABLE `counselling_records` (
  `counselling_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `category` VARCHAR(60) NOT NULL,
  `referral_source` ENUM('Self-Referral', 'Teacher', 'Parent / Guardian', 'Discipline Referral', 'Administration') NOT NULL DEFAULT 'Teacher',
  `session_date` DATE NOT NULL,
  `follow_up_date` DATE DEFAULT NULL,
  `summary` TEXT NOT NULL,
  `confidential_notes` TEXT DEFAULT NULL,
  `referred_to` VARCHAR(160) DEFAULT NULL,
  `status` ENUM('Open', 'In Progress', 'Referred Externally', 'Resolved') NOT NULL DEFAULT 'Open',
  `counselor_name` VARCHAR(120) NOT NULL,
  `linked_discipline_id` VARCHAR(50) DEFAULT NULL,
  `is_confidential` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`counselling_id`),
  KEY `idx_counsel_campus` (`campus_id`),
  KEY `idx_counsel_student` (`student_id`),
  KEY `idx_counsel_disc` (`linked_discipline_id`),
  CONSTRAINT `fk_counsel_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_counsel_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_counsel_disc` FOREIGN KEY (`linked_discipline_id`)
    REFERENCES `discipline_records` (`discipline_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 40. CLINIC & SICKBAY VISITS
-- ========================================================
CREATE TABLE `clinic_visits` (
  `visit_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `pass_number` VARCHAR(40) NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `visit_date` DATE NOT NULL,
  `check_in_time` VARCHAR(20) NOT NULL,
  `check_out_time` VARCHAR(20) DEFAULT NULL,
  `symptoms` TEXT NOT NULL,
  `temperature_c` DECIMAL(4,1) DEFAULT NULL,
  `diagnosis` VARCHAR(255) DEFAULT NULL,
  `medication_name` VARCHAR(160) DEFAULT NULL,
  `quantity_dispensed` INT UNSIGNED DEFAULT 0,
  `disposition` VARCHAR(80) NOT NULL,
  `parent_notified` TINYINT(1) NOT NULL DEFAULT 0,
  `attended_by` VARCHAR(120) NOT NULL,
  `notes` TEXT DEFAULT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`visit_id`),
  KEY `idx_clinic_campus` (`campus_id`),
  KEY `idx_clinic_student` (`student_id`),
  KEY `idx_clinic_date` (`visit_date`),
  CONSTRAINT `fk_clinic_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_clinic_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 41. LIBRARY BOOKS CATALOGUE
-- ========================================================
CREATE TABLE `library_books` (
  `book_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `isbn` VARCHAR(40) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `author` VARCHAR(150) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `shelf_code` VARCHAR(40) NOT NULL,
  `total_copies` INT UNSIGNED NOT NULL DEFAULT 1,
  `available_copies` INT UNSIGNED NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`book_id`),
  UNIQUE KEY `idx_lib_isbn` (`campus_id`, `isbn`),
  KEY `idx_lib_campus` (`campus_id`),
  CONSTRAINT `fk_lib_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 42. LIBRARY LOANS & RETURNS
-- ========================================================
CREATE TABLE `library_loans` (
  `loan_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `book_id` VARCHAR(50) NOT NULL,
  `borrower_type` ENUM('student', 'staff') NOT NULL DEFAULT 'student',
  `student_id` INT UNSIGNED DEFAULT NULL,
  `user_id` INT UNSIGNED DEFAULT NULL,
  `borrower_name` VARCHAR(120) NOT NULL,
  `issue_date` DATE NOT NULL,
  `due_date` DATE NOT NULL,
  `return_date` DATE DEFAULT NULL,
  `status` ENUM('borrowed', 'returned', 'overdue') NOT NULL DEFAULT 'borrowed',
  `fine_zmw` DECIMAL(10,2) DEFAULT 0.00,
  `issued_by` VARCHAR(120) NOT NULL,
  PRIMARY KEY (`loan_id`),
  KEY `idx_loan_campus` (`campus_id`),
  KEY `idx_loan_book` (`book_id`),
  KEY `idx_loan_student` (`student_id`),
  KEY `idx_loan_user` (`user_id`),
  CONSTRAINT `fk_loan_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_loan_book` FOREIGN KEY (`book_id`)
    REFERENCES `library_books` (`book_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_loan_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_loan_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 43. INVENTORY & SCHOOL ASSETS
-- ========================================================
CREATE TABLE `inventory_items` (
  `item_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `asset_code` VARCHAR(50) NOT NULL,
  `name` VARCHAR(160) NOT NULL,
  `category` VARCHAR(60) NOT NULL,
  `location` VARCHAR(120) DEFAULT NULL,
  `quantity` INT NOT NULL DEFAULT 0,
  `min_threshold` INT UNSIGNED NOT NULL DEFAULT 0,
  `unit_cost_zmw` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `selling_price_zmw` DECIMAL(12,2) DEFAULT NULL,
  `pos_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `sku_barcode` VARCHAR(80) DEFAULT NULL,
  `condition` ENUM('Good', 'Needs Repair', 'Damaged', 'Retired') NOT NULL DEFAULT 'Good',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`item_id`),
  UNIQUE KEY `idx_inv_asset_code` (`campus_id`, `asset_code`),
  KEY `idx_inv_campus` (`campus_id`),
  KEY `idx_inv_cat` (`campus_id`, `category`),
  CONSTRAINT `fk_inv_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 44. INVENTORY STOCK-IN / STOCK-OUT MOVEMENTS
-- ========================================================
CREATE TABLE `inventory_movements` (
  `movement_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `item_id` VARCHAR(50) NOT NULL,
  `asset_code` VARCHAR(50) NOT NULL,
  `item_name` VARCHAR(160) NOT NULL,
  `movement_type` ENUM('in', 'out') NOT NULL,
  `quantity` INT UNSIGNED NOT NULL,
  `resulting_balance` INT NOT NULL,
  `source_or_recipient` VARCHAR(160) NOT NULL,
  `reason` VARCHAR(255) NOT NULL,
  `reference_no` VARCHAR(80) DEFAULT NULL,
  `movement_date` DATE NOT NULL,
  `recorded_by` VARCHAR(120) NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`movement_id`),
  KEY `idx_inv_mov_campus` (`campus_id`),
  KEY `idx_inv_mov_item` (`item_id`),
  KEY `idx_inv_mov_date` (`movement_date`),
  CONSTRAINT `fk_inv_mov_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_inv_mov_item` FOREIGN KEY (`item_id`)
    REFERENCES `inventory_items` (`item_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 45. STORE REQUISITIONS
-- ========================================================
CREATE TABLE `store_requisitions` (
  `requisition_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `requisition_no` VARCHAR(40) NOT NULL,
  `requested_by` VARCHAR(120) NOT NULL,
  `department_name` VARCHAR(120) DEFAULT NULL,
  `purpose` TEXT NOT NULL,
  `needed_date` DATE DEFAULT NULL,
  `status` ENUM('Pending', 'Approved', 'Issued', 'Rejected') NOT NULL DEFAULT 'Pending',
  `reviewed_by` VARCHAR(120) DEFAULT NULL,
  `issued_at` DATETIME DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`requisition_id`),
  UNIQUE KEY `idx_req_no` (`campus_id`, `requisition_no`),
  KEY `idx_req_campus` (`campus_id`),
  CONSTRAINT `fk_req_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 46. STORE REQUISITION LINE ITEMS (Normalized)
-- ========================================================
CREATE TABLE `store_requisition_items` (
  `req_item_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `requisition_id` VARCHAR(50) NOT NULL,
  `item_id` VARCHAR(50) DEFAULT NULL,
  `item_name` VARCHAR(160) NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `unit_cost_zmw` DECIMAL(12,2) DEFAULT 0.00,
  PRIMARY KEY (`req_item_id`),
  KEY `idx_req_item_campus` (`campus_id`),
  KEY `idx_req_item_req` (`requisition_id`),
  KEY `idx_req_item_inv` (`item_id`),
  CONSTRAINT `fk_req_item_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_req_item_req` FOREIGN KEY (`requisition_id`)
    REFERENCES `store_requisitions` (`requisition_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_req_item_inv` FOREIGN KEY (`item_id`)
    REFERENCES `inventory_items` (`item_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 47. TRANSPORT ATTENDANCE (Morning / Afternoon Boarding)
-- ========================================================
CREATE TABLE `transport_attendance` (
  `transport_att_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `date` DATE NOT NULL,
  `shift` ENUM('morning', 'afternoon') NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `route_id` VARCHAR(50) NOT NULL,
  `vehicle_id` VARCHAR(50) DEFAULT NULL,
  `status` ENUM('boarded', 'dropped_off', 'absent', 'late') NOT NULL DEFAULT 'boarded',
  `remarks` VARCHAR(255) DEFAULT NULL,
  `marked_by` VARCHAR(120) NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`transport_att_id`),
  UNIQUE KEY `idx_trans_att_unique` (`date`, `shift`, `student_id`),
  KEY `idx_trans_att_campus` (`campus_id`),
  KEY `idx_trans_att_student` (`student_id`),
  KEY `idx_trans_att_route` (`route_id`),
  KEY `idx_trans_att_vehicle` (`vehicle_id`),
  CONSTRAINT `fk_trans_att_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_trans_att_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_trans_att_route` FOREIGN KEY (`route_id`)
    REFERENCES `transport_routes` (`route_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_trans_att_vehicle` FOREIGN KEY (`vehicle_id`)
    REFERENCES `transport_vehicles` (`vehicle_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 48. VEHICLE MAINTENANCE & SERVICE LOGS
-- ========================================================
CREATE TABLE `vehicle_maintenance` (
  `maintenance_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `vehicle_id` VARCHAR(50) NOT NULL,
  `vehicle_plate` VARCHAR(30) NOT NULL,
  `service_date` DATE NOT NULL,
  `maintenance_type` VARCHAR(60) NOT NULL,
  `vendor_garage` VARCHAR(160) NOT NULL,
  `cost_zmw` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `odometer_km` INT UNSIGNED DEFAULT NULL,
  `next_service_date` DATE DEFAULT NULL,
  `status` ENUM('Scheduled', 'In Progress', 'Completed') NOT NULL DEFAULT 'Scheduled',
  `notes` TEXT DEFAULT NULL,
  `recorded_by` VARCHAR(120) NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`maintenance_id`),
  KEY `idx_veh_maint_campus` (`campus_id`),
  KEY `idx_veh_maint_vehicle` (`vehicle_id`),
  KEY `idx_veh_maint_date` (`service_date`),
  CONSTRAINT `fk_veh_maint_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_veh_maint_vehicle` FOREIGN KEY (`vehicle_id`)
    REFERENCES `transport_vehicles` (`vehicle_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 49. LESSON PLANS & SCHEMES OF WORK
-- ========================================================
CREATE TABLE `lesson_plans` (
  `plan_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `record_type` ENUM('Lesson Plan', 'Scheme of Work') NOT NULL DEFAULT 'Lesson Plan',
  `title` VARCHAR(180) NOT NULL,
  `subject_name` VARCHAR(100) NOT NULL,
  `class_id` INT UNSIGNED DEFAULT NULL,
  `teacher_id` INT UNSIGNED DEFAULT NULL,
  `class_name` VARCHAR(80) NOT NULL,
  `term` VARCHAR(50) NOT NULL,
  `week_range` VARCHAR(60) NOT NULL,
  `topic` VARCHAR(200) NOT NULL,
  `objectives` TEXT NOT NULL,
  `activities_methodology` TEXT DEFAULT NULL,
  `resources_materials` TEXT DEFAULT NULL,
  `assessment_method` TEXT DEFAULT NULL,
  `teacher_name` VARCHAR(120) NOT NULL,
  `status` ENUM('Draft', 'Submitted', 'Approved') NOT NULL DEFAULT 'Draft',
  `reviewed_by` VARCHAR(120) DEFAULT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`plan_id`),
  KEY `idx_lesson_plan_campus` (`campus_id`),
  KEY `idx_lesson_plan_class` (`class_id`),
  KEY `idx_lesson_plan_teacher` (`teacher_id`),
  CONSTRAINT `fk_lesson_plan_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_lesson_plan_class` FOREIGN KEY (`class_id`)
    REFERENCES `classes` (`class_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_lesson_plan_teacher` FOREIGN KEY (`teacher_id`)
    REFERENCES `teachers` (`teacher_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 50. ONLINE CBT EXAMS
-- ========================================================
CREATE TABLE `online_exams` (
  `exam_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `title` VARCHAR(200) NOT NULL,
  `subject` VARCHAR(100) NOT NULL,
  `class_id` INT UNSIGNED NOT NULL,
  `duration_minutes` INT UNSIGNED NOT NULL DEFAULT 60,
  `total_marks` DECIMAL(8,2) NOT NULL DEFAULT 100.00,
  `passing_percentage` DECIMAL(5,2) NOT NULL DEFAULT 50.00,
  `instructions` TEXT DEFAULT NULL,
  `status` ENUM('draft', 'published', 'closed') NOT NULL DEFAULT 'draft',
  `questions_json` LONGTEXT DEFAULT NULL,
  `reserve_questions_json` LONGTEXT DEFAULT NULL,
  `term` VARCHAR(50) DEFAULT NULL,
  `created_by` VARCHAR(120) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`exam_id`),
  KEY `idx_online_exam_campus` (`campus_id`),
  KEY `idx_online_exam_class` (`class_id`),
  CONSTRAINT `fk_online_exam_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_online_exam_class` FOREIGN KEY (`class_id`)
    REFERENCES `classes` (`class_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 51. ONLINE CBT EXAM SUBMISSIONS
-- ========================================================
CREATE TABLE `online_exam_submissions` (
  `submission_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `exam_id` VARCHAR(50) NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `class_id` INT UNSIGNED DEFAULT NULL,
  `attempt_number` INT UNSIGNED NOT NULL DEFAULT 1,
  `started_at` DATETIME NOT NULL,
  `submitted_at` DATETIME NOT NULL,
  `time_spent_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
  `answers_json` LONGTEXT DEFAULT NULL,
  `question_scores_json` LONGTEXT DEFAULT NULL,
  `auto_score` DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  `manual_score` DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  `total_score` DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  `percentage` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `status` ENUM('submitted', 'marked') NOT NULL DEFAULT 'submitted',
  `integrity_status` ENUM('clean', 'warning', 'flagged') NOT NULL DEFAULT 'clean',
  `marked_by` VARCHAR(120) DEFAULT NULL,
  `marked_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`submission_id`),
  UNIQUE KEY `idx_online_sub_attempt` (`exam_id`, `student_id`, `attempt_number`),
  KEY `idx_online_sub_campus` (`campus_id`),
  KEY `idx_online_sub_student` (`student_id`),
  KEY `idx_online_sub_class` (`class_id`),
  CONSTRAINT `fk_online_sub_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_online_sub_exam` FOREIGN KEY (`exam_id`)
    REFERENCES `online_exams` (`exam_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_online_sub_student` FOREIGN KEY (`student_id`)
    REFERENCES `students` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_online_sub_class` FOREIGN KEY (`class_id`)
    REFERENCES `classes` (`class_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- 52. SHARED SCHOOL DOCUMENTS
-- ========================================================
CREATE TABLE `shared_documents` (
  `document_id` VARCHAR(50) NOT NULL,
  `campus_id` VARCHAR(50) DEFAULT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `category` VARCHAR(60) NOT NULL,
  `audience` ENUM('everyone', 'staff', 'teachers', 'parents', 'students', 'class') NOT NULL DEFAULT 'everyone',
  `target_class_id` INT UNSIGNED DEFAULT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `file_type` VARCHAR(120) NOT NULL,
  `file_size_label` VARCHAR(40) NOT NULL,
  `file_url` LONGTEXT NOT NULL,
  `uploaded_by_user_id` INT UNSIGNED DEFAULT NULL,
  `uploaded_by_name` VARCHAR(120) NOT NULL,
  `uploaded_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`document_id`),
  KEY `idx_doc_campus` (`campus_id`),
  KEY `idx_doc_class` (`target_class_id`),
  KEY `idx_doc_user` (`uploaded_by_user_id`),
  CONSTRAINT `fk_doc_campus` FOREIGN KEY (`campus_id`)
    REFERENCES `campuses` (`campus_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_doc_class` FOREIGN KEY (`target_class_id`)
    REFERENCES `classes` (`class_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_doc_user` FOREIGN KEY (`uploaded_by_user_id`)
    REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- SEED INITIAL CORE DATA
-- ========================================================
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Default Superadmin & Institutional Staff Users (Default password: RA123 — RYN ACADEMY initials + 123)
INSERT INTO `users` (`id`, `username`, `password_hash`, `role`, `email`, `campus_id`) VALUES
(100, 'superadmin', '$2y$10$Ga5vH/bArTCvw3OPTgMyx.pQ0KpO.Mx5t3j4EyGu8vWvVNFdVtHJe', 'superadmin', 'superadmin@rynsms.edu', 'all'),
(1, 'admin', '$2y$10$Ga5vH/bArTCvw3OPTgMyx.pQ0KpO.Mx5t3j4EyGu8vWvVNFdVtHJe', 'superadmin', 'admin@rynsms.edu', 'all'),
(101, 'headteacher', '$2y$10$Ga5vH/bArTCvw3OPTgMyx.pQ0KpO.Mx5t3j4EyGu8vWvVNFdVtHJe', 'headteacher', 'headteacher@rynsms.edu', 'all'),
(102, 'deputy', '$2y$10$Ga5vH/bArTCvw3OPTgMyx.pQ0KpO.Mx5t3j4EyGu8vWvVNFdVtHJe', 'deputy_headteacher', 'deputy.academic@rynsms.edu', 'all'),
(103, 'senior_teacher', '$2y$10$Ga5vH/bArTCvw3OPTgMyx.pQ0KpO.Mx5t3j4EyGu8vWvVNFdVtHJe', 'senior_teacher', 'hod.science@rynsms.edu', 'all'),
(2, 'teacher_lead', '$2y$10$Ga5vH/bArTCvw3OPTgMyx.pQ0KpO.Mx5t3j4EyGu8vWvVNFdVtHJe', 'teacher', 'teacher.lead@rynsms.edu', 'all'),
(3, 'teacher', '$2y$10$Ga5vH/bArTCvw3OPTgMyx.pQ0KpO.Mx5t3j4EyGu8vWvVNFdVtHJe', 'teacher', 'faculty@rynsms.edu', 'all'),
(4, 'ece_teacher', '$2y$10$Ga5vH/bArTCvw3OPTgMyx.pQ0KpO.Mx5t3j4EyGu8vWvVNFdVtHJe', 'teacher', 'ece@rynsms.edu', 'all')
ON DUPLICATE KEY UPDATE id=id;

-- 2. Primary Campus Record
INSERT INTO `campuses` (`campus_id`, `name`, `code`, `campus_type`, `curriculum_system`, `motto`, `center_no`, `address`, `phone`, `email`, `principal_name`, `principal_title`) VALUES
('campus_sec', 'RYN ACADEMY', 'RYN-MAIN', 'Secondary', 'National_9_Point', 'Strive for Excellence and Moral Integrity', 'CENTRE NO: RYN-001', 'P.O. Box 30001, Lusaka, Zambia', '+260 211 000 100', 'admin@rynsms.edu', '', 'Head Teacher / Principal')
ON DUPLICATE KEY UPDATE campus_id=campus_id;

-- 3. Core Academic Year
INSERT INTO `academic_years` (`year_id`, `year_name`, `start_date`, `end_date`, `current_term`, `is_active`, `status`, `created_at`) VALUES
('ay_2026', '2025-2026', '2026-01-12', '2026-12-04', 'TERM 2 2026', 1, 'active', '2026-01-01')
ON DUPLICATE KEY UPDATE year_id=year_id;

-- 4. Result Lock Initial Flag
INSERT INTO `result_locks` (`lock_id`, `locked_for_teachers`, `locked_for_learners`, `locked_reason`) VALUES
(1, 0, 0, 'Results active and approved for current session.')
ON DUPLICATE KEY UPDATE lock_id=lock_id;

SET FOREIGN_KEY_CHECKS = 1;
