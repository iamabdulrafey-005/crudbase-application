-- Admin Student Management System Database Schema & 50 Sample Student Records
-- Compatible with MySQL 8.0+ and MariaDB 10.4+ (XAMPP)

CREATE DATABASE IF NOT EXISTS `student_crud_db`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE `student_crud_db`;

DROP TABLE IF EXISTS `students`;
DROP TABLE IF EXISTS `admins`;
DROP TABLE IF EXISTS `app_meta`;

CREATE TABLE `admins` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(50) NOT NULL,
    `email` VARCHAR(120) NOT NULL,
    `full_name` VARCHAR(100) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_admins_username` (`username`),
    UNIQUE KEY `uq_admins_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- NOTE ON SEEDING ADMIN ACCOUNTS:
-- Do NOT insert a hardcoded or guessed bcrypt hash here.
-- Visiting login.php or seed_admin.php automatically seeds:
--   1) 24l-0043 / 24l-0043@qu.edu.pk (password: websitemaker)
--   2) admin / admin@example.edu (password: Admin@12345)
-- using PHP's password_hash(..., PASSWORD_DEFAULT).

CREATE TABLE `students` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `roll_no` VARCHAR(20) NOT NULL,
    `full_name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(120) NOT NULL,
    `phone` VARCHAR(25) NOT NULL,
    `gender` ENUM('Male', 'Female', 'Other') NOT NULL,
    `dob` DATE NOT NULL,
    `department` VARCHAR(60) NOT NULL,
    `semester` TINYINT UNSIGNED NOT NULL,
    `cgpa` DECIMAL(3,2) NOT NULL,
    `city` VARCHAR(60) NOT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_students_roll_no` (`roll_no`),
    UNIQUE KEY `uq_students_email` (`email`),
    KEY `idx_students_department` (`department`),
    CONSTRAINT `chk_students_semester` CHECK (`semester` BETWEEN 1 AND 8),
    CONSTRAINT `chk_students_cgpa` CHECK (`cgpa` BETWEEN 0.00 AND 4.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `app_meta` (
    `meta_key` VARCHAR(64) NOT NULL,
    `meta_value` VARCHAR(64) NOT NULL,
    PRIMARY KEY (`meta_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `app_meta` (`meta_key`, `meta_value`) VALUES ('seeded_50_students', '1');

INSERT INTO `students` (`roll_no`, `full_name`, `email`, `phone`, `gender`, `dob`, `department`, `semester`, `cgpa`, `city`) VALUES
('CS-2022-001', 'Aarav Qureshi', 'aaravqureshi.01@qu.edu.pk', '+92-300-1000137', 'Male', '2001-01-04', 'Computer Science', 1, 3.92, 'Lahore'),
('SE-2023-002', 'Ayesha Khan', 'ayeshakhan.02@qu.edu.pk', '+92-300-1000274', 'Female', '2002-02-07', 'Software Engineering', 2, 3.85, 'Karachi'),
('IT-2024-003', 'Bilal Ahmed', 'bilalahmed.03@qu.edu.pk', '+92-300-1000411', 'Male', '2003-03-10', 'Information Technology', 3, 3.74, 'Islamabad'),
('DS-2025-004', 'Clara Sharma', 'clarasharma.04@qu.edu.pk', '+92-300-1000548', 'Female', '2004-04-13', 'Data Science', 4, 3.68, 'Rawalpindi'),
('CY-2022-005', 'Danish Lin', 'danishlin.05@qu.edu.pk', '+92-300-1000685', 'Male', '2005-05-16', 'Cyber Security', 5, 3.55, 'Faisalabad'),
('BA-2023-006', 'Elena Al-Mansoor', 'elenaalmansoor.06@qu.edu.pk', '+92-300-1000822', 'Female', '2006-06-19', 'Business Administration', 6, 3.42, 'Multan'),
('CS-2024-007', 'Farhan Patel', 'farhanpatel.07@qu.edu.pk', '+92-300-1000959', 'Male', '2001-07-22', 'Computer Science', 7, 3.31, 'Peshawar'),
('SE-2025-008', 'Grace Malik', 'gracemalik.08@qu.edu.pk', '+92-300-1001096', 'Female', '2002-08-25', 'Software Engineering', 8, 3.19, 'Quetta'),
('IT-2022-009', 'Hamza Raza', 'hamzaraza.09@qu.edu.pk', '+92-300-1001233', 'Male', '2003-09-28', 'Information Technology', 1, 3.05, 'Sialkot'),
('DS-2023-010', 'Hira Siddiqui', 'hirasiddiqui.10@qu.edu.pk', '+92-300-1001370', 'Female', '2004-10-03', 'Data Science', 2, 2.94, 'Hyderabad'),
('CY-2024-011', 'Ibrahim Chaudhry', 'ibrahimchaudhry.11@qu.edu.pk', '+92-300-1001507', 'Male', '2005-11-06', 'Cyber Security', 3, 2.82, 'Lahore'),
('BA-2025-012', 'Jade Sheikh', 'jadesheikh.12@qu.edu.pk', '+92-300-1001644', 'Female', '2006-12-09', 'Business Administration', 4, 2.71, 'Karachi'),
('CS-2022-013', 'Kamran Farooq', 'kamranfarooq.13@qu.edu.pk', '+92-300-1001781', 'Male', '2001-01-12', 'Computer Science', 5, 2.58, 'Islamabad'),
('SE-2023-014', 'Laila Butt', 'lailabutt.14@qu.edu.pk', '+92-300-1001918', 'Female', '2002-02-15', 'Software Engineering', 6, 2.44, 'Rawalpindi'),
('IT-2024-015', 'Maya Javed', 'mayajaved.15@qu.edu.pk', '+92-300-1002055', 'Other', '2003-03-18', 'Information Technology', 7, 2.31, 'Faisalabad'),
('DS-2025-016', 'Nadia Iqbal', 'nadiaiqbal.16@qu.edu.pk', '+92-300-1002192', 'Female', '2004-04-21', 'Data Science', 8, 2.18, 'Multan'),
('CY-2022-017', 'Omar Hassan', 'omarhassan.17@qu.edu.pk', '+92-300-1002329', 'Male', '2005-05-24', 'Cyber Security', 1, 2.05, 'Peshawar'),
('BA-2023-018', 'Priya Tariq', 'priyatariq.18@qu.edu.pk', '+92-300-1002466', 'Female', '2006-06-27', 'Business Administration', 2, 1.92, 'Quetta'),
('CS-2024-019', 'Qasim Akram', 'qasimakram.19@qu.edu.pk', '+92-300-1002603', 'Male', '2001-07-02', 'Computer Science', 3, 1.78, 'Sialkot'),
('SE-2025-020', 'Rania Mirza', 'raniamirza.20@qu.edu.pk', '+92-300-1002740', 'Female', '2002-08-05', 'Software Engineering', 4, 3.61, 'Hyderabad'),
('IT-2022-021', 'Saad OConnor', 'saadoconnor.21@qu.edu.pk', '+92-300-1002877', 'Male', '2003-09-08', 'Information Technology', 5, 3.92, 'Lahore'),
('DS-2023-022', 'Sara Alvarez', 'saraalvarez.22@qu.edu.pk', '+92-300-1003014', 'Female', '2004-10-11', 'Data Science', 6, 3.85, 'Karachi'),
('CY-2024-023', 'Tariq Brooks', 'tariqbrooks.23@qu.edu.pk', '+92-300-1003151', 'Male', '2005-11-14', 'Cyber Security', 7, 3.74, 'Islamabad'),
('BA-2025-024', 'Umaima Taylor', 'umaimataylor.24@qu.edu.pk', '+92-300-1003288', 'Female', '2006-12-17', 'Business Administration', 8, 3.68, 'Rawalpindi'),
('CS-2022-025', 'Usman Nawaz', 'usmannawaz.25@qu.edu.pk', '+92-300-1003425', 'Male', '2001-01-20', 'Computer Science', 1, 3.55, 'Faisalabad'),
('SE-2023-026', 'Vera Aslam', 'veraaslam.26@qu.edu.pk', '+92-300-1003562', 'Female', '2002-02-23', 'Software Engineering', 2, 3.42, 'Multan'),
('IT-2024-027', 'Waleed Rehman', 'waleedrehman.27@qu.edu.pk', '+92-300-1003699', 'Male', '2003-03-26', 'Information Technology', 3, 3.31, 'Peshawar'),
('DS-2025-028', 'Yasmin Zafar', 'yasminzafar.28@qu.edu.pk', '+92-300-1003836', 'Female', '2004-04-01', 'Data Science', 4, 3.19, 'Quetta'),
('CY-2022-029', 'Zain Bhatti', 'zainbhatti.29@qu.edu.pk', '+92-300-1003973', 'Male', '2005-05-04', 'Cyber Security', 5, 3.05, 'Sialkot'),
('BA-2023-030', 'Zara Baig', 'zarabaig.30@qu.edu.pk', '+92-300-1004110', 'Other', '2006-06-07', 'Business Administration', 6, 2.94, 'Hyderabad'),
('CS-2024-031', 'Ali Kiani', 'alikiani.31@qu.edu.pk', '+92-300-1004247', 'Male', '2001-07-10', 'Computer Science', 7, 2.82, 'Lahore'),
('SE-2025-032', 'Amna Gillani', 'amnagillani.32@qu.edu.pk', '+92-300-1004384', 'Female', '2002-08-13', 'Software Engineering', 8, 2.71, 'Karachi'),
('IT-2022-033', 'Daniyal Abbasi', 'daniyalabbasi.33@qu.edu.pk', '+92-300-1004521', 'Male', '2003-09-16', 'Information Technology', 1, 2.58, 'Islamabad'),
('DS-2023-034', 'Eman Mansoor', 'emanmansoor.34@qu.edu.pk', '+92-300-1004658', 'Female', '2004-10-19', 'Data Science', 2, 2.44, 'Rawalpindi'),
('CY-2024-035', 'Faisal Nadeem', 'faisalnadeem.35@qu.edu.pk', '+92-300-1004795', 'Male', '2005-11-22', 'Cyber Security', 3, 2.31, 'Faisalabad'),
('BA-2025-036', 'Hania Saleem', 'haniasaleem.36@qu.edu.pk', '+92-300-1004932', 'Female', '2006-12-25', 'Business Administration', 4, 2.18, 'Multan'),
('CS-2022-037', 'Imran Rashid', 'imranrashid.37@qu.edu.pk', '+92-300-1005069', 'Male', '2001-01-28', 'Computer Science', 5, 2.05, 'Peshawar'),
('SE-2023-038', 'Kiran Saeed', 'kiransaeed.38@qu.edu.pk', '+92-300-1005206', 'Female', '2002-02-03', 'Software Engineering', 6, 1.92, 'Quetta'),
('IT-2024-039', 'Liam Anwar', 'liamanwar.39@qu.edu.pk', '+92-300-1005343', 'Male', '2003-03-06', 'Information Technology', 7, 1.78, 'Sialkot'),
('DS-2025-040', 'Maham Ashraf', 'mahamashraf.40@qu.edu.pk', '+92-300-1005480', 'Female', '2004-04-09', 'Data Science', 8, 3.61, 'Hyderabad'),
('CY-2022-041', 'Noah Mahmood', 'noahmahmood.41@qu.edu.pk', '+92-300-1005617', 'Male', '2005-05-12', 'Cyber Security', 1, 3.92, 'Lahore'),
('BA-2023-042', 'Rida Khalid', 'ridakhalid.42@qu.edu.pk', '+92-300-1005754', 'Female', '2006-06-15', 'Business Administration', 2, 3.85, 'Karachi'),
('CS-2024-043', 'Salman Hussain', 'salmanhussain.43@qu.edu.pk', '+92-300-1005891', 'Male', '2001-07-18', 'Computer Science', 3, 3.74, 'Islamabad'),
('SE-2025-044', 'Sana Waheed', 'sanawaheed.44@qu.edu.pk', '+92-300-1006028', 'Female', '2002-08-21', 'Software Engineering', 4, 3.68, 'Rawalpindi'),
('IT-2022-045', 'Taha Awan', 'tahaawan.45@qu.edu.pk', '+92-300-1006165', 'Other', '2003-09-24', 'Information Technology', 5, 3.55, 'Faisalabad'),
('DS-2023-046', 'Umer Rizvi', 'umerrizvi.46@qu.edu.pk', '+92-300-1006302', 'Female', '2004-10-27', 'Data Science', 6, 3.42, 'Multan'),
('CY-2024-047', 'Wajiha Shaheen', 'wajihashaheen.47@qu.edu.pk', '+92-300-1006439', 'Male', '2005-11-02', 'Cyber Security', 7, 3.31, 'Peshawar'),
('BA-2025-048', 'Yousuf Jamil', 'yousufjamil.48@qu.edu.pk', '+92-300-1006576', 'Female', '2006-12-05', 'Business Administration', 8, 3.19, 'Quetta'),
('CS-2022-049', 'Zoya Mughal', 'zoyamughal.49@qu.edu.pk', '+92-300-1006713', 'Male', '2001-01-08', 'Computer Science', 1, 3.05, 'Sialkot'),
('SE-2023-050', 'Zeeshan Dar', 'zeeshandar.50@qu.edu.pk', '+92-300-1006850', 'Female', '2002-02-11', 'Software Engineering', 2, 2.94, 'Hyderabad');
