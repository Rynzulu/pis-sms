import React, { useState } from 'react';
import { X, Database, Copy, Check, Download, Terminal, Server, BookOpen } from 'lucide-react';
import bundledSchemaSql from '../../../schema.sql?raw';

interface SetupGuideModalProps {
  onClose: () => void;
}

export const SetupGuideModal: React.FC<SetupGuideModalProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<'sql' | 'phpmyadmin' | 'workbench' | 'php_pdo' | 'docker'>('sql');
  const [copied, setCopied] = useState(false);

  const sampleSqlSnippet = `-- ========================================================
-- SCHOOL MANAGEMENT SYSTEM (SMS) - MySQL 8.0 DDL
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- ========================================================
CREATE DATABASE IF NOT EXISTS \`school_management_db\`
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE \`school_management_db\`;

CREATE TABLE \`users\` (
  \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  \`username\` VARCHAR(60) NOT NULL UNIQUE,
  \`password_hash\` VARCHAR(255) NOT NULL,
  \`role\` ENUM('admin', 'teacher', 'student', 'parent') NOT NULL DEFAULT 'student',
  \`email\` VARCHAR(120) NOT NULL UNIQUE,
  \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  KEY \`idx_users_role\` (\`role\`)
) ENGINE=InnoDB;

CREATE TABLE \`students\` (
  \`student_id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  \`user_id\` INT UNSIGNED NOT NULL UNIQUE,
  \`first_name\` VARCHAR(60) NOT NULL,
  \`last_name\` VARCHAR(60) NOT NULL,
  \`gender\` ENUM('Male', 'Female', 'Other') NOT NULL,
  \`dob\` DATE NOT NULL,
  \`class_id\` INT UNSIGNED DEFAULT NULL,
  \`parent_id\` INT UNSIGNED DEFAULT NULL,
  \`admission_no\` VARCHAR(40) NOT NULL UNIQUE,
  PRIMARY KEY (\`student_id\`),
  CONSTRAINT \`fk_students_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
  CONSTRAINT \`fk_students_class\` FOREIGN KEY (\`class_id\`) REFERENCES \`classes\` (\`class_id\`) ON DELETE SET NULL,
  CONSTRAINT \`fk_students_parent\` FOREIGN KEY (\`parent_id\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Complete tables included in schema.sql:
-- teachers, classes, attendance, marks, fees, subject_assignments, timetable`;

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadSchema = async () => {
    let sqlContent = bundledSchemaSql || sampleSqlSnippet;
    for (const candidateUrl of ['/api/setup/schema.sql', '/schema.sql']) {
      try {
        const res = await fetch(candidateUrl, { cache: 'no-store' });
        if (res.ok) {
          const text = await res.text();
          if (text && !text.trim().startsWith('<') && text.toUpperCase().includes('CREATE TABLE')) {
            sqlContent = text;
            break;
          }
        }
      } catch {
        // Try next candidate or bundled full DDL
      }
    }
    const blob = new Blob([sqlContent], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const element = document.createElement('a');
    element.setAttribute('href', url);
    element.setAttribute('download', 'schema.sql');
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl my-8 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-900 text-white">
          <div className="flex items-center gap-3">
            <Database className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="font-semibold text-base">MySQL Architecture & Local Deployment Guide</h3>
              <p className="text-xs text-slate-400">Step-by-step instructions for importing database & running backend</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-4 sm:px-6 gap-2 text-xs font-medium whitespace-nowrap">
          <button
            onClick={() => setActiveTab('sql')}
            className={`py-3 px-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'sql'
                ? 'border-indigo-600 text-indigo-600 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            schema.sql DDL Script
          </button>
          <button
            onClick={() => setActiveTab('phpmyadmin')}
            className={`py-3 px-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'phpmyadmin'
                ? 'border-indigo-600 text-indigo-600 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            phpMyAdmin Import
          </button>
          <button
            onClick={() => setActiveTab('workbench')}
            className={`py-3 px-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'workbench'
                ? 'border-indigo-600 text-indigo-600 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            MySQL Workbench
          </button>
          <button
            onClick={() => setActiveTab('php_pdo')}
            className={`py-3 px-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'php_pdo'
                ? 'border-indigo-600 text-indigo-600 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            PHP (PDO) Backend
          </button>
          <button
            onClick={() => setActiveTab('docker')}
            className={`py-3 px-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'docker'
                ? 'border-indigo-600 text-indigo-600 font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Docker Compose
          </button>
        </div>

        {/* Tab Contents */}
        <div className="p-6 max-h-[65vh] overflow-y-auto text-xs space-y-4">
          {activeTab === 'sql' && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-slate-600 font-medium">
                  Complete DDL with Primary Keys, Foreign Keys, Indexes, and Demo Seed Data
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => copyToClipboard(sampleSqlSnippet)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-medium"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied!' : 'Copy SQL'}</span>
                  </button>
                  <button
                    onClick={handleDownloadSchema}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-md font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download schema.sql</span>
                  </button>
                </div>
              </div>

              <pre className="p-4 bg-slate-950 text-slate-200 rounded-lg font-mono text-[11px] leading-relaxed overflow-x-auto border border-slate-800">
                {sampleSqlSnippet}
              </pre>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs mt-4">
                <strong>Password Note:</strong> Default user accounts are pre-hashed using PHP/bcrypt cost factor 10. The plaintext starter password for initial staff accounts (<code className="font-mono">superadmin</code>, <code className="font-mono">admin</code>, <code className="font-mono">headteacher</code>, <code className="font-mono">teacher</code>) is <strong className="font-mono">password123</strong> and should be changed after first sign-in.
              </div>
            </div>
          )}

          {activeTab === 'phpmyadmin' && (
            <div className="space-y-4 leading-relaxed">
              <h4 className="text-sm font-bold text-slate-900">How to Import schema.sql in phpMyAdmin</h4>
              <ol className="list-decimal pl-5 space-y-2 text-slate-700">
                <li>
                  Open your local environment control panel (<strong>XAMPP, WAMP, or MAMP</strong>) and start <strong>Apache</strong> and <strong>MySQL</strong>.
                </li>
                <li>
                  Navigate to <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-indigo-700">http://localhost/phpmyadmin</code> in your web browser.
                </li>
                <li>
                  Click on <strong>New</strong> in the left database tree to create a database.
                </li>
                <li>
                  Enter Database name: <code className="font-mono font-bold">school_management_db</code>, select Collation <code className="font-mono">utf8mb4_unicode_ci</code>, and click <strong>Create</strong>.
                </li>
                <li>
                  Select <code className="font-mono">school_management_db</code> from the left sidebar.
                </li>
                <li>
                  Click on the <strong>Import</strong> tab in the top navigation menu.
                </li>
                <li>
                  Under <strong>File to import</strong>, click <strong>Choose File</strong> and select <code className="font-mono">schema.sql</code> from this repository.
                </li>
                <li>
                  Ensure the format is set to <strong>SQL</strong> and click the <strong>Import</strong> button at the bottom of the page.
                </li>
                <li>
                  Once completed, you will see a green success message with 9 tables created and populated.
                </li>
              </ol>
            </div>
          )}

          {activeTab === 'workbench' && (
            <div className="space-y-4 leading-relaxed">
              <h4 className="text-sm font-bold text-slate-900">How to Import schema.sql in MySQL Workbench</h4>
              <ol className="list-decimal pl-5 space-y-2 text-slate-700">
                <li>Launch <strong>MySQL Workbench</strong> and open your local database connection (<code className="font-mono">localhost:3306</code>).</li>
                <li>Go to the top menu and select <strong>File</strong> &rarr; <strong>Open SQL Script...</strong> (or press <code className="font-mono">Ctrl+Shift+O</code> / <code className="font-mono">Cmd+Shift+O</code>).</li>
                <li>Browse and select the <code className="font-mono font-bold">schema.sql</code> file.</li>
                <li>Click the <strong>Execute (Yellow Lightning Bolt)</strong> icon on the query editor toolbar to run the script.</li>
                <li>In the left <strong>SCHEMAS</strong> panel, right-click and click <strong>Refresh All</strong>.</li>
                <li>Expand <code className="font-mono">school_management_db</code> to inspect tables: <code className="font-mono">users, students, teachers, classes, attendance, marks, fees, subject_assignments, timetable</code>.</li>
              </ol>

              <div className="mt-4 p-3 bg-slate-100 rounded-lg border border-slate-200">
                <span className="font-bold block text-slate-800 mb-1">Terminal Alternative (MySQL CLI):</span>
                <code className="block bg-slate-900 text-emerald-400 p-2 rounded font-mono text-[11px]">
                  mysql -u root -p &lt; schema.sql
                </code>
              </div>
            </div>
          )}

          {activeTab === 'php_pdo' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-slate-900">PHP PDO Backend Architecture</h4>
              <p className="text-slate-600">
                The PHP backend code is pre-packaged in the <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">backend-php/</code> directory with secure PDO prepared statements, UTF8MB4 charset, and RBAC controllers.
              </p>

              <div className="p-3 bg-slate-950 text-slate-200 rounded-lg font-mono text-[11px]">
                <div className="text-slate-400">// backend-php/config/Database.php snippet:</div>
                <div className="mt-1">$dsn = &quot;mysql:host=127.0.0.1;port=3306;dbname=school_management_db;charset=utf8mb4&quot;;</div>
                <div>$options = [</div>
                <div>&nbsp;&nbsp;PDO::ATTR_ERRMODE =&gt; PDO::ERRMODE_EXCEPTION,</div>
                <div>&nbsp;&nbsp;PDO::ATTR_DEFAULT_FETCH_MODE =&gt; PDO::FETCH_ASSOC,</div>
                <div>&nbsp;&nbsp;PDO::ATTR_EMULATE_PREPARES =&gt; false</div>
                <div>];</div>
                <div>$pdo = new PDO($dsn, &apos;root&apos;, &apos;&apos;, $options);</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3 border border-slate-200 rounded-lg">
                  <span className="font-semibold text-slate-800 block mb-1">REST API Endpoints:</span>
                  <ul className="space-y-1 text-slate-600 font-mono text-[10px]">
                    <li>POST /backend-php/api/auth.php (login/logout)</li>
                    <li>GET,POST /backend-php/api/students.php</li>
                    <li>GET,POST /backend-php/api/teachers.php</li>
                    <li>GET,POST /backend-php/api/attendance.php</li>
                    <li>GET,POST /backend-php/api/marks.php</li>
                    <li>GET,POST /backend-php/api/fees.php</li>
                    <li>GET /backend-php/api/backup.php</li>
                  </ul>
                </div>
                <div className="p-3 border border-slate-200 rounded-lg">
                  <span className="font-semibold text-slate-800 block mb-1">Local Placement:</span>
                  <p className="text-slate-600 text-[11px]">
                    Place the project inside <code className="font-mono">htdocs/school-management/</code> or configure an Apache VirtualHost pointing to the project root.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'docker' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-slate-900">One-Command Docker Spin-up</h4>
              <p className="text-slate-600">
                A complete <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">docker-compose.yml</code> file is provided in the repository root. Run the command below to start MySQL 8.0, phpMyAdmin, and the web container:
              </p>

              <pre className="p-3 bg-slate-900 text-emerald-400 rounded-lg font-mono text-xs">
                docker-compose up -d
              </pre>

              <div className="space-y-2 text-slate-700">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4 text-indigo-600" />
                  <span><strong>MySQL 8.0:</strong> Running on <code className="font-mono">localhost:3306</code> (user: <code className="font-mono">root</code>, pass: <code className="font-mono">rootpassword</code>)</span>
                </div>
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600" />
                  <span><strong>phpMyAdmin:</strong> Accessible at <code className="font-mono">http://localhost:8080</code></span>
                </div>
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-indigo-600" />
                  <span><strong>Auto-Initialization:</strong> <code className="font-mono">schema.sql</code> is automatically mounted into <code className="font-mono">/docker-entrypoint-initdb.d/</code></span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
