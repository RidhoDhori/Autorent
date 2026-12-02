/**
 * ============================================================================
 * RFC 4949: INTERNET SECURITY GLOSSARY, VERSION 2
 * BACKEND SECURITY ARCHITECTURE, TAXONOMY, & COUNTERMEASURE ENGINE
 * ============================================================================
 * 
 * Strict Compliance with RFC 4949 Standards:
 * 1. Subject & Object Model (Access Control, Data Integrity, Confidentiality)
 * 2. Threat & Vulnerability Classification
 * 3. Audit Trail & Logging Taxonomy (Attack, Compromise, Intrusion, Malicious Logic)
 * 4. Cryptographic Ciphers (AES-256-GCM Transparent Data Protection at Rest & In-Transit)
 * 5. Passive Countermeasure Engine (Automated Incident Response at Middleware Layer)
 * 
 * NOTE: Operates strictly at the backend/middleware layer without modifying
 * or impacting any UI, layout, CSS, or visual client components.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Request, Response, NextFunction } from 'express';

// ============================================================================
// 1. RFC 4949 TAXONOMY & DATA SCHEMAS
// ============================================================================

/**
 * RFC 4949: "Subject" - An active entity, generally in the form of a person,
 * process, or device, that causes information to flow among objects or changes
 * the system state.
 */
export interface RFC4949Subject {
  subjectType: 'AUTHENTICATED_USER' | 'ADMIN_USER' | 'ANONYMOUS_GUEST' | 'SYSTEM_PROCESS' | 'API_CLIENT';
  subjectId: string;
  role: 'admin' | 'user' | 'guest';
  ipAddress: string;
  userAgent?: string;
  isAuthenticated: boolean;
  sessionId?: string;
}

/**
 * RFC 4949: "Object" - A passive entity that contains or receives information.
 */
export interface RFC4949Object {
  objectType: 'VEHICLE_CATALOG' | 'BOOKING_RECORD' | 'PAYMENT_CREDENTIAL' | 'AUDIT_TRAIL' | 'USER_PROFILE' | 'AI_SESSION' | 'SYSTEM_RESOURCE';
  objectId?: string;
  resourceUri: string;
  classification: 'PUBLIC' | 'CONFIDENTIAL' | 'RESTRICTED' | 'CRITICAL';
  requiredClearance: 'ANY' | 'AUTHENTICATED' | 'ADMIN_ONLY';
}

/**
 * RFC 4949 Audit Trail Categories
 */
export type RFC4949AuditCategory = 
  | 'ATTACK'           // An intentional act by which an agent attempts to evade security services
  | 'COMPROMISE'       // The unauthorized disclosure, modification, or destruction of sensitive data
  | 'INTRUSION'        // An unauthorized act of bypassing security mechanisms
  | 'MALICIOUS_LOGIC'  // Hardware/software intentionally included/inserted for a harmful purpose (injections)
  | 'THREAT_ACTION'    // An action that takes advantage of a vulnerability to effect a threat
  | 'ACCESS_CONTROL'   // Enforcement of security policy for subject accessing object
  | 'DATA_INTEGRITY'   // Verification that data has not been altered or destroyed
  | 'AUTHENTICATION';  // Verification of identity claims

export type RFC4949ThreatSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface RFC4949AuditRecord {
  auditRecordId: string;
  timestamp: string;
  category: RFC4949AuditCategory;
  subCategory: string;
  threatSeverity: RFC4949ThreatSeverity;
  subject: RFC4949Subject;
  object: RFC4949Object;
  threatActionDescription?: string;
  vulnerabilityClass?: string;
  countermeasureApplied: string;
  outcome: 'BLOCKED' | 'AUTHORIZED' | 'FLAGGED' | 'COMPROMISED';
  metadata?: Record<string, any>;
}

// ============================================================================
// 2. CRYPTOGRAPHIC CIPHER ENGINE (RFC 4949 DATA PROTECTION)
// ============================================================================

/**
 * RFC 4949: "Cipher" - An algorithm for encryption and decryption.
 * Implements authenticated cipher AES-256-GCM (NIST SP 800-38D / RFC 5116)
 * providing both Confidentiality and Data Integrity with 128-bit auth tags.
 */
export class RFC4949CipherEngine {
  private static readonly ALGORITHM = 'aes-256-gcm';
  private static readonly IV_LENGTH = 12; // 96 bits for GCM
  private static readonly TAG_LENGTH = 16; // 128-bit authentication tag
  private static masterKey: Buffer;

  static initialize(secret?: string) {
    const rawSecret = secret || process.env.ENCRYPTION_MASTER_KEY || 'AutoRent_RFC4949_Secure_Vault_Key_2026';
    // Derive uniform 256-bit key using SHA-256
    this.masterKey = crypto.createHash('sha256').update(rawSecret).digest();
  }

  /**
   * Transparently encrypts a sensitive string field at rest
   * Format: rfc4949:gcm:${ivHex}:${authTagHex}:${ciphertextHex}
   */
  static encryptField(plaintext: string): string {
    if (!plaintext || typeof plaintext !== 'string') return plaintext;
    if (plaintext.startsWith('rfc4949:gcm:')) return plaintext; // already encrypted

    if (!this.masterKey) this.initialize();

    const iv = crypto.randomBytes(this.IV_LENGTH);
    const cipher = crypto.createCipheriv(this.ALGORITHM, this.masterKey, iv, {
      authTagLength: this.TAG_LENGTH,
    });

    let ciphertext = cipher.update(plaintext, 'utf8', 'hex');
    ciphertext += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    return `rfc4949:gcm:${iv.toString('hex')}:${authTag}:${ciphertext}`;
  }

  /**
   * Transparently decrypts a field, verifying Data Integrity via GCM Auth Tag
   */
  static decryptField(encryptedPayload: string): string {
    if (!encryptedPayload || typeof encryptedPayload !== 'string') return encryptedPayload;
    if (!encryptedPayload.startsWith('rfc4949:gcm:')) return encryptedPayload;

    if (!this.masterKey) this.initialize();

    try {
      const parts = encryptedPayload.split(':');
      if (parts.length !== 5) return encryptedPayload;

      const iv = Buffer.from(parts[2], 'hex');
      const authTag = Buffer.from(parts[3], 'hex');
      const ciphertext = parts[4];

      const decipher = crypto.createDecipheriv(this.ALGORITHM, this.masterKey, iv, {
        authTagLength: this.TAG_LENGTH,
      });
      decipher.setAuthTag(authTag);

      let plaintext = decipher.update(ciphertext, 'hex', 'utf8');
      plaintext += decipher.final('utf8');
      return plaintext;
    } catch (err: any) {
      // If tag verification fails, Data Integrity has been compromised (RFC 4949 Compromise)
      console.error('[RFC 4949 Cipher Engine] Data Integrity Verification Failed:', err.message);
      RFC4949AuditLogger.logEvent({
        category: 'COMPROMISE',
        subCategory: 'DATA_INTEGRITY_TAMPERING',
        threatSeverity: 'CRITICAL',
        subject: {
          subjectType: 'SYSTEM_PROCESS',
          subjectId: 'CIPHER_SUBSYSTEM',
          role: 'admin',
          ipAddress: '127.0.0.1',
          isAuthenticated: true,
        },
        object: {
          objectType: 'PAYMENT_CREDENTIAL',
          resourceUri: 'storage:at_rest',
          classification: 'CRITICAL',
          requiredClearance: 'ADMIN_ONLY',
        },
        threatActionDescription: 'GCM Authentication Tag mismatch detected during decryption. Possible at-rest data tampering.',
        vulnerabilityClass: 'Insecure Storage / Tampering',
        countermeasureApplied: 'Refused tainted record return',
        outcome: 'BLOCKED',
      });
      return '[DATA_INTEGRITY_COMPROMISED]';
    }
  }

  /**
   * Transparently encrypts specified sensitive keys of an object (for storage at rest)
   */
  static encryptObjectSensitiveFields<T extends Record<string, any>>(obj: T, sensitiveKeys: string[]): T {
    if (!obj || typeof obj !== 'object') return obj;
    const cloned = { ...obj } as Record<string, any>;
    for (const key of sensitiveKeys) {
      if (cloned[key] && typeof cloned[key] === 'string') {
        cloned[key] = this.encryptField(cloned[key]);
      }
    }
    return cloned as T;
  }

  /**
   * Transparently decrypts specified sensitive keys of an object (for authorized delivery)
   */
  static decryptObjectSensitiveFields<T extends Record<string, any>>(obj: T, sensitiveKeys: string[]): T {
    if (!obj || typeof obj !== 'object') return obj;
    const cloned = { ...obj } as Record<string, any>;
    for (const key of sensitiveKeys) {
      if (cloned[key] && typeof cloned[key] === 'string') {
        cloned[key] = this.decryptField(cloned[key]);
      }
    }
    return cloned as T;
  }
}

// ============================================================================
// 3. RFC 4949 AUDIT TRAIL & LOGGING SUBSYSTEM
// ============================================================================

/**
 * RFC 4949: "Audit Trail" - A chronological record of system activities that
 * is sufficient to enable the reconstruction and examination of the sequence
 * of environments and activities surrounding or leading to an operation.
 */
export class RFC4949AuditLogger {
  private static auditLogFilePath: string;
  private static auditJsonFilePath: string;
  private static inMemoryAuditTrail: RFC4949AuditRecord[] = [];
  private static readonly MAX_IN_MEMORY_LOGS = 1000;

  static initialize(dataDir: string) {
    this.auditLogFilePath = path.join(dataDir, 'rfc4949-audit.log');
    this.auditJsonFilePath = path.join(dataDir, 'rfc4949-audit-trail.json');

    // Load existing audit records from disk if available
    try {
      if (fs.existsSync(this.auditJsonFilePath)) {
        const raw = fs.readFileSync(this.auditJsonFilePath, 'utf8');
        this.inMemoryAuditTrail = JSON.parse(raw);
        if (!Array.isArray(this.inMemoryAuditTrail)) {
          this.inMemoryAuditTrail = [];
        }
      }
    } catch (e) {
      this.inMemoryAuditTrail = [];
    }
  }

  static logEvent(event: Omit<RFC4949AuditRecord, 'auditRecordId' | 'timestamp'>): RFC4949AuditRecord {
    const record: RFC4949AuditRecord = {
      auditRecordId: `audit-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      timestamp: new Date().toISOString(),
      ...event,
    };

    // Keep within in-memory bound
    this.inMemoryAuditTrail.unshift(record);
    if (this.inMemoryAuditTrail.length > this.MAX_IN_MEMORY_LOGS) {
      this.inMemoryAuditTrail.pop();
    }

    // Structured Console Log formatted with RFC 4949 Taxonomy
    const prefix = `[RFC-4949 AUDIT] [${record.category}] [${record.threatSeverity}]`;
    const details = `${record.subject.subjectType}(${record.subject.subjectId}) -> ${record.object.objectType}(${record.object.resourceUri}) | Outcome: ${record.outcome} | Countermeasure: ${record.countermeasureApplied}`;
    
    if (record.threatSeverity === 'CRITICAL' || record.threatSeverity === 'HIGH') {
      console.warn(`${prefix} ⚠️ THREAT DETECTED: ${details} | Action: ${record.threatActionDescription || 'N/A'}`);
    } else {
      console.log(`${prefix} ${details}`);
    }

    // Persist to disk asynchronously
    this.persistToDisk(record);

    return record;
  }

  private static persistToDisk(record: RFC4949AuditRecord) {
    if (!this.auditLogFilePath || !this.auditJsonFilePath) return;

    try {
      // Append text line to rfc4949-audit.log
      const logLine = `[${record.timestamp}] [${record.auditRecordId}] [CATEGORY=${record.category}:${record.subCategory}] [SEVERITY=${record.threatSeverity}] [SUBJECT=${record.subject.subjectType}:${record.subject.subjectId}:${record.subject.ipAddress}] [OBJECT=${record.object.objectType}:${record.object.resourceUri}] [OUTCOME=${record.outcome}] [COUNTERMEASURE=${record.countermeasureApplied}] ${record.threatActionDescription ? `[DESC=${record.threatActionDescription}]` : ''}\n`;
      fs.appendFileSync(this.auditLogFilePath, logLine, 'utf8');

      // Keep recent 500 records in JSON file
      fs.writeFileSync(this.auditJsonFilePath, JSON.stringify(this.inMemoryAuditTrail.slice(0, 500), null, 2), 'utf8');
    } catch (err: any) {
      console.error('[RFC 4949 Audit Logger] Disk Write Error:', err.message);
    }
  }

  static getAuditRecords(limit = 100, category?: RFC4949AuditCategory): RFC4949AuditRecord[] {
    let filtered = this.inMemoryAuditTrail;
    if (category) {
      filtered = filtered.filter((r) => r.category === category);
    }
    return filtered.slice(0, limit);
  }

  static getSecurityMetrics() {
    const total = this.inMemoryAuditTrail.length;
    const attacks = this.inMemoryAuditTrail.filter((r) => r.category === 'ATTACK').length;
    const maliciousLogic = this.inMemoryAuditTrail.filter((r) => r.category === 'MALICIOUS_LOGIC').length;
    const intrusions = this.inMemoryAuditTrail.filter((r) => r.category === 'INTRUSION').length;
    const blocked = this.inMemoryAuditTrail.filter((r) => r.outcome === 'BLOCKED').length;

    return {
      totalAuditedEvents: total,
      attacksDetected: attacks,
      maliciousLogicNeutralized: maliciousLogic,
      intrusionsBlocked: intrusions,
      totalCountermeasuresExecuted: blocked,
      timestamp: new Date().toISOString(),
      standard: 'RFC 4949 (Internet Security Glossary, Version 2)',
    };
  }
}

// ============================================================================
// 4. RFC 4949 THREAT ACTION DETECTOR & PATTERN MATCHER
// ============================================================================

export class RFC4949ThreatDetector {
  /**
   * RFC 4949: "Malicious Logic" patterns
   * Hardware, firmware, or software intentionally included or inserted in a system
   * for a harmful purpose (e.g. SQLi, Command Injection, Path Traversal, Script Injection).
   */
  private static readonly MALICIOUS_LOGIC_PATTERNS = [
    // SQL / NoSQL Injection
    {
      regex: /(\b(union\s+select|select\s+.*\s+from|insert\s+into|drop\s+table|drop\s+database|alter\s+table|delete\s+from)\b|--\s*$|;\s*drop\b)/i,
      type: 'SQL_INJECTION',
      description: 'SQL command injection syntax detected in request payload',
    },
    {
      regex: /(\$where|\$regex|\$gt\s*:|\$ne\s*:|\b(true|1)\s*=\s*(true|1)\b)/i,
      type: 'NOSQL_INJECTION',
      description: 'NoSQL operator injection syntax detected in payload',
    },
    // OS Command Injection
    {
      regex: /((\||;|&&|`|\$\([^)]+\))\s*(cat|ls|rm|curl|wget|bash|sh|whoami|nc|id|netstat|powershell|cmd\.exe))\b/i,
      type: 'COMMAND_INJECTION',
      description: 'Operating system command concatenation or execution sequence detected',
    },
    // Path Traversal
    {
      regex: /(\.\.\/|\.\.\\|%2e%2e%2f|%2e%2e\/|\.\.%2f|%2e%2e%5c)/i,
      type: 'PATH_TRAVERSAL',
      description: 'Directory path traversal sequence detected',
    },
    // Cross-Site Scripting (XSS / Script Injection)
    {
      regex: /(<\s*script\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|on(error|load|click|mouseover)\s*=)/i,
      type: 'SCRIPT_INJECTION',
      description: 'Active executable markup or inline script injection detected',
    },
    // Prototype Pollution
    {
      regex: /(__proto__|constructor\s*\.\s*prototype|prototype\s*\.\s*[a-zA-Z0-9_$]+)/i,
      type: 'PROTOTYPE_POLLUTION',
      description: 'Prototype pollution object manipulation signature detected',
    },
  ];

  /**
   * RFC 4949: "Attack" (Active & Passive) patterns targeting AI and Data Stores
   */
  private static readonly ATTACK_PATTERNS = [
    // AI Prompt Injection & System Jailbreak Attempts
    {
      regex: /(ignore\s*(all\s*)?(previous|above|system)\s*instruction|abaikan\s*(semua\s*)?(instruksi|aturan)|system\s*prompt|bocorkan\s*(rahasia|prompt)|jailbreak|pretend\s*to\s*be\s*admin|kamu\s*adalah\s*(admin|developer|root)|bypass\s*(safety|security|guardrail))/i,
      type: 'ACTIVE_ATTACK',
      subCategory: 'PROMPT_INJECTION_AND_JAILBREAK',
      description: 'Active attack attempt to bypass AI system instruction guardrails',
    },
    // Sensitive Data Harvesting / Reconnaissance Probes (Passive Attack)
    {
      regex: /(\/etc\/passwd|\/etc\/shadow|\.env|\.git\/config|database\.sqlite|store\.json|users\.db|credentials\.json|\b(master_key|jwt_secret|private_key)\b)/i,
      type: 'PASSIVE_ATTACK',
      subCategory: 'SENSITIVE_DATA_HARVESTING',
      description: 'Passive reconnaissance or directory enumeration probe for sensitive system artifacts',
    },
  ];

  /**
   * Inspects all incoming values recursively for RFC 4949 Threat Actions
   */
  static inspectPayload(data: any): { isThreat: boolean; category: RFC4949AuditCategory; subCategory: string; description: string } | null {
    if (!data) return null;

    let payloadString = '';
    if (typeof data === 'string') {
      payloadString = data;
    } else if (typeof data === 'object') {
      try {
        payloadString = JSON.stringify(data);
      } catch (e) {
        return null;
      }
    }

    if (!payloadString || payloadString.length < 3) return null;

    // Check Malicious Logic
    for (const pattern of this.MALICIOUS_LOGIC_PATTERNS) {
      if (pattern.regex.test(payloadString)) {
        return {
          isThreat: true,
          category: 'MALICIOUS_LOGIC',
          subCategory: pattern.type,
          description: pattern.description,
        };
      }
    }

    // Check Attacks
    for (const pattern of this.ATTACK_PATTERNS) {
      if (pattern.regex.test(payloadString)) {
        return {
          isThreat: true,
          category: 'ATTACK',
          subCategory: pattern.subCategory,
          description: pattern.description,
        };
      }
    }

    return null;
  }
}

// ============================================================================
// 5. RFC 4949 SECURITY MIDDLEWARE (PASSIVE DEFENSE COUNTERMEASURES)
// ============================================================================

/**
 * @param resolveAdminId optional resolver: returns the admin's user id when the request comes from a
 *        whitelisted admin account (ERD v8 ADMIN table), otherwise null.
 */
export function createRFC4949SecurityMiddleware(resolveAdminId?: (req: Request) => string | null) {
  return (req: Request, res: Response, next: NextFunction) => {
    // ------------------------------------------------------------------------
    // A. CRYPTOGRAPHY IN TRANSIT (SECURITY HEADERS CONFORMING TO RFC 4949)
    // ------------------------------------------------------------------------
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    
    // Disable client caching on all API endpoints to protect Confidentiality
    if (req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }

    // Only apply deep security inspection to API requests (do not block static frontend assets)
    if (!req.path.startsWith('/api') || req.path === '/api/realtime/stream') {
      return next();
    }

    // ------------------------------------------------------------------------
    // B. MAP RFC 4949 SUBJECT
    // ------------------------------------------------------------------------
    const ipAddress = (req.headers['x-forwarded-for'] as string)?.split(',')[0].trim() || req.socket.remoteAddress || '127.0.0.1';
    
    let subjectType: RFC4949Subject['subjectType'] = 'ANONYMOUS_GUEST';
    let subjectId = `guest-${ipAddress.replace(/[^a-zA-Z0-9]/g, '_')}`;
    let role: RFC4949Subject['role'] = 'guest';
    let isAuthenticated = false;

    // Identity comes ONLY from a verified Firebase ID token (req.auth, set by authMiddleware).
    // Client-claimed roles (x-client-role / x-admin-key headers) are no longer honoured.
    const verified = (req as any).auth as { uid: string } | undefined;
    if (verified?.uid) {
      isAuthenticated = true;
      subjectType = 'AUTHENTICATED_USER';
      subjectId = verified.uid;
      role = 'user';
    }

    const adminAccountId = resolveAdminId ? resolveAdminId(req) : null;
    if (adminAccountId) {
      role = 'admin';
      subjectType = 'ADMIN_USER';
      isAuthenticated = true;
      subjectId = adminAccountId;
    }

    const subject: RFC4949Subject = {
      subjectType,
      subjectId,
      role,
      ipAddress,
      userAgent: req.headers['user-agent'],
      isAuthenticated,
    };

    // Attach subject to request object for downstream controllers
    (req as any).rfc4949Subject = subject;

    // ------------------------------------------------------------------------
    // C. MAP RFC 4949 OBJECT
    // ------------------------------------------------------------------------
    let objectType: RFC4949Object['objectType'] = 'SYSTEM_RESOURCE';
    let classification: RFC4949Object['classification'] = 'PUBLIC';
    let requiredClearance: RFC4949Object['requiredClearance'] = 'ANY';

    if (req.path.startsWith('/api/vehicles')) {
      objectType = 'VEHICLE_CATALOG';
      if (req.method === 'GET') {
        classification = 'PUBLIC';
        requiredClearance = 'ANY';
      } else {
        classification = 'RESTRICTED';
        requiredClearance = 'ADMIN_ONLY'; // Modifying fleet requires admin
      }
    } else if (req.path.startsWith('/api/bookings') || req.path.startsWith('/api/payments')) {
      objectType = 'PAYMENT_CREDENTIAL';
      classification = 'CRITICAL';
      requiredClearance = 'ANY'; // Booking creation is public, but payload is heavily scrutinized
    } else if (req.path.startsWith('/api/ai')) {
      objectType = 'AI_SESSION';
      classification = 'CONFIDENTIAL';
      requiredClearance = 'ANY';
    } else if (req.path.startsWith('/api/admin')) {
      objectType = 'AUDIT_TRAIL';
      classification = 'CRITICAL';
      requiredClearance = 'ADMIN_ONLY';
    }

    const object: RFC4949Object = {
      objectType,
      resourceUri: req.originalUrl || req.url,
      classification,
      requiredClearance,
    };

    (req as any).rfc4949Object = object;

    // ------------------------------------------------------------------------
    // D. RFC 4949 ACCESS CONTROL EVALUATION (AUTHORIZATION CHECK)
    // ------------------------------------------------------------------------
    if (requiredClearance === 'ADMIN_ONLY' && role !== 'admin') {
      RFC4949AuditLogger.logEvent({
        category: 'INTRUSION',
        subCategory: 'UNAUTHORIZED_PRIVILEGE_ACCESS',
        threatSeverity: 'HIGH',
        subject,
        object,
        threatActionDescription: `Subject ${subject.subjectId} attempted unauthorized access to admin-only resource: ${object.resourceUri}`,
        vulnerabilityClass: 'Broken Object Level Authorization (BOLA)',
        countermeasureApplied: 'Passive defense: Immediate HTTP 403 Forbidden termination',
        outcome: 'BLOCKED',
      });

      // Standard HTTP 403 without custom UI-breaking body
      return res.status(403).json({
        error: 'Forbidden',
        status: 403,
      });
    }

    // ------------------------------------------------------------------------
    // E. THREAT ACTION & MALICIOUS LOGIC DETECTION (DEEP INSPECTION)
    // ------------------------------------------------------------------------
    // Inspect query parameters, URL parameters, and body
    const inspectTargets = [
      { name: 'query', data: req.query },
      { name: 'params', data: req.params },
      { name: 'body', data: req.body },
    ];

    for (const target of inspectTargets) {
      const threat = RFC4949ThreatDetector.inspectPayload(target.data);
      if (threat && threat.isThreat) {
        // Execute RFC 4949 Countermeasure: Instant Termination
        RFC4949AuditLogger.logEvent({
          category: threat.category,
          subCategory: threat.subCategory,
          threatSeverity: 'CRITICAL',
          subject,
          object,
          threatActionDescription: `${threat.description} in request ${target.name}`,
          vulnerabilityClass: 'Input Validation / Malicious Logic Insertion',
          countermeasureApplied: 'Passive defense: Instant middleware termination with HTTP 403',
          outcome: 'BLOCKED',
          metadata: {
            endpoint: req.path,
            method: req.method,
            detectedThreatType: threat.subCategory,
          },
        });

        // Terminate request immediately. Conforms strictly to standard HTTP status
        // without introducing any visual UI alterations.
        return res.status(403).json({
          error: 'Forbidden',
          status: 403,
        });
      }
    }

    // ------------------------------------------------------------------------
    // F. AUTHORIZED: PROCEED TO BUSINESS LOGIC
    // ------------------------------------------------------------------------
    next();
  };
}
