# RYN School Management System — Setup & Deployment Guide

This guide walks you through importing the MySQL database (`schema.sql`), configuring the PHP / Node.js backend, and running the School Management System application locally.

---

## 1. System Requirements
- **Web Server:** Apache / Nginx (or Node.js v18+)
- **PHP Version:** PHP 8.1 or higher with `pdo_mysql` and `json` extensions enabled (or XAMPP / WAMP / MAMP / LAMP)
- **Database:** MySQL 8.0+ or MariaDB 10.4+
- **Database Tools:** phpMyAdmin, MySQL Workbench, or the MySQL command-line client

---

## 2. Importing the Database (`schema.sql`)

### Method A: Using phpMyAdmin (Recommended for XAMPP / WAMP)
1. Start **Apache** and **MySQL** from your XAMPP/WAMP control panel.
2. Open your web browser and navigate to `http://localhost/phpmyadmin`.
3. In the left navigation sidebar, click **New** to create a new database.
4. Set the Database name to:
   ```text
   school_management_db
   ```
   Select collation: `utf8mb4_unicode_ci` and click **Create**.
5. Select `school_management_db` from the left sidebar.
6. Click the **Import** tab on the top navigation bar.
7. Under **File to import**, click **Choose File** (or **Browse**) and select `schema.sql` located in the root of this project.
8. Keep format as **SQL** and click the **Import** button at the bottom.
9. Verify that tables (`users`, `classes`, `teachers`, `students`, `attendance`, `marks`, `fees`, `subject_assignments`, `timetable`) are created and populated.

---

### Method B: Using MySQL Workbench
1. Open **MySQL Workbench** and connect to your local MySQL instance (`localhost:3306`).
2. Go to **File** -> **Open SQL Script...** (or press `Ctrl+Shift+O` / `Cmd+Shift+O`).
3. Select `schema.sql` from this project.
4. Click the **Execute (Lightning Bolt)** icon on the toolbar to run the entire script.
5. In the **SCHEMAS** panel on the left, right-click and choose **Refresh All**.
6. Expand `school_management_db` -> **Tables** to confirm all 9 tables and sample seed records are loaded.

---

### Method C: Using MySQL Command Line (CLI)
Open your terminal or command prompt:
```bash
# Log in and execute the SQL file
mysql -u root -p < schema.sql
```
Or interactively:
```bash
mysql -u root -p
mysql> CREATE DATABASE IF NOT EXISTS school_management_db;
mysql> USE school_management_db;
mysql> SOURCE /absolute/path/to/schema.sql;
mysql> SHOW TABLES;
```

---

## 3. Configuring the PHP Backend

1. Copy the project files to your web server document root:
   - **XAMPP (Windows):** `C:\xampp\htdocs\school-management\`
   - **XAMPP (macOS):** `/Applications/XAMPP/xamppfiles/htdocs/school-management/`
   - **LAMP (Linux):** `/var/www/html/school-management/`
2. Open `backend-php/config/Database.php` and update your database credentials if different from defaults:
   ```php
   private string $host = '127.0.0.1';
   private string $db_name = 'school_management_db';
   private string $username = 'root';
   private string $password = ''; // Set your MySQL password if any
   private int $port = 3306;
   ```
3. Test the connection in your browser:
   `http://localhost/school-management/backend-php/api/students.php`
   It should return a JSON response with status `success: true`.

---

## 4. Default Demonstration Credentials

All demo user accounts are pre-seeded with the password `password123` (hashed with bcrypt):

| Role | Username | Email | Key Permissions |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `superadmin` | `superadmin@rynsms.edu` | Multi-campus control, system backups, institutional configuration |
| **Administrator** | `admin` | `admin@rynsms.edu` | Full school access: manage students, teachers, classes, fees, exams & reports |
| **Headteacher** | `headteacher` | `headteacher@rynsms.edu` | Executive academic oversight, terminal report approvals & staff supervision |
| **Teacher (Lead)** | `teacher_lead` | `teacher.lead@rynsms.edu` | Manage assigned classes, record daily attendance, enter student grades/marks |
| **Teacher** | `teacher` | `faculty@rynsms.edu` | Manage Primary & STEM classes, attendance & gradebook |
| **ECE Teacher** | `ece_teacher` | `ece@rynsms.edu` | Early Childhood Education classroom registers, phonics & competency grading |

---

## 5. Docker Option (Optional 1-Click Spin-up)
If you prefer running via Docker, a `docker-compose.yml` is provided:
```bash
docker-compose up -d
```
This launches:
- **MySQL 8.0** on `localhost:3306` with `schema.sql` automatically mounted to `/docker-entrypoint-initdb.d/`
- **phpMyAdmin** on `http://localhost:8080`
- **Web App** on `http://localhost:3000`
