-- Brand-only data update. Database structure remains contract v1 / V17.
UPDATE app_users SET display_name='Quản trị Wain Story'
 WHERE role='ADMIN' AND display_name='Quản trị Mộng Thư Các';
UPDATE stories SET attribution=REPLACE(attribution,'bản demo Mộng Thư Các','bản demo Wain Story')
 WHERE slug='thanh-pho-sau-trang-giay' AND source_url IS NULL;
