USE icoa;

DROP TABLE IF EXISTS biz_todo_state;
DROP TABLE IF EXISTS biz_task;

SET @has_task_id := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'biz_file'
    AND column_name = 'task_id'
);

SET @drop_task_id_sql := IF(
  @has_task_id > 0,
  'ALTER TABLE biz_file DROP COLUMN task_id',
  'SELECT 1'
);

PREPARE drop_task_id_stmt FROM @drop_task_id_sql;
EXECUTE drop_task_id_stmt;
DEALLOCATE PREPARE drop_task_id_stmt;
