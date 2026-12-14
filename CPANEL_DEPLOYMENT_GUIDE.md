# Imbra & cPanel / iPanel Deployment Guide (Custom Domain)

Follow these steps to deploy RYN School Management System to your own domain on **iPanel / cPanel / Imbra** Linux hosting.

---

## Option 1: Imbra Shared Hosting (PHP + MySQL) — Recommended

### Step 1: Point Your Domain & Enable SSL (HTTPS)
1. Ensure your domain's nameservers or `A` record point to your Imbra hosting server.
2. In your Imbra control panel (cPanel / iPanel), open **SSL/TLS** (or **Let's Encrypt / AutoSSL**) and issue an SSL certificate for your non-`www` domain (e.g., `yourdomain.co.zm` or a subdomain like `portal.yourdomain.co.zm`).
3. The included `.htaccess` automatically redirects `http://` and any `www.` traffic to your canonical `https://yourdomain.co.zm` (non-`www`) URL once SSL is active. *(HTTPS is required for PWA installation and secure login cookies.)*

---

### Step 2: Create the MySQL Database in Imbra
1. In your Imbra dashboard, open **MySQL® Database Wizard** (or **MySQL® Databases**).
2. **Create a Database** (e.g., `school_db`). Note the full prefixed name: `youruser_school_db`.
3. **Create a Database User** (e.g., `school_user`) with a strong password.
4. **Add User to Database** and grant **ALL PRIVILEGES**.

---

### Step 3: Import `schema.sql` via phpMyAdmin
1. Open **phpMyAdmin** from your Imbra control panel.
2. Select your new database (`youruser_school_db`) in the left sidebar.
3. Click **Import**, choose `schema.sql` from this project, and click **Import**.
4. Verify all 30 tables (`users`, `students`, `teachers`, `classes`, `attendance`, `marks`, `subject_scores`, `fees`, `school_state_snapshots`, etc.) are created.

---

### Step 4: Configure Database Credentials in `backend-php/config/Database.php`
Edit `backend-php/config/Database.php` with your Imbra MySQL credentials:
```php
class Database {
    private string $host = 'localhost'; // Check Imbra DB host if not localhost
    private string $db_name = 'youruser_school_db';
    private string $username = 'youruser_school_user';
    private string $password = 'your_database_password';
    private int $port = 3306;
```

---

### Step 5: Build Fresh Frontend & Upload to Your Domain Root
1. Build the production frontend locally:
   ```bash
   npm install
   npm run build
   ```
   *(Or use the freshly built `cpanel_ready/` folder after updating `Database.php` inside `cpanel_ready/backend-php/config/Database.php`.)*
2. Open **File Manager** in Imbra and go to your domain's document root (`public_html/` for your main domain, or your subdomain's folder).
   * **Important:** Enable **"Show Hidden Files (dotfiles)"** in File Manager settings.
3. Upload everything from **`dist/`** into the document root (`index.html`, `assets/`, `.htaccess`, `manifest.webmanifest`, `sw.js`, icons).
4. Upload the **`backend-php/`** folder into the same document root so it sits at `public_html/backend-php/`.

---

### Step 6: Adjust PHP Limits in Imbra
In Imbra's **Select PHP Version / MultiPHP INI Editor**:
* **PHP Version:** `8.1` or higher with `pdo_mysql` and `json` extensions enabled.
* `upload_max_filesize`: `64M`
* `post_max_size`: `64M`
* `memory_limit`: `256M`
* `max_execution_time`: `120`

---

### Step 7: Verify Your Deployment
1. Visit `https://yourdomain.com` (or your subdomain).
2. Log in with the seeded administrator account (`admin` / `password123`) and **change the password immediately** via the user menu.
3. Open **Database / Multi-System** settings to confirm MySQL status shows **Connected** and push/sync initial school data across devices.

---

## Option 2: Imbra VPS / Node.js Hosting (Full Gemini AI Support)
If you want live Gemini AI syllabus note generation (`/api/syllabus/ai-generate-notes`):
1. Build locally or on the VPS: `npm install && npm run build`
2. Set environment variables:
   * `NODE_ENV=production`
   * `PORT=3000`
   * `GEMINI_API_KEY=your_gemini_api_key`
3. Start with PM2:
   ```bash
   pm2 start "npx tsx server.ts" --name ryn-sms
   ```
4. Configure Nginx/Apache on your domain to reverse-proxy `/` to `http://127.0.0.1:3000` with SSL enabled.
