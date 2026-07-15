-- Keep the newest active row for each employee/day/project and soft-delete older duplicates.
START TRANSACTION;

UPDATE biz_work_daily d
JOIN (
  SELECT period_label, work_day, owner_id, project, MAX(id) AS keep_id
  FROM biz_work_daily
  WHERE deleted=0
  GROUP BY period_label, work_day, owner_id, project
  HAVING COUNT(*) > 1
) x ON x.period_label=d.period_label
   AND x.work_day=d.work_day
   AND x.owner_id <=> d.owner_id
   AND x.project <=> d.project
SET d.deleted=1
WHERE d.deleted=0 AND d.id<>x.keep_id;

ALTER TABLE biz_work_daily
  ADD COLUMN active_record_key VARCHAR(500)
    GENERATED ALWAYS AS (
      CASE WHEN deleted=0 THEN CONCAT(period_label,'|',work_day,'|',IFNULL(owner_id,0),'|',IFNULL(project,'')) ELSE NULL END
    ) STORED,
  ADD UNIQUE INDEX uk_work_daily_active_record (active_record_key);

COMMIT;
