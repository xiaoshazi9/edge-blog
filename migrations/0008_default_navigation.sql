-- 默认顶栏导航（仅在尚无菜单项时插入）
INSERT INTO navigations (label, url, type, parent_id, sort_order, visible)
SELECT '首页', '/', 'internal', NULL, 0, 1
WHERE NOT EXISTS (SELECT 1 FROM navigations LIMIT 1);
