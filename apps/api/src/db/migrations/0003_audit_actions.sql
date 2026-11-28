ALTER TYPE audit_action ADD VALUE IF NOT EXISTS 'officer_login';
ALTER TYPE audit_action ADD VALUE IF NOT EXISTS 'officer_logout';
ALTER TYPE audit_action ADD VALUE IF NOT EXISTS 'totp_enrolled';
ALTER TYPE audit_action ADD VALUE IF NOT EXISTS 'totp_disabled';
ALTER TYPE audit_action ADD VALUE IF NOT EXISTS 'invite_create';
ALTER TYPE audit_action ADD VALUE IF NOT EXISTS 'invite_redeem';
