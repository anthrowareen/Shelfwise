-- Shelfwise: read-only diagnostics. Investigate returned rows. No automatic repairs.
BEGIN READ ONLY;
SET LOCAL search_path=shelfwise,pg_catalog;
SELECT * FROM ledger_reconciliation WHERE posted_qty<>ledger_qty OR held_qty<>active_holds;
SELECT * FROM order_fulfilment WHERE outstanding<0;
SELECT l.id AS unposted_receipt_line FROM receipt_lines l LEFT JOIN stock_movements m ON m.receipt_line_id=l.id
 WHERE (l.accepted>0 AND m.id IS NULL) OR (l.accepted=0 AND m.id IS NOT NULL);
SELECT c.id AS missing_case_movement FROM inventory_cases c LEFT JOIN stock_movements m ON m.case_id=c.id
 WHERE (c.state='posted')<>(m.id IS NOT NULL);
SELECT id AS unassigned_session FROM count_sessions s WHERE state IN ('counting','submitted','recount','review','pending')
 AND NOT EXISTS(SELECT FROM count_participants p WHERE p.session_id=s.id AND p.duty='operator' AND p.ended_at IS NULL);
SELECT s.id AS unfinished_variance,l.id AS line_id FROM count_sessions s JOIN count_lines l ON l.session_id=s.id
 LEFT JOIN count_results r ON r.line_id=l.id WHERE s.state='completed' AND r.verified_qty IS NULL;
SELECT id AS unapplied_or_stale FROM approval_requests r WHERE state IN ('pending','approved') AND
 (expires_at<now() OR record_version<>(SELECT version FROM business_records WHERE id=r.record_id));
SELECT r.id AS invalid_execution FROM approval_requests r LEFT JOIN executions e ON e.request_id=r.id
 WHERE (r.state='executed')<>(e.id IS NOT NULL);
SELECT id AS unresolved_hold FROM stock_holds h WHERE state='active' AND NOT EXISTS(
 SELECT FROM inventory_cases c WHERE c.id=h.case_id AND c.kind='damage' AND c.state IN ('pending','approved','rejected'));
SELECT id AS missing_active_admin FROM store_profiles WHERE NOT EXISTS(
 SELECT FROM staff_accounts a JOIN employees e ON e.id=a.employee_id WHERE a.role='admin' AND a.status='active' AND e.is_active);
COMMIT;
