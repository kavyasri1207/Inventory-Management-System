@echo off
REM Run from the project root. Loads schema, sample data and SQL objects into MySQL.
REM If mysql is not found, use the full path, e.g. "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
set /p MYSQLUSER=MySQL username (usually root): 
mysql -u %MYSQLUSER% -p < database\01_schema.sql || goto :err
mysql -u %MYSQLUSER% -p < database\02_seed_data.sql || goto :err
mysql -u %MYSQLUSER% -p < database\03_objects.sql || goto :err
echo.
echo Database dynamic_inventory is ready.
goto :eof
:err
echo FAILED - read the error above.
