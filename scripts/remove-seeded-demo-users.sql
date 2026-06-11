START TRANSACTION;

DELETE FROM sys_user_role
WHERE user_id IN (
  SELECT id FROM sys_user
  WHERE username IN (
    'weishijie','chenyuxuan','linwenhao','zhaojiaming',
    'liyutong','zhangsiqi','wangruoxi'
  )
);

DELETE FROM sys_user
WHERE username IN (
  'weishijie','chenyuxuan','linwenhao','zhaojiaming',
  'liyutong','zhangsiqi','wangruoxi'
);

COMMIT;

SELECT username, real_name, role_code, status
FROM sys_user
ORDER BY id;
